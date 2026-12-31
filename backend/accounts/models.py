from django.conf import settings
from django.db import models


class UserPreference(models.Model):

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="preferences",
    )

    in_app_notifications_enabled = models.BooleanField(
        default=True,
    )

    task_email_reminders_enabled = models.BooleanField(
        default=True,
    )

    document_email_reminders_enabled = models.BooleanField(
        default=True,
    )

    created_at = models.DateTimeField(
        auto_now_add=True,
    )

    updated_at = models.DateTimeField(
        auto_now=True,
    )

    def __str__(self):
        return f"Preferences - {self.user.email}"