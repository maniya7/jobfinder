from django.contrib.auth.models import User
from rest_framework.test import APITestCase

from accounts.models import UserProfile
from candidates.models import Candidate, Resume
from companies.models import Company, Employer
from jobs.models import Job, JobApplication


class JobAPITests(APITestCase):
    def setUp(self):
        self.candidate_user = User.objects.create_user(
            username="candidate_job_test",
            email="candidate_job@example.com",
            password="TestPass123!"
        )
        UserProfile.objects.create(
            user=self.candidate_user,
            full_name="Candidate Job",
            phone_number="09121111111",
            account_type="candidate"
        )
        self.candidate = Candidate.objects.create(
            user=self.candidate_user,
            first_name="Candidate",
            last_name="Job"
        )

        self.employer_user = User.objects.create_user(
            username="employer_job_test",
            email="employer_job@example.com",
            password="TestPass123!"
        )
        UserProfile.objects.create(
            user=self.employer_user,
            full_name="Employer Job",
            phone_number="09122222222",
            account_type="employer"
        )
        self.company = Company.objects.create(
            name="شرکت تست",
            brand_name="برند تست"
        )
        self.employer = Employer.objects.create(
            user=self.employer_user,
            company=self.company,
            first_name="Employer",
            last_name="Job",
            position="مدیر"
        )

        self.job = Job.objects.create(
            employer=self.employer,
            title="برنامه‌نویس پایتون",
            description="توضیحات آگهی",
            employment_type="full_time",
            category="فناوری اطلاعات",
            work_schedule="تمام وقت",
            work_style="حضوری",
            location="تهران",
            salary_min=20000000,
            salary_max=40000000,
            experience_required=2,
            status="active",
            is_active=True
        )

        self.resume = Resume.objects.create(
            candidate=self.candidate,
            title="رزومه پیش‌فرض",
            is_active=True,
            is_default=True
        )

    def authenticate_candidate(self):
        self.client.force_authenticate(user=self.candidate_user)

    def authenticate_employer(self):
        self.client.force_authenticate(user=self.employer_user)

    def test_employer_can_create_job(self):
        self.authenticate_employer()
        response = self.client.post(
            "/api/jobs/create/",
            {
                "title": "توسعه‌دهنده جنگو",
                "description": "شرح موقعیت شغلی",
                "employment_type": "full_time",
                "category": "فناوری اطلاعات",
                "work_schedule": "تمام وقت",
                "work_style": "حضوری",
                "location": "تهران",
                "salary_min": 20000000,
                "salary_max": 30000000,
                "experience_required": 1
            },
            format="json"
        )
        self.assertEqual(response.status_code, 201)
        self.assertTrue(
            Job.objects.filter(
                employer=self.employer,
                title="توسعه‌دهنده جنگو"
            ).exists()
        )

    def test_candidate_cannot_create_job(self):
        self.authenticate_candidate()
        response = self.client.post(
            "/api/jobs/create/",
            {
                "title": "آگهی غیرمجاز",
                "description": "توضیحات",
                "location": "تهران"
            },
            format="json"
        )
        self.assertEqual(response.status_code, 403)

    def test_employer_can_activate_and_deactivate_own_job(self):
        self.authenticate_employer()

        response = self.client.patch(
            f"/api/jobs/my-jobs/{self.job.id}/status/",
            {"status": "draft"},
            format="json"
        )
        self.assertEqual(response.status_code, 200)

        self.job.refresh_from_db()
        self.assertEqual(self.job.status, "draft")
        self.assertFalse(self.job.is_active)

        response = self.client.patch(
            f"/api/jobs/my-jobs/{self.job.id}/status/",
            {"status": "active"},
            format="json"
        )
        self.assertEqual(response.status_code, 200)

        self.job.refresh_from_db()
        self.assertEqual(self.job.status, "active")
        self.assertTrue(self.job.is_active)

    def test_employer_cannot_change_another_employers_job(self):
        other_user = User.objects.create_user(
            username="other_employer",
            password="TestPass123!"
        )
        UserProfile.objects.create(
            user=other_user,
            full_name="Other Employer",
            phone_number="09123333333",
            account_type="employer"
        )
        other_company = Company.objects.create(name="شرکت دیگر")
        other_employer = Employer.objects.create(
            user=other_user,
            company=other_company,
            first_name="Other",
            last_name="Employer",
            position="مدیر"
        )
        other_job = Job.objects.create(
            employer=other_employer,
            title="آگهی شرکت دیگر",
            description="توضیحات",
            location="تهران"
        )

        self.authenticate_employer()
        response = self.client.patch(
            f"/api/jobs/my-jobs/{other_job.id}/status/",
            {"status": "active"},
            format="json"
        )
        self.assertEqual(response.status_code, 404)

    def test_public_job_list_returns_active_jobs(self):
        response = self.client.get("/api/jobs/list/")
        self.assertEqual(response.status_code, 200)

        results = response.data if isinstance(response.data, list) else response.data.get("results", [])
        returned_ids = [str(item["id"]) for item in results]
        self.assertIn(str(self.job.id), returned_ids)

    def test_job_search_by_title(self):
        response = self.client.get(
            "/api/jobs/list/?q=پایتون"
        )
        self.assertEqual(response.status_code, 200)

        results = response.data if isinstance(response.data, list) else response.data.get("results", [])
        returned_ids = [str(item["id"]) for item in results]
        self.assertIn(str(self.job.id), returned_ids)

    def test_job_filter_by_employment(self):
        response = self.client.get(
            "/api/jobs/list/?employment=fullday"
        )
        self.assertEqual(response.status_code, 200)

        results = response.data if isinstance(response.data, list) else response.data.get("results", [])
        returned_ids = [str(item["id"]) for item in results]
        self.assertIn(str(self.job.id), returned_ids)

    def test_job_list_does_not_return_draft_jobs(self):
        draft_job = Job.objects.create(
            employer=self.employer,
            title="آگهی پیش‌نویس",
            description="توضیحات",
            location="تهران",
            status="draft",
            is_active=False
        )
        response = self.client.get("/api/jobs/list/")
        self.assertEqual(response.status_code, 200)

        results = response.data if isinstance(response.data, list) else response.data.get("results", [])
        returned_ids = [str(item["id"]) for item in results]
        self.assertNotIn(str(draft_job.id), returned_ids)

    def test_candidate_can_apply_with_default_resume_automatically(self):
        self.authenticate_candidate()
        response = self.client.post(
            "/api/jobs/apply/",
            {
                "job": str(self.job.id),
                "cover_letter": "متن معرفی"
            },
            format="json"
        )
        self.assertEqual(response.status_code, 201)

        application = JobApplication.objects.get(
            candidate=self.candidate,
            job=self.job
        )
        self.assertEqual(application.resume, self.resume)

    def test_candidate_cannot_apply_twice_for_same_job(self):
        JobApplication.objects.create(
            candidate=self.candidate,
            job=self.job,
            resume=self.resume
        )
        self.authenticate_candidate()

        response = self.client.post(
            "/api/jobs/apply/",
            {"job": str(self.job.id)},
            format="json"
        )
        self.assertEqual(response.status_code, 400)

    def test_candidate_cannot_apply_with_another_candidates_resume(self):
        other_user = User.objects.create_user(
            username="another_candidate",
            password="TestPass123!"
        )
        other_candidate = Candidate.objects.create(
            user=other_user,
            first_name="Another",
            last_name="Candidate"
        )
        other_resume = Resume.objects.create(
            candidate=other_candidate,
            title="رزومه متعلق به دیگری"
        )

        self.authenticate_candidate()
        response = self.client.post(
            "/api/jobs/apply/",
            {
                "job": str(self.job.id),
                "resume": str(other_resume.id)
            },
            format="json"
        )
        self.assertEqual(response.status_code, 400)

    def test_candidate_cannot_apply_for_inactive_job(self):
        inactive_job = Job.objects.create(
            employer=self.employer,
            title="آگهی غیرفعال",
            description="توضیحات",
            location="تهران",
            status="draft",
            is_active=False
        )

        self.authenticate_candidate()
        response = self.client.post(
            "/api/jobs/apply/",
            {"job": str(inactive_job.id)},
            format="json"
        )
        self.assertEqual(response.status_code, 400)

    def test_candidate_can_cancel_pending_application(self):
        application = JobApplication.objects.create(
            candidate=self.candidate,
            job=self.job,
            resume=self.resume,
            status="pending"
        )

        self.authenticate_candidate()
        response = self.client.delete(
            f"/api/jobs/my-applications/{application.id}/cancel/"
        )
        self.assertEqual(response.status_code, 204)
        self.assertFalse(
            JobApplication.objects.filter(pk=application.id).exists()
        )

    def test_candidate_cannot_cancel_reviewed_application(self):
        application = JobApplication.objects.create(
            candidate=self.candidate,
            job=self.job,
            resume=self.resume,
            status="reviewed"
        )

        self.authenticate_candidate()
        response = self.client.delete(
            f"/api/jobs/my-applications/{application.id}/cancel/"
        )
        self.assertEqual(response.status_code, 400)
        self.assertTrue(
            JobApplication.objects.filter(pk=application.id).exists()
        )

    def test_employer_can_see_received_applications(self):
        JobApplication.objects.create(
            candidate=self.candidate,
            job=self.job,
            resume=self.resume
        )

        self.authenticate_employer()
        response = self.client.get("/api/jobs/applications/received/")
        self.assertEqual(response.status_code, 200)

        results = response.data if isinstance(response.data, list) else response.data.get("results", [])
        self.assertEqual(len(results), 1)

    def test_employer_can_update_application_status(self):
        application = JobApplication.objects.create(
            candidate=self.candidate,
            job=self.job,
            resume=self.resume
        )

        self.authenticate_employer()
        response = self.client.patch(
            f"/api/jobs/applications/{application.id}/status/",
            {"status": "reviewed"},
            format="json"
        )
        self.assertEqual(response.status_code, 200)

        application.refresh_from_db()
        self.assertEqual(application.status, "reviewed")

    def test_employer_cannot_update_another_employers_application(self):
        other_company = Company.objects.create(name="شرکت دوم")
        other_employer_user = User.objects.create_user(
            username="third_employer",
            password="TestPass123!"
        )
        UserProfile.objects.create(
            user=other_employer_user,
            full_name="Third Employer",
            phone_number="09124444444",
            account_type="employer"
        )
        other_employer = Employer.objects.create(
            user=other_employer_user,
            company=other_company,
            first_name="Third",
            last_name="Employer",
            position="مدیر"
        )
        other_job = Job.objects.create(
            employer=other_employer,
            title="آگهی دوم",
            description="توضیحات",
            location="تهران",
            status="active",
            is_active=True
        )
        other_application = JobApplication.objects.create(
            candidate=self.candidate,
            job=other_job,
            resume=self.resume
        )

        self.authenticate_employer()
        response = self.client.patch(
            f"/api/jobs/applications/{other_application.id}/status/",
            {"status": "reviewed"},
            format="json"
        )
        self.assertEqual(response.status_code, 404)
