from django.shortcuts import get_object_or_404

from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from .models import Goal, GoalMilestone
from .serializers import GoalSerializer, GoalMilestoneSerializer


class GoalViewSet(viewsets.ModelViewSet):

    serializer_class = GoalSerializer
    permission_classes = [IsAuthenticated]
    http_method_names = ["get", "post", "patch", "delete", "head", "options"]

    def get_queryset(self):
        return (
            Goal.objects
            .filter(user=self.request.user)
            .prefetch_related("milestones")
        )

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)

    @action(detail=True, methods=["get", "post"])
    def milestones(self, request, pk=None):
        goal = self.get_object()

        if request.method == "GET":
            milestones = goal.milestones.all()

            serializer = GoalMilestoneSerializer(
                milestones,
                many=True,
            )

            return Response(serializer.data)

        serializer = GoalMilestoneSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        milestone = serializer.save(goal=goal)

        return Response(
            GoalMilestoneSerializer(milestone).data,
            status=status.HTTP_201_CREATED,
        )

    @action(
        detail=True,
        methods=["get", "patch", "delete"],
        url_path=r"milestones/(?P<milestone_id>[^/.]+)",
    )
    def milestone_detail(self, request, pk=None, milestone_id=None):
        goal = self.get_object()

        milestone = get_object_or_404(
            GoalMilestone,
            pk=milestone_id,
            goal=goal,
        )

        if request.method == "GET":
            serializer = GoalMilestoneSerializer(milestone)
            return Response(serializer.data)

        if request.method == "DELETE":
            milestone.delete()

            return Response(
                status=status.HTTP_204_NO_CONTENT,
            )

        serializer = GoalMilestoneSerializer(
            milestone,
            data=request.data,
            partial=True,
        )

        serializer.is_valid(raise_exception=True)
        serializer.save()

        return Response(serializer.data)