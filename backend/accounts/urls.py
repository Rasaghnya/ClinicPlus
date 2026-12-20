from django.urls import path
from .views import (
    AdminSetupClaimView,
    AdminSetupStatusView,
    AdminUserDetailView,
    AdminUserListCreateView,
    LoginView,
    LogoutView,
    ProfileView,
    RegisterView,
)

urlpatterns = [
    path("setup-status/", AdminSetupStatusView.as_view(), name="auth-setup-status"),
    path("setup-admin/", AdminSetupClaimView.as_view(), name="auth-setup-admin"),
    path("register/", RegisterView.as_view(), name="auth-register"),
    path("login/", LoginView.as_view(), name="auth-login"),
    path("logout/", LogoutView.as_view(), name="auth-logout"),
    path("profile/", ProfileView.as_view(), name="auth-profile"),
    path("users/", AdminUserListCreateView.as_view(), name="admin-users"),
    path("users/<int:pk>/", AdminUserDetailView.as_view(), name="admin-user-detail"),
]
