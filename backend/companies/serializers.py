from rest_framework import serializers

from accounts.choices import ACTIVITY_CHOICES, PROVINCE_CHOICES
from accounts.mixins import AccountInfoMixin
from accounts.utils import normalize_website, save_contact_name

from .models import Company


class CompanyProfileSerializer(AccountInfoMixin, serializers.ModelSerializer):
    name = serializers.CharField(
    source="contact_name",
    max_length=150,
    required=False,
    write_only=True
)
    org = serializers.CharField(source="name", max_length=200, required=False)
    brand = serializers.CharField(source="brand_name", max_length=200, required=False)
    activity = serializers.ChoiceField(source="industry", choices=ACTIVITY_CHOICES, required=False)
    city = serializers.ChoiceField(source="province", choices=PROVINCE_CHOICES, required=False)
    website = serializers.CharField(max_length=190, required=False, allow_blank=True)
    photo = serializers.URLField(source="logo_url", max_length=500, required=False, allow_blank=True)
    about = serializers.CharField(source="description", required=False, allow_blank=True)
    profile_completed = serializers.SerializerMethodField()
    logo = serializers.ImageField(required=False)



    class Meta:
        model = Company
        fields = [
            "name", "org", "brand", "activity", "city",
            "website", "photo", "about", "profile_completed", "logo"
        ]

    def validate_website(self, value):
        site = normalize_website(value)
        if site is None:
            raise serializers.ValidationError("آدرس وب‌سایت معتبر نیست.")
        return site

    def get_profile_completed(self, obj):
        return bool(obj.name and obj.brand_name and obj.industry and obj.province)

    def update(self, instance, validated_data):
        name = validated_data.pop("contact_name", None)
        instance = super().update(instance, validated_data)
        if name:
            save_contact_name(self.context["request"].user, name)
        return instance