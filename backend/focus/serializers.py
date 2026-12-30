from rest_framework import serializers

from core.models import Task
from .models import FocusSession


class FocusSessionSerializer(serializers.ModelSerializer):

    task = serializers.PrimaryKeyRelatedField(
        queryset=Task.objects.none(),
        required=False,
        allow_null=True,
    )

    task_title = serializers.CharField(
        source="task.title",
        read_only=True,
        allow_null=True,
    )

    class Meta:
        model = FocusSession

        fields = [
            "id",
            "task",
            "task_title",
            "session_type",
            "status",
            "planned_duration_seconds",
            "elapsed_seconds",
            "started_at",
            "last_resumed_at",
            "ended_at",
            "created_at",
            "updated_at",
        ]

        read_only_fields = [
            "id",
            "task_title",
            "status",
            "elapsed_seconds",
            "started_at",
            "last_resumed_at",
            "ended_at",
            "created_at",
            "updated_at",
        ]

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)

        request = self.context.get("request")

        if request and request.user.is_authenticated:
            self.fields["task"].queryset = Task.objects.filter(
                user=request.user
            )

    def validate_planned_duration_seconds(self, value):

        if value < 60:
            raise serializers.ValidationError(
                "Session duration must be at least 60 seconds."
            )

        if value > 86400:
            raise serializers.ValidationError(
                "Session duration cannot exceed 24 hours."
            )

        return value