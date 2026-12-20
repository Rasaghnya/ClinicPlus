from datetime import date, datetime, timedelta
from django.db.models import Count, Q
from django.utils import timezone
from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.permissions import IsAdminRole
from appointments.models import Appointment
from queue_management.models import Queue, QueueToken
from .models import Service, ServiceOperatingHour
from .serializers import ServiceOperatingHourSerializer, ServiceSerializer


def _annotate_services(qs):
    today = timezone.localdate()
    return (
        qs.select_related("queue", "queue__current_token")
        .prefetch_related("operating_hours")
        .annotate(
            _waiting_count=Count(
                "tokens",
                filter=Q(tokens__queue_date=today, tokens__status=QueueToken.Status.WAITING),
                distinct=True,
            ),
            _has_serving=Count(
                "tokens",
                filter=Q(
                    tokens__queue_date=today,
                    tokens__status__in=[QueueToken.Status.CALLED, QueueToken.Status.SERVING],
                ),
                distinct=True,
            ),
        )
    )


def build_slots_for_date(service, target_date):
    """Return available appointment slots for a service on a given date."""
    day_of_week = target_date.weekday()
    hour = ServiceOperatingHour.objects.filter(service=service, day_of_week=day_of_week).first()
    if not hour or hour.is_closed:
        return [], "Closed on this day."

    if not service.is_active:
        return [], "This service is currently inactive."

    slot_minutes = service.slot_duration_minutes
    start_dt = datetime.combine(target_date, hour.open_time)
    end_dt = datetime.combine(target_date, hour.close_time)
    now = timezone.localtime() if timezone.is_aware(timezone.now()) else datetime.now()
    now_naive = now.replace(tzinfo=None)

    booked_counts = dict(
        Appointment.objects.filter(
            service=service,
            appointment_date=target_date,
            status__in=[Appointment.Status.CONFIRMED, Appointment.Status.CHECKED_IN],
        )
        .values("start_time")
        .annotate(total=Count("id"))
        .values_list("start_time", "total")
    )

    slots = []
    cursor = start_dt
    while cursor + timedelta(minutes=slot_minutes) <= end_dt:
        slot_end = cursor + timedelta(minutes=slot_minutes)
        slot_start_time = cursor.time()
        slot_end_time = slot_end.time()
        booked = booked_counts.get(slot_start_time, 0)
        remaining = max(service.max_appointments_per_slot - booked, 0)
        is_past = target_date < now_naive.date() or (
            target_date == now_naive.date() and cursor <= now_naive
        )
        slots.append({
            "start_time": slot_start_time.strftime("%H:%M"),
            "end_time": slot_end_time.strftime("%H:%M"),
            "booked": booked,
            "capacity": service.max_appointments_per_slot,
            "remaining": remaining,
            "is_available": (not is_past) and remaining > 0,
            "is_past": is_past,
        })
        cursor = slot_end

    return slots, None


class ServiceListCreateView(APIView):
    def get_permissions(self):
        if self.request.method == "GET":
            return [permissions.AllowAny()]
        return [IsAdminRole()]

    def get(self, request):
        include_inactive = request.query_params.get("include_inactive") == "true"
        qs = Service.objects.all()
        if not (
            include_inactive
            and request.user
            and request.user.is_authenticated
            and request.user.is_staff_role
        ):
            qs = qs.filter(is_active=True)

        category = request.query_params.get("category", "").strip()
        if category:
            qs = qs.filter(category__iexact=category)

        search = request.query_params.get("search", "").strip()
        if search:
            qs = qs.filter(Q(name__icontains=search) | Q(description__icontains=search) | Q(code__icontains=search))

        qs = _annotate_services(qs).order_by("name")
        return Response(ServiceSerializer(qs, many=True).data)

    def post(self, request):
        serializer = ServiceSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        service = serializer.save()
        service = _annotate_services(Service.objects.filter(pk=service.pk)).first()
        return Response(ServiceSerializer(service).data, status=status.HTTP_201_CREATED)


class ServiceDetailView(APIView):
    def get_permissions(self):
        if self.request.method == "GET":
            return [permissions.AllowAny()]
        return [IsAdminRole()]

    def _get_service(self, pk):
        return _annotate_services(Service.objects.filter(pk=pk)).first()

    def get(self, request, pk):
        service = self._get_service(pk)
        if not service:
            return Response({"detail": "Service not found."}, status=status.HTTP_404_NOT_FOUND)
        if not service.is_active and not (
            request.user and request.user.is_authenticated and request.user.is_staff_role
        ):
            return Response({"detail": "Service not found."}, status=status.HTTP_404_NOT_FOUND)
        return Response(ServiceSerializer(service).data)

    def put(self, request, pk):
        service = Service.objects.filter(pk=pk).first()
        if not service:
            return Response({"detail": "Service not found."}, status=status.HTTP_404_NOT_FOUND)
        serializer = ServiceSerializer(service, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        updated = self._get_service(pk)
        return Response(ServiceSerializer(updated).data)

    def patch(self, request, pk):
        return self.put(request, pk)

    def delete(self, request, pk):
        service = Service.objects.filter(pk=pk).first()
        if not service:
            return Response({"detail": "Service not found."}, status=status.HTTP_404_NOT_FOUND)
        # Soft deactivate to preserve historical appointments and queue tokens.
        service.is_active = False
        service.save(update_fields=["is_active"])
        return Response({"detail": "Service deactivated.", "is_active": False})


class ServiceAvailableSlotsView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request, pk):
        service = Service.objects.filter(pk=pk).first()
        if not service:
            return Response({"detail": "Service not found."}, status=status.HTTP_404_NOT_FOUND)

        raw_date = request.query_params.get("date", "")
        if not raw_date:
            target_date = timezone.localdate()
        else:
            try:
                target_date = date.fromisoformat(raw_date)
            except ValueError:
                return Response(
                    {"detail": "Invalid date format. Use YYYY-MM-DD."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

        if target_date < timezone.localdate():
            return Response({
                "service_id": service.id,
                "date": target_date.isoformat(),
                "slot_duration_minutes": service.slot_duration_minutes,
                "slots": [],
                "message": "Cannot book appointments for a past date.",
            })

        slots, message = build_slots_for_date(service, target_date)
        return Response({
            "service_id": service.id,
            "service_name": service.name,
            "date": target_date.isoformat(),
            "slot_duration_minutes": service.slot_duration_minutes,
            "max_appointments_per_slot": service.max_appointments_per_slot,
            "slots": slots,
            "message": message,
        })
