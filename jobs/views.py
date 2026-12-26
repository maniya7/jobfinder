from decimal import Decimal, InvalidOperation

from django.db.models import Q
from django.utils import timezone
from django.shortcuts import get_object_or_404
from django.http import FileResponse
from rest_framework.exceptions import ValidationError

from rest_framework import generics
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.exceptions import ValidationError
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
        ).filter(
            Q(deadline__isnull=True) |
            Q(deadline__gt=timezone.now().date())
        )

        params = self.request.query_params

        search = params.get("q", "").strip()
        if search:
            queryset = queryset.filter(
                Q(title__icontains=search) |
                Q(description__icontains=search) |
                Q(location__icontains=search) |
                Q(employer__company__name__icontains=search) |
                Q(employer__company__brand_name__icontains=search)
            )

        employment = params.get("employment_type") or params.get("employment")
        employment_map = {
            "fullday": "full_time",
            "flexible": "part_time",
            "shift": "contract",
            "distant": "remote",
        }

        if employment:
            employment = employment_map.get(employment.lower(), employment)
            queryset = queryset.filter(employment_type=employment)

        category = params.get("category")
        if category and category.lower() != "all":
            queryset = queryset.filter(category__iexact=category)

        schedule = params.get("work_schedule") or params.get("schedule")
        schedule_map = {
            "fulltime": "تمام وقت",
            "parttime": "پاره وقت",
            "internship": "کارآموزی",
            "project": "پروژه‌ای",
            "volunteer": "داوطلبانه",
        }

        if schedule:
            schedule = schedule_map.get(schedule.lower(), schedule)
            queryset = queryset.filter(work_schedule__iexact=schedule)

        style = params.get("work_style") or params.get("style")
        style_map = {
            "office": "حضوری",
            "remote": "دورکاری",
            "hybrid": "ترکیبی",
        }

        if style:
            style = style_map.get(style.lower(), style)
            queryset = queryset.filter(work_style__iexact=style)

        min_salary = params.get("salary_min") or params.get("min_salary")
        max_salary = params.get("salary_max") or params.get("max_salary")

        if min_salary is not None:
            try:
                min_salary = Decimal(min_salary)
                if min_salary < 0:
                    raise ValueError
            except (InvalidOperation, ValueError):
                raise ValidationError({
                    "salary_min": "حداقل حقوق معتبر نیست."
                })

        if max_salary is not None:
            try:
                max_salary = Decimal(max_salary)
                if max_salary < 0:
                    raise ValueError
            except (InvalidOperation, ValueError):
                raise ValidationError({
                    "salary_max": "حداکثر حقوق معتبر نیست."
                })

        if (
            min_salary is not None
            and max_salary is not None
            and min_salary > max_salary
        ):
            raise ValidationError({
                "salary": "حداقل حقوق نمی‌تواند بیشتر از حداکثر حقوق باشد."
            })

        if min_salary is not None:
            queryset = queryset.filter(salary_max__gte=min_salary)

        if max_salary is not None:
            queryset = queryset.filter(salary_min__lte=max_salary)

        experience = (
            params.get("experience_required")
            or params.get("experience")
        )

        if experience is not None:
            try:
                experience = int(experience)
                if experience < 0:
                    raise ValueError
            except (TypeError, ValueError):
                raise ValidationError({
                    "experience_required": "سابقه کاری معتبر نیست."
                })

            queryset = queryset.filter(
                experience_required__gte=experience
            )

        city = params.get("city")
        city_map = {
            "tehran": "تهران",
            "qazvin": "قزوین",
            "karaj": "کرج",
            "isfahan": "اصفهان",
        }

        if city and city.lower() != "all":
            if city.lower() == "remote":
                queryset = queryset.filter(work_style__iexact="دورکاری")
            else:
                city = city_map.get(city.lower(), city)
                queryset = queryset.filter(location__icontains=city)

        # مرتب‌سازی
        ordering = params.get("ordering", "newest").strip().lower()

        ordering_map = {
            "newest": "-created_at",
            "oldest": "created_at",
            "created_at": "created_at",
            "-created_at": "-created_at",
            "salary_asc": "salary_min",
            "salary_desc": "-salary_max",
        }

        queryset = queryset.order_by(
            ordering_map.get(ordering, "-created_at")
        )

        return queryset

class JobCreateAPIView(generics.CreateAPIView):
    serializer_class = JobCreateSerializer
    permission_classes = [IsAuthenticated, IsEmployerAccount]

    def perform_create(self, serializer):
        serializer.save(
            employer=self.request.user.employer
        )


class JobApplicationCreateAPIView(generics.CreateAPIView):
    serializer_class = JobApplicationSerializer
    permission_classes = [IsAuthenticated, IsCandidateAccount]

    def perform_create(self, serializer):
        serializer.save(
            candidate=self.request.user.candidate
        )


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
        ).select_related(
            "employer",
            "employer__company"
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
        ).select_related(
            "employer",
            "employer__company"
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