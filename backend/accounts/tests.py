from django.contrib.auth import get_user_model
from django.template import response
from django.test import TestCase
from rest_framework.test import APIClient
from .models import UserPreference
from django.core.cache import cache
from django.test import override_settings

User = get_user_model()


class AuthEndpointTests(TestCase):
    def setUp(self):
        self.client = APIClient(enforce_csrf_checks=True)
        csrf_response = self.client.get("/api/v1/auth/csrf/")
        self.csrf_token = csrf_response.json()["csrfToken"]
        self.csrf_headers = {"HTTP_X_CSRFTOKEN": self.csrf_token}

    def test_register_login_me_refresh_logout_flow(self):
        register_response = self.client.post(
            "/api/v1/auth/register/",
            {
                "full_name": "FlowSpace Test",
                "email": "test@example.com",
                "password": "FlowSpace-Test-Password-93!",
                "confirm_password": "FlowSpace-Test-Password-93!",
            },
            format="json",
            **self.csrf_headers,
        )
        self.assertEqual(register_response.status_code, 201, register_response.data)
        self.assertIn("flowspace_refresh", register_response.cookies)
        access_token = register_response.data["access"]

        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {access_token}")
        me_response = self.client.get("/api/v1/auth/me/")
        self.assertEqual(me_response.status_code, 200)
        self.assertEqual(me_response.data["user"]["email"], "test@example.com")

        self.client.credentials()
        refresh_response = self.client.post(
            "/api/v1/auth/refresh/", {}, format="json", **self.csrf_headers
        )
        self.assertEqual(refresh_response.status_code, 200, refresh_response.data)
        self.assertIn("access", refresh_response.data)
        self.assertNotIn("refresh", refresh_response.data)

        logout_response = self.client.post(
            "/api/v1/auth/logout/", {}, format="json", **self.csrf_headers
        )
        self.assertEqual(logout_response.status_code, 200)

    def test_login_rejects_wrong_password(self):
        User.objects.create_user(
            username="login@example.com",
            email="login@example.com",
            password="Correct-Password-93!",
        )
        response = self.client.post(
            "/api/v1/auth/login/",
            {"email": "login@example.com", "password": "wrong-password"},
            format="json",
            **self.csrf_headers,
        )
        self.assertEqual(response.status_code, 401)


class ProfileEndpointTests(TestCase):
    def setUp(self):
        self.client = APIClient()

        self.user = User.objects.create_user(
            username="profile@example.com",
            email="profile@example.com",
            first_name="Original Name",
            password="Profile-Test-Password-93!",
        )

        self.client.force_authenticate(user=self.user)

    def test_get_profile(self):
        response = self.client.get("/api/v1/auth/me/")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            response.data["user"]["full_name"],
            "Original Name",
        )
        self.assertEqual(
            response.data["user"]["email"],
            "profile@example.com",
        )

    def test_update_full_name_and_email(self):
        response = self.client.patch(
            "/api/v1/auth/me/",
            {
                "full_name": "Updated Name",
                "email": "NEW@example.com",
            },
            format="json",
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            response.data["user"]["full_name"],
            "Updated Name",
        )
        self.assertEqual(
            response.data["user"]["email"],
            "new@example.com",
        )

        self.user.refresh_from_db()

        self.assertEqual(self.user.first_name, "Updated Name")
        self.assertEqual(self.user.email, "new@example.com")
        self.assertEqual(self.user.username, "new@example.com")

    def test_update_only_full_name(self):
        response = self.client.patch(
            "/api/v1/auth/me/",
            {"full_name": "Only Name Updated"},
            format="json",
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            response.data["user"]["full_name"],
            "Only Name Updated",
        )
        self.assertEqual(
            response.data["user"]["email"],
            "profile@example.com",
        )

    def test_duplicate_email_is_rejected(self):
        User.objects.create_user(
            username="another@example.com",
            email="another@example.com",
            password="Another-Test-Password-93!",
        )

        response = self.client.patch(
            "/api/v1/auth/me/",
            {"email": "another@example.com"},
            format="json",
        )

        self.assertEqual(response.status_code, 400)

        self.user.refresh_from_db()
        self.assertEqual(self.user.email, "profile@example.com")

    def test_unauthenticated_profile_access_is_rejected(self):
        self.client.force_authenticate(user=None)

        response = self.client.patch(
            "/api/v1/auth/me/",
            {"full_name": "Unauthorized Update"},
            format="json",
        )

        self.assertEqual(response.status_code, 401)

class ChangePasswordEndpointTests(TestCase):
    def setUp(self):
        self.client = APIClient()

        self.user = User.objects.create_user(
            username="password@example.com",
            email="password@example.com",
            password="Current-Password-93!",
        )

        self.client.force_authenticate(user=self.user)

    def test_change_password_successfully(self):
        response = self.client.post(
            "/api/v1/auth/change-password/",
            {
                "old_password": "Current-Password-93!",
                "new_password": "Updated-Strong-Password-93!",
                "confirm_new_password": "Updated-Strong-Password-93!",
            },
            format="json",
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            response.data["detail"],
            "Password changed successfully.",
        )

        self.user.refresh_from_db()
        self.assertTrue(
            self.user.check_password("Updated-Strong-Password-93!")
        )
        self.assertFalse(
            self.user.check_password("Current-Password-93!")
        )

    def test_incorrect_old_password_is_rejected(self):
        response = self.client.post(
            "/api/v1/auth/change-password/",
            {
                "old_password": "Wrong-Password-93!",
                "new_password": "Updated-Strong-Password-93!",
                "confirm_new_password": "Updated-Strong-Password-93!",
            },
            format="json",
        )

        self.assertEqual(response.status_code, 400)

        self.user.refresh_from_db()
        self.assertTrue(
            self.user.check_password("Current-Password-93!")
        )

    def test_password_mismatch_is_rejected(self):
        response = self.client.post(
            "/api/v1/auth/change-password/",
            {
                "old_password": "Current-Password-93!",
                "new_password": "Updated-Strong-Password-93!",
                "confirm_new_password": "Different-Password-93!",
            },
            format="json",
        )

        self.assertEqual(response.status_code, 400)

    def test_weak_new_password_is_rejected(self):
        response = self.client.post(
            "/api/v1/auth/change-password/",
            {
                "old_password": "Current-Password-93!",
                "new_password": "123",
                "confirm_new_password": "123",
            },
            format="json",
        )

        self.assertEqual(response.status_code, 400)

    def test_unauthenticated_password_change_is_rejected(self):
        self.client.force_authenticate(user=None)

        response = self.client.post(
            "/api/v1/auth/change-password/",
            {
                "old_password": "Current-Password-93!",
                "new_password": "Updated-Strong-Password-93!",
                "confirm_new_password": "Updated-Strong-Password-93!",
            },
            format="json",
        )

        self.assertEqual(response.status_code, 401)

class UserPreferencesEndpointTests(TestCase):
    def setUp(self):
        self.client = APIClient()

        self.user = User.objects.create_user(
            username="preferences@example.com",
            email="preferences@example.com",
            password="Preferences-Test-Password-93!",
        )

        self.client.force_authenticate(user=self.user)

        self.url = "/api/v1/auth/preferences/"

    def test_get_preferences_creates_default_preferences(self):
        response = self.client.get(self.url)

        self.assertEqual(response.status_code, 200)
        self.assertTrue(
            response.data["preferences"]["in_app_notifications_enabled"]
        )
        self.assertTrue(
            response.data["preferences"]["task_email_reminders_enabled"]
        )
        self.assertTrue(
            response.data["preferences"]["document_email_reminders_enabled"]
        )
        self.assertTrue(
            UserPreference.objects.filter(user=self.user).exists()
        )

    def test_update_all_preferences(self):
        response = self.client.patch(
            self.url,
            {
                "in_app_notifications_enabled": False,
                "task_email_reminders_enabled": False,
                "document_email_reminders_enabled": True,
            },
            format="json",
        )

        self.assertEqual(response.status_code, 200)
        self.assertFalse(
            response.data["preferences"]["in_app_notifications_enabled"]
        )
        self.assertFalse(
            response.data["preferences"]["task_email_reminders_enabled"]
        )
        self.assertTrue(
            response.data["preferences"]["document_email_reminders_enabled"]
        )

    def test_update_single_preference(self):
        response = self.client.patch(
            self.url,
            {"task_email_reminders_enabled": False},
            format="json",
        )

        self.assertEqual(response.status_code, 200)
        self.assertFalse(
            response.data["preferences"]["task_email_reminders_enabled"]
        )
        self.assertTrue(
            response.data["preferences"]["in_app_notifications_enabled"]
        )
        self.assertTrue(
            response.data["preferences"]["document_email_reminders_enabled"]
        )

    def test_preferences_are_user_specific(self):
        other_user = User.objects.create_user(
            username="other@example.com",
            email="other@example.com",
            password="Other-Test-Password-93!",
        )

        response = self.client.patch(
            self.url,
            {"in_app_notifications_enabled": False},
            format="json",
        )

        self.assertEqual(response.status_code, 200)

        other_preferences, _ = UserPreference.objects.get_or_create(
            user=other_user
        )

        self.assertTrue(other_preferences.in_app_notifications_enabled)

    def test_unauthenticated_preferences_access_is_rejected(self):
        self.client.force_authenticate(user=None)

        response = self.client.get(self.url)

        self.assertEqual(response.status_code, 401)

@override_settings(
    CACHES={
        "default": {
            "BACKEND": "django.core.cache.backends.locmem.LocMemCache",
            "LOCATION": "flowspace-auth-throttle-tests",
        }
    }
)
class AuthThrottleRegressionTests(TestCase):
    def setUp(self):
        cache.clear()

    def test_login_ip_throttle_ignores_rotating_forwarded_for_headers(self):
        client = APIClient(enforce_csrf_checks=True)

        csrf_response = client.get("/api/v1/auth/csrf/")
        csrf_token = csrf_response.json()["csrfToken"]

        for attempt in range(11):
            response = client.post(
                "/api/v1/auth/login/",
                {
                    "email": f"user{attempt}@example.com",
                    "password": "Wrong-Password-93!",
                },
                format="json",
                HTTP_X_CSRFTOKEN=csrf_token,
                HTTP_X_FORWARDED_FOR=f"198.51.100.{attempt + 1}",
            )

            if attempt < 10:
                self.assertEqual(response.status_code, 401)
            else:
                self.assertEqual(response.status_code, 429)

    def test_login_account_throttle_applies_across_rotating_ips(self):
        User.objects.create_user(
            username="throttle@example.com",
            email="throttle@example.com",
            password="Correct-Password-93!",
        )

        client = APIClient(enforce_csrf_checks=True)

        csrf_response = client.get("/api/v1/auth/csrf/")
        csrf_token = csrf_response.json()["csrfToken"]

        for attempt in range(6):
            response = client.post(
                "/api/v1/auth/login/",
                {
                    "email": "throttle@example.com",
                    "password": "Wrong-Password-93!",
                },
                format="json",
                HTTP_X_CSRFTOKEN=csrf_token,
                HTTP_X_FORWARDED_FOR=f"198.51.100.{attempt + 1}",
            )

            if attempt < 5:
                self.assertEqual(response.status_code, 401)
            else:
                self.assertEqual(response.status_code, 429)

    def test_password_change_is_rate_limited(self):
        user = User.objects.create_user(
            username="password-throttle@example.com",
            email="password-throttle@example.com",
            password="Current-Password-93!",
        )

        client = APIClient()
        client.force_authenticate(user=user)

        payload = {
            "old_password": "Wrong-Password-93!",
            "new_password": "Updated-Strong-Password-93!",
            "confirm_new_password": "Updated-Strong-Password-93!",
        }

        for attempt in range(6):
            response = client.post(
                "/api/v1/auth/change-password/",
                payload,
                format="json",
            )

            if attempt < 5:
                self.assertEqual(response.status_code, 400)
            else:
                self.assertEqual(response.status_code, 429)