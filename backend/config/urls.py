from django.contrib import admin
from django.http import JsonResponse
from django.urls import include, path


def health_check(_request):
    return JsonResponse({"status": "ok", "service": "livequeue-api"})


urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/health/", health_check, name="health-check"),
    path("api/auth/", include("accounts.urls")),
    path("api/services/", include("services.urls")),
    path("api/appointments/", include("appointments.urls")),
    path("api/", include("queue_management.urls")),
    path("api/notifications/", include("notifications.urls")),
]
