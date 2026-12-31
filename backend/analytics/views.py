from datetime import timedelta
from decimal import Decimal

from django.db.models import Count, Q, Sum
from django.db.models.functions import TruncDate
from django.utils import timezone

from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from core.models import Project, Task
from focus.models import FocusSession
from goals.models import Goal

from .serializers import AnalyticsOverviewSerializer


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def analytics_overview(request):

    # Validate the requested analytics period.
    try:
        period_days = int(
            request.query_params.get("period_days", 7)
        )
    except (TypeError, ValueError):
        return Response(
            {"detail": "period_days must be a valid integer."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    if period_days not in [7, 30, 90]:
        return Response(
            {"detail": "period_days must be 7, 30, or 90."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    user = request.user

    today = timezone.localdate()
    start_date = today - timedelta(days=period_days - 1)
    current_tz = timezone.get_current_timezone()

    # =====================================
    # TASK ANALYTICS
    # =====================================

    task_stats = Task.objects.filter(
        user=user
    ).aggregate(
        total=Count("id"),
        completed=Count(
            "id",
            filter=Q(status=Task.Status.COMPLETED),
        ),
        in_progress=Count(
            "id",
            filter=Q(status=Task.Status.IN_PROGRESS),
        ),
        pending=Count(
            "id",
            filter=Q(status=Task.Status.PENDING),
        ),
    )

    task_total = task_stats["total"] or 0
    task_completed = task_stats["completed"] or 0

    completion_rate = (
        round((task_completed / task_total) * 100, 2)
        if task_total
        else 0
    )

    tasks_data = {
        "total": task_total,
        "completed": task_completed,
        "in_progress": task_stats["in_progress"] or 0,
        "pending": task_stats["pending"] or 0,
        "completion_rate": completion_rate,
    }

    # =====================================
    # PROJECT ANALYTICS
    # =====================================

    projects = (
        Project.objects
        .filter(user=user)
        .annotate(
            analytics_task_count=Count("tasks"),
            analytics_completed_count=Count(
                "tasks",
                filter=Q(tasks__status=Task.Status.COMPLETED),
            ),
        )
    )

    project_items = []

    for project in projects:

        total = project.analytics_task_count
        completed = project.analytics_completed_count

        progress = (
            round((completed / total) * 100, 2)
            if total
            else 0
        )

        project_items.append({
            "id": project.id,
            "name": project.name,
            "task_count": total,
            "completed_task_count": completed,
            "progress": progress,
        })

    project_total = len(project_items)

    average_project_progress = (
        round(
            sum(item["progress"] for item in project_items)
            / project_total,
            2,
        )
        if project_total
        else 0
    )

    projects_data = {
        "total": project_total,
        "average_progress": average_project_progress,
        "items": project_items,
    }

    # =====================================
    # FOCUS ANALYTICS
    # =====================================

    completed_focus = FocusSession.objects.filter(
        user=user,
        session_type=FocusSession.SessionType.FOCUS,
        status=FocusSession.Status.COMPLETED,
    )

    focus_stats = completed_focus.aggregate(
        total_seconds=Sum("elapsed_seconds"),
        completed_sessions=Count("id"),
    )

    today_focus_stats = completed_focus.filter(
        started_at__date=today
    ).aggregate(
        total_seconds=Sum("elapsed_seconds"),
        completed_sessions=Count("id"),
    )

    focus_data = {
        "total_focus_minutes": int(
            (focus_stats["total_seconds"] or 0) // 60
        ),
        "completed_sessions": (
            focus_stats["completed_sessions"] or 0
        ),
        "today_focus_minutes": int(
            (today_focus_stats["total_seconds"] or 0) // 60
        ),
        "today_completed_sessions": (
            today_focus_stats["completed_sessions"] or 0
        ),
    }

    # =====================================
    # GOAL ANALYTICS
    # =====================================

    goals = list(
        Goal.objects.filter(user=user)
    )

    goal_total = len(goals)

    goal_not_started = sum(
        goal.status == Goal.Status.NOT_STARTED
        for goal in goals
    )

    goal_in_progress = sum(
        goal.status == Goal.Status.IN_PROGRESS
        for goal in goals
    )

    goal_completed = sum(
        goal.status == Goal.Status.COMPLETED
        for goal in goals
    )

    goal_progress_values = [
        min(
            (goal.current_value / goal.target_value)
            * Decimal("100"),
            Decimal("100"),
        )
        for goal in goals
    ]

    average_goal_progress = (
        round(
            sum(goal_progress_values) / goal_total,
            2,
        )
        if goal_total
        else 0
    )

    goals_data = {
        "total": goal_total,
        "not_started": goal_not_started,
        "in_progress": goal_in_progress,
        "completed": goal_completed,
        "average_progress": average_goal_progress,
    }

    # =====================================
    # DAILY PRODUCTIVITY ACTIVITY
    # =====================================

    # Tasks created each day.
    task_daily = (
        Task.objects
        .filter(
            user=user,
            created_at__date__gte=start_date,
            created_at__date__lte=today,
        )
        .annotate(
            day=TruncDate(
                "created_at",
                tzinfo=current_tz,
            )
        )
        .values("day")
        .annotate(total=Count("id"))
    )

    task_daily_map = {
        row["day"]: row["total"]
        for row in task_daily
    }

    # Completed focus sessions grouped by start date.
    focus_daily = (
        completed_focus
        .filter(
            started_at__date__gte=start_date,
            started_at__date__lte=today,
        )
        .annotate(
            day=TruncDate(
                "started_at",
                tzinfo=current_tz,
            )
        )
        .values("day")
        .annotate(
            total_seconds=Sum("elapsed_seconds"),
            total_sessions=Count("id"),
        )
    )

    focus_daily_map = {
        row["day"]: row
        for row in focus_daily
    }

    # Goals completed each day.
    goals_daily = (
        Goal.objects
        .filter(
            user=user,
            status=Goal.Status.COMPLETED,
            completed_at__date__gte=start_date,
            completed_at__date__lte=today,
        )
        .annotate(
            day=TruncDate(
                "completed_at",
                tzinfo=current_tz,
            )
        )
        .values("day")
        .annotate(total=Count("id"))
    )

    goals_daily_map = {
        row["day"]: row["total"]
        for row in goals_daily
    }

    # Create entries for every date, including days with zero activity.
    daily_activity = []

    for day_offset in range(period_days):

        activity_date = start_date + timedelta(
            days=day_offset
        )

        focus_row = focus_daily_map.get(
            activity_date,
            {},
        )

        daily_activity.append({
            "date": activity_date,
            "tasks_created": task_daily_map.get(
                activity_date, 0
            ),
            "focus_minutes": int(
                (focus_row.get("total_seconds") or 0) // 60
            ),
            "focus_sessions": focus_row.get(
                "total_sessions", 0
            ),
            "goals_completed": goals_daily_map.get(
                activity_date, 0
            ),
        })

    # =====================================
    # FINAL RESPONSE
    # =====================================

    response_data = {
        "period_days": period_days,
        "tasks": tasks_data,
        "projects": projects_data,
        "focus": focus_data,
        "goals": goals_data,
        "daily_activity": daily_activity,
    }

    serializer = AnalyticsOverviewSerializer(
        response_data
    )

    return Response(serializer.data)