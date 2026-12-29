"""Thin DRF API views for trip planning, 48h heatmap, geocoding, and health."""
from __future__ import annotations

import logging
import secrets
from typing import Any

from django.conf import settings
from rest_framework import status
from rest_framework.decorators import api_view, throttle_classes
from rest_framework.request import Request
from rest_framework.response import Response

from trips.domain import DomainValidationError
from trips.integrations import ProviderError
from trips.services import build_heatmap, plan_trip
from trips.services.providers import get_providers

from .serializers import PlanRequestSerializer
from .throttles import GeocodeThrottle, HeatmapThrottle, PlanThrottle

logger = logging.getLogger(__name__)


def _error_response(
    code: str,
    message: str,
    http_status: int,
    *,
    fields: dict[str, Any] | None = None,
    request_id: str | None = None,
) -> Response:
    payload: dict[str, Any] = {
        "code": code,
        "message": message,
        "fields": fields or {},
    }
    if request_id:
        payload["request_id"] = request_id
    return Response(payload, status=http_status)


@api_view(["GET"])
def health_view(request: Request) -> Response:
    mode = "demo" if getattr(settings, "DEMO_MODE", True) else "live"
    return Response({"status": "ok", "mode": mode})


@api_view(["GET"])
@throttle_classes([GeocodeThrottle])
def geocode_view(request: Request) -> Response:
    query = str(request.query_params.get("q", "")).strip()
    if len(query) < 2 or len(query) > 200:
        return _error_response(
            "INVALID_QUERY",
            "Query must be between 2 and 200 characters.",
            status.HTTP_400_BAD_REQUEST,
            fields={"q": ["Enter 2 to 200 characters."]},
        )
    try:
        limit = max(1, min(8, int(request.query_params.get("limit", "5"))))
    except ValueError:
        return _error_response(
            "INVALID_LIMIT", "Limit must be an integer.", status.HTTP_400_BAD_REQUEST
        )
    try:
        geocoder, _, _, mode = get_providers()
        candidates = geocoder.geocode(query, limit=limit)
        return Response(
            {
                "mode": mode,
                "provider": geocoder.name,
                "candidates": [
                    {
                        "id": c.id,
                        "label": c.label,
                        "context": c.context,
                        "lat": c.lat,
                        "lon": c.lon,
                    }
                    for c in candidates
                ],
            }
        )
    except ProviderError as exc:
        return _error_response(exc.code, str(exc), exc.status)
    except Exception:
        req_id = f"req_{secrets.token_hex(6)}"
        logger.exception("unhandled_geocode_error request_id=%s", req_id)
        return _error_response(
            "INTERNAL_ERROR",
            "Unable to search locations right now.",
            status.HTTP_500_INTERNAL_SERVER_ERROR,
            request_id=req_id,
        )


@api_view(["POST"])
@throttle_classes([PlanThrottle])
def plan_view(request: Request) -> Response:
    serializer = PlanRequestSerializer(data=request.data)
    if not serializer.is_valid():
        return _error_response(
            "VALIDATION_ERROR",
            "Please fix the highlighted fields.",
            status.HTTP_400_BAD_REQUEST,
            fields=serializer.errors,
        )
    try:
        result = plan_trip(serializer.validated_data)
        return Response(result, status=status.HTTP_200_OK)
    except DomainValidationError as exc:
        return _error_response("DOMAIN_ERROR", str(exc), status.HTTP_400_BAD_REQUEST)
    except ProviderError as exc:
        return _error_response(exc.code, str(exc), exc.status)
    except Exception:
        req_id = f"req_{secrets.token_hex(6)}"
        logger.exception("unhandled_plan_error request_id=%s", req_id)
        return _error_response(
            "INTERNAL_ERROR",
            "Unable to complete route planning right now.",
            status.HTTP_500_INTERNAL_SERVER_ERROR,
            request_id=req_id,
        )


@api_view(["GET"])
@throttle_classes([HeatmapThrottle])
def heatmap_view(request: Request) -> Response:
    assessment_id = str(request.query_params.get("assessment_id", "")).strip()
    if not assessment_id:
        return _error_response(
            "MISSING_ASSESSMENT_ID",
            "assessment_id query parameter is required.",
            status.HTTP_400_BAD_REQUEST,
            fields={"assessment_id": ["This field is required."]},
        )
    try:
        result = build_heatmap(assessment_id)
        return Response(result, status=status.HTTP_200_OK)
    except ProviderError as exc:
        return _error_response(exc.code, str(exc), exc.status)
    except Exception:
        req_id = f"req_{secrets.token_hex(6)}"
        logger.exception("unhandled_heatmap_error request_id=%s", req_id)
        return _error_response(
            "INTERNAL_ERROR",
            "Unable to load corridor heatmap.",
            status.HTTP_500_INTERNAL_SERVER_ERROR,
            request_id=req_id,
        )
