from rest_framework.permissions import BasePermission


class IsCandidateAccount(BasePermission):
    message = "فقط حساب کارجو به این بخش دسترسی دارد."

    def has_permission(self, request, view):
        profile = getattr(request.user, "profile", None)
        return profile is not None and profile.account_type == "candidate"

