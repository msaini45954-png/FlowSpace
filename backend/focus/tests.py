from datetime import timedelta
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.utils import timezone
from django.utils.dateparse import parse_datetime

from rest_framework import status
from rest_framework.test import APIClient, APITestCase

from core.models import Task
from .models import FocusSession


User = get_user_model()


class FocusSessionAPITests(APITestCase):

    def setUp(self):
        self.user = User.objects.create_user(
            username="focus@example.com",
            email="focus@example.com",
            password="TestPassword123!",
        )

        self.other_user = User.objects.create_user(
            username="other@example.com",
            email="other@example.com",
            password="TestPassword123!",
        )

        self.client = APIClient()
        self.client.force_authenticate(user=self.user)

        self.other_client = APIClient()
        self.other_client.force_authenticate(user=self.other_user)

        self.base_url = "/api/v1/focus/sessions/"

    def create_session(self, duration=1500, task=None):
        data = {
            "session_type": "focus",
            "planned_duration_seconds": duration,
        }

        if task:
            data["task"] = task.id

        response = self.client.post(
            self.base_url,
            data,
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_201_CREATED,
        )

        return response.data

    def test_unauthenticated_user_cannot_access_sessions(self):
        client = APIClient()

        response = client.get(self.base_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_401_UNAUTHORIZED,
        )

    def test_user_can_start_focus_session(self):
        response = self.client.post(
            self.base_url,
            {
                "session_type": "focus",
                "planned_duration_seconds": 1500,
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_201_CREATED,
        )

        self.assertEqual(
            response.data["status"],
            "running",
        )

        self.assertEqual(
            response.data["session_type"],
            "focus",
        )

        self.assertEqual(
            response.data["planned_duration_seconds"],
            1500,
        )

        self.assertEqual(
            FocusSession.objects.filter(user=self.user).count(),
            1,
        )

    def test_session_duration_must_be_at_least_one_minute(self):
        response = self.client.post(
            self.base_url,
            {
                "session_type": "focus",
                "planned_duration_seconds": 30,
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    def test_user_can_link_own_task_to_session(self):
        task = Task.objects.create(
            user=self.user,
            title="Complete FlowSpace",
        )

        response = self.client.post(
            self.base_url,
            {
                "session_type": "focus",
                "planned_duration_seconds": 1500,
                "task": task.id,
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_201_CREATED,
        )

        self.assertEqual(
            response.data["task"],
            task.id,
        )

        self.assertEqual(
            response.data["task_title"],
            task.title,
        )

    def test_user_cannot_link_another_users_task(self):
        task = Task.objects.create(
            user=self.other_user,
            title="Private Task",
        )

        response = self.client.post(
            self.base_url,
            {
                "session_type": "focus",
                "planned_duration_seconds": 1500,
                "task": task.id,
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    def test_user_cannot_start_second_active_session(self):
        self.create_session()

        response = self.client.post(
            self.base_url,
            {
                "session_type": "focus",
                "planned_duration_seconds": 1500,
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    def test_user_can_pause_running_session(self):
        session = self.create_session()
        session_id = session["id"]

        started_at = parse_datetime(session["last_resumed_at"])
        pause_time = started_at + timedelta(seconds=120)

        with patch("focus.views.timezone.now", return_value=pause_time):
            response = self.client.post(
                f"{self.base_url}{session_id}/pause/"
            )

        self.assertEqual(
            response.status_code,
            status.HTTP_200_OK,
        )

        self.assertEqual(response.data["status"], "paused")
        self.assertEqual(response.data["elapsed_seconds"], 120)
        self.assertIsNone(response.data["last_resumed_at"])

    def test_user_can_resume_paused_session(self):
        session = self.create_session()
        session_id = session["id"]

        started_at = parse_datetime(session["last_resumed_at"])
        pause_time = started_at + timedelta(seconds=120)

        with patch("focus.views.timezone.now", return_value=pause_time):
            self.client.post(
                f"{self.base_url}{session_id}/pause/"
            )

        resume_time = pause_time + timedelta(minutes=5)

        with patch("focus.views.timezone.now", return_value=resume_time):
            response = self.client.post(
                f"{self.base_url}{session_id}/resume/"
            )

        self.assertEqual(
            response.status_code,
            status.HTTP_200_OK,
        )

        self.assertEqual(response.data["status"], "running")
        self.assertEqual(response.data["elapsed_seconds"], 120)

    def test_user_can_complete_running_session(self):
        session = self.create_session()
        session_id = session["id"]

        started_at = parse_datetime(session["last_resumed_at"])
        completion_time = started_at + timedelta(seconds=300)

        with patch(
            "focus.views.timezone.now",
            return_value=completion_time,
        ):
            response = self.client.post(
                f"{self.base_url}{session_id}/complete/"
            )

        self.assertEqual(
            response.status_code,
            status.HTTP_200_OK,
        )

        self.assertEqual(response.data["status"], "completed")
        self.assertEqual(response.data["elapsed_seconds"], 300)
        self.assertIsNotNone(response.data["ended_at"])

    def test_user_can_cancel_session(self):
        session = self.create_session()
        session_id = session["id"]

        response = self.client.post(
            f"{self.base_url}{session_id}/cancel/"
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_200_OK,
        )

        self.assertEqual(response.data["status"], "cancelled")
        self.assertIsNotNone(response.data["ended_at"])

    def test_user_can_only_see_own_sessions(self):
        own_session = self.create_session()

        other_session = FocusSession.objects.create(
            user=self.other_user,
            session_type=FocusSession.SessionType.FOCUS,
            planned_duration_seconds=1500,
            status=FocusSession.Status.RUNNING,
            last_resumed_at=timezone.now(),
        )

        response = self.client.get(self.base_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_200_OK,
        )

        session_ids = [item["id"] for item in response.data]

        self.assertIn(own_session["id"], session_ids)
        self.assertNotIn(other_session.id, session_ids)

    def test_user_cannot_access_another_users_session(self):
        other_session = FocusSession.objects.create(
            user=self.other_user,
            session_type=FocusSession.SessionType.FOCUS,
            planned_duration_seconds=1500,
            status=FocusSession.Status.RUNNING,
            last_resumed_at=timezone.now(),
        )

        response = self.client.get(
            f"{self.base_url}{other_session.id}/"
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_404_NOT_FOUND,
        )