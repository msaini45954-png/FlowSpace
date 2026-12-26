
import tempfile
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import SimpleTestCase, override_settings

from rest_framework import status
from rest_framework.test import APIClient, APITestCase

from .metadata import extract_date_suggestions, parse_date_from_text
from .models import Document


User = get_user_model()


class DocumentMetadataTests(SimpleTestCase):

    def test_extracts_issue_and_expiry_dates(self):
        text = (
            "Issued Date: 25/12/26\n"
            "Expiry Date: 31/12/26"
        )

        suggestions = extract_date_suggestions(text)

        self.assertEqual(
            suggestions["issue_date"]["value"],
            "2026-12-25",
        )

        self.assertEqual(
            suggestions["expiry_date"]["value"],
            "2026-12-31",
        )

    def test_extracts_dates_with_full_year(self):
        text = (
            "Issue Date: 15/01/2025\n"
            "Expiry Date: 15/01/2030"
        )

        suggestions = extract_date_suggestions(text)

        self.assertEqual(
            suggestions["issue_date"]["value"],
            "2025-01-15",
        )

        self.assertEqual(
            suggestions["expiry_date"]["value"],
            "2030-01-15",
        )

    def test_returns_none_when_date_labels_are_missing(self):
        text = "Document created on 25/12/2026"

        suggestions = extract_date_suggestions(text)

        self.assertIsNone(suggestions["issue_date"])
        self.assertIsNone(suggestions["expiry_date"])

    def test_ignores_invalid_calendar_dates(self):
        result = parse_date_from_text("31/02/2026")

        self.assertIsNone(result)


class DocumentAPITests(APITestCase):

    @classmethod
    def setUpClass(cls):
        super().setUpClass()

        cls.media_directory = tempfile.TemporaryDirectory()
        cls.settings_override = override_settings(
            MEDIA_ROOT=cls.media_directory.name
        )
        cls.settings_override.enable()

    @classmethod
    def tearDownClass(cls):
        cls.settings_override.disable()
        cls.media_directory.cleanup()
        super().tearDownClass()

    def setUp(self):
        self.owner = User.objects.create_user(
            username="owner@example.com",
            email="owner@example.com",
            password="TestPassword123!",
        )

        self.other_user = User.objects.create_user(
            username="other@example.com",
            email="other@example.com",
            password="TestPassword123!",
        )

        self.owner_client = APIClient()
        self.owner_client.force_authenticate(user=self.owner)

        self.other_client = APIClient()
        self.other_client.force_authenticate(user=self.other_user)

        self.document = self.create_document(self.owner)

    def create_document(self, user):
        uploaded_file = SimpleUploadedFile(
            "test-document.pdf",
            b"%PDF-1.4\nFlowSpace test document\n%%EOF",
            content_type="application/pdf",
        )

        return Document.objects.create(
            user=user,
            title="Test Document",
            description="Document access testing",
            category=Document.Category.PERSONAL,
            file=uploaded_file,
            original_filename="test-document.pdf",
        )

    def test_unauthenticated_user_cannot_list_documents(self):
        client = APIClient()

        response = client.get("/api/v1/documents/")

        self.assertEqual(
            response.status_code,
            status.HTTP_401_UNAUTHORIZED,
        )

    def test_authenticated_user_can_upload_document(self):
        uploaded_file = SimpleUploadedFile(
            "upload-test.pdf",
            b"%PDF-1.4\nUpload test\n%%EOF",
            content_type="application/pdf",
        )

        response = self.owner_client.post(
            "/api/v1/documents/",
            {
                "title": "Uploaded Document",
                "description": "Automated upload test",
                "category": "personal",
                "file": uploaded_file,
            },
            format="multipart",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_201_CREATED,
        )

        self.assertEqual(
            Document.objects.filter(user=self.owner).count(),
            2,
        )

    def test_user_can_only_see_own_documents(self):
        other_document = self.create_document(self.other_user)

        response = self.owner_client.get(
            "/api/v1/documents/"
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_200_OK,
        )

        document_ids = [item["id"] for item in response.data]

        self.assertIn(self.document.id, document_ids)
        self.assertNotIn(other_document.id, document_ids)

    def test_other_user_cannot_access_document(self):
        document_url = (
            f"/api/v1/documents/{self.document.id}/"
        )

        download_url = (
            f"/api/v1/documents/{self.document.id}/download/"
        )

        retrieve_response = self.other_client.get(document_url)

        update_response = self.other_client.patch(
            document_url,
            {"title": "Unauthorized Update"},
        )

        download_response = self.other_client.get(download_url)

        delete_response = self.other_client.delete(document_url)

        self.assertEqual(
            retrieve_response.status_code,
            status.HTTP_404_NOT_FOUND,
        )

        self.assertEqual(
            update_response.status_code,
            status.HTTP_404_NOT_FOUND,
        )

        self.assertEqual(
            download_response.status_code,
            status.HTTP_404_NOT_FOUND,
        )

        self.assertEqual(
            delete_response.status_code,
            status.HTTP_404_NOT_FOUND,
        )

        self.assertTrue(
            Document.objects.filter(id=self.document.id).exists()
        )

    def test_unauthenticated_user_cannot_run_ocr(self):
        client = APIClient()

        response = client.post(
            f"/api/v1/documents/{self.document.id}/ocr/"
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_401_UNAUTHORIZED,
        )

    @patch("documents.views.extract_document_text")
    def test_authenticated_user_can_run_ocr(
        self,
        mock_extract,
    ):
        mock_extract.return_value = {
            "document_id": str(self.document.id),
            "document_type": "pdf",
            "text": (
                "Issued Date: 25/12/26\n"
                "Expiry Date: 31/12/26"
            ),
            "pages_processed": 1,
            "total_pages": 1,
            "truncated": False,
        }

        response = self.owner_client.post(
            f"/api/v1/documents/{self.document.id}/ocr/"
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_200_OK,
        )

        self.assertEqual(
            response.data["suggestions"]["issue_date"]["value"],
            "2026-12-25",
        )

        self.assertEqual(
            response.data["suggestions"]["expiry_date"]["value"],
            "2026-12-31",
        )

        mock_extract.assert_called_once()

    @patch("documents.views.extract_document_text")
    def test_other_user_cannot_run_ocr(
        self,
        mock_extract,
    ):
        response = self.other_client.post(
            f"/api/v1/documents/{self.document.id}/ocr/"
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_404_NOT_FOUND,
        )

        mock_extract.assert_not_called()
