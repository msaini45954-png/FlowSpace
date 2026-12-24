from django.contrib.auth import get_user_model
from django.template import response
from django.test import TestCase
from rest_framework.test import APIClient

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
