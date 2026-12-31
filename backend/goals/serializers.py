from rest_framework import serializers

from .models import Goal, GoalMilestone


class GoalMilestoneSerializer(serializers.ModelSerializer):

    class Meta:
        model = GoalMilestone

        fields = [
            "id",
            "title",
            "description",
            "is_completed",
            "order",
            "completed_at",
            "created_at",
            "updated_at",
        ]

        read_only_fields = [
            "id",
            "completed_at",
            "created_at",
            "updated_at",
        ]

    def validate_title(self, value):
        value = value.strip()

        if not value:
            raise serializers.ValidationError(
                "Milestone title cannot be empty."
            )

        return value


class GoalSerializer(serializers.ModelSerializer):

    milestones = GoalMilestoneSerializer(
        many=True,
        read_only=True,
    )

    progress_percentage = serializers.FloatField(
        read_only=True,
    )

    class Meta:
        model = Goal

        fields = [
            "id",
            "title",
            "description",
            "category",
            "target_value",
            "current_value",
            "unit",
            "target_date",
            "status",
            "progress_percentage",
            "completed_at",
            "milestones",
            "created_at",
            "updated_at",
        ]

        read_only_fields = [
            "id",
            "status",
            "progress_percentage",
            "completed_at",
            "milestones",
            "created_at",
            "updated_at",
        ]

    def validate_title(self, value):
        value = value.strip()

        if not value:
            raise serializers.ValidationError(
                "Goal title cannot be empty."
            )

        return value

    def validate_unit(self, value):
        value = value.strip()

        if not value:
            raise serializers.ValidationError(
                "Goal unit cannot be empty."
            )

        return value

    def validate(self, attrs):
        target_value = attrs.get(
            "target_value",
            getattr(self.instance, "target_value", None),
        )

        current_value = attrs.get(
            "current_value",
            getattr(self.instance, "current_value", 0),
        )

        if target_value is not None and target_value <= 0:
            raise serializers.ValidationError({
                "target_value": "Target value must be greater than zero."
            })

        if current_value < 0:
            raise serializers.ValidationError({
                "current_value": "Current progress cannot be negative."
            })

        return attrs