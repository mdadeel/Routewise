"""Bounded HTTP JSON client with explicit timeouts, 5xx/timeout retries and a time budget."""
from __future__ import annotations

import json
import logging
import time
from collections.abc import Iterator
from contextlib import contextmanager
from contextvars import ContextVar
from typing import Any
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

from .protocols import ProviderError

logger = logging.getLogger(__name__)

# Absolute time.monotonic() deadline shared by every provider call in one request.
_deadline: ContextVar[float | None] = ContextVar("provider_deadline", default=None)


@contextmanager
def provider_deadline(seconds: float | None) -> Iterator[None]:
    """Bound the total wall time of all provider calls made inside the block.

    Each call's socket timeout is clamped to the time left, and retries are skipped
    when their backoff would overrun the budget. A nested block can only shorten
    the deadline. Threads started inside the block only see the deadline when they
    run in a copy of the current context (``contextvars.copy_context().run``).
    """
    if seconds is None or seconds <= 0:
        yield
        return
    new_deadline = time.monotonic() + seconds
    current = _deadline.get()
    if current is not None:
        new_deadline = min(current, new_deadline)
    token = _deadline.set(new_deadline)
    try:
        yield
    finally:
        _deadline.reset(token)


def remaining_budget() -> float | None:
    """Seconds left in the current provider budget, or None when no budget is set."""
    deadline = _deadline.get()
    return None if deadline is None else deadline - time.monotonic()


def _budget_exceeded(provider: str) -> ProviderError:
    return ProviderError(
        "Upstream data providers exceeded the request time budget.",
        provider=provider,
        status=504,
        code="PROVIDER_TIMEOUT",
    )


def _can_retry(attempt: int, max_retries: int, backoff: float) -> bool:
    if attempt >= max_retries:
        return False
    left = remaining_budget()
    return left is None or left > backoff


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
        call_timeout = timeout
        left = remaining_budget()
        if left is not None:
            if left <= 0:
                logger.warning("provider_budget_exhausted provider=%s", provider)
                raise _budget_exceeded(provider)
            call_timeout = min(timeout, left)
        backoff = 0.25 * (2**attempt)
        started = time.monotonic()
        try:
            with urlopen(req, timeout=call_timeout) as resp:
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
            if exc.code >= 500 and _can_retry(attempt, max_retries, backoff):
                time.sleep(backoff)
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
            if not isinstance(exc, json.JSONDecodeError) and _can_retry(
                attempt, max_retries, backoff
            ):
                time.sleep(backoff)
                continue
            raise ProviderError(
                "Upstream data provider timed out or was unreachable.",
                provider=provider,
                status=504,
                code="PROVIDER_TIMEOUT",
            ) from exc
    raise ProviderError("Upstream provider failed.", provider=provider)
