from django.db import DatabaseError, connection

from rest_framework import status, viewsets
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response

from .models import Project, Task
from .serializers import ProjectSerializer, TaskSerializer


@api_view(["GET"])
@permission_classes([AllowAny])
def health_check(request):
    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT 1")
            cursor.fetchone()

        return Response(
            {
                "status": "ok",
                "services": {
                    "backend": "running",
                    "database": "connected",
                },
            },
            status=status.HTTP_200_OK,
        )

    except DatabaseError:
        return Response(
            {
                "status": "error",
                "services": {
                    "backend": "running",
                    "database": "unavailable",
                },
            },
            status=status.HTTP_503_SERVICE_UNAVAILABLE,
        )


class ProjectViewSet(viewsets.ModelViewSet):
    serializer_class = ProjectSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return Project.objects.filter(
            user=self.request.user
        )

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)


class TaskViewSet(viewsets.ModelViewSet):
    serializer_class = TaskSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return Task.objects.filter(
            user=self.request.user
        ).select_related("project")

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)