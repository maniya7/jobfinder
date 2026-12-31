from rest_framework.permissions import BasePermission


class _AccountTypePermission(BasePermission):
    account_type = None

    def has_permission(self, request, view):
        profile = getattr(request.user, "profile", None)
        return profile is not None and profile.account_type == self.account_type


class IsCandidateAccount(_AccountTypePermission):
    account_type = "candidate"
    message = "فقط حساب کارجو به این بخش دسترسی دارد."


class IsEmployerAccount(_AccountTypePermission):
    account_type = "employer"
    message = "فقط حساب کارفرما به این بخش دسترسی دارد."