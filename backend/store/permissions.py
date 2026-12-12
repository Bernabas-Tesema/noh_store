from rest_framework.permissions import BasePermission, SAFE_METHODS


class IsStoreStaffOrReadOnly(BasePermission):
    STAFF_ROLES = {
        "super_admin",
        "store_manager",
        "merchandiser",
        "order_ops",
        "content_editor",
    }

    def has_permission(self, request, view):
        if request.method in SAFE_METHODS:
            return True
        user = request.user
        return bool(user and user.is_authenticated and (user.is_staff or user.role in self.STAFF_ROLES))


class IsCatalogManager(BasePermission):
    ALLOWED_ROLES = {"super_admin", "store_manager", "merchandiser"}

    def has_permission(self, request, view):
        if request.method in SAFE_METHODS:
            return True
        user = request.user
        return bool(user and user.is_authenticated and (user.is_superuser or user.role in self.ALLOWED_ROLES))


class IsOrderManagerOrOwner(BasePermission):
    ORDER_ROLES = {"super_admin", "store_manager", "order_ops"}

    def has_object_permission(self, request, view, obj):
        user = request.user
        if not user or not user.is_authenticated:
            return False
        if user.is_superuser or user.role in self.ORDER_ROLES:
            return True
        return obj.customer_id == user.id
