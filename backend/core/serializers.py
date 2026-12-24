from rest_framework import serializers

from .models import Project, Task


class ProjectSerializer(serializers.ModelSerializer):

    task_count = serializers.SerializerMethodField()
    completed_task_count = serializers.SerializerMethodField()
    progress = serializers.SerializerMethodField()

    def get_task_counts(self, obj):
        if not hasattr(obj, "_serializer_task_counts"):
            total = obj.tasks.count()
            completed = obj.tasks.filter(
                status=Task.Status.COMPLETED
            ).count()

            obj._serializer_task_counts = (total, completed)

        return obj._serializer_task_counts

    def get_task_count(self, obj):
        return self.get_task_counts(obj)[0]

    def get_completed_task_count(self, obj):
        return self.get_task_counts(obj)[1]

    def get_progress(self, obj):
        total, completed = self.get_task_counts(obj)

        if total == 0:
            return 0

        return round((completed / total) * 100)

    class Meta:
        model = Project
        fields = [
            "id",
            "name",
            "description",
            "category",
            "due_date",
            "task_count",
            "completed_task_count",
            "progress",
            "created_at",
            "updated_at",
        ]

        read_only_fields = [
            "id",
            "task_count",
            "completed_task_count",
            "progress",
            "created_at",
            "updated_at",
        ]

    def validate_name(self, value):
        if not value.strip():
            raise serializers.ValidationError(
                "Project name cannot be empty."
            )

        return value.strip()


class TaskSerializer(serializers.ModelSerializer):

    project = serializers.PrimaryKeyRelatedField(
        queryset=Project.objects.none(),
        required=False,
        allow_null=True,
    )

    project_name = serializers.CharField(
        source="project.name",
        read_only=True,
        allow_null=True,
    )

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)

        request = self.context.get("request")

        if request and request.user.is_authenticated:
            self.fields["project"].queryset = Project.objects.filter(
                user=request.user
            )

    class Meta:
        model = Task
        fields = [
            "id",
            "title",
            "description",
            "project",
            "project_name",
            "status",
            "priority",
            "due_date",
            "created_at",
            "updated_at",
        ]

        read_only_fields = [
            "id",
            "project_name",
            "created_at",
            "updated_at",
        ]

    def validate_title(self, value):
        if not value.strip():
            raise serializers.ValidationError(
                "Task title cannot be empty."
            )

        return value.strip()