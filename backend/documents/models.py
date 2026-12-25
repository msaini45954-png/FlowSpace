import uuid
from pathlib import Path

from django.conf import settings
from django.db import models


def document_upload_path(instance, filename):
    extension = Path(filename).suffix.lower()

    return (
        f"documents/user_{instance.user_id}/"
        f"{uuid.uuid4().hex}{extension}"
    )


class Document(models.Model):

    class Category(models.TextChoices):
        PERSONAL = "personal", "Personal"
        IDENTITY = "identity", "Identity"
        EDUCATION = "education", "Education"
        FINANCE = "finance", "Finance"
        WORK = "work", "Work"
        OTHER = "other", "Other"

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="documents",
    )

    title = models.CharField(max_length=200)

    description = models.TextField(blank=True)

    category = models.CharField(
        max_length=20,
        choices=Category.choices,
        default=Category.OTHER,
    )

    file = models.FileField(
        upload_to=document_upload_path,
    )

    original_filename = models.CharField(max_length=255)

    issue_date = models.DateField(
        null=True,
        blank=True,
    )

    expiry_date = models.DateField(
        null=True,
        blank=True,
    )

    created_at = models.DateTimeField(auto_now_add=True)

    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["user", "category"]),
            models.Index(fields=["user", "expiry_date"]),
        ]

    def __str__(self):
        return self.title
