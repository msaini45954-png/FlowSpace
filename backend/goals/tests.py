from decimal import Decimal

from django.contrib.auth import get_user_model

from rest_framework import status
from rest_framework.test import APIClient, APITestCase

from .models import Goal, GoalMilestone


User = get_user_model()


class GoalAPITests(APITestCase):

    def setUp(self):
        self.user = User.objects.create_user(
            username="goal@example.com",
            email="goal@example.com",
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

        self.base_url = "/api/v1/goals/"

        self.goal = Goal.objects.create(
            user=self.user,
            title="Learn Python",
            description="Improve Python skills",
            category=Goal.Category.LEARNING,
            target_value=Decimal("10"),
            current_value=Decimal("0"),
            unit="problems",
        )

    def test_unauthenticated_user_cannot_access_goals(self):
        client = APIClient()

        response = client.get(self.base_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_401_UNAUTHORIZED,
        )

    def test_user_can_create_goal(self):
        response = self.client.post(
            self.base_url,
            {
                "title": "Become a Full Stack Developer",
                "description": "Build development skills",
                "category": "career",
                "target_value": "3",
                "current_value": "1",
                "unit": "projects",
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_201_CREATED,
        )

        self.assertEqual(
            response.data["status"],
            "in_progress",
        )

        self.assertEqual(
            response.data["progress_percentage"],
            33.33,
        )

        self.assertEqual(
            Goal.objects.filter(user=self.user).count(),
            2,
        )

    def test_user_can_only_see_own_goals(self):
        other_goal = Goal.objects.create(
            user=self.other_user,
            title="Private Goal",
            target_value=Decimal("5"),
            unit="books",
        )

        response = self.client.get(self.base_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_200_OK,
        )

        goal_ids = [item["id"] for item in response.data]

        self.assertIn(self.goal.id, goal_ids)
        self.assertNotIn(other_goal.id, goal_ids)

    def test_user_cannot_access_another_users_goal(self):
        other_goal = Goal.objects.create(
            user=self.other_user,
            title="Private Goal",
            target_value=Decimal("5"),
            unit="books",
        )

        goal_url = f"{self.base_url}{other_goal.id}/"

        retrieve_response = self.client.get(goal_url)

        update_response = self.client.patch(
            goal_url,
            {"title": "Unauthorized Update"},
        )

        delete_response = self.client.delete(goal_url)

        self.assertEqual(
            retrieve_response.status_code,
            status.HTTP_404_NOT_FOUND,
        )

        self.assertEqual(
            update_response.status_code,
            status.HTTP_404_NOT_FOUND,
        )

        self.assertEqual(
            delete_response.status_code,
            status.HTTP_404_NOT_FOUND,
        )

        self.assertTrue(
            Goal.objects.filter(id=other_goal.id).exists()
        )

    def test_goal_progress_updates_automatically(self):
        response = self.client.patch(
            f"{self.base_url}{self.goal.id}/",
            {"current_value": "4"},
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_200_OK,
        )

        self.assertEqual(response.data["status"], "in_progress")
        self.assertEqual(response.data["progress_percentage"], 40.0)

    def test_goal_becomes_completed_when_target_is_reached(self):
        response = self.client.patch(
            f"{self.base_url}{self.goal.id}/",
            {"current_value": "10"},
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_200_OK,
        )

        self.assertEqual(response.data["status"], "completed")
        self.assertEqual(response.data["progress_percentage"], 100.0)
        self.assertIsNotNone(response.data["completed_at"])

    def test_goal_progress_cannot_exceed_100_percent(self):
        self.goal.current_value = Decimal("15")
        self.goal.save()

        self.assertEqual(
            self.goal.progress_percentage,
            100.0,
        )

    def test_goal_target_value_must_be_positive(self):
        response = self.client.post(
            self.base_url,
            {
                "title": "Invalid Goal",
                "target_value": "0",
                "unit": "count",
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    def test_goal_current_value_cannot_be_negative(self):
        response = self.client.post(
            self.base_url,
            {
                "title": "Invalid Goal",
                "target_value": "10",
                "current_value": "-2",
                "unit": "count",
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    def test_user_can_create_milestone(self):
        response = self.client.post(
            f"{self.base_url}{self.goal.id}/milestones/",
            {
                "title": "Complete Python basics",
                "description": "Learn core Python concepts",
                "order": 1,
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_201_CREATED,
        )

        self.assertEqual(
            response.data["title"],
            "Complete Python basics",
        )

        self.assertFalse(response.data["is_completed"])

    def test_user_can_list_milestones(self):
        milestone = GoalMilestone.objects.create(
            goal=self.goal,
            title="Complete Python basics",
        )

        response = self.client.get(
            f"{self.base_url}{self.goal.id}/milestones/"
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_200_OK,
        )

        milestone_ids = [item["id"] for item in response.data]

        self.assertIn(milestone.id, milestone_ids)

    def test_user_can_complete_milestone(self):
        milestone = GoalMilestone.objects.create(
            goal=self.goal,
            title="Learn Django",
        )

        response = self.client.patch(
            f"{self.base_url}{self.goal.id}/milestones/{milestone.id}/",
            {"is_completed": True},
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_200_OK,
        )

        self.assertTrue(response.data["is_completed"])
        self.assertIsNotNone(response.data["completed_at"])

    def test_user_can_delete_milestone(self):
        milestone = GoalMilestone.objects.create(
            goal=self.goal,
            title="Learn React",
        )

        response = self.client.delete(
            f"{self.base_url}{self.goal.id}/milestones/{milestone.id}/"
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_204_NO_CONTENT,
        )

        self.assertFalse(
            GoalMilestone.objects.filter(id=milestone.id).exists()
        )

    def test_user_cannot_access_another_users_milestone(self):
        other_goal = Goal.objects.create(
            user=self.other_user,
            title="Other Goal",
            target_value=Decimal("5"),
            unit="books",
        )

        other_milestone = GoalMilestone.objects.create(
            goal=other_goal,
            title="Private milestone",
        )

        response = self.client.get(
            f"{self.base_url}{self.goal.id}/milestones/{other_milestone.id}/"
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_404_NOT_FOUND,
        )

    def test_deleting_goal_also_deletes_milestones(self):
        milestone = GoalMilestone.objects.create(
            goal=self.goal,
            title="First milestone",
        )

        self.client.delete(
            f"{self.base_url}{self.goal.id}/"
        )

        self.assertFalse(
            GoalMilestone.objects.filter(id=milestone.id).exists()
        )