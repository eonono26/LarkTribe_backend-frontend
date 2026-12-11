from rest_framework.test import APITestCase


class RunwayEndpointTests(APITestCase):
    def test_public_runway_collections_endpoint_remains_available(self):
        response = self.client.get("/api/fashion-studio/runway/collections/")
        self.assertEqual(response.status_code, 200)
