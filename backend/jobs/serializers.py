from rest_framework import serializers
from django.utils import timezone

from candidates.models import Resume

from .models import Job, JobApplication, JobSkill, Skill


class JobSerializer(serializers.ModelSerializer):
    company = serializers.CharField(
        source="employer.company.name",
        read_only=True,
        allow_null=True
    )

    company_name = serializers.CharField(
        source="employer.company.name",
        read_only=True,
        allow_null=True
    )

    company_brand = serializers.CharField(
        source="employer.company.brand_name",
        read_only=True,
        allow_null=True
    )

    company_logo = serializers.SerializerMethodField()

    city = serializers.CharField(
        source="location",
        read_only=True,
        allow_null=True
    )

    type = serializers.CharField(
        source="employment_type",
        read_only=True,
        allow_null=True
    )

    def get_company_logo(self, obj):
        company = obj.employer.company

        if company.logo:
            logo_url = company.logo.url
            request = self.context.get("request")

            if request is not None:
                return request.build_absolute_uri(logo_url)

            return logo_url

        return company.logo_url or None

    class Meta:
        model = Job
        fields = "__all__"
        read_only_fields = [
            "id",
            "employer",
            "created_at",
        ]


class JobCreateSerializer(serializers.ModelSerializer):

    def validate(self, attrs):
        min_salary = attrs.get(
            "salary_min",
            getattr(self.instance, "salary_min", None)
        )

        max_salary = attrs.get(
            "salary_max",
            getattr(self.instance, "salary_max", None)
        )

        if min_salary is not None and min_salary < 0:
            raise serializers.ValidationError({
                "salary_min": "حقوق نمی‌تواند منفی باشد."
            })

        if max_salary is not None and max_salary < 0:
            raise serializers.ValidationError({
                "salary_max": "حقوق نمی‌تواند منفی باشد."
            })

        if (
            min_salary is not None
            and max_salary is not None
            and min_salary > max_salary
        ):
            raise serializers.ValidationError({
                "salary_max": "حداکثر حقوق نمی‌تواند کمتر از حداقل حقوق باشد."
            })

        experience = attrs.get(
            "experience_required",
            getattr(self.instance, "experience_required", None)
        )

        if experience is not None and experience < 0:
            raise serializers.ValidationError({
                "experience_required": "سابقه کار نمی‌تواند منفی باشد."
            })

        deadline = attrs.get(
            "deadline",
            getattr(self.instance, "deadline", None)
        )

        if (
            deadline is not None
            and (self.instance is None or "deadline" in attrs)
            and deadline <= timezone.now().date()
        ):
            raise serializers.ValidationError({
                "deadline": "تاریخ انقضای آگهی باید در آینده باشد."
            })

        return attrs

    class Meta:
        model = Job
        fields = [
            "id",
            "title",
            "description",
            "employment_type",
            "category",
            "work_schedule",
            "work_style",
            "salary_min",
            "salary_max",
            "location",
            "experience_required",
            "deadline",
            "is_active",
            "status",
        ]
        read_only_fields = ["id", "is_active", "status"]


class JobStatusSerializer(serializers.ModelSerializer):

    class Meta:
        model = Job
        fields = ["status"]

    def validate_status(self, value):
        if value not in ["draft", "active", "closed"]:
            raise serializers.ValidationError(
                "وضعیت انتخاب‌شده معتبر نیست."
            )

        if value == "active":
            job = self.instance

            if job.deadline and job.deadline <= timezone.now().date():
                raise serializers.ValidationError(
                    "این آگهی منقضی شده و امکان فعال‌سازی مجدد آن وجود ندارد."
                )

        return value

    def update(self, instance, validated_data):
        instance.status = validated_data.get(
            "status",
            instance.status
        )

        instance.is_active = instance.status == "active"
        instance.save()

        return instance


class JobApplicationSerializer(serializers.ModelSerializer):

    class Meta:
        model = JobApplication
        fields = [
            "id",
            "job",
            "resume",
            "cover_letter",
            "status",
            "applied_at"
        ]
        read_only_fields = ["id", "status", "applied_at"]

    def validate(self, attrs):
        candidate = self.context["request"].user.candidate

        job = attrs.get(
            "job",
            getattr(self.instance, "job", None)
        )

        if not job:
            raise serializers.ValidationError({
                "job": "انتخاب آگهی الزامی است."
            })

        resume = attrs.get(
            "resume",
            getattr(self.instance, "resume", None)
        )

        if resume is None and self.instance is None:
            resume = Resume.objects.filter(
                candidate=candidate,
                is_default=True,
                is_active=True
            ).first()

            if resume:
                attrs["resume"] = resume

        if not job.is_active or job.status != "active":
            raise serializers.ValidationError({
                "job": "این آگهی در حال حاضر فعال نیست."
            })

        if job.deadline and job.deadline <= timezone.now().date():
            raise serializers.ValidationError({
                "job": "مهلت ارسال درخواست برای این آگهی تمام شده است."
            })

        if resume:
            if resume.candidate != candidate:
                raise serializers.ValidationError({
                    "resume": "این رزومه متعلق به حساب کاربری شما نیست."
                })

            if not resume.is_active:
                raise serializers.ValidationError({
                    "resume": "این رزومه غیرفعال است."
                })

        existing = JobApplication.objects.filter(
            candidate=candidate,
            job=job
        )

        if self.instance:
            existing = existing.exclude(pk=self.instance.pk)

        if existing.exists():
            raise serializers.ValidationError({
                "job": "شما قبلاً برای این آگهی درخواست ثبت کرده‌اید."
            })

        return attrs


class EmployerJobApplicationSerializer(serializers.ModelSerializer):
    candidate_name = serializers.CharField(
        source="candidate.user.profile.full_name",
        read_only=True
    )

    candidate_email = serializers.EmailField(
        source="candidate.user.email",
        read_only=True
    )

    resume_title = serializers.SerializerMethodField()
    resume_file_available = serializers.SerializerMethodField()

    class Meta:
        model = JobApplication
        fields = [
            "id",
            "job",
            "candidate",
            "candidate_name",
            "candidate_email",
            "resume",
            "resume_title",
            "resume_file_available",
            "cover_letter",
            "status",
            "applied_at",
        ]

    def get_resume_title(self, obj):
        if obj.resume:
            return obj.resume.title

        return None

    def get_resume_file_available(self, obj):
        return bool(
            obj.resume and obj.resume.file
        )


class JobApplicationStatusSerializer(serializers.ModelSerializer):

    class Meta:
        model = JobApplication
        fields = ["status"]

    def validate_status(self, value):
        allowed_statuses = [
            "reviewed",
            "accepted",
            "rejected",
        ]

        if value not in allowed_statuses:
            raise serializers.ValidationError(
                "وضعیت انتخاب‌شده معتبر نیست."
            )

        return value


class JobSkillSerializer(serializers.ModelSerializer):
    skill_name = serializers.CharField(
        source="skill.name",
        read_only=True
    )

    class Meta:
        model = JobSkill
        fields = [
            "id",
            "job",
            "skill",
            "skill_name",
            "is_required",
        ]
        read_only_fields = ["id", "job", "skill_name"]

    def validate(self, attrs):
        skill = attrs.get(
            "skill",
            getattr(self.instance, "skill", None)
        )

        job = getattr(self.instance, "job", None)

        if job is None:
            view = self.context.get("view")

            if view:
                job_id = view.kwargs.get("job_id")

                if job_id:
                    job = Job.objects.filter(pk=job_id).first()

        if job and skill:
            existing = JobSkill.objects.filter(
                job=job,
                skill=skill
            )

            if self.instance:
                existing = existing.exclude(
                    pk=self.instance.pk
                )

            if existing.exists():
                raise serializers.ValidationError({
                    "skill": "این مهارت قبلاً برای این آگهی ثبت شده است."
                })

        return attrs


class CandidateJobApplicationSerializer(serializers.ModelSerializer):
    job = JobSerializer(read_only=True)

    class Meta:
        model = JobApplication
        fields = [
            "id",
            "job",
            "resume",
            "cover_letter",
            "status",
            "applied_at",
        ]
        read_only_fields = fields


class SkillSerializer(serializers.ModelSerializer):

    class Meta:
        model = Skill
        fields = ["id", "name", "category", "description"]