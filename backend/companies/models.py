import uuid
from django.db import models
from django.conf import settings

from accounts.choices import ACTIVITY_CHOICES, PROVINCE_CHOICES


class Company(models.Model):

    id = models.UUIDField(
        primary_key=True,
        default=uuid.uuid4,
        editable=False
    )

    name = models.CharField(max_length=200)
    brand_name = models.CharField(max_length=200, blank=True)

    province = models.CharField(
        max_length=50,
        choices=PROVINCE_CHOICES,
        blank=True
    )

    industry = models.CharField(
        max_length=50,
        choices=ACTIVITY_CHOICES,
        blank=True
    )

    description = models.TextField(blank=True)
    website = models.URLField(blank=True)
    address = models.TextField(blank=True)
    logo = models.ImageField(
        upload_to='company_logos/',
        blank=True
    )
    logo_url = models.URLField(max_length=500, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.name


class Employer(models.Model):

    id = models.UUIDField(
        primary_key=True,
        default=uuid.uuid4,
        editable=False
    )

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='employer'
    )

    company = models.ForeignKey(
        Company,
        on_delete=models.CASCADE,
        related_name='employers'
    )

    first_name = models.CharField(max_length=100)
    last_name = models.CharField(max_length=100)
    position = models.CharField(max_length=150)

    def __str__(self):
        return f'{self.first_name} {self.last_name}'