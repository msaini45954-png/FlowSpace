from django.db import IntegrityError, transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone

from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from .models import FocusSession
from .serializers import FocusSessionSerializer


class FocusSessionViewSet(viewsets.ModelViewSet):

    serializer_class = FocusSessionSerializer
    permission_classes = [IsAuthenticated]

    # Sessions cannot be edited or deleted directly.
    # Only the defined lifecycle actions can change their state.
    http_method_names = ["get", "post", "head", "options"]

    def get_queryset(self):
        return (
            FocusSession.objects
            .filter(user=self.request.user)
            .select_related("task")
        )

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        now = timezone.now()

        try:
            with transaction.atomic():

                active_session_exists = FocusSession.objects.filter(
                    user=request.user,
                    status__in=[
                        FocusSession.Status.RUNNING,
                        FocusSession.Status.PAUSED,
                    ],
                ).exists()

                if active_session_exists:
                    raise ValidationError({
                        "detail": (
                            "You already have an active or paused "
                            "focus session. Resume or finish it first."
                        )
                    })

                session = serializer.save(
                    user=request.user,
                    status=FocusSession.Status.RUNNING,
                    started_at=now,
                    last_resumed_at=now,
                )

        except IntegrityError:
            raise ValidationError({
                "detail": "Another active session already exists."
            })

        return Response(
            self.get_serializer(session).data,
            status=status.HTTP_201_CREATED,
        )

    def get_locked_session(self):
        return get_object_or_404(
            FocusSession.objects.select_for_update(),
            pk=self.kwargs["pk"],
            user=self.request.user,
        )

    def update_elapsed_time(self, session, now):
        if session.status == FocusSession.Status.RUNNING:
            if session.last_resumed_at:
                elapsed = int(
                    (now - session.last_resumed_at).total_seconds()
                )

                session.elapsed_seconds += max(0, elapsed)

        session.last_resumed_at = None

    @action(detail=True, methods=["post"])
    def pause(self, request, pk=None):

        with transaction.atomic():
            session = self.get_locked_session()

            if session.status != FocusSession.Status.RUNNING:
                return Response(
                    {"detail": "Only running sessions can be paused."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            now = timezone.now()
            self.update_elapsed_time(session, now)

            session.status = FocusSession.Status.PAUSED

            session.save(update_fields=[
                "status",
                "elapsed_seconds",
                "last_resumed_at",
                "updated_at",
            ])

        return Response(self.get_serializer(session).data)

    @action(detail=True, methods=["post"])
    def resume(self, request, pk=None):

        with transaction.atomic():
            session = self.get_locked_session()

            if session.status != FocusSession.Status.PAUSED:
                return Response(
                    {"detail": "Only paused sessions can be resumed."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            session.status = FocusSession.Status.RUNNING
            session.last_resumed_at = timezone.now()

            session.save(update_fields=[
                "status",
                "last_resumed_at",
                "updated_at",
            ])

        return Response(self.get_serializer(session).data)

    @action(detail=True, methods=["post"])
    def complete(self, request, pk=None):

        with transaction.atomic():
            session = self.get_locked_session()

            if session.status not in [
                FocusSession.Status.RUNNING,
                FocusSession.Status.PAUSED,
            ]:
                return Response(
                    {"detail": "This session is already finished."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            now = timezone.now()
            self.update_elapsed_time(session, now)

            session.status = FocusSession.Status.COMPLETED
            session.ended_at = now

            session.save(update_fields=[
                "status",
                "elapsed_seconds",
                "last_resumed_at",
                "ended_at",
                "updated_at",
            ])

        return Response(self.get_serializer(session).data)

    @action(detail=True, methods=["post"])
    def cancel(self, request, pk=None):

        with transaction.atomic():
            session = self.get_locked_session()

            if session.status not in [
                FocusSession.Status.RUNNING,
                FocusSession.Status.PAUSED,
            ]:
                return Response(
                    {"detail": "This session is already finished."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            now = timezone.now()
            self.update_elapsed_time(session, now)

            session.status = FocusSession.Status.CANCELLED
            session.ended_at = now

            session.save(update_fields=[
                "status",
                "elapsed_seconds",
                "last_resumed_at",
                "ended_at",
                "updated_at",
            ])

        return Response(self.get_serializer(session).data)