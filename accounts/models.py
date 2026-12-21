from django.db import models
from django.contrib.auth.models import User


class UserProfile(models.Model):

    ACCOUNT_TYPES = [
        ('candidate', 'Candidate'),
        ('employer', 'Employer'),
    ]

    user = models.OneToOneField(
        User,
        on_delete=models.CASCADE,
        related_name='profile'
    )

    full_name = models.CharField(max_length=150)

    phone_number = models.CharField(
        max_length=15,
        unique=True
    )

    account_type = models.CharField(
        max_length=10,
        choices=ACCOUNT_TYPES
    )

    def __str__(self):
        return self.full_name
