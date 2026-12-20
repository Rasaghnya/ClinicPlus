from django.db import IntegrityError, transaction
from django.db.models import Q
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from notifications.models import Notification
from notifications.services import create_notification
from .models import Queue, QueueActivityLog, QueueToken


ALLOWED_TRANSITIONS = {
    QueueToken.Status.WAITING: {QueueToken.Status.CALLED, QueueToken.Status.SKIPPED, QueueToken.Status.CANCELLED},
    QueueToken.Status.CALLED: {QueueToken.Status.SERVING, QueueToken.Status.SKIPPED, QueueToken.Status.COMPLETED, QueueToken.Status.CANCELLED},
    QueueToken.Status.SERVING: {QueueToken.Status.COMPLETED, QueueToken.Status.SKIPPED},
    QueueToken.Status.SKIPPED: {QueueToken.Status.WAITING, QueueToken.Status.CALLED, QueueToken.Status.CANCELLED},
    QueueToken.Status.COMPLETED: set(),
    QueueToken.Status.CANCELLED: set(),
}


def compute_position_and_wait(token):
    """
    Calculate dynamic queue position and estimated wait minutes for a token.
    Position 1 means next in line behind any currently called/serving token.
    """
    if token.status in (QueueToken.Status.CALLED, QueueToken.Status.SERVING):
        return 0, 0, 0

    if token.status != QueueToken.Status.WAITING:
        return None, None, 0

    ahead_waiting = QueueToken.objects.filter(
        queue=token.queue,
        queue_date=token.queue_date,
        status=QueueToken.Status.WAITING,
    ).filter(
        Q(priority__gt=token.priority)
        | Q(priority=token.priority, sequence_number__lt=token.sequence_number)
    ).count()

    has_active_serving = QueueToken.objects.filter(
        queue=token.queue,
        queue_date=token.queue_date,
        status__in=[QueueToken.Status.CALLED, QueueToken.Status.SERVING],
    ).exists()

    position = ahead_waiting + 1
    people_ahead = ahead_waiting + (1 if has_active_serving else 0)
    est_minutes = people_ahead * token.service.avg_duration_minutes
    return position, est_minutes, people_ahead


def notify_approaching_visitors(queue, queue_date):
    """Notify the next two waiting visitors when their turn is approaching."""
    waiting = list(
        QueueToken.objects.filter(
            queue=queue,
            queue_date=queue_date,
            status=QueueToken.Status.WAITING,
        )
        .select_related("visitor", "service")
        .order_by("-priority", "sequence_number")[:2]
    )
    for idx, tok in enumerate(waiting, start=1):
        already_sent = Notification.objects.filter(
            user=tok.visitor,
            notification_type=Notification.Type.TURN_APPROACHING,
            related_token_id=tok.id,
        ).exists()
        if not already_sent:
            place = "next in line" if idx == 1 else f"#{idx} in line"
            create_notification(
                user=tok.visitor,
                notification_type=Notification.Type.TURN_APPROACHING,
                title=f"Your turn is approaching ({tok.token_number})",
                message=(
                    f"Token {tok.token_number} for {tok.service.name} is now {place}. "
                    f"Please be ready near {tok.service.location_desk or 'the service counter'}."
                ),
                related_token_id=tok.id,
            )


def generate_token_atomic(*, queue, visitor, appointment=None, notes="", priority=0, actor=None):
    """
    Safely generate a unique daily sequential token inside a DB transaction.
    Prevents duplicate active tokens for the same visitor and service.
    """
    today = timezone.localdate()

    with transaction.atomic():
        locked_queue = Queue.objects.select_for_update().select_related("service").get(pk=queue.pk)
        service = locked_queue.service

        if not service.is_active:
            raise ValidationError("This service is currently inactive and cannot issue tokens.")

        existing_active = QueueToken.objects.filter(
            visitor=visitor,
            service=service,
            status__in=QueueToken.ACTIVE_STATUSES,
        ).first()
        if existing_active:
            raise ValidationError(
                f"You already have an active token ({existing_active.token_number}) for {service.name}."
            )

        if locked_queue.next_sequence_date != today:
            last_seq = (
                QueueToken.objects.filter(service=service, queue_date=today)
                .order_by("-sequence_number")
                .values_list("sequence_number", flat=True)
                .first()
                or 0
            )
            seq = last_seq + 1
            locked_queue.next_sequence_date = today
        else:
            last_seq = (
                QueueToken.objects.filter(service=service, queue_date=today)
                .order_by("-sequence_number")
                .values_list("sequence_number", flat=True)
                .first()
                or 0
            )
            seq = max(locked_queue.next_sequence_number, last_seq + 1)

        token_number = f"{service.code}-{seq:03d}"

        try:
            token = QueueToken.objects.create(
                token_number=token_number,
                sequence_number=seq,
                queue_date=today,
                queue=locked_queue,
                service=service,
                visitor=visitor,
                appointment=appointment,
                status=QueueToken.Status.WAITING,
                priority=priority,
                notes=notes.strip(),
            )
        except IntegrityError as exc:
            raise ValidationError("Could not generate a unique token due to a concurrent request. Please try again.") from exc

        locked_queue.next_sequence_number = seq + 1
        locked_queue.save(update_fields=["next_sequence_date", "next_sequence_number", "updated_at"])

        position, est_wait, _ = compute_position_and_wait(token)
        QueueActivityLog.objects.create(
            queue=locked_queue,
            token=token,
            actor=actor or visitor,
            action="TOKEN_GENERATED",
            details=f"Generated {token.token_number} (pos #{position})",
        )
        create_notification(
            user=visitor,
            notification_type=Notification.Type.TOKEN_GENERATED,
            title=f"Token {token.token_number} issued",
            message=(
                f"Your token for {service.name} is active at position #{position}. "
                f"Estimated waiting time: approximately {est_wait} min."
            ),
            related_token_id=token.id,
        )
        return token


def call_next_atomic(*, queue, staff_user):
    """
    Atomically call the next WAITING token in a queue.
    Prevents calling when queue is paused or when another token is currently SERVING/CALLED.
    """
    today = timezone.localdate()

    with transaction.atomic():
        locked_queue = Queue.objects.select_for_update().select_related("service").get(pk=queue.pk)
        if locked_queue.is_paused:
            raise ValidationError("This queue is currently paused. Resume the queue before calling the next token.")

        active_now = QueueToken.objects.filter(
            queue=locked_queue,
            queue_date=today,
            status__in=[QueueToken.Status.CALLED, QueueToken.Status.SERVING],
        ).first()
        if active_now:
            raise ValidationError(
                f"Token {active_now.token_number} is currently {active_now.status.lower()}. "
                "Complete or skip it before calling the next token."
            )

        next_token = (
            QueueToken.objects.select_for_update()
            .filter(
                queue=locked_queue,
                queue_date=today,
                status=QueueToken.Status.WAITING,
            )
            .order_by("-priority", "sequence_number")
            .first()
        )
        if not next_token:
            raise ValidationError("There are no waiting tokens in this queue.")

        now = timezone.now()
        next_token.status = QueueToken.Status.CALLED
        next_token.called_at = now
        next_token.handled_by = staff_user
        next_token.save(update_fields=["status", "called_at", "handled_by", "updated_at"])

        locked_queue.current_token = next_token
        locked_queue.save(update_fields=["current_token", "updated_at"])

        QueueActivityLog.objects.create(
            queue=locked_queue,
            token=next_token,
            actor=staff_user,
            action="TOKEN_CALLED",
            details=f"Called {next_token.token_number}",
        )
        create_notification(
            user=next_token.visitor,
            notification_type=Notification.Type.TOKEN_CALLED,
            title=f"Now calling {next_token.token_number}",
            message=(
                f"Please proceed to {locked_queue.service.location_desk or 'the service desk'} "
                f"for {locked_queue.service.name}."
            ),
            related_token_id=next_token.id,
        )
        notify_approaching_visitors(locked_queue, today)
        return next_token


def transition_token_atomic(*, token, target_status, actor, notes=None):
    """Validate and perform a single atomic token status transition."""
    with transaction.atomic():
        locked_token = (
            QueueToken.objects.select_for_update()
            .select_related("queue", "service", "visitor", "appointment")
            .get(pk=token.pk)
        )
        locked_queue = Queue.objects.select_for_update().get(pk=locked_token.queue_id)

        allowed = ALLOWED_TRANSITIONS.get(locked_token.status, set())
        if target_status not in allowed:
            raise ValidationError(
                f"Cannot move token from {locked_token.status} to {target_status}."
            )

        if target_status in (QueueToken.Status.CALLED, QueueToken.Status.SERVING):
            other_active = (
                QueueToken.objects.filter(
                    queue=locked_queue,
                    queue_date=locked_token.queue_date,
                    status__in=[QueueToken.Status.CALLED, QueueToken.Status.SERVING],
                )
                .exclude(pk=locked_token.pk)
                .first()
            )
            if other_active:
                raise ValidationError(
                    f"Token {other_active.token_number} is already {other_active.status.lower()}. "
                    "Complete or skip it first."
                )

        now = timezone.now()
        update_fields = ["status", "updated_at"]
        locked_token.status = target_status

        if target_status == QueueToken.Status.CALLED:
            locked_token.called_at = now
            locked_token.handled_by = actor
            update_fields.extend(["called_at", "handled_by"])
            locked_queue.current_token = locked_token
            locked_queue.save(update_fields=["current_token", "updated_at"])
            create_notification(
                user=locked_token.visitor,
                notification_type=Notification.Type.TOKEN_CALLED,
                title=f"Now calling {locked_token.token_number}",
                message=f"Please proceed to {locked_token.service.location_desk or 'the service desk'}.",
                related_token_id=locked_token.id,
            )

        elif target_status == QueueToken.Status.SERVING:
            locked_token.serving_started_at = now
            locked_token.handled_by = actor
            update_fields.extend(["serving_started_at", "handled_by"])
            locked_queue.current_token = locked_token
            locked_queue.save(update_fields=["current_token", "updated_at"])

        elif target_status == QueueToken.Status.COMPLETED:
            locked_token.completed_at = now
            locked_token.handled_by = actor
            update_fields.extend(["completed_at", "handled_by"])
            if locked_queue.current_token_id == locked_token.id:
                locked_queue.current_token = None
                locked_queue.save(update_fields=["current_token", "updated_at"])
            if locked_token.appointment and locked_token.appointment.status != "COMPLETED":
                locked_token.appointment.status = "COMPLETED"
                locked_token.appointment.save(update_fields=["status", "updated_at"])
            create_notification(
                user=locked_token.visitor,
                notification_type=Notification.Type.TOKEN_COMPLETED,
                title=f"Service completed ({locked_token.token_number})",
                message=f"Your visit for {locked_token.service.name} has been marked completed.",
                related_token_id=locked_token.id,
            )
            notify_approaching_visitors(locked_queue, locked_token.queue_date)

        elif target_status == QueueToken.Status.SKIPPED:
            locked_token.skipped_at = now
            locked_token.handled_by = actor
            update_fields.extend(["skipped_at", "handled_by"])
            if locked_queue.current_token_id == locked_token.id:
                locked_queue.current_token = None
                locked_queue.save(update_fields=["current_token", "updated_at"])
            create_notification(
                user=locked_token.visitor,
                notification_type=Notification.Type.TOKEN_SKIPPED,
                title=f"Token {locked_token.token_number} skipped",
                message=(
                    f"Your token for {locked_token.service.name} was skipped. "
                    "Please speak with staff at the desk if you have arrived."
                ),
                related_token_id=locked_token.id,
            )
            notify_approaching_visitors(locked_queue, locked_token.queue_date)

        elif target_status == QueueToken.Status.CANCELLED:
            locked_token.cancelled_at = now
            update_fields.append("cancelled_at")
            if locked_queue.current_token_id == locked_token.id:
                locked_queue.current_token = None
                locked_queue.save(update_fields=["current_token", "updated_at"])
            create_notification(
                user=locked_token.visitor,
                notification_type=Notification.Type.TOKEN_CANCELLED,
                title=f"Token {locked_token.token_number} cancelled",
                message=f"Your token for {locked_token.service.name} has been cancelled.",
                related_token_id=locked_token.id,
            )

        if notes is not None:
            locked_token.notes = notes.strip()
            update_fields.append("notes")

        locked_token.save(update_fields=update_fields)
        QueueActivityLog.objects.create(
            queue=locked_queue,
            token=locked_token,
            actor=actor,
            action=f"TOKEN_{target_status}",
            details=f"Transitioned {locked_token.token_number} to {target_status}",
        )
        return locked_token
