from datetime import time
from django.core.management.base import BaseCommand
from services.models import Service, ServiceOperatingHour
from queue_management.models import Queue


INITIAL_SERVICES = [
    {
        "name": "General Consultation",
        "code": "GEN",
        "category": "Healthcare",
        "description": "Primary clinical consultation, follow-ups, referrals, and routine health assessments.",
        "location_desk": "Desk A1 · Ground Floor",
        "avg_duration_minutes": 15,
        "slot_duration_minutes": 30,
        "max_appointments_per_slot": 2,
        "image_key": "clinic",
    },
    {
        "name": "Student Certificate Verification",
        "code": "CER",
        "category": "Academic Office",
        "description": "Official verification of enrollment letters, transcripts, degree certificates, and notarized copies.",
        "location_desk": "Window B2 · Atrium",
        "avg_duration_minutes": 12,
        "slot_duration_minutes": 20,
        "max_appointments_per_slot": 3,
        "image_key": "campus",
    },
    {
        "name": "Fee Payment & Billing",
        "code": "FEE",
        "category": "Finance",
        "description": "Tuition settlements, institutional fee receipts, installment schedules, and refund inquiries.",
        "location_desk": "Counter C1 · East Wing",
        "avg_duration_minutes": 10,
        "slot_duration_minutes": 20,
        "max_appointments_per_slot": 4,
        "image_key": "support",
    },
    {
        "name": "Document Verification",
        "code": "DOC",
        "category": "Compliance",
        "description": "Identity verification, application packet intake, apostille checks, and signed clearance stamps.",
        "location_desk": "Desk B4 · Atrium",
        "avg_duration_minutes": 15,
        "slot_duration_minutes": 30,
        "max_appointments_per_slot": 3,
        "image_key": "campus",
    },
    {
        "name": "Customer Support",
        "code": "SUP",
        "category": "Advisory",
        "description": "Dedicated account assistance, service escalations, access restoration, and general guidance.",
        "location_desk": "Lounge D1 · West Wing",
        "avg_duration_minutes": 18,
        "slot_duration_minutes": 30,
        "max_appointments_per_slot": 2,
        "image_key": "support",
    },
]


class Command(BaseCommand):
    help = "Creates initial service catalog, operating hours, and queues if they do not exist."

    def handle(self, *args, **options):
        created_count = 0
        for item in INITIAL_SERVICES:
            service, created = Service.objects.get_or_create(
                code=item["code"],
                defaults=item,
            )
            Queue.objects.get_or_create(service=service)
            if created:
                created_count += 1
                for day in range(7):
                    ServiceOperatingHour.objects.get_or_create(
                        service=service,
                        day_of_week=day,
                        defaults={
                            "open_time": time(8, 30),
                            "close_time": time(17, 30),
                            "is_closed": day == 6,
                        },
                    )
        self.stdout.write(self.style.SUCCESS(f"Seeded {created_count} new service(s). Total: {Service.objects.count()}"))
