from rest_framework.permissions import BasePermission


class IsAdminRole(BasePermission):
    """Allow access strictly to Administrators."""

    def has_permission(self, request, view):
        user = request.user
        return bool(user and user.is_authenticated and user.is_active and user.is_admin_role)


class IsStaffOrAdminRole(BasePermission):
    """Allow access to Staff members and Administrators."""

    def has_permission(self, request, view):
        user = request.user
        return bool(user and user.is_authenticated and user.is_active and user.is_staff_role)


class IsVisitorOwnerOrStaff(BasePermission):
    """Object-level check ensuring visitors can only view/modify their own records."""

    def has_object_permission(self, request, view, obj):
        user = request.user
        if not user or not user.is_authenticated:
            return False
        if user.is_staff_role:
            return True
        owner = getattr(obj, "visitor", None) or getattr(obj, "user", None)
        return owner == user
