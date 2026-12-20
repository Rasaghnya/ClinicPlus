from django.conf import settings
from django.db import models


class Notification(models.Model):
    class Type(models.TextChoices):
        APPOINTMENT_CONFIRMED = "APPOINTMENT_CONFIRMED", "Appointment Confirmed"
        APPOINTMENT_CANCELLED = "APPOINTMENT_CANCELLED", "Appointment Cancelled"
        TOKEN_GENERATED = "TOKEN_GENERATED", "Token Generated"
        TURN_APPROACHING = "TURN_APPROACHING", "Turn Approaching"
        TOKEN_CALLED = "TOKEN_CALLED", "Token Called"
        TOKEN_SKIPPED = "TOKEN_SKIPPED", "Token Skipped"
        TOKEN_COMPLETED = "TOKEN_COMPLETED", "Token Completed"
        TOKEN_CANCELLED = "TOKEN_CANCELLED", "Token Cancelled"
        QUEUE_PAUSED = "QUEUE_PAUSED", "Queue Paused"
        QUEUE_RESUMED = "QUEUE_RESUMED", "Queue Resumed"

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="notifications",
    )
    notification_type = models.CharField(
        max_length=32,
        choices=Type.choices,
        db_index=True,
    )
    title = models.CharField(max_length=140)
    message = models.TextField()
    is_read = models.BooleanField(default=False, db_index=True)
    read_at = models.DateTimeField(null=True, blank=True)
    related_token_id = models.IntegerField(null=True, blank=True)
    related_appointment_id = models.IntegerField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["user", "is_read", "-created_at"]),
        ]

    def __str__(self):
        return f"{self.title} -> {self.user.email}"
