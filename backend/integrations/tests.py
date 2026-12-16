from io import BytesIO
import tempfile

from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TestCase, override_settings
from PIL import Image
from rest_framework.test import APIClient

from .models import SiteBranding


class SiteBrandingViewTests(TestCase):
    def setUp(self):
        media_root = tempfile.TemporaryDirectory()
        self.addCleanup(media_root.cleanup)
        self.enterContext(override_settings(MEDIA_ROOT=media_root.name))

        user = get_user_model().objects.create_user(
            username="branding-admin",
            password="test-password",
            is_staff=True,
        )
        self.client = APIClient()
        self.client.force_authenticate(user=user)

    def test_image_mode_requires_an_uploaded_or_existing_logo(self):
        response = self.client.post(
            "/api/integrations/site-branding/",
            {"logo_mode": SiteBranding.LogoMode.IMAGE},
            format="multipart",
        )

        self.assertEqual(response.status_code, 400)
        self.assertFalse(SiteBranding.objects.exists())

    def test_admin_can_switch_between_image_and_text_modes(self):
        image_bytes = BytesIO()
        Image.new("RGB", (2, 2), "white").save(image_bytes, format="PNG")
        upload = SimpleUploadedFile("logo.png", image_bytes.getvalue(), content_type="image/png")

        image_response = self.client.post(
            "/api/integrations/site-branding/",
            {"logo_mode": SiteBranding.LogoMode.IMAGE, "logo": upload},
            format="multipart",
        )
        self.assertEqual(image_response.status_code, 200)
        self.assertEqual(image_response.data["logo_mode"], SiteBranding.LogoMode.IMAGE)

        text_response = self.client.post(
            "/api/integrations/site-branding/",
            {"logo_mode": SiteBranding.LogoMode.TEXT},
            format="multipart",
        )
        branding = SiteBranding.objects.get(pk=1)
        self.assertEqual(text_response.status_code, 200)
        self.assertEqual(branding.logo_mode, SiteBranding.LogoMode.TEXT)
        self.assertTrue(branding.logo)
