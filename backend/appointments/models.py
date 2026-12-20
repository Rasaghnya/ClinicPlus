import secrets
from django.conf import settings
from django.db import models
from django.db.models import Q
from services.models import Service


def generate_appointment_code():
    return f"APT-{secrets.token_hex(3).upper()}"


class Appointment(models.Model):
    class Status(models.TextChoices):
        CONFIRMED = "CONFIRMED", "Confirmed"
        CHECKED_IN = "CHECKED_IN", "Checked In"
        COMPLETED = "COMPLETED", "Completed"
        CANCELLED = "CANCELLED", "Cancelled"
        NO_SHOW = "NO_SHOW", "No Show"

    appointment_code = models.CharField(
        max_length=24,
        unique=True,
        db_index=True,
        default=generate_appointment_code,
    )
    visitor = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="appointments",
    )
    service = models.ForeignKey(
        Service,
        on_delete=models.PROTECT,
        related_name="appointments",
    )
    appointment_date = models.DateField(db_index=True)
    start_time = models.TimeField()
    end_time = models.TimeField()
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.CONFIRMED,
        db_index=True,
    )
    notes = models.TextField(blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    cancelled_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["appointment_date", "start_time"]
        indexes = [
            models.Index(fields=["service", "appointment_date", "start_time", "status"]),
            models.Index(fields=["visitor", "status", "appointment_date"]),
        ]
        constraints = [
            models.UniqueConstraint(
                fields=["visitor", "service", "appointment_date", "start_time"],
                condition=Q(status__in=["CONFIRMED", "CHECKED_IN"]),
                name="unique_active_visitor_appointment_slot",
            )
        ]

    def __str__(self):
        return f"{self.appointment_code} ({self.service.code} · {self.appointment_date} {self.start_time})"

    def save(self, *args, **kwargs):
        if not self.appointment_code:
            for _ in range(10):
                candidate = f"APT-{self.appointment_date.strftime('%Y%m%d')}-{secrets.token_hex(3).upper()}"
                if not Appointment.objects.filter(appointment_code=candidate).exists():
                    self.appointment_code = candidate
                    break
        super().save(*args, **kwargs)
