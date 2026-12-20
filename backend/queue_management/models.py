from django.conf import settings
from django.db import models
from django.db.models import Q
from django.utils import timezone
from services.models import Service
from appointments.models import Appointment


class Queue(models.Model):
    service = models.OneToOneField(
        Service,
        on_delete=models.CASCADE,
        related_name="queue",
    )
    is_paused = models.BooleanField(default=False, db_index=True)
    paused_at = models.DateTimeField(null=True, blank=True)
    pause_reason = models.CharField(max_length=255, blank=True, default="")
    current_token = models.ForeignKey(
        "QueueToken",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="active_in_queue",
    )
    next_sequence_date = models.DateField(default=timezone.localdate)
    next_sequence_number = models.PositiveIntegerField(default=1)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["service__name"]

    def __str__(self):
        state = "PAUSED" if self.is_paused else "OPEN"
        return f"Queue: {self.service.name} ({state})"


class QueueToken(models.Model):
    class Status(models.TextChoices):
        WAITING = "WAITING", "Waiting"
        CALLED = "CALLED", "Called"
        SERVING = "SERVING", "Serving"
        SKIPPED = "SKIPPED", "Skipped"
        COMPLETED = "COMPLETED", "Completed"
        CANCELLED = "CANCELLED", "Cancelled"

    ACTIVE_STATUSES = [Status.WAITING, Status.CALLED, Status.SERVING]

    token_number = models.CharField(max_length=24, db_index=True)
    sequence_number = models.PositiveIntegerField()
    queue_date = models.DateField(default=timezone.localdate, db_index=True)
    queue = models.ForeignKey(
        Queue,
        on_delete=models.CASCADE,
        related_name="tokens",
    )
    service = models.ForeignKey(
        Service,
        on_delete=models.PROTECT,
        related_name="tokens",
    )
    visitor = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="queue_tokens",
    )
    appointment = models.OneToOneField(
        Appointment,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="queue_token",
    )
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.WAITING,
        db_index=True,
    )
    priority = models.IntegerField(
        default=0,
        help_text="Higher priority values are called earlier within waiting tokens.",
    )
    notes = models.TextField(blank=True, default="")
    handled_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="handled_tokens",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    called_at = models.DateTimeField(null=True, blank=True)
    serving_started_at = models.DateTimeField(null=True, blank=True)
    completed_at = models.DateTimeField(null=True, blank=True)
    skipped_at = models.DateTimeField(null=True, blank=True)
    cancelled_at = models.DateTimeField(null=True, blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["queue_date", "-priority", "sequence_number"]
        indexes = [
            models.Index(fields=["queue", "queue_date", "status", "sequence_number"]),
            models.Index(fields=["visitor", "status", "queue_date"]),
            models.Index(fields=["service", "queue_date", "status"]),
        ]
        constraints = [
            models.UniqueConstraint(
                fields=["service", "queue_date", "sequence_number"],
                name="unique_service_date_sequence",
            ),
            models.UniqueConstraint(
                fields=["visitor", "service"],
                condition=Q(status__in=["WAITING", "CALLED", "SERVING"]),
                name="unique_active_token_per_visitor_service",
            ),
        ]

    def __str__(self):
        return f"{self.token_number} ({self.status})"


class QueueActivityLog(models.Model):
    queue = models.ForeignKey(
        Queue,
        on_delete=models.CASCADE,
        related_name="activity_logs",
    )
    token = models.ForeignKey(
        QueueToken,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="activity_logs",
    )
    actor = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="queue_actions",
    )
    action = models.CharField(max_length=40, db_index=True)
    details = models.CharField(max_length=255, blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.action} on {self.queue.service.code} at {self.created_at:%Y-%m-%d %H:%M}"
