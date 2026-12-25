import tempfile

from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings

from rest_framework import status
from rest_framework.test import APIClient, APITestCase

from .models import Document


User = get_user_model()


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
