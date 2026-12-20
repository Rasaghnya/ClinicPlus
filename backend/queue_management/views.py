from datetime import timedelta
from django.db import transaction
from django.db.models import Avg, Count, Q
from django.utils import timezone
from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.models import User
from accounts.permissions import IsAdminRole, IsStaffOrAdminRole, IsVisitorOwnerOrStaff
from appointments.models import Appointment
from notifications.models import Notification
from notifications.services import create_notification
from services.models import Service
from .models import Queue, QueueActivityLog, QueueToken
from .serializers import (
    QueueActivityLogSerializer,
    QueueSummarySerializer,
    QueueTokenSerializer,
)
from .services import (
    call_next_atomic,
    generate_token_atomic,
    transition_token_atomic,
)


def _ensure_queues_for_services():
    for service in Service.objects.all():
        Queue.objects.get_or_create(service=service)


def _attach_next_tokens(queues, today):
    queue_list = list(queues)
    for q in queue_list:
        q._next_token_obj = (
            QueueToken.objects.filter(
                queue=q,
                queue_date=today,
                status=QueueToken.Status.WAITING,
            )
            .order_by("-priority", "sequence_number")
            .first()
        )
    return queue_list


class QueueListView(APIView):
    """Public live summary of all active service queues (or all for staff/admin)."""

    permission_classes = [permissions.AllowAny]

    def get(self, request):
        _ensure_queues_for_services()
        today = timezone.localdate()
        qs = Queue.objects.select_related("service", "current_token").annotate(
            waiting_count=Count(
                "tokens",
                filter=Q(tokens__queue_date=today, tokens__status=QueueToken.Status.WAITING),
                distinct=True,
            ),
            completed_count=Count(
                "tokens",
                filter=Q(tokens__queue_date=today, tokens__status=QueueToken.Status.COMPLETED),
                distinct=True,
            ),
            skipped_count=Count(
                "tokens",
                filter=Q(tokens__queue_date=today, tokens__status=QueueToken.Status.SKIPPED),
                distinct=True,
            ),
        )
        if not (request.user and request.user.is_authenticated and request.user.is_staff_role):
            qs = qs.filter(service__is_active=True)

        queues = _attach_next_tokens(qs.order_by("service__name"), today)
        return Response(QueueSummarySerializer(queues, many=True).data)


class QueueStatusView(APIView):
    """Live status endpoint polled every 5 seconds by visitor and staff views."""

    permission_classes = [permissions.AllowAny]

    def get(self, request, pk):
        today = timezone.localdate()
        queue = (
            Queue.objects.select_related("service", "current_token")
            .filter(pk=pk)
            .first()
        )
        if not queue:
            return Response({"detail": "Queue not found."}, status=status.HTTP_404_NOT_FOUND)

        is_staff = bool(request.user and request.user.is_authenticated and request.user.is_staff_role)

        waiting_qs = (
            QueueToken.objects.filter(
                queue=queue,
                queue_date=today,
                status=QueueToken.Status.WAITING,
            )
            .select_related("service", "visitor", "queue", "appointment", "handled_by")
            .order_by("-priority", "sequence_number")
        )
        active_tok = (
            QueueToken.objects.filter(
                queue=queue,
                queue_date=today,
                status__in=[QueueToken.Status.CALLED, QueueToken.Status.SERVING],
            )
            .select_related("service", "visitor", "queue", "appointment", "handled_by")
            .first()
        )
        completed_count = QueueToken.objects.filter(
            queue=queue, queue_date=today, status=QueueToken.Status.COMPLETED
        ).count()
        skipped_count = QueueToken.objects.filter(
            queue=queue, queue_date=today, status=QueueToken.Status.SKIPPED
        ).count()
        waiting_count = waiting_qs.count()
        next_token = waiting_qs.first()

        # Public view omits personal visitor contact info to protect privacy.
        waiting_data = []
        if is_staff:
            search = request.query_params.get("search", "").strip().lower()
            tokens_to_show = waiting_qs
            if search:
                tokens_to_show = tokens_to_show.filter(
                    Q(token_number__icontains=search)
                    | Q(visitor__full_name__icontains=search)
                    | Q(visitor__email__icontains=search)
                )
            waiting_data = QueueTokenSerializer(tokens_to_show, many=True).data
        else:
            for idx, t in enumerate(waiting_qs[:15], start=1):
                waiting_data.append({
                    "id": t.id,
                    "token_number": t.token_number,
                    "position": idx,
                    "status": t.status,
                })

        current_token_data = None
        if active_tok:
            if is_staff:
                current_token_data = QueueTokenSerializer(active_tok).data
            else:
                current_token_data = {
                    "id": active_tok.id,
                    "token_number": active_tok.token_number,
                    "status": active_tok.status,
                }

        my_token_data = None
        if request.user and request.user.is_authenticated:
            my_tok = (
                QueueToken.objects.filter(
                    queue=queue,
                    visitor=request.user,
                    status__in=QueueToken.ACTIVE_STATUSES,
                )
                .select_related("service", "visitor", "queue", "appointment", "handled_by")
                .first()
            )
            if my_tok:
                my_token_data = QueueTokenSerializer(my_tok).data

        est_wait = (waiting_count + (1 if active_tok else 0)) * queue.service.avg_duration_minutes

        return Response({
            "queue_id": queue.id,
            "service_id": queue.service_id,
            "service_name": queue.service.name,
            "service_code": queue.service.code,
            "location_desk": queue.service.location_desk,
            "avg_duration_minutes": queue.service.avg_duration_minutes,
            "is_paused": queue.is_paused,
            "paused_at": queue.paused_at,
            "pause_reason": queue.pause_reason,
            "current_token": current_token_data,
            "next_token_number": next_token.token_number if next_token else None,
            "waiting_count": waiting_count,
            "completed_count": completed_count,
            "skipped_count": skipped_count,
            "estimated_wait_minutes": est_wait,
            "waiting_tokens": waiting_data,
            "my_token": my_token_data,
            "server_time": timezone.now().strftime("%Y-%m-%dT%H:%M:%SZ"),
        })


class QueueGenerateTokenView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        queue = Queue.objects.select_related("service").filter(pk=pk).first()
        if not queue:
            return Response({"detail": "Queue not found."}, status=status.HTTP_404_NOT_FOUND)
        notes = str(request.data.get("notes", "")).strip()[:500]
        token = generate_token_atomic(
            queue=queue,
            visitor=request.user,
            notes=notes,
            actor=request.user,
        )
        return Response(QueueTokenSerializer(token).data, status=status.HTTP_201_CREATED)


class QueueCallNextView(APIView):
    permission_classes = [IsStaffOrAdminRole]

    def post(self, request, pk):
        queue = Queue.objects.select_related("service").filter(pk=pk).first()
        if not queue:
            return Response({"detail": "Queue not found."}, status=status.HTTP_404_NOT_FOUND)
        token = call_next_atomic(queue=queue, staff_user=request.user)
        return Response(QueueTokenSerializer(token).data)


class QueuePauseView(APIView):
    permission_classes = [IsStaffOrAdminRole]

    @transaction.atomic
    def post(self, request, pk):
        queue = Queue.objects.select_for_update().select_related("service").filter(pk=pk).first()
        if not queue:
            return Response({"detail": "Queue not found."}, status=status.HTTP_404_NOT_FOUND)
        reason = str(request.data.get("reason", "")).strip()[:255]
        queue.is_paused = True
        queue.paused_at = timezone.now()
        queue.pause_reason = reason or "Temporarily paused by staff."
        queue.save(update_fields=["is_paused", "paused_at", "pause_reason", "updated_at"])

        QueueActivityLog.objects.create(
            queue=queue,
            actor=request.user,
            action="QUEUE_PAUSED",
            details=queue.pause_reason,
        )

        # Notify currently waiting visitors for today.
        today = timezone.localdate()
        waiting_visitors = (
            QueueToken.objects.filter(queue=queue, queue_date=today, status=QueueToken.Status.WAITING)
            .select_related("visitor")
        )
        for tok in waiting_visitors:
            create_notification(
                user=tok.visitor,
                notification_type=Notification.Type.QUEUE_PAUSED,
                title=f"{queue.service.name} queue paused",
                message=queue.pause_reason,
                related_token_id=tok.id,
            )

        return Response({
            "queue_id": queue.id,
            "is_paused": True,
            "pause_reason": queue.pause_reason,
            "paused_at": queue.paused_at,
        })


class QueueResumeView(APIView):
    permission_classes = [IsStaffOrAdminRole]

    @transaction.atomic
    def post(self, request, pk):
        queue = Queue.objects.select_for_update().select_related("service").filter(pk=pk).first()
        if not queue:
            return Response({"detail": "Queue not found."}, status=status.HTTP_404_NOT_FOUND)
        queue.is_paused = False
        queue.paused_at = None
        queue.pause_reason = ""
        queue.save(update_fields=["is_paused", "paused_at", "pause_reason", "updated_at"])

        QueueActivityLog.objects.create(
            queue=queue,
            actor=request.user,
            action="QUEUE_RESUMED",
            details="Queue resumed by staff.",
        )

        today = timezone.localdate()
        waiting_visitors = (
            QueueToken.objects.filter(queue=queue, queue_date=today, status=QueueToken.Status.WAITING)
            .select_related("visitor")
        )
        for tok in waiting_visitors:
            create_notification(
                user=tok.visitor,
                notification_type=Notification.Type.QUEUE_RESUMED,
                title=f"{queue.service.name} queue resumed",
                message="Service has resumed. Wait estimates are updating automatically.",
                related_token_id=tok.id,
            )

        return Response({"queue_id": queue.id, "is_paused": False})


class QueueHistoryView(APIView):
    permission_classes = [IsStaffOrAdminRole]

    def get(self, request):
        queue_id = request.query_params.get("queue_id", "").strip()
        status_filter = request.query_params.get("status", "").strip().upper()
        date_filter = request.query_params.get("date", "").strip()
        search = request.query_params.get("search", "").strip()

        qs = QueueToken.objects.select_related(
            "service", "visitor", "queue", "appointment", "handled_by"
        ).order_by("-updated_at")

        if queue_id.isdigit():
            qs = qs.filter(queue_id=int(queue_id))
        if status_filter in dict(QueueToken.Status.choices):
            qs = qs.filter(status=status_filter)
        if date_filter:
            qs = qs.filter(queue_date=date_filter)
        if search:
            qs = qs.filter(
                Q(token_number__icontains=search)
                | Q(visitor__full_name__icontains=search)
                | Q(visitor__email__icontains=search)
                | Q(service__name__icontains=search)
            )
        return Response(QueueTokenSerializer(qs[:200], many=True).data)


class MyTokensView(APIView):
    """Return authenticated visitor's active token(s) and history."""

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        scope = request.query_params.get("scope", "all")
        qs = QueueToken.objects.filter(visitor=request.user).select_related(
            "service", "visitor", "queue", "appointment", "handled_by"
        )
        if scope == "active":
            qs = qs.filter(status__in=QueueToken.ACTIVE_STATUSES)
        qs = qs.order_by("-created_at")
        return Response(QueueTokenSerializer(qs[:100], many=True).data)


class TokenDetailView(APIView):
    permission_classes = [permissions.IsAuthenticated, IsVisitorOwnerOrStaff]

    def get(self, request, pk):
        token = QueueToken.objects.select_related(
            "service", "visitor", "queue", "appointment", "handled_by"
        ).filter(pk=pk).first()
        if not token:
            return Response({"detail": "Token not found."}, status=status.HTTP_404_NOT_FOUND)
        self.check_object_permissions(request, token)
        return Response(QueueTokenSerializer(token).data)


class _BaseTokenActionView(APIView):
    permission_classes = [IsStaffOrAdminRole]
    target_status = None

    def post(self, request, pk):
        token = QueueToken.objects.filter(pk=pk).first()
        if not token:
            return Response({"detail": "Token not found."}, status=status.HTTP_404_NOT_FOUND)
        notes = request.data.get("notes")
        updated = transition_token_atomic(
            token=token,
            target_status=self.target_status,
            actor=request.user,
            notes=notes if isinstance(notes, str) else None,
        )
        return Response(QueueTokenSerializer(updated).data)


class TokenCallView(_BaseTokenActionView):
    target_status = QueueToken.Status.CALLED


class TokenStartView(_BaseTokenActionView):
    target_status = QueueToken.Status.SERVING


class TokenSkipView(_BaseTokenActionView):
    target_status = QueueToken.Status.SKIPPED


class TokenCompleteView(_BaseTokenActionView):
    target_status = QueueToken.Status.COMPLETED


class TokenRequeueView(_BaseTokenActionView):
    target_status = QueueToken.Status.WAITING


class TokenCancelView(APIView):
    permission_classes = [permissions.IsAuthenticated, IsVisitorOwnerOrStaff]

    def post(self, request, pk):
        token = QueueToken.objects.select_related("visitor", "service").filter(pk=pk).first()
        if not token:
            return Response({"detail": "Token not found."}, status=status.HTTP_404_NOT_FOUND)
        self.check_object_permissions(request, token)
        if not request.user.is_staff_role and token.status != QueueToken.Status.WAITING:
            return Response(
                {"detail": "Only waiting tokens can be cancelled by visitors."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        updated = transition_token_atomic(
            token=token,
            target_status=QueueToken.Status.CANCELLED,
            actor=request.user,
        )
        return Response(QueueTokenSerializer(updated).data)


class AnalyticsDashboardView(APIView):
    """Real database-aggregated analytics for Admin Dashboard and Reports."""

    permission_classes = [IsAdminRole]

    def get(self, request):
        today = timezone.localdate()
        _ensure_queues_for_services()

        total_visitors = User.objects.filter(role=User.Role.VISITOR).count()
        total_staff = User.objects.filter(role=User.Role.STAFF).count()
        total_appointments = Appointment.objects.count()
        upcoming_appointments = Appointment.objects.filter(
            appointment_date__gte=today,
            status=Appointment.Status.CONFIRMED,
        ).count()
        active_queues = Queue.objects.filter(service__is_active=True, is_paused=False).count()
        paused_queues = Queue.objects.filter(service__is_active=True, is_paused=True).count()
        waiting_now = QueueToken.objects.filter(
            queue_date=today, status=QueueToken.Status.WAITING
        ).count()
        completed_today = QueueToken.objects.filter(
            queue_date=today, status=QueueToken.Status.COMPLETED
        ).count()
        total_completed = QueueToken.objects.filter(status=QueueToken.Status.COMPLETED).count()
        total_skipped = QueueToken.objects.filter(status=QueueToken.Status.SKIPPED).count()
        total_cancelled = QueueToken.objects.filter(status=QueueToken.Status.CANCELLED).count()

        # Service-wise metrics
        service_stats = []
        services = Service.objects.select_related("queue").order_by("name")
        for svc in services:
            tokens_qs = QueueToken.objects.filter(service=svc)
            appts_qs = Appointment.objects.filter(service=svc)
            service_stats.append({
                "service_id": svc.id,
                "service_name": svc.name,
                "service_code": svc.code,
                "category": svc.category,
                "is_active": svc.is_active,
                "avg_duration_minutes": svc.avg_duration_minutes,
                "is_paused": svc.queue.is_paused if hasattr(svc, "queue") else False,
                "waiting_today": tokens_qs.filter(queue_date=today, status=QueueToken.Status.WAITING).count(),
                "completed_today": tokens_qs.filter(queue_date=today, status=QueueToken.Status.COMPLETED).count(),
                "total_tokens": tokens_qs.count(),
                "total_completed": tokens_qs.filter(status=QueueToken.Status.COMPLETED).count(),
                "total_appointments": appts_qs.count(),
                "upcoming_appointments": appts_qs.filter(
                    appointment_date__gte=today, status=Appointment.Status.CONFIRMED
                ).count(),
            })

        # 7-day daily activity breakdown
        daily_activity = []
        for offset in range(6, -1, -1):
            day = today - timedelta(days=offset)
            daily_activity.append({
                "date": day.isoformat(),
                "label": day.strftime("%a %d"),
                "tokens_issued": QueueToken.objects.filter(queue_date=day).count(),
                "tokens_completed": QueueToken.objects.filter(
                    queue_date=day, status=QueueToken.Status.COMPLETED
                ).count(),
                "appointments_booked": Appointment.objects.filter(appointment_date=day).count(),
            })

        recent_logs = QueueActivityLog.objects.select_related(
            "queue__service", "token", "actor"
        ).order_by("-created_at")[:25]

        return Response({
            "summary": {
                "total_visitors": total_visitors,
                "total_staff": total_staff,
                "total_appointments": total_appointments,
                "upcoming_appointments": upcoming_appointments,
                "active_queues": active_queues,
                "paused_queues": paused_queues,
                "waiting_now": waiting_now,
                "completed_today": completed_today,
                "total_completed": total_completed,
                "total_skipped": total_skipped,
                "total_cancelled": total_cancelled,
            },
            "service_stats": service_stats,
            "daily_activity": daily_activity,
            "recent_activity": QueueActivityLogSerializer(recent_logs, many=True).data,
        })
