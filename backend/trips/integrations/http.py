"""Bounded HTTP JSON client with explicit timeouts and 5xx/timeout retries."""
from __future__ import annotations

import json
import logging
import time
from typing import Any
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

from .protocols import ProviderError

logger = logging.getLogger(__name__)


def get_json_with_retry(
    url: str,
    *,
    provider: str,
    timeout: float = 10.0,
    max_retries: int = 2,
) -> Any:
    """Fetch JSON with bounded retries on 5xx and transport timeouts only."""
    req = Request(url, headers={"User-Agent": "WeatherAwareTruckRouting/1.0"})
    for attempt in range(max_retries + 1):
        started = time.monotonic()
        try:
            with urlopen(req, timeout=timeout) as resp:
                return json.loads(resp.read().decode("utf-8"))
        except HTTPError as exc:
            elapsed_ms = round((time.monotonic() - started) * 1000)
            logger.warning(
                "provider_http_error provider=%s status=%s ms=%s", provider, exc.code, elapsed_ms
            )
            if exc.code == 429:
                raise ProviderError(
                    "Provider rate limit reached.",
                    provider=provider,
                    status=429,
                    code="RATE_LIMITED",
                ) from exc
            if exc.code >= 500 and attempt < max_retries:
                time.sleep(0.25 * (2**attempt))
                continue
            raise ProviderError(
                "Upstream data provider returned an error.",
                provider=provider,
                status=502,
                code="PROVIDER_UNAVAILABLE",
            ) from exc
        except (URLError, TimeoutError, json.JSONDecodeError) as exc:
            elapsed_ms = round((time.monotonic() - started) * 1000)
            logger.warning(
                "provider_transport_error provider=%s err=%s ms=%s",
                provider,
                type(exc).__name__,
                elapsed_ms,
            )
            if attempt < max_retries and not isinstance(exc, json.JSONDecodeError):
                time.sleep(0.25 * (2**attempt))
                continue
            raise ProviderError(
                "Upstream data provider timed out or was unreachable.",
                provider=provider,
                status=504,
                code="PROVIDER_TIMEOUT",
            ) from exc
    raise ProviderError("Upstream provider failed.", provider=provider)
