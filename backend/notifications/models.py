from django.conf import settings
from django.db import models
from django.db.models import Q


class ReminderLog(models.Model):

    class ReminderType(models.TextChoices):
        THIRTY_DAYS = "30_days", "30 Days Before"
        FOURTEEN_DAYS = "14_days", "14 Days Before"
        DAILY = "daily", "Daily Reminder"
        ONE_HOUR = "one_hour", "One Hour Before"
        OVERDUE = "overdue", "Deadline Passed"

    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        SENT = "sent", "Sent"
        FAILED = "failed", "Failed"
        SKIPPED = "skipped", "Skipped"

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="reminder_logs",
    )

    task = models.ForeignKey(
        "core.Task",
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="reminder_logs",
    )

    document = models.ForeignKey(
        "documents.Document",
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="reminder_logs",
    )

    reminder_type = models.CharField(
        max_length=20,
        choices=ReminderType.choices,
    )

    # Snapshot of the deadline or expiry boundary
    # for which this reminder was created.
    target_at = models.DateTimeField()

    # Exact time when this reminder should be sent.
    scheduled_for = models.DateTimeField()

    # Unique key prevents duplicate reminder records.
    dedupe_key = models.CharField(
        max_length=255,
        unique=True,
    )

    status = models.CharField(
        max_length=10,
        choices=Status.choices,
        default=Status.PENDING,
    )

    attempt_count = models.PositiveSmallIntegerField(
        default=0,
    )

    sent_at = models.DateTimeField(
        null=True,
        blank=True,
    )

    last_error = models.TextField(
        blank=True,
    )

    created_at = models.DateTimeField(
        auto_now_add=True,
    )

    updated_at = models.DateTimeField(
        auto_now=True,
    )

    class Meta:
        ordering = ["scheduled_for"]

        indexes = [
            models.Index(
                fields=["status", "scheduled_for"],
                name="reminder_status_schedule_idx",
            ),
            models.Index(
                fields=["user", "scheduled_for"],
                name="reminder_user_schedule_idx",
            ),
        ]

        constraints = [
            models.CheckConstraint(
                condition=(
                    Q(task__isnull=False, document__isnull=True)
                    | Q(task__isnull=True, document__isnull=False)
                ),
                name="reminder_exactly_one_target",
            ),
        ]

    def __str__(self):
        target = self.task or self.document

        return (
            f"{self.get_reminder_type_display()} "
            f"- {target} - {self.status}"
        )

class Notification(models.Model):

    class NotificationType(models.TextChoices):
        TASK_REMINDER = "task_reminder", "Task Reminder"
        DOCUMENT_REMINDER = "document_reminder", "Document Reminder"
        SYSTEM = "system", "System"

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="notifications",
    )

    title = models.CharField(
        max_length=200,
    )

    message = models.TextField()

    notification_type = models.CharField(
        max_length=30,
        choices=NotificationType.choices,
    )

    task = models.ForeignKey(
        "core.Task",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="notifications",
    )

    document = models.ForeignKey(
        "documents.Document",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="notifications",
    )

    # One in-app notification per reminder.
    # This prevents duplicate notifications.
    reminder_log = models.OneToOneField(
        "notifications.ReminderLog",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="in_app_notification",
    )

    is_read = models.BooleanField(
        default=False,
    )

    read_at = models.DateTimeField(
        null=True,
        blank=True,
    )

    created_at = models.DateTimeField(
        auto_now_add=True,
    )

    class Meta:
        ordering = ["-created_at"]

        indexes = [
            models.Index(
                fields=["user", "is_read", "-created_at"],
                name="notif_user_read_created_idx",
            ),
        ]

    def __str__(self):
        return f"{self.title} - {self.user}"