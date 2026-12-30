from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import FocusSessionViewSet


router = DefaultRouter()

router.register(
    "sessions",
    FocusSessionViewSet,
    basename="focus-session",
)

urlpatterns = [
    path("", include(router.urls)),
]