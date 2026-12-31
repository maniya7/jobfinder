from django.db import transaction
from rest_framework import serializers

from accounts.choices import EDUCATION_CHOICES, PROVINCE_CHOICES
from accounts.mixins import AccountInfoMixin
from accounts.utils import save_contact_name

from .models import (
    Candidate,
    CandidateSkill,
    Education,
    Experience,
    Resume,
)


class CandidateSerializer(serializers.ModelSerializer):

    class Meta:
        model = Candidate
        fields = '__all__'
        read_only_fields = ['id', 'user']


class ResumeSerializer(serializers.ModelSerializer):

    class Meta:
        model = Resume
        fields = [
            "id",
            "title",
            "summary",
            "file",
            "is_active",
            "is_default",
            "created_at",
        ]
        read_only_fields = ["id", "created_at"]

    def validate(self, attrs):
     is_default = attrs.get("is_default", False)
     is_active = attrs.get(
        "is_active",
        getattr(self.instance, "is_active", True)
     )

     if is_default and not is_active:
        raise serializers.ValidationError({
            "is_default": "رزومه غیرفعال نمی‌تواند رزومه پیش‌فرض باشد."
        })

     return attrs
    @transaction.atomic
    def update(self, instance, validated_data):
        is_default = validated_data.get(
            "is_default",
            instance.is_default
        )
        is_active = validated_data.get(
            "is_active",
            instance.is_active
        )

        if not is_active:
            validated_data["is_default"] = False
        elif is_default:
            Resume.objects.filter(
                candidate=instance.candidate
            ).exclude(
                pk=instance.pk
            ).update(is_default=False)

        return super().update(instance, validated_data)

    @transaction.atomic
    def create(self, validated_data):
        candidate = self.context["request"].user.candidate

        if validated_data.get("is_default", False):
            Resume.objects.filter(
                candidate=candidate
            ).update(is_default=False)

        return Resume.objects.create(
            candidate=candidate,
            **validated_data
        )


class ExperienceSerializer(serializers.ModelSerializer):

    class Meta:
        model = Experience
        fields = "__all__"
        read_only_fields = ["id", "candidate"]

    def validate(self, attrs):
        start_date = attrs.get(
            "start_date",
            getattr(self.instance, "start_date", None)
        )

        end_date = attrs.get(
            "end_date",
            getattr(self.instance, "end_date", None)
        )

        is_current = attrs.get(
            "is_current",
            getattr(self.instance, "is_current", False)
        )

        if start_date and end_date and end_date < start_date:
            raise serializers.ValidationError({
                "end_date": "تاریخ پایان نمی‌تواند قبل از تاریخ شروع باشد."
            })

        if is_current and end_date:
            raise serializers.ValidationError({
                "end_date": "برای شغل فعلی نباید تاریخ پایان ثبت شود."
            })

        return attrs


class EducationSerializer(serializers.ModelSerializer):

    class Meta:
        model = Education
        fields = "__all__"
        read_only_fields = ["id", "candidate"]

    def validate(self, attrs):
        start_year = attrs.get(
            "start_year",
            getattr(self.instance, "start_year", None)
        )

        end_year = attrs.get(
            "end_year",
            getattr(self.instance, "end_year", None)
        )

        if start_year and end_year and end_year < start_year:
            raise serializers.ValidationError({
                "end_year": "سال پایان تحصیل نمی‌تواند قبل از سال شروع باشد."
            })

        return attrs


class CandidateSkillSerializer(serializers.ModelSerializer):

    class Meta:
        model = CandidateSkill
        fields = "__all__"
        read_only_fields = ["id", "candidate"]

    def validate(self, attrs):
        skill = attrs.get(
            "skill",
            getattr(self.instance, "skill", None)
        )

        if skill:
            candidate = self.context["request"].user.candidate

            existing = CandidateSkill.objects.filter(
                candidate=candidate,
                skill=skill
            )

            if self.instance:
                existing = existing.exclude(
                    pk=self.instance.pk
                )

            if existing.exists():
                raise serializers.ValidationError({
                    "skill": "این مهارت قبلاً به پروفایل شما اضافه شده است."
                })

        return attrs


class CandidateProfileSerializer(AccountInfoMixin, serializers.ModelSerializer):
    name = serializers.CharField(
        source="contact_name",
        max_length=150,
        required=False,
        write_only=True
    )

    gender = serializers.ChoiceField(
        choices=[("female", "female"), ("male", "male")],
        required=False,
        allow_blank=True,
    )

    city = serializers.ChoiceField(
        source="location",
        choices=PROVINCE_CHOICES,
        required=False
    )

    major = serializers.CharField(
        source="field_of_study",
        max_length=100,
        required=False
    )

    degree = serializers.ChoiceField(
        source="education_level",
        choices=EDUCATION_CHOICES,
        required=False
    )

    photo = serializers.URLField(
        source="photo_url",
        max_length=500,
        required=False,
        allow_blank=True
    )

    profile_completed = serializers.SerializerMethodField()

    class Meta:
        model = Candidate
        fields = [
            "name",
            "gender",
            "city",
            "major",
            "degree",
            "photo",
            "profile_completed"
        ]

    def get_profile_completed(self, obj):
        return bool(
            obj.education_level
            and obj.field_of_study
            and obj.location
        )

    def update(self, instance, validated_data):
        name = validated_data.pop("contact_name", None)
        instance = super().update(instance, validated_data)

        if name:
            save_contact_name(self.context["request"].user, name)

        return instance