import os
from django.conf import settings
from django.db import transaction
from django.db.models import Count, Q
from rest_framework import generics, permissions, status
from rest_framework.authtoken.models import Token
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import User
from .permissions import IsAdminRole
from .serializers import (
    AdminSetupSerializer,
    AdminUserCreateSerializer,
    AdminUserListSerializer,
    AdminUserUpdateSerializer,
    LoginSerializer,
    RegisterSerializer,
    UserProfileUpdateSerializer,
    UserSerializer,
)


def _set_auth_cookie(response, request, token_key):
    cookie_name = getattr(settings, "AUTH_TOKEN_COOKIE_NAME", "livequeue_token")
    max_age = getattr(settings, "AUTH_TOKEN_COOKIE_MAX_AGE", 60 * 60 * 24 * 7)
    is_https = request.is_secure() or request.META.get("HTTP_X_FORWARDED_PROTO", "") == "https"
    response.set_cookie(
        key=cookie_name,
        value=token_key,
        max_age=max_age,
        httponly=True,
        secure=is_https,
        samesite="None" if is_https else "Lax",
        path="/",
    )
    if is_https:
        cookie = response.cookies.get(cookie_name)
        if cookie is not None:
            # Modern iframe-safe partitioned attribute (CHIPS)
            cookie["partitioned"] = True


def _clear_auth_cookie(response, request):
    cookie_name = getattr(settings, "AUTH_TOKEN_COOKIE_NAME", "livequeue_token")
    is_https = request.is_secure() or request.META.get("HTTP_X_FORWARDED_PROTO", "") == "https"
    response.delete_cookie(
        key=cookie_name,
        path="/",
        samesite="None" if is_https else "Lax",
    )


def _admin_exists():
    return User.objects.filter(role=User.Role.ADMIN).exists() or User.objects.filter(is_superuser=True).exists()


class AdminSetupStatusView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        env_configured = bool(os.environ.get("ADMIN_BOOTSTRAP_EMAIL") and os.environ.get("ADMIN_BOOTSTRAP_PASSWORD"))
        return Response({
            "admin_exists": _admin_exists(),
            "setup_available": (not _admin_exists()) and (not env_configured),
        })


class AdminSetupClaimView(APIView):
    """One-time bootstrap route to create the initial Administrator account."""

    permission_classes = [permissions.AllowAny]

    @transaction.atomic
    def post(self, request):
        if os.environ.get("ADMIN_BOOTSTRAP_EMAIL") and os.environ.get("ADMIN_BOOTSTRAP_PASSWORD"):
            return Response(
                {"detail": "Initial administrator is managed via environment configuration."},
                status=status.HTTP_403_FORBIDDEN,
            )

        if _admin_exists():
            return Response(
                {"detail": "An administrator account already exists."},
                status=status.HTTP_403_FORBIDDEN,
            )

        serializer = AdminSetupSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data["email"]
        base_username = email.split("@")[0][:24] or "admin"
        username = base_username
        counter = 1
        while User.objects.filter(username=username).exists():
            username = f"{base_username}{counter}"
            counter += 1

        user = User.objects.create_user(
            username=username,
            email=email,
            password=serializer.validated_data["password"],
            full_name=serializer.validated_data["full_name"].strip(),
            phone=serializer.validated_data.get("phone", "").strip(),
            role=User.Role.ADMIN,
            is_staff=True,
            is_superuser=True,
        )
        token, _ = Token.objects.get_or_create(user=user)
        response = Response(
            {"token": token.key, "user": UserSerializer(user).data},
            status=status.HTTP_201_CREATED,
        )
        _set_auth_cookie(response, request, token.key)
        return response


class RegisterView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        token, _ = Token.objects.get_or_create(user=user)
        response = Response(
            {"token": token.key, "user": UserSerializer(user).data},
            status=status.HTTP_201_CREATED,
        )
        _set_auth_cookie(response, request, token.key)
        return response


class LoginView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = LoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.validated_data["user"]
        token, _ = Token.objects.get_or_create(user=user)
        response = Response({"token": token.key, "user": UserSerializer(user).data})
        _set_auth_cookie(response, request, token.key)
        return response


class LogoutView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        if request.user and request.user.is_authenticated:
            Token.objects.filter(user=request.user).delete()
        response = Response({"detail": "Signed out successfully."})
        _clear_auth_cookie(response, request)
        return response


class ProfileView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        return Response(UserSerializer(request.user).data)

    def patch(self, request):
        serializer = UserProfileUpdateSerializer(request.user, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(UserSerializer(request.user).data)

    def put(self, request):
        return self.patch(request)


class AdminUserListCreateView(APIView):
    permission_classes = [IsAdminRole]

    def get(self, request):
        role = request.query_params.get("role", "").strip().upper()
        search = request.query_params.get("search", "").strip()

        qs = User.objects.annotate(
            appointment_count=Count("appointments", distinct=True),
            token_count=Count("queue_tokens", distinct=True),
        ).order_by("-created_at")

        if role in (User.Role.VISITOR, User.Role.STAFF, User.Role.ADMIN):
            qs = qs.filter(role=role)

        if search:
            qs = qs.filter(
                Q(full_name__icontains=search)
                | Q(email__icontains=search)
                | Q(phone__icontains=search)
                | Q(department__icontains=search)
            )

        return Response(AdminUserListSerializer(qs, many=True).data)

    def post(self, request):
        serializer = AdminUserCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        return Response(UserSerializer(user).data, status=status.HTTP_201_CREATED)


class AdminUserDetailView(generics.RetrieveUpdateDestroyAPIView):
    permission_classes = [IsAdminRole]
    queryset = User.objects.all()

    def get_serializer_class(self):
        if self.request.method in ("PUT", "PATCH"):
            return AdminUserUpdateSerializer
        return UserSerializer

    def update(self, request, *args, **kwargs):
        instance = self.get_object()
        if instance.pk == request.user.pk and request.data.get("is_active") is False:
            return Response(
                {"detail": "You cannot deactivate your own administrator account."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        serializer = self.get_serializer(instance, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        user.is_staff = user.role in (User.Role.STAFF, User.Role.ADMIN) or user.is_superuser
        user.save(update_fields=["is_staff"])
        if not user.is_active:
            Token.objects.filter(user=user).delete()
        return Response(UserSerializer(user).data)

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        if instance.pk == request.user.pk:
            return Response(
                {"detail": "You cannot delete your own administrator account."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        instance.is_active = False
        instance.save(update_fields=["is_active"])
        Token.objects.filter(user=instance).delete()
        return Response({"detail": "Account deactivated."})
