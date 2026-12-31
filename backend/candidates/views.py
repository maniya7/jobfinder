from rest_framework import generics
from rest_framework.permissions import IsAuthenticated, IsAdminUser

from accounts.permissions import IsCandidateAccount
from accounts.utils import split_name

from .models import (
    Candidate,
    Resume,
    Experience,
    Education,
    CandidateSkill,
)

from .serializers import (
    CandidateProfileSerializer,
    CandidateSerializer,
    ResumeSerializer,
    ExperienceSerializer,
    EducationSerializer,
    CandidateSkillSerializer,
)

class CandidateListCreateView(generics.ListAPIView):
    queryset = Candidate.objects.all()
    serializer_class = CandidateSerializer
    permission_classes = [IsAdminUser]

class CandidateMeView(generics.RetrieveUpdateAPIView):
    serializer_class = CandidateProfileSerializer
    permission_classes = [IsAuthenticated, IsCandidateAccount]
    http_method_names = ['get', 'patch', 'head', 'options']

    def get_object(self):
        user = self.request.user
        first_name, last_name = split_name(user.profile.full_name)
        candidate, _ = Candidate.objects.get_or_create(
            user=user,
            defaults={"first_name": first_name, "last_name": last_name},
        )
        return candidate


class ResumeListCreateAPIView(generics.ListCreateAPIView):
    serializer_class = ResumeSerializer
    permission_classes = [IsAuthenticated, IsCandidateAccount]

    def get_queryset(self):
        return Resume.objects.filter(
            candidate=self.request.user.candidate
        ).order_by("-created_at")


class ResumeDetailAPIView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = ResumeSerializer
    permission_classes = [IsAuthenticated, IsCandidateAccount]
    lookup_field = "id"

    def get_queryset(self):
        return Resume.objects.filter(
            candidate=self.request.user.candidate
        )


class ExperienceListCreateAPIView(generics.ListCreateAPIView):
    serializer_class = ExperienceSerializer
    permission_classes = [IsAuthenticated, IsCandidateAccount]

    def get_queryset(self):
        return Experience.objects.filter(
            candidate=self.request.user.candidate
        ).order_by("-start_date")

    def perform_create(self, serializer):
        serializer.save(candidate=self.request.user.candidate)


class ExperienceDetailAPIView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = ExperienceSerializer
    permission_classes = [IsAuthenticated, IsCandidateAccount]

    def get_queryset(self):
        return Experience.objects.filter(
            candidate=self.request.user.candidate
        )


class EducationListCreateAPIView(generics.ListCreateAPIView):
    serializer_class = EducationSerializer
    permission_classes = [IsAuthenticated, IsCandidateAccount]

    def get_queryset(self):
        return Education.objects.filter(
            candidate=self.request.user.candidate
        ).order_by("-start_year")

    def perform_create(self, serializer):
        serializer.save(candidate=self.request.user.candidate)


class EducationDetailAPIView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = EducationSerializer
    permission_classes = [IsAuthenticated, IsCandidateAccount]

    def get_queryset(self):
        return Education.objects.filter(
            candidate=self.request.user.candidate
        )


class CandidateSkillListCreateAPIView(generics.ListCreateAPIView):
    serializer_class = CandidateSkillSerializer
    permission_classes = [IsAuthenticated, IsCandidateAccount]

    def get_queryset(self):
        return CandidateSkill.objects.filter(
            candidate=self.request.user.candidate
        )

    def perform_create(self, serializer):
        serializer.save(candidate=self.request.user.candidate)


class CandidateSkillDetailAPIView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = CandidateSkillSerializer
    permission_classes = [IsAuthenticated, IsCandidateAccount]

    def get_queryset(self):
        return CandidateSkill.objects.filter(
            candidate=self.request.user.candidate
        )


