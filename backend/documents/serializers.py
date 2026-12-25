import os
from pathlib import Path

from rest_framework import serializers

from .models import Document


MAX_FILE_SIZE = 10 * 1024 * 1024  # 10 MB

ALLOWED_FILE_TYPES = {
    ".pdf": b"%PDF-",
    ".jpg": b"\xff\xd8\xff",
    ".jpeg": b"\xff\xd8\xff",
    ".png": b"\x89PNG\r\n\x1a\n",
}


class DocumentSerializer(serializers.ModelSerializer):

    file = serializers.FileField(write_only=True)

    class Meta:
        model = Document
        fields = [
            "id",
            "title",
            "description",
            "category",
            "file",
            "original_filename",
            "issue_date",
            "expiry_date",
            "created_at",
            "updated_at",
        ]

        read_only_fields = [
            "id",
            "original_filename",
            "created_at",
            "updated_at",
        ]

    def validate_title(self, value):
        value = value.strip()

        if not value:
            raise serializers.ValidationError(
                "Document title cannot be empty."
            )

        return value

    def validate_file(self, value):
        if value.size == 0:
            raise serializers.ValidationError(
                "Empty files cannot be uploaded."
            )

        if value.size > MAX_FILE_SIZE:
            raise serializers.ValidationError(
                "File size cannot exceed 10 MB."
            )

        extension = Path(value.name).suffix.lower()

        if extension not in ALLOWED_FILE_TYPES:
            raise serializers.ValidationError(
                "Only PDF, JPG, JPEG and PNG files are allowed."
            )

        file_signature = ALLOWED_FILE_TYPES[extension]
        header = value.read(len(file_signature))
        value.seek(0)

        if header != file_signature:
            raise serializers.ValidationError(
                "File content does not match its extension."
            )

        return value

    def validate(self, attrs):
        issue_date = attrs.get(
            "issue_date",
            getattr(self.instance, "issue_date", None),
        )

        expiry_date = attrs.get(
            "expiry_date",
            getattr(self.instance, "expiry_date", None),
        )

        if issue_date and expiry_date and expiry_date < issue_date:
            raise serializers.ValidationError({
                "expiry_date": (
                    "Expiry date cannot be earlier than issue date."
                )
            })

        return attrs

    def create(self, validated_data):
        uploaded_file = validated_data["file"]

        original_filename = os.path.basename(
            uploaded_file.name.replace("\\", "/")
        )[:255]

        validated_data["original_filename"] = original_filename

        return super().create(validated_data)
