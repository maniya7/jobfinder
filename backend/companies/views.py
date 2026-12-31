from django.db import transaction
from rest_framework import generics
from rest_framework.permissions import IsAuthenticated
from rest_framework.parsers import MultiPartParser, FormParser, JSONParser

from accounts.permissions import IsEmployerAccount
from accounts.utils import split_name

from .models import Company, Employer
from .serializers import CompanyProfileSerializer


class CompanyMeView(generics.RetrieveUpdateAPIView):
    serializer_class = CompanyProfileSerializer
    permission_classes = [IsAuthenticated, IsEmployerAccount]
    http_method_names = ['get', 'patch', 'head', 'options']
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def get_object(self):
        user = self.request.user
        employer = Employer.objects.select_related("company").filter(user=user).first()

        # حساب‌های قدیمی که شرکت ندارند: یک شرکت خالی می‌سازیم
        if employer is None:
            first_name, last_name = split_name(user.profile.full_name)
            with transaction.atomic():
                company = Company.objects.create(name="")
                employer = Employer.objects.create(
                    user=user,
                    company=company,
                    first_name=first_name,
                    last_name=last_name,
                    position="",
                )

        return employer.company
