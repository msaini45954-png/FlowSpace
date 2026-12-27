from datetime import timedelta

from celery import shared_task
from django.conf import settings
from django.core.mail import send_mail
from django.db import transaction
from django.utils import timezone

from core.models import Task
from documents.models import Document

from .models import ReminderLog
from .scheduler import (
    sync_all_reminders,
    get_document_expiry_boundary,
    to_ist,
)


@shared_task(name="notifications.tasks.sync_reminders")
def sync_reminders():
    """Synchronize reminder records for all tasks and documents."""

    created_count = sync_all_reminders()

    return {
        "created_reminders": created_count,
    }


def build_reminder_email(reminder, target):
    """Build the email subject and message for a reminder."""

    reminder_type = reminder.reminder_type
    deadline = target.strftime("%d %B %Y, %I:%M %p IST")

    if reminder.task_id:
        title = reminder.task.title

        messages = {
            ReminderLog.ReminderType.THIRTY_DAYS:
                "your task is due in 30 days.",

            ReminderLog.ReminderType.FOURTEEN_DAYS:
                "your task is due in 14 days.",

            ReminderLog.ReminderType.DAILY:
                "your task deadline is approaching.",

            ReminderLog.ReminderType.ONE_HOUR:
                "your task is due in approximately one hour.",

            ReminderLog.ReminderType.OVERDUE:
                "your task deadline has passed.",
        }

        description = messages.get(reminder_type)

        if not description:
            raise ValueError("Unsupported task reminder type.")

        subject = f"[FlowSpace] Task reminder: {title}"

        message = (
            f"Hello,\n\n"
            f"This is a reminder from FlowSpace.\n\n"
            f"Task: {title}\n"
            f"Status: {description}\n"
            f"Deadline: {deadline}\n\n"
            f"Please open FlowSpace to review your task.\n\n"
            f"Regards,\n"
            f"FlowSpace Team"
        )

    else:
        title = reminder.document.title

        expiry_date = target.date() - timedelta(days=1)

        messages = {
            ReminderLog.ReminderType.THIRTY_DAYS:
                "your document will expire in 30 days.",

            ReminderLog.ReminderType.FOURTEEN_DAYS:
                "your document will expire in 14 days.",

            ReminderLog.ReminderType.DAILY:
                "your document expiry date is approaching.",

            ReminderLog.ReminderType.ONE_HOUR:
                "your document expires in approximately one hour.",

            ReminderLog.ReminderType.OVERDUE:
                "your document has expired.",
        }

        description = messages.get(reminder_type)

        if not description:
            raise ValueError("Unsupported document reminder type.")

        subject = f"[FlowSpace] Document expiry reminder: {title}"

        message = (
            f"Hello,\n\n"
            f"This is a document reminder from FlowSpace.\n\n"
            f"Document: {title}\n"
            f"Status: {description}\n"
            f"Expiry date: {expiry_date.strftime('%d %B %Y')}\n\n"
            f"Please review or renew your document in FlowSpace.\n\n"
            f"Regards,\n"
            f"FlowSpace Team"
        )

    return subject, message


def process_reminder(reminder_id):
    """Send one due reminder and update its delivery status."""

    with transaction.atomic():

        # Lock the reminder so concurrent workers cannot
        # process the same pending reminder simultaneously.
        reminder = (
            ReminderLog.objects
            .select_for_update(skip_locked=True)
            .filter(
                pk=reminder_id,
                status=ReminderLog.Status.PENDING,
                scheduled_for__lte=timezone.now(),
            )
            .first()
        )

        if reminder is None:
            return "skipped"

        # Validate and lock the current task before sending.
        if reminder.task_id:
            task = (
                Task.objects
                .select_for_update()
                .filter(pk=reminder.task_id)
                .first()
            )

            if (
                not task
                or task.status == Task.Status.COMPLETED
                or not task.due_date
                or task.user_id != reminder.user_id
                or to_ist(task.due_date) != to_ist(reminder.target_at)
            ):
                reminder.delete()
                return "stale"

            target = to_ist(task.due_date)
            recipient_email = task.user.email

        else:
            # Validate and lock the current document before sending.
            document = (
                Document.objects
                .select_for_update()
                .filter(pk=reminder.document_id)
                .first()
            )

            if (
                not document
                or not document.expiry_date
                or document.user_id != reminder.user_id
            ):
                reminder.delete()
                return "stale"

            target = get_document_expiry_boundary(
                document.expiry_date
            )

            if to_ist(target) != to_ist(reminder.target_at):
                reminder.delete()
                return "stale"

            recipient_email = document.user.email

        # A missing email address is a permanent delivery problem
        # until the user updates their account.
        if not recipient_email:
            reminder.status = ReminderLog.Status.FAILED
            reminder.last_error = "User email address is missing."
            reminder.attempt_count += 1

            reminder.save(
                update_fields=[
                    "status",
                    "last_error",
                    "attempt_count",
                    "updated_at",
                ]
            )

            return "failed"

        try:
            # Count this attempt before building the email.
            # Email-building failures must also respect retry limits.
            reminder.attempt_count += 1

            subject, message = build_reminder_email(
                reminder,
                target,
            )

            sent_count = send_mail(
                subject=subject,
                message=message,
                from_email=settings.DEFAULT_FROM_EMAIL,
                recipient_list=[recipient_email],
                fail_silently=False,
            )

            if sent_count != 1:
                raise RuntimeError(
                    "Email backend did not confirm delivery."
                )

            reminder.status = ReminderLog.Status.SENT
            reminder.sent_at = timezone.now()
            reminder.last_error = ""

            reminder.save(
                update_fields=[
                    "status",
                    "sent_at",
                    "last_error",
                    "attempt_count",
                    "updated_at",
                ]
            )

            return "sent"

        except Exception as error:
            reminder.last_error = str(error)[:5000]

            if reminder.attempt_count >= 3:
                reminder.status = ReminderLog.Status.FAILED
            else:
                retry_minutes = 5 * (
                    2 ** (reminder.attempt_count - 1)
                )

                reminder.scheduled_for = (
                    timezone.now()
                    + timedelta(minutes=retry_minutes)
                )

            reminder.save(
                update_fields=[
                    "status",
                    "last_error",
                    "attempt_count",
                    "scheduled_for",
                    "updated_at",
                ]
            )

            return "failed"


@shared_task(name="notifications.tasks.dispatch_due_reminders")
def dispatch_due_reminders():
    """Find and send reminders whose scheduled time has arrived."""

    due_ids = list(
        ReminderLog.objects.filter(
            status=ReminderLog.Status.PENDING,
            scheduled_for__lte=timezone.now(),
        )
        .order_by("scheduled_for")
        .values_list("id", flat=True)[:100]
    )

    results = {
        "sent": 0,
        "failed": 0,
        "skipped": 0,
        "stale": 0,
    }

    for reminder_id in due_ids:
        result = process_reminder(reminder_id)

        if result in results:
            results[result] += 1

    return results
