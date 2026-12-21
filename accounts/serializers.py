from django.contrib.auth.models import User
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.core.validators import URLValidator
from django.db import transaction
from rest_framework import serializers

from candidates.models import Candidate
from companies.models import Company, Employer

from .choices import ACTIVITY_CHOICES, EDUCATION_CHOICES, PROVINCE_CHOICES
from .models import UserProfile
from .utils import ROLE_TO_ACCOUNT_TYPE, normalize_phone, split_name


class SeekerProfileSerializer(serializers.Serializer):
    pass

class EmployerProfileSerializer(serializers.Serializer):
    city = serializers.ChoiceField(choices=PROVINCE_CHOICES)
    org = serializers.CharField(max_length=200)
    brand = serializers.CharField(max_length=200)
    activity = serializers.ChoiceField(choices=ACTIVITY_CHOICES)
    website = serializers.CharField(max_length=200, required=False, allow_blank=True)

    def validate_website(self, value):
        value = value.strip()
        if not value:
            return ""
        if not value.startswith(("http://", "https://")):
            value = "https://" + value
        try:
            URLValidator()(value)
        except DjangoValidationError:
            raise serializers.ValidationError("آدرس وب‌سایت معتبر نیست.")
        return value


class RegisterSerializer(serializers.Serializer):
    role = serializers.ChoiceField(choices=["seeker", "employer"])
    name = serializers.CharField(max_length=150)
    mobile = serializers.CharField(max_length=20)
    email = serializers.EmailField(max_length=150)
    password = serializers.CharField(write_only=True)
    password_confirm = serializers.CharField(write_only=True)
    terms = serializers.BooleanField()
    remember = serializers.BooleanField(default=False)
    profile = serializers.DictField()

    def validate_email(self, value):
        value = value.lower()
        if User.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError("این ایمیل قبلاً ثبت شده است.")
        return value

    def validate_mobile(self, value):
        phone = normalize_phone(value)
        if phone is None:
            raise serializers.ValidationError(
                "شماره موبایل معتبر نیست. نمونه: 09121234567"
            )
        if UserProfile.objects.filter(phone_number=phone).exists():
            raise serializers.ValidationError("این شماره موبایل قبلاً ثبت شده است.")
        return phone

    def validate_password(self, value):
        validate_password(value)
        return value

    def validate_terms(self, value):
        if not value:
            raise serializers.ValidationError("برای ادامه باید قوانین را بپذیری.")
        return value

    def validate(self, data):
        if data["password"] != data["password_confirm"]:
            raise serializers.ValidationError({
                "password_confirm": "تکرار رمز عبور مطابقت ندارد."
            })

        if data["role"] == "seeker":
            profile_serializer = SeekerProfileSerializer(data=data["profile"])
        else:
            profile_serializer = EmployerProfileSerializer(data=data["profile"])

        if not profile_serializer.is_valid():
            raise serializers.ValidationError({"profile": profile_serializer.errors})

        data["profile"] = profile_serializer.validated_data
        return data

    @transaction.atomic
    def create(self, validated_data):
        role = validated_data["role"]
        profile = validated_data["profile"]
        email = validated_data["email"]
        name = validated_data["name"]
        first_name, last_name = split_name(name)

        user = User.objects.create_user(
            username=email,
            email=email,
            password=validated_data["password"]
        )

        UserProfile.objects.create(
            user=user,
            full_name=name,
            phone_number=validated_data["mobile"],
            account_type=ROLE_TO_ACCOUNT_TYPE[role]
        )

        if role == "seeker":
         Candidate.objects.create(
           user=user,
           first_name=first_name,
           last_name=last_name,
    )
        else:
            company = Company.objects.create(
                name=profile["org"],
                brand_name=profile["brand"],
                industry=profile["activity"],
                province=profile["city"],
                website=profile.get("website", "")
            )
            Employer.objects.create(
                user=user,
                company=company,
                first_name=first_name,
                last_name=last_name,
                position=""
            )

        return user


class LoginSerializer(serializers.Serializer):
    identifier = serializers.CharField()
    password = serializers.CharField(write_only=True)
    remember_me = serializers.BooleanField(default=False)