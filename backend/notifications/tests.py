from datetime import date, datetime, timedelta
from unittest.mock import patch
from zoneinfo import ZoneInfo

from django.contrib.auth import get_user_model
from django.core import mail
from django.test import SimpleTestCase, TestCase, override_settings
from django.utils import timezone

from accounts.models import UserPreference
from core.models import Task
from documents.models import Document

from rest_framework.test import APIClient

from .models import Notification, ReminderLog
from .scheduler import (
    build_reminder_schedule,
    get_document_expiry_boundary,
    sync_document_reminders,
    sync_task_reminders,
)
from .tasks import process_reminder


User = get_user_model()
IST = ZoneInfo("Asia/Kolkata")


class ReminderScheduleTests(SimpleTestCase):

    def setUp(self):
        self.now = datetime(
            2027, 1, 1, 8, 0,
            tzinfo=IST,
        )

    def test_task_schedule_generates_eleven_reminders(self):
        target = datetime(
            2027, 2, 15, 15, 0,
            tzinfo=IST,
        )

        schedule = build_reminder_schedule(
            target,
            "task",
            now=self.now,
        )

        types = [item["reminder_type"] for item in schedule]

        self.assertEqual(len(schedule), 11)

        self.assertEqual(
            types.count(ReminderLog.ReminderType.THIRTY_DAYS), 1
        )
        self.assertEqual(
            types.count(ReminderLog.ReminderType.FOURTEEN_DAYS), 1
        )
        self.assertEqual(
            types.count(ReminderLog.ReminderType.DAILY), 7
        )
        self.assertEqual(
            types.count(ReminderLog.ReminderType.ONE_HOUR), 1
        )
        self.assertEqual(
            types.count(ReminderLog.ReminderType.OVERDUE), 1
        )

    def test_document_schedule_generates_eleven_reminders(self):
        expiry_date = date(2027, 2, 15)

        target = get_document_expiry_boundary(expiry_date)

        schedule = build_reminder_schedule(
            target,
            "document",
            now=self.now,
        )

        self.assertEqual(len(schedule), 11)

        one_hour_reminder = next(
            item for item in schedule
            if item["reminder_type"]
            == ReminderLog.ReminderType.ONE_HOUR
        )

        self.assertEqual(
            one_hour_reminder["scheduled_for"],
            datetime(2027, 2, 15, 23, 0, tzinfo=IST),
        )

    def test_document_expiry_boundary_is_next_day_midnight(self):
        expiry_date = date(2027, 2, 15)

        boundary = get_document_expiry_boundary(expiry_date)

        self.assertEqual(
            boundary,
            datetime(2027, 2, 16, 0, 0, tzinfo=IST),
        )

    def test_overdue_target_generates_only_overdue_reminder(self):
        target = self.now - timedelta(hours=1)

        schedule = build_reminder_schedule(
            target,
            "task",
            now=self.now,
        )

        self.assertEqual(len(schedule), 1)

        self.assertEqual(
            schedule[0]["reminder_type"],
            ReminderLog.ReminderType.OVERDUE,
        )

    def test_missed_advance_reminders_are_not_scheduled(self):
        target = datetime(
            2027, 2, 15, 15, 0,
            tzinfo=IST,
        )

        now = datetime(
            2027, 1, 17, 16, 0,
            tzinfo=IST,
        )

        schedule = build_reminder_schedule(
            target,
            "task",
            now=now,
        )

        types = [item["reminder_type"] for item in schedule]

        self.assertNotIn(
            ReminderLog.ReminderType.THIRTY_DAYS,
            types,
        )

    def test_invalid_reminder_target_raises_error(self):
        target = datetime(
            2027, 2, 15, 15, 0,
            tzinfo=IST,
        )

        with self.assertRaises(ValueError):
            build_reminder_schedule(
                target,
                "invalid",
                now=self.now,
            )


class ReminderSyncTests(TestCase):

    def setUp(self):
        self.user = User.objects.create_user(
            username="reminder-test@example.com",
            email="reminder-test@example.com",
            password="TestPassword123!",
        )

        self.now = timezone.now()

    def create_task(self, due_date=None):
        return Task.objects.create(
            user=self.user,
            title="Reminder Test Task",
            description="Automated reminder test",
            due_date=due_date or (
                self.now + timedelta(days=45)
            ),
            status=Task.Status.PENDING,
        )

    def create_document(self, expiry_date=None):
        return Document.objects.create(
            user=self.user,
            title="Reminder Test Document",
            description="Automated reminder test",
            category=Document.Category.PERSONAL,
            file="documents/test-document.pdf",
            original_filename="test-document.pdf",
            expiry_date=expiry_date or (
                timezone.localdate() + timedelta(days=45)
            ),
        )

    def test_task_reminders_are_created_without_duplicates(self):
        task = self.create_task()

        first_count = sync_task_reminders(task, self.now)
        second_count = sync_task_reminders(task, self.now)

        self.assertEqual(first_count, 11)
        self.assertEqual(second_count, 0)

        self.assertEqual(
            ReminderLog.objects.filter(task=task).count(),
            11,
        )

    def test_completed_task_reminders_are_removed(self):
        task = self.create_task()

        sync_task_reminders(task, self.now)

        task.status = Task.Status.COMPLETED
        task.save()

        result = sync_task_reminders(task, self.now)

        self.assertEqual(result, 0)

        self.assertFalse(
            ReminderLog.objects.filter(
                task=task,
                status=ReminderLog.Status.PENDING,
            ).exists()
        )

    def test_changed_task_deadline_replaces_pending_reminders(self):
        task = self.create_task()

        sync_task_reminders(task, self.now)

        old_target = task.due_date

        task.due_date = old_target + timedelta(days=2)
        task.save()

        sync_task_reminders(task, self.now)

        self.assertFalse(
            ReminderLog.objects.filter(
                task=task,
                target_at=old_target,
                status=ReminderLog.Status.PENDING,
            ).exists()
        )

        self.assertEqual(
            ReminderLog.objects.filter(task=task).count(),
            11,
        )

    def test_document_reminders_are_created_without_duplicates(self):
        document = self.create_document()

        first_count = sync_document_reminders(
            document,
            self.now,
        )

        second_count = sync_document_reminders(
            document,
            self.now,
        )

        self.assertEqual(first_count, 11)
        self.assertEqual(second_count, 0)

        self.assertEqual(
            ReminderLog.objects.filter(document=document).count(),
            11,
        )

    def test_changed_document_expiry_replaces_pending_reminders(self):
        document = self.create_document()

        sync_document_reminders(document, self.now)

        old_target = get_document_expiry_boundary(
            document.expiry_date
        )

        document.expiry_date += timedelta(days=2)
        document.save()

        sync_document_reminders(document, self.now)

        self.assertFalse(
            ReminderLog.objects.filter(
                document=document,
                target_at=old_target,
                status=ReminderLog.Status.PENDING,
            ).exists()
        )

        self.assertEqual(
            ReminderLog.objects.filter(
                document=document
            ).count(),
            11,
        )

    def test_legacy_dedupe_keys_are_migrated_without_duplicates(self):
        document = self.create_document()

        sync_document_reminders(document, self.now)

        target_at = get_document_expiry_boundary(
            document.expiry_date
        )

        base_key = (
            f"document:{document.pk}:{target_at.isoformat()}"
        )

        # Preserve an existing sent reminder.
        sent_daily = ReminderLog.objects.filter(
            document=document,
            reminder_type=ReminderLog.ReminderType.DAILY,
        ).first()

        sent_daily.status = ReminderLog.Status.SENT
        sent_daily.sent_at = self.now
        sent_daily.save()

        # Convert the one-hour reminder to the old key format.
        one_hour = ReminderLog.objects.get(
            document=document,
            reminder_type=ReminderLog.ReminderType.ONE_HOUR,
        )

        one_hour.dedupe_key = (
            f"{base_key}:"
            f"{ReminderLog.ReminderType.ONE_HOUR}"
        )
        one_hour.attempt_count = 2
        one_hour.last_error = "Previous SMTP failure"
        one_hour.save()

        # Convert the overdue reminder to the old key format.
        overdue = ReminderLog.objects.get(
            document=document,
            reminder_type=ReminderLog.ReminderType.OVERDUE,
        )

        legacy_overdue_id = overdue.pk

        overdue.dedupe_key = (
            f"{base_key}:"
            f"{ReminderLog.ReminderType.OVERDUE}"
        )
        overdue.save()

        # Simulate a duplicate that already has the new key.
        canonical_overdue_key = (
            f"{base_key}:"
            f"{ReminderLog.ReminderType.OVERDUE}:"
            f"{overdue.scheduled_for.astimezone(IST).isoformat()}"
        )

        canonical_duplicate = ReminderLog.objects.create(
            user=self.user,
            document=document,
            reminder_type=ReminderLog.ReminderType.OVERDUE,
            target_at=overdue.target_at,
            scheduled_for=overdue.scheduled_for,
            dedupe_key=canonical_overdue_key,
        )

        # Synchronization should migrate keys and remove duplicates.
        result = sync_document_reminders(document, self.now)

        self.assertEqual(result, 0)

        # Old one-hour record should be migrated, not recreated.
        one_hour.refresh_from_db()

        expected_one_hour_key = (
            f"{base_key}:"
            f"{ReminderLog.ReminderType.ONE_HOUR}:"
            f"{one_hour.scheduled_for.astimezone(IST).isoformat()}"
        )

        self.assertEqual(
            one_hour.dedupe_key,
            expected_one_hour_key,
        )
        self.assertEqual(one_hour.attempt_count, 2)
        self.assertEqual(
            one_hour.last_error,
            "Previous SMTP failure",
        )

        # Legacy overdue duplicate should be removed.
        self.assertFalse(
            ReminderLog.objects.filter(
                pk=legacy_overdue_id
            ).exists()
        )

        self.assertTrue(
            ReminderLog.objects.filter(
                pk=canonical_duplicate.pk,
                dedupe_key=canonical_overdue_key,
            ).exists()
        )

        # Sent history must remain untouched.
        sent_daily.refresh_from_db()

        self.assertEqual(
            sent_daily.status,
            ReminderLog.Status.SENT,
        )
        self.assertIsNotNone(sent_daily.sent_at)

        # No additional reminders should be created.
        self.assertEqual(
            ReminderLog.objects.filter(document=document).count(),
            11,
        )


@override_settings(
    EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend",
    DEFAULT_FROM_EMAIL="notifications@flowspace.local",
)
class ReminderEmailTests(TestCase):

    def setUp(self):
        self.user = User.objects.create_user(
            username="email-test@example.com",
            email="email-test@example.com",
            password="TestPassword123!",
        )

    def create_overdue_task_reminder(self):
        task = Task.objects.create(
            user=self.user,
            title="Overdue Email Test Task",
            due_date=timezone.now() - timedelta(hours=1),
            status=Task.Status.PENDING,
        )

        sync_task_reminders(task)

        reminder = ReminderLog.objects.get(
            task=task,
            reminder_type=ReminderLog.ReminderType.OVERDUE,
        )

        return task, reminder

    def test_task_reminder_email_is_sent(self):
        task, reminder = self.create_overdue_task_reminder()

        result = process_reminder(reminder.id)

        reminder.refresh_from_db()

        self.assertEqual(result, "sent")
        self.assertEqual(reminder.status, ReminderLog.Status.SENT)
        self.assertIsNotNone(reminder.sent_at)

        self.assertEqual(len(mail.outbox), 1)
        self.assertEqual(mail.outbox[0].to, [self.user.email])
        self.assertIn(task.title, mail.outbox[0].subject)

    def test_same_reminder_is_not_sent_twice(self):
        _, reminder = self.create_overdue_task_reminder()

        first_result = process_reminder(reminder.id)
        second_result = process_reminder(reminder.id)

        self.assertEqual(first_result, "sent")
        self.assertEqual(second_result, "skipped")

        self.assertEqual(len(mail.outbox), 1)

    def test_document_expiry_email_is_sent(self):
        document = Document.objects.create(
            user=self.user,
            title="Expired Email Test Document",
            category=Document.Category.PERSONAL,
            file="documents/email-test.pdf",
            original_filename="email-test.pdf",
            expiry_date=timezone.localdate() - timedelta(days=1),
        )

        sync_document_reminders(document)

        reminder = ReminderLog.objects.get(
            document=document,
            reminder_type=ReminderLog.ReminderType.OVERDUE,
        )

        result = process_reminder(reminder.id)

        reminder.refresh_from_db()

        self.assertEqual(result, "sent")
        self.assertEqual(reminder.status, ReminderLog.Status.SENT)

        self.assertEqual(len(mail.outbox), 1)
        self.assertEqual(mail.outbox[0].to, [self.user.email])
        self.assertIn(document.title, mail.outbox[0].subject)

    @patch(
        "notifications.tasks.send_mail",
        side_effect=RuntimeError("SMTP unavailable"),
    )
    def test_failed_email_is_scheduled_for_retry(self, mock_send):
        _, reminder = self.create_overdue_task_reminder()

        result = process_reminder(reminder.id)

        reminder.refresh_from_db()

        self.assertEqual(result, "failed")
        self.assertEqual(reminder.status, ReminderLog.Status.PENDING)
        self.assertEqual(reminder.attempt_count, 1)
        self.assertTrue(reminder.last_error)
        self.assertGreater(
            reminder.scheduled_for,
            timezone.now(),
        )

    @patch(
        "notifications.tasks.build_reminder_email",
        side_effect=RuntimeError("Email template generation failed"),
    )
    def test_email_build_failure_counts_as_retry_attempt(
        self,
        mock_build,
    ):
        _, reminder = self.create_overdue_task_reminder()

        result = process_reminder(reminder.id)

        reminder.refresh_from_db()

        self.assertEqual(result, "failed")
        self.assertEqual(reminder.status, ReminderLog.Status.PENDING)
        self.assertEqual(reminder.attempt_count, 1)
        self.assertIn(
            "Email template generation failed",
            reminder.last_error,
        )
        self.assertGreater(
            reminder.scheduled_for,
            timezone.now(),
        )

        mock_build.assert_called_once()

    def test_changed_task_deadline_cancels_stale_reminder(self):
        task = Task.objects.create(
            user=self.user,
            title="Changed Deadline Test",
            due_date=timezone.now() + timedelta(days=45),
            status=Task.Status.PENDING,
        )

        sync_task_reminders(task)

        reminder = ReminderLog.objects.get(
            task=task,
            reminder_type=ReminderLog.ReminderType.THIRTY_DAYS,
        )

        reminder.scheduled_for = (
            timezone.now() - timedelta(minutes=1)
        )
        reminder.save()

        task.due_date += timedelta(days=2)
        task.save()

        result = process_reminder(reminder.id)

        self.assertEqual(result, "stale")

        self.assertFalse(
            ReminderLog.objects.filter(
                pk=reminder.id
            ).exists()
        )

@override_settings(
    EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend",
    DEFAULT_FROM_EMAIL="notifications@flowspace.local",
)
class InAppNotificationTests(TestCase):

    def setUp(self):
        self.user = User.objects.create_user(
            username="inapp-test@example.com",
            email="inapp-test@example.com",
            password="TestPassword123!",
        )

    def create_overdue_task(self):
        task = Task.objects.create(
            user=self.user,
            title="In-App Notification Test Task",
            due_date=timezone.now() - timedelta(hours=1),
            status=Task.Status.PENDING,
        )

        sync_task_reminders(task)

        reminder = ReminderLog.objects.get(
            task=task,
            reminder_type=ReminderLog.ReminderType.OVERDUE,
        )

        return task, reminder

    def test_task_reminder_creates_in_app_notification(self):
        task, reminder = self.create_overdue_task()

        result = process_reminder(reminder.id)

        notification = Notification.objects.get(
            reminder_log=reminder,
        )

        self.assertEqual(result, "sent")
        self.assertEqual(notification.user, self.user)
        self.assertEqual(notification.task, task)
        self.assertIsNone(notification.document)
        self.assertEqual(
            notification.notification_type,
            Notification.NotificationType.TASK_REMINDER,
        )
        self.assertEqual(notification.title, "Task overdue")
        self.assertFalse(notification.is_read)

    def test_in_app_notifications_can_be_disabled(self):
        _, reminder = self.create_overdue_task()
        UserPreference.objects.create(
            user=self.user,
            in_app_notifications_enabled=False,
        )

        result = process_reminder(reminder.id)

        self.assertEqual(result, "sent")
        self.assertFalse(
            Notification.objects.filter(
                reminder_log=reminder,
            ).exists()
        )
        self.assertEqual(len(mail.outbox), 1)

    def test_task_email_reminders_can_be_disabled(self):
        _, reminder = self.create_overdue_task()
        UserPreference.objects.create(
            user=self.user,
            task_email_reminders_enabled=False,
        )

        result = process_reminder(reminder.id)
        reminder.refresh_from_db()

        self.assertEqual(result, "skipped")
        self.assertEqual(reminder.status, ReminderLog.Status.SKIPPED)
        self.assertEqual(
            reminder.last_error,
            "Email reminders are disabled in user preferences.",
        )
        self.assertEqual(reminder.attempt_count, 0)
        self.assertEqual(len(mail.outbox), 0)
        self.assertTrue(
            Notification.objects.filter(
                reminder_log=reminder,
            ).exists()
        )

    def test_document_reminder_creates_in_app_notification(self):
        document = Document.objects.create(
            user=self.user,
            title="In-App Notification Test Document",
            category=Document.Category.PERSONAL,
            file="documents/inapp-test.pdf",
            original_filename="inapp-test.pdf",
            expiry_date=timezone.localdate() - timedelta(days=1),
        )

        sync_document_reminders(document)

        reminder = ReminderLog.objects.get(
            document=document,
            reminder_type=ReminderLog.ReminderType.OVERDUE,
        )

        result = process_reminder(reminder.id)

        notification = Notification.objects.get(
            reminder_log=reminder,
        )

        self.assertEqual(result, "sent")
        self.assertEqual(notification.document, document)
        self.assertIsNone(notification.task)
        self.assertEqual(
            notification.notification_type,
            Notification.NotificationType.DOCUMENT_REMINDER,
        )
        self.assertEqual(notification.title, "Document expired")
        self.assertFalse(notification.is_read)

    def test_document_email_reminders_can_be_disabled(self):
        document = Document.objects.create(
            user=self.user,
            title="Disabled Email Reminder Test Document",
            category=Document.Category.PERSONAL,
            file="documents/inapp-test.pdf",
            original_filename="inapp-test.pdf",
            expiry_date=timezone.localdate() - timedelta(days=1),
        )
        sync_document_reminders(document)
        reminder = ReminderLog.objects.get(
            document=document,
            reminder_type=ReminderLog.ReminderType.OVERDUE,
        )
        UserPreference.objects.create(
            user=self.user,
            document_email_reminders_enabled=False,
        )

        result = process_reminder(reminder.id)
        reminder.refresh_from_db()

        self.assertEqual(result, "skipped")
        self.assertEqual(reminder.status, ReminderLog.Status.SKIPPED)
        self.assertEqual(len(mail.outbox), 0)
        self.assertTrue(
            Notification.objects.filter(
                reminder_log=reminder,
            ).exists()
        )

    @patch(
        "notifications.tasks.send_mail",
        side_effect=RuntimeError("SMTP unavailable"),
    )
    def test_notification_is_created_when_email_fails(
        self,
        mock_send,
    ):
        _, reminder = self.create_overdue_task()

        result = process_reminder(reminder.id)

        self.assertEqual(result, "failed")

        self.assertTrue(
            Notification.objects.filter(
                reminder_log=reminder,
            ).exists()
        )

        reminder.refresh_from_db()

        self.assertEqual(
            reminder.status,
            ReminderLog.Status.PENDING,
        )

    def test_notification_is_created_when_email_is_missing(self):
        _, reminder = self.create_overdue_task()

        self.user.email = ""
        self.user.save(update_fields=["email"])

        result = process_reminder(reminder.id)

        self.assertEqual(result, "failed")

        self.assertTrue(
            Notification.objects.filter(
                reminder_log=reminder,
            ).exists()
        )

        reminder.refresh_from_db()

        self.assertEqual(
            reminder.status,
            ReminderLog.Status.FAILED,
        )

    def test_same_reminder_does_not_create_duplicate_notifications(self):
        _, reminder = self.create_overdue_task()

        first_result = process_reminder(reminder.id)
        second_result = process_reminder(reminder.id)

        self.assertEqual(first_result, "sent")
        self.assertEqual(second_result, "skipped")

        self.assertEqual(
            Notification.objects.filter(
                reminder_log=reminder,
            ).count(),
            1,
        )

class NotificationAPITests(TestCase):

    def setUp(self):
        self.user = User.objects.create_user(
            username="notification-api@example.com",
            email="notification-api@example.com",
            password="TestPassword123!",
        )

        self.other_user = User.objects.create_user(
            username="other-notification@example.com",
            email="other-notification@example.com",
            password="TestPassword123!",
        )

        self.client = APIClient()

        self.url = "/api/v1/notifications/"

        self.client.force_authenticate(user=self.user)

        self.notification = self.create_notification(
            user=self.user,
            title="Test Notification",
        )

        self.other_notification = self.create_notification(
            user=self.other_user,
            title="Other User Notification",
        )

    def create_notification(self, user, title="Notification"):
        return Notification.objects.create(
            user=user,
            title=title,
            message="Test notification message.",
            notification_type=Notification.NotificationType.SYSTEM,
        )

    def test_notification_list_requires_authentication(self):
        client = APIClient()

        response = client.get(self.url)

        self.assertEqual(response.status_code, 401)

    def test_user_only_sees_own_notifications(self):
        response = self.client.get(self.url)

        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.data), 1)

        self.assertEqual(
            response.data[0]["id"],
            self.notification.id,
        )

    def test_unread_count_returns_correct_count(self):
        self.create_notification(
            user=self.user,
            title="Second Notification",
        )

        self.create_notification(
            user=self.other_user,
            title="Other Notification",
        )

        response = self.client.get(
            f"{self.url}unread-count/"
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["unread_count"], 2)

    def test_notification_can_be_filtered_by_read_status(self):
        self.notification.is_read = True
        self.notification.save()

        response = self.client.get(
            self.url,
            {"is_read": "false"},
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.data), 0)

        response = self.client.get(
            self.url,
            {"is_read": "true"},
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.data), 1)

    def test_notification_can_be_marked_as_read(self):
        response = self.client.patch(
            f"{self.url}{self.notification.id}/",
            {"is_read": True},
            format="json",
        )

        self.assertEqual(response.status_code, 200)

        self.notification.refresh_from_db()

        self.assertTrue(self.notification.is_read)
        self.assertIsNotNone(self.notification.read_at)

    def test_notification_can_be_marked_as_unread(self):
        self.notification.is_read = True
        self.notification.read_at = timezone.now()
        self.notification.save()

        response = self.client.patch(
            f"{self.url}{self.notification.id}/",
            {"is_read": False},
            format="json",
        )

        self.assertEqual(response.status_code, 200)

        self.notification.refresh_from_db()

        self.assertFalse(self.notification.is_read)
        self.assertIsNone(self.notification.read_at)

    def test_mark_all_notifications_as_read(self):
        self.create_notification(
            user=self.user,
            title="Second Notification",
        )

        response = self.client.post(
            f"{self.url}mark-all-read/"
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["updated_count"], 2)

        self.assertFalse(
            Notification.objects.filter(
                user=self.user,
                is_read=False,
            ).exists()
        )

        self.assertTrue(
            Notification.objects.filter(
                user=self.other_user,
                is_read=False,
            ).exists()
        )

    def test_notification_can_be_deleted(self):
        response = self.client.delete(
            f"{self.url}{self.notification.id}/"
        )

        self.assertEqual(response.status_code, 204)

        self.assertFalse(
            Notification.objects.filter(
                pk=self.notification.id,
            ).exists()
        )

    def test_user_cannot_access_other_users_notification(self):
        response = self.client.get(
            f"{self.url}{self.other_notification.id}/"
        )

        self.assertEqual(response.status_code, 404)

    def test_user_cannot_delete_other_users_notification(self):
        response = self.client.delete(
            f"{self.url}{self.other_notification.id}/"
        )

        self.assertEqual(response.status_code, 404)