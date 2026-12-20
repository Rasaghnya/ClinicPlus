from django.db import transaction
from django.db.models import Q
from django.utils import timezone
from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.permissions import IsVisitorOwnerOrStaff
from notifications.models import Notification
from notifications.services import create_notification
from queue_management.models import Queue
from queue_management.serializers import QueueTokenSerializer
from queue_management.services import generate_token_atomic
from .models import Appointment
from .serializers import AppointmentCreateSerializer, AppointmentSerializer


class AppointmentListCreateView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        qs = Appointment.objects.select_related("service", "visitor", "queue_token")
        scope = request.query_params.get("scope", "")

        if not (request.user.is_staff_role and scope == "all"):
            qs = qs.filter(visitor=request.user)

        status_filter = request.query_params.get("status", "").strip().upper()
        if status_filter in dict(Appointment.Status.choices):
            qs = qs.filter(status=status_filter)

        service_id = request.query_params.get("service_id", "").strip()
        if service_id.isdigit():
            qs = qs.filter(service_id=int(service_id))

        target_date = request.query_params.get("date", "").strip()
        if target_date:
            qs = qs.filter(appointment_date=target_date)

        search = request.query_params.get("search", "").strip()
        if search:
            qs = qs.filter(
                Q(appointment_code__icontains=search)
                | Q(visitor__full_name__icontains=search)
                | Q(visitor__email__icontains=search)
                | Q(service__name__icontains=search)
            )

        return Response(AppointmentSerializer(qs, many=True).data)

    def post(self, request):
        serializer = AppointmentCreateSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        appointment = serializer.save()
        appointment = Appointment.objects.select_related("service", "visitor", "queue_token").get(pk=appointment.pk)
        return Response(AppointmentSerializer(appointment).data, status=status.HTTP_201_CREATED)


class AppointmentDetailView(APIView):
    permission_classes = [permissions.IsAuthenticated, IsVisitorOwnerOrStaff]

    def get(self, request, pk):
        appointment = Appointment.objects.select_related("service", "visitor", "queue_token").filter(pk=pk).first()
        if not appointment:
            return Response({"detail": "Appointment not found."}, status=status.HTTP_404_NOT_FOUND)
        self.check_object_permissions(request, appointment)
        return Response(AppointmentSerializer(appointment).data)


class AppointmentCancelView(APIView):
    permission_classes = [permissions.IsAuthenticated, IsVisitorOwnerOrStaff]

    @transaction.atomic
    def post(self, request, pk):
        appointment = (
            Appointment.objects.select_for_update()
            .select_related("service", "visitor")
            .filter(pk=pk)
            .first()
        )
        if not appointment:
            return Response({"detail": "Appointment not found."}, status=status.HTTP_404_NOT_FOUND)

        self.check_object_permissions(request, appointment)

        if appointment.status != Appointment.Status.CONFIRMED:
            return Response(
                {"detail": f"Appointments with status '{appointment.status}' cannot be cancelled."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        appointment.status = Appointment.Status.CANCELLED
        appointment.cancelled_at = timezone.now()
        appointment.save(update_fields=["status", "cancelled_at", "updated_at"])

        create_notification(
            user=appointment.visitor,
            notification_type=Notification.Type.APPOINTMENT_CANCELLED,
            title=f"Appointment cancelled ({appointment.appointment_code})",
            message=(
                f"Your appointment for {appointment.service.name} on "
                f"{appointment.appointment_date.isoformat()} at {appointment.start_time:%H:%M} was cancelled."
            ),
            related_appointment_id=appointment.id,
        )
        return Response(AppointmentSerializer(appointment).data)


class AppointmentCheckInView(APIView):
    """Convert today's confirmed appointment into a live queue token."""

    permission_classes = [permissions.IsAuthenticated, IsVisitorOwnerOrStaff]

    def post(self, request, pk):
        appointment = Appointment.objects.select_related("service", "visitor").filter(pk=pk).first()
        if not appointment:
            return Response({"detail": "Appointment not found."}, status=status.HTTP_404_NOT_FOUND)

        self.check_object_permissions(request, appointment)

        if appointment.status != Appointment.Status.CONFIRMED:
            return Response(
                {"detail": "Only confirmed appointments can be checked in."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if appointment.appointment_date != timezone.localdate():
            return Response(
                {"detail": "Appointments can only be checked in on the scheduled date."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        queue, _ = Queue.objects.get_or_create(service=appointment.service)
        token = generate_token_atomic(
            queue=queue,
            visitor=appointment.visitor,
            appointment=appointment,
            notes=f"Appointment {appointment.appointment_code} ({appointment.start_time:%H:%M})",
            priority=1,  # Scheduled appointments receive priority ahead of walk-ins
            actor=request.user,
        )
        appointment.status = Appointment.Status.CHECKED_IN
        appointment.save(update_fields=["status", "updated_at"])

        return Response(
            {
                "appointment": AppointmentSerializer(appointment).data,
                "token": QueueTokenSerializer(token).data,
            },
            status=status.HTTP_201_CREATED,
        )
