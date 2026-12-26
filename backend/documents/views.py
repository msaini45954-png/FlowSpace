from django.http import FileResponse

from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from .models import Document
from .serializers import DocumentSerializer
from .ocr import DocumentOCRException, extract_document_text

from .metadata import extract_date_suggestions

class DocumentViewSet(viewsets.ModelViewSet):

    serializer_class = DocumentSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        # Users can access only their own documents.
        return Document.objects.filter(
            user=self.request.user
        )

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)

    def perform_update(self, serializer):
        instance = self.get_object()

        old_file_name = (
            instance.file.name if instance.file else None
        )

        updated_document = serializer.save()

        # Remove the previous file when it is replaced.
        if (
            "file" in serializer.validated_data
            and old_file_name
            and old_file_name != updated_document.file.name
        ):
            instance.file.storage.delete(old_file_name)

    def perform_destroy(self, instance):
        file_name = instance.file.name if instance.file else None
        storage = instance.file.storage if instance.file else None

        instance.delete()

        # Remove the uploaded file when its record is deleted.
        if file_name and storage:
            storage.delete(file_name)

    @action(detail=True, methods=["get"])
    def download(self, request, pk=None):
        document = self.get_object()

        try:
            file_handle = document.file.open("rb")
        except (OSError, ValueError):
            return Response(
                {"detail": "The stored document file is unavailable."},
                status=status.HTTP_404_NOT_FOUND,
            )

        return FileResponse(
            file_handle,
            as_attachment=True,
            filename=document.original_filename,
            content_type="application/octet-stream",
        )

    @action(detail=True, methods=["post"], url_path="ocr")
    def ocr(self, request, pk=None):
        document = self.get_object()

        try:
            result = extract_document_text(document)

            result["suggestions"] = extract_date_suggestions(result["text"])

            return Response(
                result,
                status=status.HTTP_200_OK,
            )

        except DocumentOCRException as error:
            return Response(
                {"detail": str(error)},
                status=status.HTTP_400_BAD_REQUEST,
            )
