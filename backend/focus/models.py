from django.conf import settings
from django.db import models
from django.db.models import Q
from django.utils import timezone


class FocusSession(models.Model):

    class SessionType(models.TextChoices):
        FOCUS = "focus", "Focus"
        SHORT_BREAK = "short_break", "Short Break"
        LONG_BREAK = "long_break", "Long Break"

    class Status(models.TextChoices):
        RUNNING = "running", "Running"
        PAUSED = "paused", "Paused"
        COMPLETED = "completed", "Completed"
        CANCELLED = "cancelled", "Cancelled"

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="focus_sessions",
    )

    task = models.ForeignKey(
        "core.Task",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="focus_sessions",
    )

    session_type = models.CharField(
        max_length=20,
        choices=SessionType.choices,
        default=SessionType.FOCUS,
    )

    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.RUNNING,
    )

    planned_duration_seconds = models.PositiveIntegerField()

    elapsed_seconds = models.PositiveIntegerField(default=0)

    started_at = models.DateTimeField(default=timezone.now)

    last_resumed_at = models.DateTimeField(
        null=True,
        blank=True,
    )

    ended_at = models.DateTimeField(
        null=True,
        blank=True,
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-started_at"]

        indexes = [
            models.Index(fields=["user", "status"]),
            models.Index(fields=["user", "started_at"]),
        ]

        constraints = [
            models.CheckConstraint(
                condition=Q(planned_duration_seconds__gt=0),
                name="focus_session_positive_duration",
            ),
            models.UniqueConstraint(
                fields=["user"],
                condition=Q(status__in=["running", "paused"]),
                name="one_active_focus_session_per_user",
            ),
        ]

    def __str__(self):
        return f"{self.session_type} - {self.status} (User: {self.user_id})"