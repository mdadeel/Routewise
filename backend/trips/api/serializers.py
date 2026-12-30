"""DRF serializers for trip planning request validation."""
from __future__ import annotations

from datetime import UTC, datetime, timedelta
from typing import Any
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from rest_framework import serializers

from trips.domain import ALLOWED_INTERVALS

MAX_LOAD_WEIGHT_LB = 80_000.0
MAX_FORECAST_DAYS = 14


class LocationSerializer(serializers.Serializer):
    label = serializers.CharField(max_length=200, required=False, default="Selected location")
    lat = serializers.FloatField(min_value=-90.0, max_value=90.0)
    lon = serializers.FloatField(min_value=-180.0, max_value=180.0)


class PlanRequestSerializer(serializers.Serializer):
    origin = LocationSerializer()
    destination = LocationSerializer()
    departure_at = serializers.DateTimeField()
    display_timezone = serializers.CharField(max_length=64, default="America/Chicago")
    load_weight_lb = serializers.FloatField(min_value=1.0, max_value=MAX_LOAD_WEIGHT_LB)
    checkpoint_interval_miles = serializers.ChoiceField(choices=ALLOWED_INTERVALS, default=25)

    def validate_departure_at(self, value: datetime) -> datetime:
        if value.tzinfo is None or value.utcoffset() is None:
            raise serializers.ValidationError("departure_at must include a timezone offset.")
        now = datetime.now(UTC)
        dep_utc = value.astimezone(UTC)
        if dep_utc < now - timedelta(minutes=5):
            raise serializers.ValidationError("Departure time cannot be in the past.")
        if dep_utc > now + timedelta(days=MAX_FORECAST_DAYS):
            raise serializers.ValidationError(
                f"Departure must be within {MAX_FORECAST_DAYS} days for forecast coverage."
            )
        return value

    def validate_display_timezone(self, value: str) -> str:
        try:
            ZoneInfo(value)
        # ValueError covers malformed keys such as absolute paths or "../x";
        # OSError covers keys that resolve to unreadable tzdata entries.
        except (ZoneInfoNotFoundError, ValueError, OSError, TypeError) as exc:
            raise serializers.ValidationError("Must be a valid IANA timezone.") from exc
        return value

    def validate(self, attrs: dict[str, Any]) -> dict[str, Any]:
        orig = attrs["origin"]
        dest = attrs["destination"]
        if abs(orig["lat"] - dest["lat"]) < 1e-5 and abs(orig["lon"] - dest["lon"]) < 1e-5:
            raise serializers.ValidationError(
                {"destination": ["Origin and destination must be different locations."]}
            )
        return attrs
