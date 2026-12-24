from django.shortcuts import render
from django.db import DatabaseError, connection
from rest_framework.decorators import api_view
from rest_framework.response import Response
from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework.decorators import api_view, permission_classes
from rest_framework import viewsets
from rest_framework.permissions import IsAuthenticated

from .models import Task
from .serializers import TaskSerializer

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

class TaskViewSet(viewsets.ModelViewSet):
    serializer_class = TaskSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return Task.objects.filter(
            user=self.request.user
        )

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)