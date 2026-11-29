"""DRF permission classes for Admin, Manager, and Employee roles."""

from rest_framework.permissions import SAFE_METHODS, BasePermission

from apps.accounts.models import RoleName


def _user_role(user) -> str | None:
    if not user or not user.is_authenticated:
        return None
    return user.role_name


class IsAdminRole(BasePermission):
    """Allow access only to Admin users."""

    def has_permission(self, request, view) -> bool:
        return _user_role(request.user) == RoleName.ADMIN


class IsAdminOrManager(BasePermission):
    """Allow access only to Admin and Manager users."""

    def has_permission(self, request, view) -> bool:
        return _user_role(request.user) in {RoleName.ADMIN, RoleName.MANAGER}


class IsAdminManagerOrReadOnly(BasePermission):
    """Allow authenticated reads; restrict writes to Admin and Manager."""

    def has_permission(self, request, view) -> bool:
        role = _user_role(request.user)
        if not role:
            return False
        if request.method in SAFE_METHODS:
            return True
        return role in {RoleName.ADMIN, RoleName.MANAGER}


class SalesAccessPermission(BasePermission):
    """Allow all roles to read/create sales; restrict cancel/delete to Admin/Manager."""

    def has_permission(self, request, view) -> bool:
        role = _user_role(request.user)
        if not role:
            return False
        if request.method in SAFE_METHODS or request.method == "POST":
            if getattr(view, "action", None) == "cancel":
                return role in {RoleName.ADMIN, RoleName.MANAGER}
            return True
        return role in {RoleName.ADMIN, RoleName.MANAGER}
