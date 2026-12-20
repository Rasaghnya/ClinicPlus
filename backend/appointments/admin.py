from django.contrib import admin
from .models import Appointment


@admin.register(Appointment)
class AppointmentAdmin(admin.ModelAdmin):
    list_display = (
        "appointment_code",
        "visitor",
        "service",
        "appointment_date",
        "start_time",
        "end_time",
        "status",
    )
    list_filter = ("status", "appointment_date", "service")
    search_fields = ("appointment_code", "visitor__email", "visitor__full_name", "service__name")
