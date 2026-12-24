from django.urls import path, include
from rest_framework.routers import DefaultRouter

from .views import (
    health_check,
    ProjectViewSet,
    TaskViewSet,
)


router = DefaultRouter()

router.register(
    "tasks",
    TaskViewSet,
    basename="task",
)

router.register(
    "projects",
    ProjectViewSet,
    basename="project",
)

urlpatterns = [
    path("", include(router.urls)),
    path("health/", health_check, name="health-check"),
]