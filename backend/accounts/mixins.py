class AccountInfoMixin:
    """نام، موبایل و ایمیل کاربر را به خروجی پروفایل اضافه می‌کند."""

    def to_representation(self, instance):
        data = super().to_representation(instance)
        user = self.context["request"].user
        data["name"] = user.profile.full_name
        data["mobile"] = user.profile.phone_number
        data["email"] = user.email
        return data