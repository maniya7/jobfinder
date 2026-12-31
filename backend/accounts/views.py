from django.contrib.auth.models import User
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken

from .models import UserProfile
from .serializers import LoginSerializer, RegisterSerializer
from .utils import REMEMBER_ME_LIFETIME, build_auth_response, normalize_phone


class RegisterAPIView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()

        remember = serializer.validated_data["remember"]
        return Response(
            build_auth_response(user, remember),
            status=status.HTTP_201_CREATED
        )


class LoginAPIView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = LoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        identifier = serializer.validated_data["identifier"].strip()
        password = serializer.validated_data["password"]
        remember_me = serializer.validated_data["remember_me"]

        # پیدا کردن کاربر با ایمیل یا موبایل
        user = None
        if "@" in identifier:
            user = User.objects.filter(email__iexact=identifier).first()
        else:
            phone = normalize_phone(identifier)
            if phone:
                profile = UserProfile.objects.filter(phone_number=phone).first()
                if profile:
                    user = profile.user

        # یک پیام کلی برای همه‌ی حالت‌های اشتباه
        if user is None or not user.is_active or not user.check_password(password):
            return Response(
                {"detail": "اطلاعات ورود نادرست است."},
                status=status.HTTP_401_UNAUTHORIZED
            )

        return Response(
            build_auth_response(user, remember_me),
            status=status.HTTP_200_OK
        )


class MeAPIView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = request.user
        profile = getattr(user, "profile", None)

        return Response(
            {
                "id": user.id,
                "email": user.email,
                "full_name": profile.full_name if profile else "",
                "phone_number": profile.phone_number if profile else "",
                "account_type": profile.account_type if profile else None,
            },
            status=status.HTTP_200_OK
        )