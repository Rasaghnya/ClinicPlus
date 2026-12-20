from datetime import date, datetime, timedelta
from django.db import transaction
from django.utils import timezone
from rest_framework import serializers

from notifications.models import Notification
from notifications.services import create_notification
from services.models import Service, ServiceOperatingHour
from .models import Appointment


class AppointmentSerializer(serializers.ModelSerializer):
    service_name = serializers.CharField(source="service.name", read_only=True)
    service_code = serializers.CharField(source="service.code", read_only=True)
    location_desk = serializers.CharField(source="service.location_desk", read_only=True)
    visitor_name = serializers.CharField(source="visitor.full_name", read_only=True)
    visitor_email = serializers.CharField(source="visitor.email", read_only=True)
    visitor_phone = serializers.CharField(source="visitor.phone", read_only=True)
    token_id = serializers.SerializerMethodField()
    token_number = serializers.SerializerMethodField()
    token_status = serializers.SerializerMethodField()

    class Meta:
        model = Appointment
        fields = (
            "id",
            "appointment_code",
            "visitor",
            "visitor_name",
            "visitor_email",
            "visitor_phone",
            "service",
            "service_name",
            "service_code",
            "location_desk",
            "appointment_date",
            "start_time",
            "end_time",
            "status",
            "notes",
            "token_id",
            "token_number",
            "token_status",
            "created_at",
            "updated_at",
            "cancelled_at",
        )
        read_only_fields = fields

    def get_token_id(self, obj):
        token = getattr(obj, "queue_token", None)
        return token.id if token else None

    def get_token_number(self, obj):
        token = getattr(obj, "queue_token", None)
        return token.token_number if token else None

    def get_token_status(self, obj):
        token = getattr(obj, "queue_token", None)
        return token.status if token else None


class AppointmentCreateSerializer(serializers.Serializer):
    service_id = serializers.IntegerField()
    appointment_date = serializers.DateField()
    start_time = serializers.TimeField(format="%H:%M", input_formats=["%H:%M", "%H:%M:%S"])
    notes = serializers.CharField(required=False, allow_blank=True, max_length=500, default="")

    def validate(self, attrs):
        service = Service.objects.filter(pk=attrs["service_id"]).first()
        if not service or not service.is_active:
            raise serializers.ValidationError({"service_id": "Selected service is unavailable."})

        target_date = attrs["appointment_date"]
        start_t = attrs["start_time"]
        today = timezone.localdate()

        if target_date < today:
            raise serializers.ValidationError({"appointment_date": "Appointments cannot be booked in the past."})

        if target_date > today + timedelta(days=90):
            raise serializers.ValidationError({"appointment_date": "Appointments can only be booked up to 90 days ahead."})

        hour = ServiceOperatingHour.objects.filter(
            service=service, day_of_week=target_date.weekday()
        ).first()
        if not hour or hour.is_closed:
            raise serializers.ValidationError({"appointment_date": "This service is closed on the selected day."})

        slot_minutes = service.slot_duration_minutes
        start_dt = datetime.combine(target_date, start_t)
        end_dt = start_dt + timedelta(minutes=slot_minutes)
        open_dt = datetime.combine(target_date, hour.open_time)
        close_dt = datetime.combine(target_date, hour.close_time)

        if start_dt < open_dt or end_dt > close_dt:
            raise serializers.ValidationError(
                {"start_time": f"Selected time must be within operating hours ({hour.open_time:%H:%M} - {hour.close_time:%H:%M})."}
            )

        offset_minutes = int((start_dt - open_dt).total_seconds() // 60)
        if offset_minutes % slot_minutes != 0:
            raise serializers.ValidationError({"start_time": "Selected time does not align with a valid appointment slot."})

        now_local = timezone.localtime().replace(tzinfo=None)
        if target_date == now_local.date() and start_dt <= now_local:
            raise serializers.ValidationError({"start_time": "That time slot has already passed."})

        attrs["service"] = service
        attrs["end_time"] = end_dt.time()
        return attrs

    def create(self, validated_data):
        visitor = self.context["request"].user
        service = validated_data["service"]
        target_date = validated_data["appointment_date"]
        start_t = validated_data["start_time"]
        end_t = validated_data["end_time"]
        notes = validated_data.get("notes", "").strip()

        with transaction.atomic():
            # Lock the service row to prevent capacity race conditions.
            locked_service = Service.objects.select_for_update().get(pk=service.pk)

            duplicate = Appointment.objects.filter(
                visitor=visitor,
                service=locked_service,
                appointment_date=target_date,
                start_time=start_t,
                status__in=[Appointment.Status.CONFIRMED, Appointment.Status.CHECKED_IN],
            ).exists()
            if duplicate:
                raise serializers.ValidationError(
                    {"detail": "You already have an appointment booked for this service and time slot."}
                )

            booked_count = Appointment.objects.filter(
                service=locked_service,
                appointment_date=target_date,
                start_time=start_t,
                status__in=[Appointment.Status.CONFIRMED, Appointment.Status.CHECKED_IN],
            ).count()
            if booked_count >= locked_service.max_appointments_per_slot:
                raise serializers.ValidationError(
                    {"detail": "This time slot is now full. Please select another slot."}
                )

            appointment = Appointment.objects.create(
                visitor=visitor,
                service=locked_service,
                appointment_date=target_date,
                start_time=start_t,
                end_time=end_t,
                notes=notes,
                status=Appointment.Status.CONFIRMED,
            )

            create_notification(
                user=visitor,
                notification_type=Notification.Type.APPOINTMENT_CONFIRMED,
                title=f"Appointment confirmed ({appointment.appointment_code})",
                message=(
                    f"{locked_service.name} on {target_date.isoformat()} from "
                    f"{start_t.strftime('%H:%M')} to {end_t.strftime('%H:%M')}."
                ),
                related_appointment_id=appointment.id,
            )
            return appointment
