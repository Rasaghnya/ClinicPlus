from datetime import date, time, timedelta
from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from accounts.models import User
from appointments.models import Appointment
from notifications.models import Notification
from queue_management.models import Queue, QueueToken
from services.models import Service, ServiceOperatingHour


class LiveQueueAPITestSuite(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.admin = User.objects.create_user(
            username="admin_u",
            email="admin@example.com",
            password="StrongAdminPassword!1",
            full_name="Alice Admin",
            role=User.Role.ADMIN,
            is_staff=True,
            is_superuser=True,
        )
        self.staff = User.objects.create_user(
            username="staff_u",
            email="staff@example.com",
            password="StrongStaffPassword!1",
            full_name="Bob Staff",
            role=User.Role.STAFF,
            is_staff=True,
        )
        self.visitor1 = User.objects.create_user(
            username="vis1",
            email="visitor1@example.com",
            password="StrongVisitorPassword!1",
            full_name="Clara Visitor",
            role=User.Role.VISITOR,
        )
        self.visitor2 = User.objects.create_user(
            username="vis2",
            email="visitor2@example.com",
            password="StrongVisitorPassword!2",
            full_name="David Visitor",
            role=User.Role.VISITOR,
        )

        self.service = Service.objects.create(
            name="General Consultation",
            code="GEN",
            category="Healthcare",
            description="Routine consultation",
            avg_duration_minutes=15,
            slot_duration_minutes=30,
            max_appointments_per_slot=1,
            is_active=True,
        )
        self.queue = Queue.objects.create(service=self.service)
        for day in range(7):
            ServiceOperatingHour.objects.create(
                service=self.service,
                day_of_week=day,
                open_time=time(9, 0),
                close_time=time(17, 0),
                is_closed=False,
            )

    def _auth(self, user):
        self.client.force_authenticate(user=user)

    def test_user_registration_and_login_forces_visitor_role(self):
        resp = self.client.post(
            "/api/auth/register/",
            {
                "full_name": "Eve Test",
                "email": "eve@example.com",
                "phone": "555-0100",
                "password": "SafeTestPassword!9",
                "role": "ADMIN",  # Must be ignored by server
            },
            format="json",
        )
        self.assertEqual(resp.status_code, 201)
        self.assertEqual(resp.data["user"]["role"], "VISITOR")
        self.assertIn("token", resp.data)

        login = self.client.post(
            "/api/auth/login/",
            {"email": "eve@example.com", "password": "SafeTestPassword!9"},
            format="json",
        )
        self.assertEqual(login.status_code, 200)
        self.assertIn("token", login.data)

    def test_role_based_service_creation_permissions(self):
        payload = {
            "name": "Passport Desk",
            "code": "PSP",
            "category": "Docs",
            "description": "Passport checks",
            "avg_duration_minutes": 10,
            "slot_duration_minutes": 20,
            "max_appointments_per_slot": 2,
        }
        # Visitor forbidden
        self._auth(self.visitor1)
        self.assertEqual(self.client.post("/api/services/", payload, format="json").status_code, 403)
        # Staff forbidden
        self._auth(self.staff)
        self.assertEqual(self.client.post("/api/services/", payload, format="json").status_code, 403)
        # Admin allowed
        self._auth(self.admin)
        resp = self.client.post("/api/services/", payload, format="json")
        self.assertEqual(resp.status_code, 201)
        self.assertEqual(resp.data["code"], "PSP")
        self.assertTrue(Queue.objects.filter(service_id=resp.data["id"]).exists())

    def test_appointment_booking_capacity_and_ownership(self):
        tomorrow = (timezone.localdate() + timedelta(days=1)).isoformat()
        self._auth(self.visitor1)
        resp1 = self.client.post(
            "/api/appointments/",
            {
                "service_id": self.service.id,
                "appointment_date": tomorrow,
                "start_time": "10:00",
                "notes": "Morning check",
            },
            format="json",
        )
        self.assertEqual(resp1.status_code, 201)
        appt_id = resp1.data["id"]

        # Capacity is 1 -> second visitor booking same slot must fail
        self._auth(self.visitor2)
        resp2 = self.client.post(
            "/api/appointments/",
            {
                "service_id": self.service.id,
                "appointment_date": tomorrow,
                "start_time": "10:00",
            },
            format="json",
        )
        self.assertEqual(resp2.status_code, 400)

        # Visitor2 cannot cancel Visitor1's appointment
        cancel_attempt = self.client.post(f"/api/appointments/{appt_id}/cancel/")
        self.assertEqual(cancel_attempt.status_code, 403)

        # Visitor1 receives confirmation notification
        self.assertTrue(
            Notification.objects.filter(
                user=self.visitor1, notification_type=Notification.Type.APPOINTMENT_CONFIRMED
            ).exists()
        )

        # Visitor1 can cancel own appointment
        self._auth(self.visitor1)
        ok_cancel = self.client.post(f"/api/appointments/{appt_id}/cancel/")
        self.assertEqual(ok_cancel.status_code, 200)
        self.assertEqual(ok_cancel.data["status"], "CANCELLED")

    def test_walkin_token_generation_uniqueness_and_wait_calculation(self):
        self._auth(self.visitor1)
        t1 = self.client.post(f"/api/queues/{self.queue.id}/generate-token/", {"notes": "Walk-in"}, format="json")
        self.assertEqual(t1.status_code, 201)
        self.assertEqual(t1.data["token_number"], "GEN-001")
        self.assertEqual(t1.data["position"], 1)
        self.assertEqual(t1.data["estimated_wait_minutes"], 0)

        # Duplicate active token prevented
        dup = self.client.post(f"/api/queues/{self.queue.id}/generate-token/", format="json")
        self.assertEqual(dup.status_code, 400)

        # Second visitor gets GEN-002 at position 2 with 15 min wait
        self._auth(self.visitor2)
        t2 = self.client.post(f"/api/queues/{self.queue.id}/generate-token/", format="json")
        self.assertEqual(t2.status_code, 201)
        self.assertEqual(t2.data["token_number"], "GEN-002")
        self.assertEqual(t2.data["position"], 2)
        self.assertEqual(t2.data["estimated_wait_minutes"], 15)

        # Visitor cannot call next token
        self.assertEqual(self.client.post(f"/api/queues/{self.queue.id}/call-next/").status_code, 403)

    def test_staff_queue_workflow_call_start_complete_and_pause(self):
        self._auth(self.visitor1)
        t1 = self.client.post(f"/api/queues/{self.queue.id}/generate-token/", format="json")
        self._auth(self.visitor2)
        t2 = self.client.post(f"/api/queues/{self.queue.id}/generate-token/", format="json")
        self.assertEqual(t1.status_code, 201)
        self.assertEqual(t2.status_code, 201)

        self._auth(self.staff)
        # Pause prevents calling next
        self.assertEqual(self.client.post(f"/api/queues/{self.queue.id}/pause/", {"reason": "Break"}, format="json").status_code, 200)
        self.assertEqual(self.client.post(f"/api/queues/{self.queue.id}/call-next/").status_code, 400)

        # Resume and call next
        self.assertEqual(self.client.post(f"/api/queues/{self.queue.id}/resume/").status_code, 200)
        called = self.client.post(f"/api/queues/{self.queue.id}/call-next/")
        self.assertEqual(called.status_code, 200)
        self.assertEqual(called.data["token_number"], "GEN-001")
        self.assertEqual(called.data["status"], "CALLED")

        # Duplicate call-next while GEN-001 is CALLED must be blocked
        self.assertEqual(self.client.post(f"/api/queues/{self.queue.id}/call-next/").status_code, 400)

        # Start serving & complete GEN-001
        tok1_id = called.data["id"]
        started = self.client.post(f"/api/tokens/{tok1_id}/start/")
        self.assertEqual(started.status_code, 200)
        self.assertEqual(started.data["status"], "SERVING")

        completed = self.client.post(f"/api/tokens/{tok1_id}/complete/")
        self.assertEqual(completed.status_code, 200)
        self.assertEqual(completed.data["status"], "COMPLETED")

        # Now visitor2 should have been notified that turn is approaching
        self.assertTrue(
            Notification.objects.filter(
                user=self.visitor2, notification_type=Notification.Type.TURN_APPROACHING
            ).exists()
        )
        # Admin analytics accessible only by admin
        self.assertEqual(self.client.get("/api/analytics/").status_code, 403)
        self._auth(self.admin)
        analytics = self.client.get("/api/analytics/")
        self.assertEqual(analytics.status_code, 200)
        self.assertEqual(analytics.data["summary"]["completed_today"], 1)
