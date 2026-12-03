from rest_framework.test import APITestCase

from .models import ARScene


class FashionStudioEndpointTests(APITestCase):
    def test_public_config_exposes_safe_feature_flags(self):
        response = self.client.get("/api/fashion-studio/config/")
        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.data["wardrobe"])
        self.assertTrue(response.data["outfit_builder"])
        self.assertIn("multi_garment_ai_tryon", response.data)

    def test_active_ar_scene_can_be_resolved_from_its_qr_payload(self):
        scene = ARScene.objects.create(
            title="Spring window",
            slug="spring-window",
            marker_code="spring-window-01",
            active=True,
            model_url="https://assets.example.test/spring.glb",
        )
        response = self.client.get(
            "/api/fashion-studio/qr/resolve/",
            {"code": f"LARKTRIBE-AR:{scene.marker_code}"},
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["type"], "ar_scene")
        self.assertEqual(response.data["scene"]["slug"], scene.slug)

    def test_inactive_ar_scene_is_not_resolvable(self):
        ARScene.objects.create(
            title="Unpublished scene",
            slug="unpublished-scene",
            marker_code="unpublished-01",
            active=False,
        )
        response = self.client.get(
            "/api/fashion-studio/qr/resolve/",
            {"code": "LARKTRIBE-AR:unpublished-01"},
        )
        self.assertEqual(response.status_code, 404)
