from django.urls import path
from .views import ServiceAvailableSlotsView, ServiceDetailView, ServiceListCreateView

urlpatterns = [
    path("", ServiceListCreateView.as_view(), name="services-list-create"),
    path("<int:pk>/", ServiceDetailView.as_view(), name="services-detail"),
    path("<int:pk>/slots/", ServiceAvailableSlotsView.as_view(), name="services-slots"),
]
