from rest_framework import serializers
from .models import Queue, QueueActivityLog, QueueToken
from .services import compute_position_and_wait


class QueueTokenSerializer(serializers.ModelSerializer):
    service_name = serializers.CharField(source="service.name", read_only=True)
    service_code = serializers.CharField(source="service.code", read_only=True)
    location_desk = serializers.CharField(source="service.location_desk", read_only=True)
    avg_duration_minutes = serializers.IntegerField(source="service.avg_duration_minutes", read_only=True)
    visitor_name = serializers.CharField(source="visitor.full_name", read_only=True)
    visitor_email = serializers.CharField(source="visitor.email", read_only=True)
    visitor_phone = serializers.CharField(source="visitor.phone", read_only=True)
    handled_by_name = serializers.SerializerMethodField()
    appointment_code = serializers.SerializerMethodField()
    queue_is_paused = serializers.BooleanField(source="queue.is_paused", read_only=True)
    queue_pause_reason = serializers.CharField(source="queue.pause_reason", read_only=True)
    position = serializers.SerializerMethodField()
    people_ahead = serializers.SerializerMethodField()
    estimated_wait_minutes = serializers.SerializerMethodField()

    class Meta:
        model = QueueToken
        fields = (
            "id",
            "token_number",
            "sequence_number",
            "queue_date",
            "queue",
            "service",
            "service_name",
            "service_code",
            "location_desk",
            "avg_duration_minutes",
            "visitor",
            "visitor_name",
            "visitor_email",
            "visitor_phone",
            "appointment",
            "appointment_code",
            "status",
            "priority",
            "notes",
            "handled_by",
            "handled_by_name",
            "queue_is_paused",
            "queue_pause_reason",
            "position",
            "people_ahead",
            "estimated_wait_minutes",
            "created_at",
            "called_at",
            "serving_started_at",
            "completed_at",
            "skipped_at",
            "cancelled_at",
        )
        read_only_fields = fields

    def _get_metrics(self, obj):
        cache = self.context.setdefault("_metrics_cache", {})
        if obj.id not in cache:
            cache[obj.id] = compute_position_and_wait(obj)
        return cache[obj.id]

    def get_position(self, obj):
        return self._get_metrics(obj)[0]

    def get_estimated_wait_minutes(self, obj):
        return self._get_metrics(obj)[1]

    def get_people_ahead(self, obj):
        return self._get_metrics(obj)[2]

    def get_handled_by_name(self, obj):
        return obj.handled_by.full_name if obj.handled_by else None

    def get_appointment_code(self, obj):
        return obj.appointment.appointment_code if obj.appointment else None


class QueueSummarySerializer(serializers.ModelSerializer):
    service_id = serializers.IntegerField(source="service.id", read_only=True)
    service_name = serializers.CharField(source="service.name", read_only=True)
    service_code = serializers.CharField(source="service.code", read_only=True)
    category = serializers.CharField(source="service.category", read_only=True)
    location_desk = serializers.CharField(source="service.location_desk", read_only=True)
    avg_duration_minutes = serializers.IntegerField(source="service.avg_duration_minutes", read_only=True)
    is_service_active = serializers.BooleanField(source="service.is_active", read_only=True)
    current_token_number = serializers.SerializerMethodField()
    current_token_status = serializers.SerializerMethodField()
    current_token_id = serializers.SerializerMethodField()
    next_token_number = serializers.SerializerMethodField()
    waiting_count = serializers.IntegerField(read_only=True)
    completed_count = serializers.IntegerField(read_only=True)
    skipped_count = serializers.IntegerField(read_only=True)
    estimated_wait_minutes = serializers.SerializerMethodField()

    class Meta:
        model = Queue
        fields = (
            "id",
            "service_id",
            "service_name",
            "service_code",
            "category",
            "location_desk",
            "avg_duration_minutes",
            "is_service_active",
            "is_paused",
            "paused_at",
            "pause_reason",
            "current_token_id",
            "current_token_number",
            "current_token_status",
            "next_token_number",
            "waiting_count",
            "completed_count",
            "skipped_count",
            "estimated_wait_minutes",
            "updated_at",
        )

    def get_current_token_id(self, obj):
        if obj.current_token and obj.current_token.status in ("CALLED", "SERVING"):
            return obj.current_token.id
        return None

    def get_current_token_number(self, obj):
        if obj.current_token and obj.current_token.status in ("CALLED", "SERVING"):
            return obj.current_token.token_number
        return None

    def get_current_token_status(self, obj):
        if obj.current_token and obj.current_token.status in ("CALLED", "SERVING"):
            return obj.current_token.status
        return None

    def get_next_token_number(self, obj):
        next_tok = getattr(obj, "_next_token_obj", None)
        return next_tok.token_number if next_tok else None

    def get_estimated_wait_minutes(self, obj):
        waiting = getattr(obj, "waiting_count", 0) or 0
        has_active = 1 if (obj.current_token and obj.current_token.status in ("CALLED", "SERVING")) else 0
        return (waiting + has_active) * obj.service.avg_duration_minutes


class QueueActivityLogSerializer(serializers.ModelSerializer):
    service_name = serializers.CharField(source="queue.service.name", read_only=True)
    service_code = serializers.CharField(source="queue.service.code", read_only=True)
    token_number = serializers.SerializerMethodField()
    actor_name = serializers.SerializerMethodField()

    class Meta:
        model = QueueActivityLog
        fields = (
            "id",
            "action",
            "details",
            "service_name",
            "service_code",
            "token_number",
            "actor_name",
            "created_at",
        )

    def get_token_number(self, obj):
        return obj.token.token_number if obj.token else None

    def get_actor_name(self, obj):
        return obj.actor.full_name if obj.actor else "System"
