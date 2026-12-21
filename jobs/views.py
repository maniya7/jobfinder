
from datetime import timedelta
from decimal import Decimal, InvalidOperation

from django.db.models import Q
from django.utils import timezone
from django.shortcuts import get_object_or_404

from rest_framework import generics
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import (
    AllowAny,
    IsAuthenticated,
    IsAdminUser,
)

from accounts.permissions import (
    IsEmployerAccount,
    IsCandidateAccount,
)

from .models import Job, JobApplication, JobSkill, Skill

from .serializers import (
    JobSerializer,
    JobCreateSerializer,
    JobApplicationSerializer,
    EmployerJobApplicationSerializer,
    JobApplicationStatusSerializer,
    JobSkillSerializer,
    CandidateJobApplicationSerializer,
    SkillSerializer,
    JobStatusSerializer,
)
from django.http import FileResponse


class DeactivateOldJobsAPIView(APIView):
    permission_classes = [IsAdminUser]

    def post(self, request):
        today = timezone.now().date()

        updated = Job.objects.filter(
            deadline__isnull=False,
            deadline__lte=today,
            is_active=True
        ).update(
            is_active=False,
            status="closed"
        )

        return Response({
            "message": "Expired jobs deactivated successfully",
            "updated_count": updated
        })


class JobListAPIView(generics.ListAPIView):
    serializer_class = JobSerializer
    permission_classes = [AllowAny]

    def get_queryset(self):
        queryset = Job.objects.filter(
            is_active=True,
            status="active"
        ).select_related(
            "employer",
            "employer__company"
        )

        # حذف آگهی‌های منقضی‌شده
        queryset = queryset.filter(
            Q(deadline__isnull=True) |
            Q(deadline__gt=timezone.now().date())
        )

        params = self.request.query_params

        # جست‌وجو
        search = params.get("q")
        if search:
            queryset = queryset.filter(
                Q(title__icontains=search) |
                Q(description__icontains=search) |
                Q(location__icontains=search) |
                Q(employer__company__name__icontains=search) |
                Q(employer__company__brand_name__icontains=search)
            )

        # نوع همکاری
        employment = (
            params.get("employment_type")
            or params.get("employment")
        )
        if employment:
            queryset = queryset.filter(
                employment_type=employment
            )

        # دسته‌بندی شغلی
        category = params.get("category")
        if category:
            queryset = queryset.filter(
                category__iexact=category
            )

        # برنامه کاری
        work_schedule = params.get("work_schedule")
        if work_schedule:
            queryset = queryset.filter(
                work_schedule__iexact=work_schedule
            )

        # شیوه انجام کار
        work_style = params.get("work_style")
        if work_style:
            queryset = queryset.filter(
                work_style__iexact=work_style
            )

        # حداقل حقوق
        min_salary = params.get("min_salary")
        if min_salary:
            try:
                queryset = queryset.filter(
                    salary_max__gte=Decimal(min_salary)
                )
            except (InvalidOperation, ValueError):
                pass

        # حداکثر حقوق
        max_salary = params.get("max_salary")
        if max_salary:
            try:
                queryset = queryset.filter(
                    salary_min__lte=Decimal(max_salary)
                )
            except (InvalidOperation, ValueError):
                pass

        # شهر
        city = params.get("city")
        if city:
            queryset = queryset.filter(
                location__icontains=city
            )

        return queryset.order_by("-created_at")


class JobCreateAPIView(generics.CreateAPIView):
    serializer_class = JobCreateSerializer
    permission_classes = [IsAuthenticated, IsEmployerAccount]

    def perform_create(self, serializer):
        serializer.save(employer=self.request.user.employer)


class JobApplicationCreateAPIView(generics.CreateAPIView):
    serializer_class = JobApplicationSerializer
    permission_classes = [IsAuthenticated, IsCandidateAccount]

    def perform_create(self, serializer):
        serializer.save(candidate=self.request.user.candidate)


class EmployerJobApplicationsAPIView(generics.ListAPIView):
    serializer_class = EmployerJobApplicationSerializer
    permission_classes = [IsAuthenticated, IsEmployerAccount]

    def get_queryset(self):
        return JobApplication.objects.filter(
            job__employer=self.request.user.employer
        ).select_related(
            "candidate",
            "job"
        ).order_by("-applied_at")


class EmployerUpdateApplicationStatusAPIView(generics.UpdateAPIView):
    serializer_class = JobApplicationStatusSerializer
    permission_classes = [IsAuthenticated, IsEmployerAccount]

    def get_queryset(self):
        return JobApplication.objects.filter(
            job__employer=self.request.user.employer
        )


class EmployerJobListAPIView(generics.ListAPIView):
    serializer_class = JobSerializer
    permission_classes = [IsAuthenticated, IsEmployerAccount]

    def get_queryset(self):
        return Job.objects.filter(
            employer=self.request.user.employer
        ).order_by("-created_at")


class EmployerJobDetailAPIView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = JobCreateSerializer
    permission_classes = [IsAuthenticated, IsEmployerAccount]

    def get_queryset(self):
        return Job.objects.filter(
            employer=self.request.user.employer
        )


class EmployerUpdateJobStatusAPIView(generics.UpdateAPIView):
    serializer_class = JobStatusSerializer
    permission_classes = [IsAuthenticated, IsEmployerAccount]

    def get_queryset(self):
        return Job.objects.filter(
            employer=self.request.user.employer
        )


class JobDetailAPIView(generics.RetrieveAPIView):
    serializer_class = JobSerializer
    permission_classes = [AllowAny]

    def get_queryset(self):
        return Job.objects.filter(
            is_active=True,
            status="active"
        ).filter(
            Q(deadline__isnull=True) |
            Q(deadline__gt=timezone.now().date())
        )


class EmployerJobSkillListCreateAPIView(generics.ListCreateAPIView):
    serializer_class = JobSkillSerializer
    permission_classes = [IsAuthenticated, IsEmployerAccount]

    def get_queryset(self):
        return JobSkill.objects.filter(
            job__employer=self.request.user.employer,
            job_id=self.kwargs["job_id"]
        ).select_related("skill")

    def perform_create(self, serializer):
     job = get_object_or_404(
        Job,
        pk=self.kwargs["job_id"],
        employer=self.request.user.employer
    )

     serializer.save(job=job)

class EmployerJobSkillDetailAPIView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = JobSkillSerializer
    permission_classes = [IsAuthenticated, IsEmployerAccount]

    def get_queryset(self):
        return JobSkill.objects.filter(
            job__employer=self.request.user.employer
        )


class CandidateJobApplicationsAPIView(generics.ListAPIView):
    serializer_class = CandidateJobApplicationSerializer
    permission_classes = [IsAuthenticated, IsCandidateAccount]

    def get_queryset(self):
        return JobApplication.objects.filter(
            candidate=self.request.user.candidate
        ).select_related(
            "job",
            "resume"
        ).order_by("-applied_at")


class SkillListAPIView(generics.ListAPIView):
    serializer_class = SkillSerializer
    permission_classes = [AllowAny]

    def get_queryset(self):
        queryset = Skill.objects.all().order_by("name")

        search = self.request.query_params.get("q")
        if search:
            queryset = queryset.filter(
                Q(name__icontains=search) |
                Q(category__icontains=search)
            )

        return queryset


class AdminSkillListCreateAPIView(generics.ListCreateAPIView):
    serializer_class = SkillSerializer
    permission_classes = [IsAdminUser]

    def get_queryset(self):
        return Skill.objects.all().order_by("name")


class AdminSkillDetailAPIView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = SkillSerializer
    permission_classes = [IsAdminUser]
    queryset = Skill.objects.all()


class EmployerDownloadResumeAPIView(APIView):
    permission_classes = [IsAuthenticated, IsEmployerAccount]

    def get(self, request, pk):
        application = get_object_or_404(
            JobApplication.objects.select_related(
                "resume",
                "candidate",
                "job"
            ),
            pk=pk,
            job__employer=request.user.employer
        )

        if not application.resume or not application.resume.file:
            return Response(
                {"detail": "برای این درخواست فایل رزومه ثبت نشده است."},
                status=404
            )

        resume_file = application.resume.file

        return FileResponse(
            resume_file.open("rb"),
            as_attachment=True,
            filename=resume_file.name.rsplit("/", 1)[-1]
        )


class CandidateCancelApplicationAPIView(generics.DestroyAPIView):
    permission_classes = [IsAuthenticated, IsCandidateAccount]

    def get_queryset(self):
        return JobApplication.objects.filter(
            candidate=self.request.user.candidate
        )

    def perform_destroy(self, instance):
        if instance.status != "pending":
            from rest_framework.exceptions import ValidationError
            raise ValidationError({
                "detail": "فقط درخواست‌های در انتظار بررسی قابل لغو هستند."
            })

        instance.delete()

class CandidateApplicationDetailAPIView(generics.RetrieveAPIView):
    serializer_class = CandidateJobApplicationSerializer
    permission_classes = [IsAuthenticated, IsCandidateAccount]

    def get_queryset(self):
        return JobApplication.objects.filter(
            candidate=self.request.user.candidate
        ).select_related(
            "job",
            "resume"
        )
class EmployerApplicationDetailAPIView(generics.RetrieveAPIView):
    serializer_class = EmployerJobApplicationSerializer
    permission_classes = [IsAuthenticated, IsEmployerAccount]

    def get_queryset(self):
        return JobApplication.objects.filter(
            job__employer=self.request.user.employer
        ).select_related(
            "candidate",
            "candidate__user",
            "candidate__user__profile",
            "job",
            "resume"
        )