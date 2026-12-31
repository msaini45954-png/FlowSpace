from decimal import Decimal

from django.conf import settings
from django.db import models
from django.db.models import Q
from django.utils import timezone


class Goal(models.Model):

    class Category(models.TextChoices):
        CAREER = "career", "Career"
        LEARNING = "learning", "Learning"
        PERSONAL = "personal", "Personal"
        HEALTH = "health", "Health"
        FINANCIAL = "financial", "Financial"
        OTHER = "other", "Other"

    class Status(models.TextChoices):
        NOT_STARTED = "not_started", "Not Started"
        IN_PROGRESS = "in_progress", "In Progress"
        COMPLETED = "completed", "Completed"

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="goals",
    )

    title = models.CharField(max_length=200)
    description = models.TextField(blank=True)

    category = models.CharField(
        max_length=20,
        choices=Category.choices,
        default=Category.PERSONAL,
    )

    target_value = models.DecimalField(
        max_digits=12,
        decimal_places=2,
    )

    current_value = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=Decimal("0.00"),
    )

    unit = models.CharField(
        max_length=30,
        default="count",
    )

    target_date = models.DateField(
        null=True,
        blank=True,
    )

    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.NOT_STARTED,
    )

    completed_at = models.DateTimeField(
        null=True,
        blank=True,
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["target_date", "-created_at"]

        indexes = [
            models.Index(fields=["user", "category"]),
            models.Index(fields=["user", "status"]),
            models.Index(fields=["user", "target_date"]),
        ]

        constraints = [
            models.CheckConstraint(
                condition=Q(target_value__gt=0),
                name="goal_target_value_positive",
            ),
            models.CheckConstraint(
                condition=Q(current_value__gte=0),
                name="goal_current_value_non_negative",
            ),
        ]

    def save(self, *args, **kwargs):

        if self.current_value >= self.target_value:
            self.status = self.Status.COMPLETED

            if not self.completed_at:
                self.completed_at = timezone.now()

        else:
            self.completed_at = None

            if self.current_value > 0:
                self.status = self.Status.IN_PROGRESS
            else:
                self.status = self.Status.NOT_STARTED

        super().save(*args, **kwargs)

    @property
    def progress_percentage(self):
        if self.target_value <= 0:
            return 0

        progress = (
            self.current_value / self.target_value
        ) * 100

        return min(round(progress, 2), 100)

    def __str__(self):
        return self.title


class GoalMilestone(models.Model):

    goal = models.ForeignKey(
        Goal,
        on_delete=models.CASCADE,
        related_name="milestones",
    )

    title = models.CharField(max_length=200)
    description = models.TextField(blank=True)

    is_completed = models.BooleanField(default=False)

    order = models.PositiveIntegerField(default=0)

    completed_at = models.DateTimeField(
        null=True,
        blank=True,
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["order", "created_at"]

    def save(self, *args, **kwargs):

        if self.is_completed:
            if not self.completed_at:
                self.completed_at = timezone.now()
        else:
            self.completed_at = None

        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.goal.title} - {self.title}"