from django.contrib import admin
from .models import UserProfile


@admin.register(UserProfile)
class UserProfileAdmin(admin.ModelAdmin):
    list_display = ("id", "full_name", "phone_number", "account_type", "user")
    list_filter = ("account_type",)
    search_fields = ("full_name", "phone_number", "user__email")

