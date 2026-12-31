from rest_framework import serializers


class TaskAnalyticsSerializer(serializers.Serializer):
    total = serializers.IntegerField()
    completed = serializers.IntegerField()
    in_progress = serializers.IntegerField()
    pending = serializers.IntegerField()
    completion_rate = serializers.FloatField()


class ProjectItemSerializer(serializers.Serializer):
    id = serializers.IntegerField()
    name = serializers.CharField()
    task_count = serializers.IntegerField()
    completed_task_count = serializers.IntegerField()
    progress = serializers.FloatField()


class ProjectAnalyticsSerializer(serializers.Serializer):
    total = serializers.IntegerField()
    average_progress = serializers.FloatField()
    items = ProjectItemSerializer(many=True)


class FocusAnalyticsSerializer(serializers.Serializer):
    total_focus_minutes = serializers.IntegerField()
    completed_sessions = serializers.IntegerField()
    today_focus_minutes = serializers.IntegerField()
    today_completed_sessions = serializers.IntegerField()


class GoalAnalyticsSerializer(serializers.Serializer):
    total = serializers.IntegerField()
    not_started = serializers.IntegerField()
    in_progress = serializers.IntegerField()
    completed = serializers.IntegerField()
    average_progress = serializers.FloatField()


class DailyActivitySerializer(serializers.Serializer):
    date = serializers.DateField()
    tasks_created = serializers.IntegerField()
    focus_minutes = serializers.IntegerField()
    focus_sessions = serializers.IntegerField()
    goals_completed = serializers.IntegerField()


class AnalyticsOverviewSerializer(serializers.Serializer):
    period_days = serializers.IntegerField()

    tasks = TaskAnalyticsSerializer()
    projects = ProjectAnalyticsSerializer()
    focus = FocusAnalyticsSerializer()
    goals = GoalAnalyticsSerializer()

    daily_activity = DailyActivitySerializer(many=True)