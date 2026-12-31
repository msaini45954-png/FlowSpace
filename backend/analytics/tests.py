from decimal import Decimal
from datetime import timedelta

from django.contrib.auth import get_user_model
from django.utils import timezone

from rest_framework import status
from rest_framework.test import APIClient, APITestCase

from core.models import Project, Task
from focus.models import FocusSession
from goals.models import Goal


User = get_user_model()


class AnalyticsAPITests(APITestCase):

    def setUp(self):
        self.user = User.objects.create_user(
            username="analytics@example.com",
            email="analytics@example.com",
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
        self.other_client.force_authenticate(
            user=self.other_user
        )

        self.base_url = "/api/v1/analytics/"

        self.now = timezone.now()

    def create_goal(self, title, target, current):
        return Goal.objects.create(
            user=self.user,
            title=title,
            target_value=Decimal(str(target)),
            current_value=Decimal(str(current)),
            unit="projects",
        )

    def create_focus_session(
        self,
        session_type="focus",
        elapsed_seconds=1800,
        started_at=None,
        user=None,
    ):
        started_at = started_at or self.now

        return FocusSession.objects.create(
            user=user or self.user,
            session_type=session_type,
            status=FocusSession.Status.COMPLETED,
            planned_duration_seconds=max(
                elapsed_seconds, 60
            ),
            elapsed_seconds=elapsed_seconds,
            started_at=started_at,
            ended_at=started_at + timedelta(
                seconds=elapsed_seconds
            ),
        )

    def test_unauthenticated_user_cannot_access_analytics(self):
        client = APIClient()

        response = client.get(self.base_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_401_UNAUTHORIZED,
        )

    def test_analytics_returns_correct_task_statistics(self):
        Task.objects.create(
            user=self.user,
            title="Completed Task",
            status=Task.Status.COMPLETED,
        )

        Task.objects.create(
            user=self.user,
            title="In Progress Task",
            status=Task.Status.IN_PROGRESS,
        )

        Task.objects.create(
            user=self.user,
            title="Pending Task",
            status=Task.Status.PENDING,
        )

        response = self.client.get(self.base_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_200_OK,
        )

        self.assertEqual(
            response.data["tasks"]["total"], 3
        )

        self.assertEqual(
            response.data["tasks"]["completed"], 1
        )

        self.assertEqual(
            response.data["tasks"]["in_progress"], 1
        )

        self.assertEqual(
            response.data["tasks"]["pending"], 1
        )

        self.assertEqual(
            response.data["tasks"]["completion_rate"],
            33.33,
        )

    def test_analytics_returns_correct_project_statistics(self):
        project = Project.objects.create(
            user=self.user,
            name="Portfolio Project",
        )

        Project.objects.create(
            user=self.user,
            name="Empty Project",
        )

        Task.objects.create(
            user=self.user,
            project=project,
            title="Completed Project Task",
            status=Task.Status.COMPLETED,
        )

        Task.objects.create(
            user=self.user,
            project=project,
            title="Pending Project Task",
            status=Task.Status.PENDING,
        )

        response = self.client.get(self.base_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_200_OK,
        )

        self.assertEqual(
            response.data["projects"]["total"], 2
        )

        self.assertEqual(
            response.data["projects"]["average_progress"],
            25.0,
        )

        project_items = {
            item["name"]: item
            for item in response.data["projects"]["items"]
        }

        self.assertEqual(
            project_items["Portfolio Project"]["progress"],
            50.0,
        )

        self.assertEqual(
            project_items["Empty Project"]["progress"],
            0,
        )

    def test_analytics_returns_correct_focus_statistics(self):
        self.create_focus_session(
            elapsed_seconds=1800,
        )

        self.create_focus_session(
            elapsed_seconds=600,
            started_at=self.now - timedelta(days=2),
        )

        self.create_focus_session(
            session_type=FocusSession.SessionType.SHORT_BREAK,
            elapsed_seconds=900,
        )

        response = self.client.get(self.base_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_200_OK,
        )

        self.assertEqual(
            response.data["focus"]["total_focus_minutes"],
            40,
        )

        self.assertEqual(
            response.data["focus"]["completed_sessions"],
            2,
        )

        self.assertEqual(
            response.data["focus"]["today_focus_minutes"],
            30,
        )

        self.assertEqual(
            response.data["focus"]["today_completed_sessions"],
            1,
        )

    def test_analytics_returns_correct_goal_statistics(self):
        self.create_goal(
            "Learn Python",
            target=10,
            current=0,
        )

        self.create_goal(
            "Build Projects",
            target=4,
            current=2,
        )

        self.create_goal(
            "Complete Portfolio",
            target=6,
            current=6,
        )

        response = self.client.get(self.base_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_200_OK,
        )

        self.assertEqual(
            response.data["goals"]["total"], 3
        )

        self.assertEqual(
            response.data["goals"]["not_started"], 1
        )

        self.assertEqual(
            response.data["goals"]["in_progress"], 1
        )

        self.assertEqual(
            response.data["goals"]["completed"], 1
        )

        self.assertEqual(
            response.data["goals"]["average_progress"],
            50.0,
        )

    def test_analytics_only_includes_authenticated_users_data(self):
        Task.objects.create(
            user=self.other_user,
            title="Another User Task",
        )

        Project.objects.create(
            user=self.other_user,
            name="Another User Project",
        )

        Goal.objects.create(
            user=self.other_user,
            title="Another User Goal",
            target_value=Decimal("5"),
            current_value=Decimal("5"),
            unit="projects",
        )

        self.create_focus_session(
            elapsed_seconds=3600,
            user=self.other_user,
        )

        response = self.client.get(self.base_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_200_OK,
        )

        self.assertEqual(
            response.data["tasks"]["total"], 0
        )

        self.assertEqual(
            response.data["projects"]["total"], 0
        )

        self.assertEqual(
            response.data["goals"]["total"], 0
        )

        self.assertEqual(
            response.data["focus"]["total_focus_minutes"],
            0,
        )

    def test_analytics_supports_valid_date_ranges(self):
        for period in [7, 30, 90]:

            with self.subTest(period=period):

                response = self.client.get(
                    self.base_url,
                    {"period_days": period},
                )

                self.assertEqual(
                    response.status_code,
                    status.HTTP_200_OK,
                )

                self.assertEqual(
                    response.data["period_days"],
                    period,
                )

                self.assertEqual(
                    len(response.data["daily_activity"]),
                    period,
                )

    def test_analytics_rejects_invalid_date_ranges(self):
        for period in ["0", "14", "abc"]:

            with self.subTest(period=period):

                response = self.client.get(
                    self.base_url,
                    {"period_days": period},
                )

                self.assertEqual(
                    response.status_code,
                    status.HTTP_400_BAD_REQUEST,
                )

    def test_empty_analytics_returns_zero_statistics(self):
        response = self.client.get(self.base_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_200_OK,
        )

        self.assertEqual(
            response.data["tasks"]["total"], 0
        )

        self.assertEqual(
            response.data["projects"]["total"], 0
        )

        self.assertEqual(
            response.data["focus"]["total_focus_minutes"],
            0,
        )

        self.assertEqual(
            response.data["goals"]["total"], 0
        )

        self.assertEqual(
            len(response.data["daily_activity"]), 7
        )

    def test_daily_activity_contains_recent_task_and_focus_data(self):
        Task.objects.create(
            user=self.user,
            title="Today's Task",
        )

        self.create_focus_session(
            elapsed_seconds=1800,
        )

        response = self.client.get(
            self.base_url,
            {"period_days": 7},
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_200_OK,
        )

        today = timezone.localdate().isoformat()

        today_activity = next(
            item
            for item in response.data["daily_activity"]
            if item["date"] == today
        )

        self.assertEqual(
            today_activity["tasks_created"], 1
        )

        self.assertEqual(
            today_activity["focus_minutes"], 30
        )

        self.assertEqual(
            today_activity["focus_sessions"], 1
        )