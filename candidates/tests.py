from datetime import date

from django.contrib.auth.models import User
from rest_framework.test import APITestCase

from accounts.models import UserProfile
from candidates.models import Candidate, Resume
from companies.models import Company, Employer
from jobs.models import Skill


class CandidateAPITests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            username="candidate_test",
            email="candidate_test@example.com",
            password="TestPass123!"
        )
        UserProfile.objects.create(
            user=self.user,
            full_name="Candidate Test",
            phone_number="09120000001",
            account_type="candidate"
        )
        self.candidate = Candidate.objects.create(
            user=self.user,
            first_name="Candidate",
            last_name="Test"
        )
        self.client.force_authenticate(user=self.user)

    def test_candidate_profile_me(self):
        response = self.client.get("/api/candidates/me/")
        self.assertEqual(response.status_code, 200)

    def test_create_resume(self):
        response = self.client.post(
            "/api/resumes/",
            {
                "title": "رزومه برنامه‌نویسی",
                "summary": "رزومه بک‌اند",
                "is_active": True,
                "is_default": True
            },
            format="json"
        )
        self.assertEqual(response.status_code, 201)
        self.assertTrue(
            Resume.objects.filter(
                candidate=self.candidate,
                title="رزومه برنامه‌نویسی",
                is_default=True
            ).exists()
        )

    def test_only_one_default_resume(self):
        first = Resume.objects.create(
            candidate=self.candidate,
            title="رزومه اول",
            is_default=True
        )
        response = self.client.post(
            "/api/resumes/",
            {
                "title": "رزومه دوم",
                "is_active": True,
                "is_default": True
            },
            format="json"
        )
        self.assertEqual(response.status_code, 201)

        first.refresh_from_db()
        self.assertFalse(first.is_default)
        self.assertEqual(
            Resume.objects.filter(
                candidate=self.candidate,
                is_default=True
            ).count(),
            1
        )

    def test_deactivate_default_resume(self):
        resume = Resume.objects.create(
            candidate=self.candidate,
            title="رزومه فعال",
            is_active=True,
            is_default=True
        )
        response = self.client.patch(
            f"/api/resumes/{resume.id}/",
            {"is_active": False},
            format="json"
        )
        self.assertEqual(response.status_code, 200)
        resume.refresh_from_db()
        self.assertFalse(resume.is_active)
        self.assertFalse(resume.is_default)

    def test_inactive_resume_cannot_be_default(self):
        response = self.client.post(
            "/api/resumes/",
            {
                "title": "رزومه غیرفعال",
                "is_active": False,
                "is_default": True
            },
            format="json"
        )
        self.assertEqual(response.status_code, 400)

    def test_candidate_cannot_access_another_candidates_resume(self):
        other_user = User.objects.create_user(
            username="other_candidate",
            password="TestPass123!"
        )
        other_candidate = Candidate.objects.create(
            user=other_user,
            first_name="Other",
            last_name="Candidate"
        )
        other_resume = Resume.objects.create(
            candidate=other_candidate,
            title="رزومه شخص دیگر"
        )

        response = self.client.get(
            f"/api/resumes/{other_resume.id}/"
        )
        self.assertEqual(response.status_code, 404)

    def test_create_experience(self):
        response = self.client.post(
            "/api/experiences/",
            {
                "company_name": "شرکت تست",
                "job_title": "برنامه‌نویس بک‌اند",
                "description": "توضیحات",
                "start_date": "2023-01-01",
                "end_date": "2024-01-01",
                "is_current": False
            },
            format="json"
        )
        self.assertEqual(response.status_code, 201)

    def test_experience_end_date_before_start_date_is_rejected(self):
        response = self.client.post(
            "/api/experiences/",
            {
                "company_name": "شرکت تست",
                "job_title": "برنامه‌نویس",
                "start_date": "2024-01-01",
                "end_date": "2023-01-01",
                "is_current": False
            },
            format="json"
        )
        self.assertEqual(response.status_code, 400)

    def test_current_experience_cannot_have_end_date(self):
        response = self.client.post(
            "/api/experiences/",
            {
                "company_name": "شرکت تست",
                "job_title": "برنامه‌نویس",
                "start_date": "2024-01-01",
                "end_date": "2025-01-01",
                "is_current": True
            },
            format="json"
        )
        self.assertEqual(response.status_code, 400)

    def test_create_education(self):
        response = self.client.post(
            "/api/educations/",
            {
                "degree": "کارشناسی",
                "field_of_study": "مهندسی کامپیوتر",
                "university": "دانشگاه تست",
                "start_year": 1400,
                "end_year": 1404
            },
            format="json"
        )
        self.assertEqual(response.status_code, 201)

    def test_education_end_year_before_start_year_is_rejected(self):
        response = self.client.post(
            "/api/educations/",
            {
                "degree": "کارشناسی",
                "field_of_study": "مهندسی کامپیوتر",
                "university": "دانشگاه تست",
                "start_year": 1404,
                "end_year": 1400
            },
            format="json"
        )
        self.assertEqual(response.status_code, 400)

    def test_create_candidate_skill(self):
        skill = Skill.objects.create(name="Django")
        response = self.client.post(
            "/api/skills/",
            {
                "skill": str(skill.id),
                "proficiency_level": "متوسط",
                "years_of_experience": 2
            },
            format="json"
        )
        self.assertEqual(response.status_code, 201)

    def test_duplicate_candidate_skill_is_rejected(self):
        skill = Skill.objects.create(name="Python")
        self.candidate.candidate_skills.create(
            skill=skill,
            proficiency_level="متوسط",
            years_of_experience=1
        )
        response = self.client.post(
            "/api/skills/",
            {
                "skill": str(skill.id),
                "proficiency_level": "پیشرفته",
                "years_of_experience": 3
            },
            format="json"
        )
        self.assertEqual(response.status_code, 400)

    def test_employer_cannot_access_candidate_resume_endpoints(self):
        employer_user = User.objects.create_user(
            username="employer_test",
            password="TestPass123!"
        )
        UserProfile.objects.create(
            user=employer_user,
            full_name="Employer Test",
            phone_number="09120000002",
            account_type="employer"
        )
        company = Company.objects.create(name="شرکت تست")
        Employer.objects.create(
            user=employer_user,
            company=company,
            first_name="Employer",
            last_name="Test",
            position="مدیر"
        )

        self.client.force_authenticate(user=employer_user)
        response = self.client.get("/api/resumes/")
        self.assertEqual(response.status_code, 403)
