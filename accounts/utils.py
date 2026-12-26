
import re
from datetime import timedelta

from django.core.exceptions import ValidationError as DjangoValidationError
from django.core.validators import URLValidator
from rest_framework_simplejwt.tokens import RefreshToken


# جدول تبدیل ارقام فارسی و عربی به انگلیسی
_DIGITS = str.maketrans(
    "۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩",
    "01234567890123456789"
)

# مدت اعتبار refresh token وقتی «مرا به خاطر بسپار» فعال است
REMEMBER_ME_LIFETIME = timedelta(days=30)

# نقش‌های فرانت‌اند در برابر نوع حساب ذخیره‌شده در دیتابیس
ROLE_TO_ACCOUNT_TYPE = {
    "seeker": "candidate",
    "employer": "employer",
}

ACCOUNT_TYPE_TO_ROLE = {
    "candidate": "seeker",
    "employer": "employer",
}


def normalize_phone(value):
    value = value.strip().replace(" ", "").replace("-", "")
    value = value.translate(_DIGITS)

    if value.startswith("+98"):
        value = "0" + value[3:]
    elif value.startswith("0098"):
        value = "0" + value[4:]
    elif value.startswith("98") and len(value) == 12:
        value = "0" + value[2:]

    if re.fullmatch(r"09\d{9}", value):
        return value

    return None


def normalize_website(value):
    """اگر https:// نبود اضافه می‌کند. خالی را '' و نامعتبر را None برمی‌گرداند."""
    value = value.strip()

    if not value:
        return ""

    if not value.startswith(("http://", "https://")):
        value = "https://" + value

    try:
        URLValidator()(value)
    except DjangoValidationError:
        return None

    return value


def split_name(full_name):
    """نام کامل را در اولین فاصله به نام و نام خانوادگی تقسیم می‌کند."""
    parts = full_name.strip().split(" ", 1)

    first_name = parts[0][:100]
    last_name = (parts[1] if len(parts) > 1 else "")[:100]

    return first_name, last_name


def save_contact_name(user, name):
    """نام را در UserProfile و در Candidate یا Employer کاربر به‌روز می‌کند."""
    name = " ".join(name.split())
    first_name, last_name = split_name(name)

    profile = getattr(user, "profile", None)

    if profile is not None:
        profile.full_name = name
        profile.save(update_fields=["full_name"])

    for related in ("candidate", "employer"):
        obj = getattr(user, related, None)

        if obj is not None:
            obj.first_name = first_name
            obj.last_name = last_name
            obj.save(update_fields=["first_name", "last_name"])


def build_auth_response(user, remember=False):
    """ساخت پاسخ یکسان برای ثبت‌نام و ورود، با پشتیبانی از ادمین بدون پروفایل."""
    refresh = RefreshToken.for_user(user)

    if remember:
        refresh.set_exp(lifetime=REMEMBER_ME_LIFETIME)

    profile = getattr(user, "profile", None)

    if profile is not None:
        full_name = profile.full_name
        account_type = profile.account_type
    else:
        full_name = user.get_full_name().strip() or user.username
        account_type = "admin" if user.is_staff or user.is_superuser else ""

    return {
        "access": str(refresh.access_token),
        "refresh": str(refresh),
        "id": user.id,
        "email": user.email,
        "full_name": full_name,
        "account_type": account_type,
    }
