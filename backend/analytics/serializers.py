import json

from rest_framework import serializers
from .models import BehaviorEvent, DailyMetric


class BehaviorEventSerializer(serializers.ModelSerializer):
    class Meta:
        model = BehaviorEvent
        fields = [
            "id", "session_key", "event_type", "product", "category", "brand", "search_query",
            "duration_seconds", "device_type", "browser", "app_version", "city",
            "campaign_source", "metadata", "created_at",
        ]
        read_only_fields = ["id", "created_at"]

    def validate_session_key(self, value):
        value = value.strip()
        if len(value) > 64:
            raise serializers.ValidationError("Session key must be 64 characters or fewer.")
        return value

    def validate_duration_seconds(self, value):
        if value is not None and value > 86400:
            raise serializers.ValidationError("Event duration cannot exceed 24 hours.")
        return value

    def validate_metadata(self, value):
        if not isinstance(value, dict):
            raise serializers.ValidationError("Metadata must be a JSON object.")
        try:
            encoded = json.dumps(value, separators=(",", ":"), ensure_ascii=False)
        except (TypeError, ValueError):
            raise serializers.ValidationError("Metadata must contain valid JSON values.")
        if len(encoded.encode("utf-8")) > 8192:
            raise serializers.ValidationError("Event metadata must be 8 KB or smaller.")
        return value


class DailyMetricSerializer(serializers.ModelSerializer):
    class Meta:
        model = DailyMetric
        fields = "__all__"
