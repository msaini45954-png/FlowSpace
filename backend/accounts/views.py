from django.conf import settings
from django.http import JsonResponse
from django.middleware.csrf import get_token
from django.utils.decorators import method_decorator
from django.views.decorators.csrf import csrf_protect, ensure_csrf_cookie
from django.views.decorators.http import require_GET

from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from rest_framework_simplejwt.authentication import JWTAuthentication
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.serializers import TokenRefreshSerializer
from rest_framework_simplejwt.tokens import RefreshToken

from .serializers import (
    ChangePasswordSerializer,
    LoginSerializer,
    RegisterSerializer,
    UserPreferenceSerializer,
    UserProfileSerializer,
)

from .models import UserPreference
from .throttles import LoginAccountRateThrottle

REFRESH_COOKIE_NAME = "flowspace_refresh"
REFRESH_COOKIE_PATH = "/api/v1/auth/"


def _set_refresh_cookie(response, refresh_token):
    refresh_lifetime = settings.SIMPLE_JWT["REFRESH_TOKEN_LIFETIME"]

    response.set_cookie(
        key=REFRESH_COOKIE_NAME,
        value=str(refresh_token),
        max_age=int(refresh_lifetime.total_seconds()),
        httponly=True,
        secure=settings.REFRESH_COOKIE_SECURE,
        samesite=settings.REFRESH_COOKIE_SAMESITE,
        path=REFRESH_COOKIE_PATH,
    )

    return response


def _delete_refresh_cookie(response):
    response.delete_cookie(
        key=REFRESH_COOKIE_NAME,
        path=REFRESH_COOKIE_PATH,
        samesite=settings.REFRESH_COOKIE_SAMESITE,
    )

    return response


def _auth_response(user, http_status=status.HTTP_200_OK):
    refresh = RefreshToken.for_user(user)

    response = Response(
        {
            "access": str(refresh.access_token),
            "user": UserProfileSerializer(user).data,
        },
        status=http_status,
    )

    return _set_refresh_cookie(response, refresh)


@require_GET
@ensure_csrf_cookie
def csrf_bootstrap(request):
    """Return a masked CSRF token and ensure the matching CSRF cookie is set."""
    return JsonResponse({
        "csrfToken": get_token(request)
    })


@method_decorator(csrf_protect, name="dispatch")
class RegisterView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "auth"

    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        user = serializer.save()

        return _auth_response(
            user,
            http_status=status.HTTP_201_CREATED,
        )


@method_decorator(csrf_protect, name="dispatch")
class LoginView(APIView):
    authentication_classes = [JWTAuthentication]
    permission_classes = [AllowAny]
    throttle_classes = [
        ScopedRateThrottle,
        LoginAccountRateThrottle,
    ]
    throttle_scope = "auth"

    def post(self, request):
        serializer = LoginSerializer(
            data=request.data,
            context={"request": request},
        )

        serializer.is_valid(raise_exception=True)

        return _auth_response(
            serializer.validated_data["user"]
        )


@method_decorator(csrf_protect, name="dispatch")
class RefreshView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "auth_refresh"

    def post(self, request):
        raw_refresh = request.COOKIES.get(
            REFRESH_COOKIE_NAME
        )

        if not raw_refresh:
            return Response(
                {
                    "detail": (
                        "Refresh cookie is missing. "
                        "Please log in again."
                    )
                },
                status=status.HTTP_401_UNAUTHORIZED,
            )

        serializer = TokenRefreshSerializer(
            data={"refresh": raw_refresh}
        )

        try:
            serializer.is_valid(raise_exception=True)

        except TokenError:
            return Response(
                {
                    "detail": (
                        "Refresh token is invalid, expired, "
                        "or already used. Please log in again."
                    )
                },
                status=status.HTTP_401_UNAUTHORIZED,
            )

        new_refresh = serializer.validated_data.get(
            "refresh",
            raw_refresh,
        )

        response = Response({
            "access": serializer.validated_data["access"]
        })

        return _set_refresh_cookie(
            response,
            new_refresh,
        )


@method_decorator(csrf_protect, name="dispatch")
class LogoutView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]

    def post(self, request):
        raw_refresh = request.COOKIES.get(
            REFRESH_COOKIE_NAME
        )

        if raw_refresh:
            try:
                RefreshToken(raw_refresh).blacklist()

            except TokenError:
                # Expired, invalid, or already-blacklisted
                # tokens are treated as logged out.
                pass

        response = Response({
            "detail": "Logged out successfully."
        })

        return _delete_refresh_cookie(response)


class MeView(APIView):
    authentication_classes = [JWTAuthentication]
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response({
            "user": UserProfileSerializer(request.user).data
        })

    def patch(self, request):
        serializer = UserProfileSerializer(
            request.user,
            data=request.data,
            partial=True,
        )
        serializer.is_valid(raise_exception=True)
        serializer.save()

        return Response({
            "user": serializer.data
        }, status=status.HTTP_200_OK)

class ChangePasswordView(APIView):
    authentication_classes = [JWTAuthentication]
    permission_classes = [IsAuthenticated]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "password_change"

    def post(self, request):
        serializer = ChangePasswordSerializer(
            instance=request.user,
            data=request.data,
        )
        serializer.is_valid(raise_exception=True)
        serializer.save()

        return Response({
            "detail": "Password changed successfully."
        }, status=status.HTTP_200_OK)

class UserPreferencesView(APIView):
    authentication_classes = [JWTAuthentication]
    permission_classes = [IsAuthenticated]

    def get_preferences(self, user):
        preferences, _ = UserPreference.objects.get_or_create(
            user=user
        )
        return preferences

    def get(self, request):
        preferences = self.get_preferences(request.user)
        serializer = UserPreferenceSerializer(preferences)

        return Response({
            "preferences": serializer.data
        })

    def patch(self, request):
        preferences = self.get_preferences(request.user)

        serializer = UserPreferenceSerializer(
            preferences,
            data=request.data,
            partial=True,
        )
        serializer.is_valid(raise_exception=True)
        serializer.save()

        return Response({
            "preferences": serializer.data
        }, status=status.HTTP_200_OK)