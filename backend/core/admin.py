from django.contrib import admin

from .models import Project, Task


@admin.register(Project)
class ProjectAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "name",
        "user",
        "category",
        "due_date",
        "created_at",
    )

    list_filter = ("category",)
    search_fields = ("name", "user__email")


@admin.register(Task)
class TaskAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "title",
        "user",
        "project",
        "status",
        "priority",
        "due_date",
        "created_at",
    )

    list_filter = ("status", "priority")
    search_fields = ("title", "user__email", "project__name")