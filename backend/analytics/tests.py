from rest_framework.test import APITestCase
from .serializers import BehaviorEventSerializer


class BehaviorEventSerializerTests(APITestCase):
    def test_accepts_valid_product_view(self):
        serializer = BehaviorEventSerializer(data={
            "event_type": "product_view",
            "session_key": "web-session-123",
            "metadata": {"source": "product-page"},
        })
        self.assertTrue(serializer.is_valid(), serializer.errors)

    def test_rejects_unknown_event_type(self):
        serializer = BehaviorEventSerializer(data={"event_type": "made_up_event", "metadata": {}})
        self.assertFalse(serializer.is_valid())
        self.assertIn("event_type", serializer.errors)

    def test_rejects_non_object_metadata(self):
        serializer = BehaviorEventSerializer(data={"event_type": "product_view", "metadata": ["bad"]})
        self.assertFalse(serializer.is_valid())
        self.assertIn("metadata", serializer.errors)

    def test_rejects_oversized_metadata(self):
        serializer = BehaviorEventSerializer(data={"event_type": "product_view", "metadata": {"payload": "x" * 9000}})
        self.assertFalse(serializer.is_valid())
        self.assertIn("metadata", serializer.errors)

    def test_rejects_duration_over_one_day(self):
        serializer = BehaviorEventSerializer(data={"event_type": "page_time", "duration_seconds": 86401, "metadata": {}})
        self.assertFalse(serializer.is_valid())
        self.assertIn("duration_seconds", serializer.errors)
