from rest_framework.permissions import BasePermission, SAFE_METHODS

STAFF_ROLES = {
    "super_admin",
    "store_manager",
    "merchandiser",
    "order_ops",
    "content_editor",
}


def _has_role(user, allowed_roles):
    if not user or not user.is_authenticated:
        return False
    if user.is_superuser:
        return True
    return user.role in allowed_roles


class IsStoreStaffOrReadOnly(BasePermission):
    def has_permission(self, request, view):
        if request.method in SAFE_METHODS:
            return True
        return bool(
            request.user
            and request.user.is_authenticated
            and (request.user.is_staff or _has_role(request.user, STAFF_ROLES))
        )


class IsStoreStaff(BasePermission):
    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and (request.user.is_staff or _has_role(request.user, STAFF_ROLES))
        )


class IsCatalogManager(BasePermission):
    ALLOWED_ROLES = {"super_admin", "store_manager", "merchandiser"}

    def has_permission(self, request, view):
        if request.method in SAFE_METHODS:
            return True
        return _has_role(request.user, self.ALLOWED_ROLES)


class IsContentManagerOrReadOnly(BasePermission):
    ALLOWED_ROLES = {"super_admin", "store_manager", "content_editor"}

    def has_permission(self, request, view):
        if request.method in SAFE_METHODS:
            return True
        return _has_role(request.user, self.ALLOWED_ROLES)


class IsSettingsManagerOrReadOnly(BasePermission):
    ALLOWED_ROLES = {"super_admin", "store_manager"}

    def has_permission(self, request, view):
        if request.method in SAFE_METHODS:
            return True
        return _has_role(request.user, self.ALLOWED_ROLES)


class IsOrderManagerOrOwner(BasePermission):
    ORDER_ROLES = {"super_admin", "store_manager", "order_ops"}

    def has_object_permission(self, request, view, obj):
        user = request.user
        if not user or not user.is_authenticated:
            return False
        if _has_role(user, self.ORDER_ROLES):
            return True
        return obj.customer_id == user.id


class IsOrderManager(BasePermission):
    ORDER_ROLES = {"super_admin", "store_manager", "order_ops"}

    def has_permission(self, request, view):
        return _has_role(request.user, self.ORDER_ROLES)


class IsReviewPermission(BasePermission):
    MODERATOR_ROLES = {"super_admin", "store_manager", "content_editor"}

    def has_permission(self, request, view):
        if request.method in SAFE_METHODS or request.method == "POST":
            return True
        return _has_role(request.user, self.MODERATOR_ROLES)


class IsSuperAdmin(BasePermission):
    def has_permission(self, request, view):
        return _has_role(request.user, {"super_admin"})
