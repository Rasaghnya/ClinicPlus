from django.core.validators import MinValueValidator, MaxValueValidator
from django.db import models


class Service(models.Model):
    name = models.CharField(max_length=120, unique=True)
    code = models.CharField(max_length=8, unique=True, db_index=True)
    category = models.CharField(max_length=80, default="General", db_index=True)
    description = models.TextField()
    location_desk = models.CharField(max_length=80, blank=True, default="")
    avg_duration_minutes = models.PositiveIntegerField(
        default=15,
        validators=[MinValueValidator(1), MaxValueValidator(240)],
        help_text="Average time required to serve one visitor in minutes.",
    )
    slot_duration_minutes = models.PositiveIntegerField(
        default=30,
        validators=[MinValueValidator(5), MaxValueValidator(240)],
        help_text="Duration of each bookable appointment slot in minutes.",
    )
    max_appointments_per_slot = models.PositiveIntegerField(
        default=2,
        validators=[MinValueValidator(1), MaxValueValidator(50)],
        help_text="Maximum confirmed appointments allowed per slot.",
    )
    is_active = models.BooleanField(default=True, db_index=True)
    image_key = models.CharField(max_length=60, blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["name"]
        indexes = [
            models.Index(fields=["is_active", "category"]),
        ]

    def __str__(self):
        return f"{self.name} ({self.code})"

    def save(self, *args, **kwargs):
        self.code = self.code.strip().upper()
        super().save(*args, **kwargs)


class ServiceOperatingHour(models.Model):
    DAY_CHOICES = [
        (0, "Monday"),
        (1, "Tuesday"),
        (2, "Wednesday"),
        (3, "Thursday"),
        (4, "Friday"),
        (5, "Saturday"),
        (6, "Sunday"),
    ]

    service = models.ForeignKey(
        Service,
        on_delete=models.CASCADE,
        related_name="operating_hours",
    )
    day_of_week = models.IntegerField(choices=DAY_CHOICES)
    open_time = models.TimeField(default="09:00")
    close_time = models.TimeField(default="17:00")
    is_closed = models.BooleanField(default=False)

    class Meta:
        ordering = ["day_of_week"]
        constraints = [
            models.UniqueConstraint(
                fields=["service", "day_of_week"],
                name="unique_service_day_operating_hour",
            )
        ]

    def __str__(self):
        day_name = dict(self.DAY_CHOICES).get(self.day_of_week, str(self.day_of_week))
        if self.is_closed:
            return f"{self.service.code} - {day_name}: Closed"
        return f"{self.service.code} - {day_name}: {self.open_time}-{self.close_time}"
