
from django.urls import path

from .views import (
    CandidateListCreateView,
    CandidateMeView,
    ResumeListCreateAPIView,
    ResumeDetailAPIView,
    ExperienceListCreateAPIView,
    ExperienceDetailAPIView,
    EducationListCreateAPIView,
    EducationDetailAPIView,
    CandidateSkillListCreateAPIView,
    CandidateSkillDetailAPIView,
)

urlpatterns = [
    # Candidate
    path('candidates/', CandidateListCreateView.as_view(), name='candidate-list'),
    path('candidates/me/', CandidateMeView.as_view(), name='candidate-me'),

    # Resumes
    path('resumes/', ResumeListCreateAPIView.as_view(), name='resume-list-create'),
    path('resumes/<uuid:id>/', ResumeDetailAPIView.as_view(), name='resume-detail'),

    # Experiences
    path('experiences/', ExperienceListCreateAPIView.as_view(), name='experience-list-create'),
    path('experiences/<uuid:pk>/', ExperienceDetailAPIView.as_view(), name='experience-detail'),

    # Education
    path('educations/', EducationListCreateAPIView.as_view(), name='education-list-create'),
    path('educations/<uuid:pk>/', EducationDetailAPIView.as_view(), name='education-detail'),

    # Skills
    path('skills/', CandidateSkillListCreateAPIView.as_view(), name='candidate-skill-list-create'),
    path('skills/<uuid:pk>/', CandidateSkillDetailAPIView.as_view(), name='candidate-skill-detail'),
]
