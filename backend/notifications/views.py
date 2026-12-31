from django.utils import timezone

from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from .models import Notification
from .serializers import NotificationSerializer


class NotificationViewSet(viewsets.ModelViewSet):

    serializer_class = NotificationSerializer
    permission_classes = [IsAuthenticated]

    http_method_names = [
        "get",
        "patch",
        "delete",
        "post",
        "head",
        "options",
    ]

    def get_queryset(self):
        queryset = (
            Notification.objects
            .filter(user=self.request.user)
            .select_related("task", "document")
        )

        is_read = self.request.query_params.get("is_read")

        if is_read is not None:
            if is_read.lower() == "true":
                queryset = queryset.filter(is_read=True)

            elif is_read.lower() == "false":
                queryset = queryset.filter(is_read=False)

        return queryset

    @action(
        detail=False,
        methods=["get"],
        url_path="unread-count",
    )
    def unread_count(self, request):
        count = self.get_queryset().filter(
            is_read=False,
        ).count()

        return Response({
            "unread_count": count,
        })

    @action(
        detail=False,
        methods=["post"],
        url_path="mark-all-read",
    )
    def mark_all_read(self, request):
        updated_count = self.get_queryset().filter(
            is_read=False,
        ).update(
            is_read=True,
            read_at=timezone.now(),
        )

        return Response({
            "message": "All notifications marked as read.",
            "updated_count": updated_count,
        })

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)