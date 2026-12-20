from django.contrib import admin
from .models import Queue, QueueActivityLog, QueueToken


@admin.register(Queue)
class QueueAdmin(admin.ModelAdmin):
    list_display = ("service", "is_paused", "current_token", "next_sequence_date", "next_sequence_number", "updated_at")
    list_filter = ("is_paused",)


@admin.register(QueueToken)
class QueueTokenAdmin(admin.ModelAdmin):
    list_display = ("token_number", "service", "visitor", "queue_date", "status", "priority", "handled_by", "created_at")
    list_filter = ("status", "queue_date", "service")
    search_fields = ("token_number", "visitor__email", "visitor__full_name")


@admin.register(QueueActivityLog)
class QueueActivityLogAdmin(admin.ModelAdmin):
    list_display = ("action", "queue", "token", "actor", "created_at")
    list_filter = ("action", "queue")
