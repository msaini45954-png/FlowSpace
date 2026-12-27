
from datetime import datetime, time, timedelta
from zoneinfo import ZoneInfo

from django.utils import timezone

from core.models import Task
from documents.models import Document

from .models import ReminderLog


IST = ZoneInfo("Asia/Kolkata")
DAILY_REMINDER_TIME = time(hour=9)


def to_ist(value):
    """Convert a datetime into an aware IST datetime."""

    if timezone.is_naive(value):
        value = timezone.make_aware(value, IST)

    return value.astimezone(IST)


def get_document_expiry_boundary(expiry_date):
    """
    A document remains valid throughout its expiry date.

    Its expiry boundary is midnight at the beginning
    of the following day.
    """

    return datetime.combine(
        expiry_date + timedelta(days=1),
        time.min,
        tzinfo=IST,
    )


def build_reminder_schedule(target_at, reminder_for, now=None):
    """Calculate the reminder schedule for a task or document."""

    if reminder_for not in {"task", "document"}:
        raise ValueError(
            "reminder_for must be 'task' or 'document'."
        )

    target_at = to_ist(target_at)
    now = to_ist(now or timezone.now())

    reminder_times = []

    def add_reminder(reminder_type, scheduled_for):
        scheduled_for = to_ist(scheduled_for)

        if scheduled_for >= now:
            reminder_times.append({
                "reminder_type": reminder_type,
                "scheduled_for": scheduled_for,
            })

    # If the deadline or expiry has passed,
    # create only the overdue notification.
    if target_at <= now:
        return [{
            "reminder_type": ReminderLog.ReminderType.OVERDUE,
            "scheduled_for": target_at,
        }]

    if reminder_for == "task":
        add_reminder(
            ReminderLog.ReminderType.THIRTY_DAYS,
            target_at - timedelta(days=30),
        )

        add_reminder(
            ReminderLog.ReminderType.FOURTEEN_DAYS,
            target_at - timedelta(days=14),
        )

        reference_date = target_at.date()

    else:
        reference_date = (
            target_at.date() - timedelta(days=1)
        )

        for days_before, reminder_type in [
            (30, ReminderLog.ReminderType.THIRTY_DAYS),
            (14, ReminderLog.ReminderType.FOURTEEN_DAYS),
        ]:
            reminder_date = (
                reference_date - timedelta(days=days_before)
            )

            scheduled_for = datetime.combine(
                reminder_date,
                DAILY_REMINDER_TIME,
                tzinfo=IST,
            )

            add_reminder(
                reminder_type,
                scheduled_for,
            )

    # Daily reminders: T-7 through T-1.
    for days_before in range(7, 0, -1):
        reminder_date = (
            reference_date - timedelta(days=days_before)
        )

        scheduled_for = datetime.combine(
            reminder_date,
            DAILY_REMINDER_TIME,
            tzinfo=IST,
        )

        add_reminder(
            ReminderLog.ReminderType.DAILY,
            scheduled_for,
        )

    # Final reminder one hour before the target.
    add_reminder(
        ReminderLog.ReminderType.ONE_HOUR,
        target_at - timedelta(hours=1),
    )

    # One notification after the target passes.
    add_reminder(
        ReminderLog.ReminderType.OVERDUE,
        target_at,
    )

    return sorted(
        reminder_times,
        key=lambda item: item["scheduled_for"],
    )


def _sync_reminder_records(
    instance,
    target_at,
    reminder_for,
    now=None,
):
    """Create missing reminders and remove stale pending ones."""

    now = to_ist(now or timezone.now())
    target_at = to_ist(target_at)

    schedule = build_reminder_schedule(
        target_at,
        reminder_for,
        now,
    )

    if reminder_for == "task":
        related_filter = {"task": instance}
        dedupe_prefix = f"task:{instance.pk}"

    else:
        related_filter = {"document": instance}
        dedupe_prefix = f"document:{instance.pk}"

    scheduled_records = []

    for item in schedule:
        reminder_type = item["reminder_type"]
        scheduled_for = item["scheduled_for"]

        # Include scheduled time in the key.
        # This makes all seven daily reminders unique.
        dedupe_key = (
            f"{dedupe_prefix}:"
            f"{target_at.isoformat()}:"
            f"{reminder_type}:"
            f"{scheduled_for.isoformat()}"
        )

        scheduled_records.append({
            **item,
            "dedupe_key": dedupe_key,
        })

    pending_records = ReminderLog.objects.filter(
        **related_filter,
        status=ReminderLog.Status.PENDING,
    )

    # Remove pending reminders belonging to an old deadline
    # or expiry date. Preserve sent history.
    pending_records.exclude(
        target_at=target_at
    ).delete()

        # Migrate old-format pending reminders for all reminder types.
    # Old keys did not include scheduled_for, which caused
    # duplicate records after the deduplication key was updated.

    for reminder_type in ReminderLog.ReminderType.values:
        legacy_key = (
            f"{dedupe_prefix}:"
            f"{target_at.isoformat()}:"
            f"{reminder_type}"
        )

        legacy_records = ReminderLog.objects.filter(
            **related_filter,
            target_at=target_at,
            status=ReminderLog.Status.PENDING,
            reminder_type=reminder_type,
            dedupe_key=legacy_key,
        )

        for legacy_record in list(legacy_records):
            canonical_key = (
                f"{dedupe_prefix}:"
                f"{target_at.isoformat()}:"
                f"{reminder_type}:"
                f"{to_ist(legacy_record.scheduled_for).isoformat()}"
            )

            duplicate_exists = ReminderLog.objects.filter(
                dedupe_key=canonical_key
            ).exclude(
                pk=legacy_record.pk
            ).exists()

            if duplicate_exists:
                # A record with the new key already exists.
                # Remove the legacy duplicate.
                legacy_record.delete()
            else:
                # Migrate the old record instead of deleting it.
                # This preserves its retry count and schedule.
                legacy_record.dedupe_key = canonical_key
                legacy_record.save(
                    update_fields=["dedupe_key", "updated_at"]
                )

    # Once the target has passed, keep only the overdue reminder.
    if target_at <= now:
        pending_records = ReminderLog.objects.filter(
            **related_filter,
            target_at=target_at,
            status=ReminderLog.Status.PENDING,
        )

        pending_records.exclude(
            reminder_type=ReminderLog.ReminderType.OVERDUE
        ).delete()

    created_count = 0

    for item in scheduled_records:
        defaults = {
            "user": instance.user,
            "reminder_type": item["reminder_type"],
            "target_at": target_at,
            "scheduled_for": item["scheduled_for"],
        }

        if reminder_for == "task":
            defaults["task"] = instance
        else:
            defaults["document"] = instance

        _, created = ReminderLog.objects.get_or_create(
            dedupe_key=item["dedupe_key"],
            defaults=defaults,
        )

        if created:
            created_count += 1

    return created_count


def sync_task_reminders(task, now=None):
    """Synchronize reminders for one task."""

    if (
        not task.due_date
        or task.status == Task.Status.COMPLETED
        or not task.user.email
    ):
        ReminderLog.objects.filter(
            task=task,
            status=ReminderLog.Status.PENDING,
        ).delete()

        return 0

    return _sync_reminder_records(
        instance=task,
        target_at=task.due_date,
        reminder_for="task",
        now=now,
    )


def sync_document_reminders(document, now=None):
    """Synchronize reminders for one document."""

    if not document.expiry_date or not document.user.email:
        ReminderLog.objects.filter(
            document=document,
            status=ReminderLog.Status.PENDING,
        ).delete()

        return 0

    expiry_boundary = get_document_expiry_boundary(
        document.expiry_date
    )

    return _sync_reminder_records(
        instance=document,
        target_at=expiry_boundary,
        reminder_for="document",
        now=now,
    )


def sync_all_reminders(now=None):
    """Synchronize reminders for all eligible tasks and documents."""

    created_count = 0

    tasks = Task.objects.select_related("user").filter(
        due_date__isnull=False,
    ).exclude(
        status=Task.Status.COMPLETED,
    )

    for task in tasks.iterator():
        created_count += sync_task_reminders(task, now)

    documents = Document.objects.select_related("user").filter(
        expiry_date__isnull=False,
    )

    for document in documents.iterator():
        created_count += sync_document_reminders(document, now)

    # Remove pending reminders for completed or invalid tasks.
    ReminderLog.objects.filter(
        task__isnull=False,
        status=ReminderLog.Status.PENDING,
    ).exclude(
        task__status__in=[
            Task.Status.PENDING,
            Task.Status.IN_PROGRESS,
        ]
    ).delete()

    # Remove pending reminders when a task loses its deadline.
    ReminderLog.objects.filter(
        task__isnull=False,
        status=ReminderLog.Status.PENDING,
        task__due_date__isnull=True,
    ).delete()

    # Remove pending reminders when a document loses its expiry date.
    ReminderLog.objects.filter(
        document__isnull=False,
        status=ReminderLog.Status.PENDING,
        document__expiry_date__isnull=True,
    ).delete()

    return created_count
