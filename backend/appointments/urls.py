from django.urls import path
from .views import (
    AppointmentCancelView,
    AppointmentCheckInView,
    AppointmentDetailView,
    AppointmentListCreateView,
)

urlpatterns = [
    path("", AppointmentListCreateView.as_view(), name="appointments-list-create"),
    path("<int:pk>/", AppointmentDetailView.as_view(), name="appointments-detail"),
    path("<int:pk>/cancel/", AppointmentCancelView.as_view(), name="appointments-cancel"),
    path("<int:pk>/check-in/", AppointmentCheckInView.as_view(), name="appointments-check-in"),
]
