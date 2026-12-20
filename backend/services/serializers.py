from datetime import time
from django.db import transaction
from rest_framework import serializers
from .models import Service, ServiceOperatingHour


class ServiceOperatingHourSerializer(serializers.ModelSerializer):
    day_name = serializers.CharField(source="get_day_of_week_display", read_only=True)

    class Meta:
        model = ServiceOperatingHour
        fields = ("id", "day_of_week", "day_name", "open_time", "close_time", "is_closed")

    def validate(self, attrs):
        is_closed = attrs.get("is_closed", False)
        open_time = attrs.get("open_time")
        close_time = attrs.get("close_time")
        if not is_closed and open_time and close_time and open_time >= close_time:
            raise serializers.ValidationError("Closing time must be later than opening time.")
        return attrs


class ServiceSerializer(serializers.ModelSerializer):
    operating_hours = ServiceOperatingHourSerializer(many=True, required=False)
    queue_id = serializers.SerializerMethodField()
    queue_is_paused = serializers.SerializerMethodField()
    waiting_count = serializers.SerializerMethodField()
    estimated_wait_minutes = serializers.SerializerMethodField()
    current_serving_token = serializers.SerializerMethodField()

    class Meta:
        model = Service
        fields = (
            "id",
            "name",
            "code",
            "category",
            "description",
            "location_desk",
            "avg_duration_minutes",
            "slot_duration_minutes",
            "max_appointments_per_slot",
            "is_active",
            "image_key",
            "operating_hours",
            "queue_id",
            "queue_is_paused",
            "waiting_count",
            "estimated_wait_minutes",
            "current_serving_token",
            "created_at",
            "updated_at",
        )
        read_only_fields = ("id", "created_at", "updated_at")

    def get_queue_id(self, obj):
        queue = getattr(obj, "queue", None)
        return queue.id if queue else None

    def get_queue_is_paused(self, obj):
        queue = getattr(obj, "queue", None)
        return bool(queue.is_paused) if queue else False

    def get_waiting_count(self, obj):
        return getattr(obj, "_waiting_count", 0)

    def get_estimated_wait_minutes(self, obj):
        waiting = getattr(obj, "_waiting_count", 0)
        has_serving = getattr(obj, "_has_serving", False)
        multiplier = waiting + (1 if has_serving else 0)
        return multiplier * obj.avg_duration_minutes

    def get_current_serving_token(self, obj):
        queue = getattr(obj, "queue", None)
        if queue and queue.current_token and queue.current_token.status in ("CALLED", "SERVING"):
            return queue.current_token.token_number
        return None

    def validate_code(self, value):
        cleaned = value.strip().upper()
        if not cleaned.isalnum():
            raise serializers.ValidationError("Service code must contain only letters and numbers.")
        return cleaned

    @transaction.atomic
    def create(self, validated_data):
        hours_data = validated_data.pop("operating_hours", None)
        service = Service.objects.create(**validated_data)

        from queue_management.models import Queue
        Queue.objects.get_or_create(service=service)

        if hours_data:
            for hour in hours_data:
                ServiceOperatingHour.objects.update_or_create(
                    service=service,
                    day_of_week=hour["day_of_week"],
                    defaults={
                        "open_time": hour.get("open_time", time(9, 0)),
                        "close_time": hour.get("close_time", time(17, 0)),
                        "is_closed": hour.get("is_closed", False),
                    },
                )
        else:
            for day in range(7):
                ServiceOperatingHour.objects.create(
                    service=service,
                    day_of_week=day,
                    open_time=time(9, 0),
                    close_time=time(17, 0),
                    is_closed=(day == 6),  # Closed Sundays by default
                )
        return service

    @transaction.atomic
    def update(self, instance, validated_data):
        hours_data = validated_data.pop("operating_hours", None)
        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        instance.save()

        from queue_management.models import Queue
        Queue.objects.get_or_create(service=instance)

        if hours_data is not None:
            for hour in hours_data:
                ServiceOperatingHour.objects.update_or_create(
                    service=instance,
                    day_of_week=hour["day_of_week"],
                    defaults={
                        "open_time": hour.get("open_time", time(9, 0)),
                        "close_time": hour.get("close_time", time(17, 0)),
                        "is_closed": hour.get("is_closed", False),
                    },
                )
        return instance
