from .models import Notification


def create_notification(
    *,
    user,
    notification_type,
    title,
    message,
    related_token_id=None,
    related_appointment_id=None,
):
    return Notification.objects.create(
        user=user,
        notification_type=notification_type,
        title=title,
        message=message,
        related_token_id=related_token_id,
        related_appointment_id=related_appointment_id,
    )
