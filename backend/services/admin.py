from django.contrib import admin
from .models import Service, ServiceOperatingHour


class ServiceOperatingHourInline(admin.TabularInline):
    model = ServiceOperatingHour
    extra = 0


@admin.register(Service)
class ServiceAdmin(admin.ModelAdmin):
    list_display = (
        "name",
        "code",
        "category",
        "avg_duration_minutes",
        "slot_duration_minutes",
        "max_appointments_per_slot",
        "is_active",
    )
    list_filter = ("is_active", "category")
    search_fields = ("name", "code", "description")
    inlines = [ServiceOperatingHourInline]


@admin.register(ServiceOperatingHour)
class ServiceOperatingHourAdmin(admin.ModelAdmin):
    list_display = ("service", "day_of_week", "open_time", "close_time", "is_closed")
    list_filter = ("day_of_week", "is_closed")
