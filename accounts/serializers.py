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
    education = serializers.ChoiceField(
        source="education_level",
        choices=EDUCATION_CHOICES
    )
    major = serializers.CharField(
        source="field_of_study",
        max_length=100
    )
    province = serializers.ChoiceField(
        source="location",
        choices=PROVINCE_CHOICES
    )

class EmployerProfileSerializer(serializers.Serializer):
    province = serializers.ChoiceField(
        source="city",
        choices=PROVINCE_CHOICES
    )
    organization = serializers.CharField(
        source="org",
        max_length=200
    )
    brand = serializers.CharField(
        max_length=200,
        required=False,
        allow_blank=True,
        default=""
    )
    activity = serializers.ChoiceField(
        choices=ACTIVITY_CHOICES
    )
    website = serializers.CharField(
        max_length=200,
        required=False,
        allow_blank=True
    )

    def validate_website(self, value):
        value = value.strip()

        if not value:
            return ""

        if not value.startswith(("http://", "https://")):
            value = "https://" + value

        try:
            URLValidator()(value)
        except DjangoValidationError:
            raise serializers.ValidationError(
                "آدرس وب‌سایت معتبر نیست."
            )

        return value



class RegisterSerializer(serializers.Serializer):
    role = serializers.ChoiceField(
        choices=["seeker", "employer"]
    )
    name = serializers.CharField(max_length=150)
    mobile = serializers.CharField(max_length=20)
    email = serializers.EmailField(max_length=150)

    password = serializers.CharField(
        write_only=True,
        required=False
    )
    password_confirm = serializers.CharField(
        write_only=True,
        required=False
    )

    terms = serializers.BooleanField(required=False)
    remember = serializers.BooleanField(default=False)
    profile = serializers.DictField()

    def to_internal_value(self, data):
        data = data.copy()

        if "pass" in data and "password" not in data:
            data["password"] = data.pop("pass")

        return super().to_internal_value(data)

    def validate_email(self, value):
        value = value.lower()

        if User.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError(
                "این ایمیل قبلاً ثبت شده است."
            )

        return value

    def validate_mobile(self, value):
        phone = normalize_phone(value)

        if phone is None:
            raise serializers.ValidationError(
                "شماره موبایل معتبر نیست."
            )

        if UserProfile.objects.filter(phone_number=phone).exists():
            raise serializers.ValidationError(
                "این شماره موبایل قبلاً ثبت شده است."
            )

        return phone

    def validate(self, data):
        password = data.get("password")

        if not password:
            raise serializers.ValidationError({
                "pass": "رمز عبور الزامی است."
            })

        confirmation = data.get("password_confirm")

        if confirmation and password != confirmation:
            raise serializers.ValidationError({
                "password_confirm": "تکرار رمز عبور مطابقت ندارد."
            })

        if data.get("terms") is False:
            raise serializers.ValidationError({
                "terms": "پذیرش قوانین الزامی است."
            })

        try:
            validate_password(password)
        except DjangoValidationError as error:
            raise serializers.ValidationError({
                "pass": error.messages
            })

        if data["role"] == "seeker":
            profile_serializer = SeekerProfileSerializer(
                data=data["profile"]
            )
        else:
            profile_serializer = EmployerProfileSerializer(
                data=data["profile"]
            )

        profile_serializer.is_valid(raise_exception=True)

        data["profile"] = profile_serializer.validated_data

        return data

    @transaction.atomic
    def create(self, validated_data):
        role = validated_data["role"]
        profile = validated_data["profile"]
        name = validated_data["name"]
        email = validated_data["email"]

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
                education_level=profile["education_level"],
                field_of_study=profile["field_of_study"],
                location=profile["location"]
            )

        else:
            company = Company.objects.create(
                name=profile["org"],
                brand_name=profile.get("brand", ""),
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