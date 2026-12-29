"""Retry and error-mapping tests for the bounded HTTP JSON client (no network)."""
from __future__ import annotations

import io
import json
from typing import Any
from urllib.error import HTTPError, URLError

import pytest

from trips.integrations import ProviderError
from trips.integrations import http as http_mod


class _FakeResponse(io.BytesIO):
    def __enter__(self) -> _FakeResponse:
        return self

    def __exit__(self, *args: object) -> None:
        self.close()


def _http_error(code: int) -> HTTPError:
    return HTTPError("https://example.test", code, "err", {}, None)  # type: ignore[arg-type]


class _ScriptedUrlopen:
    """Return or raise the scripted outcomes in order and record each call's timeout."""

    def __init__(self, outcomes: list[Any]) -> None:
        self.outcomes = list(outcomes)
        self.timeouts: list[float] = []

    def __call__(self, req: Any, timeout: float) -> _FakeResponse:
        self.timeouts.append(timeout)
        outcome = self.outcomes.pop(0)
        if isinstance(outcome, BaseException):
            raise outcome
        return _FakeResponse(json.dumps(outcome).encode("utf-8"))


@pytest.fixture
def sleeps(monkeypatch: pytest.MonkeyPatch) -> list[float]:
    recorded: list[float] = []
    monkeypatch.setattr(http_mod.time, "sleep", recorded.append)
    return recorded


def _install(monkeypatch: pytest.MonkeyPatch, outcomes: list[Any]) -> _ScriptedUrlopen:
    fake = _ScriptedUrlopen(outcomes)
    monkeypatch.setattr(http_mod, "urlopen", fake)
    return fake


def test_returns_parsed_json(monkeypatch: pytest.MonkeyPatch, sleeps: list[float]) -> None:
    _install(monkeypatch, [{"ok": True}])
    assert http_mod.get_json_with_retry("https://x.test", provider="p") == {"ok": True}
    assert sleeps == []


def test_retries_5xx_with_backoff_then_succeeds(
    monkeypatch: pytest.MonkeyPatch, sleeps: list[float]
) -> None:
    fake = _install(monkeypatch, [_http_error(503), _http_error(502), {"ok": 1}])
    assert http_mod.get_json_with_retry("https://x.test", provider="p") == {"ok": 1}
    assert len(fake.timeouts) == 3
    assert sleeps == [0.25, 0.5]


def test_5xx_after_retries_maps_to_provider_unavailable(
    monkeypatch: pytest.MonkeyPatch, sleeps: list[float]
) -> None:
    _install(monkeypatch, [_http_error(500)] * 3)
    with pytest.raises(ProviderError) as info:
        http_mod.get_json_with_retry("https://x.test", provider="p")
    assert info.value.status == 502
    assert info.value.code == "PROVIDER_UNAVAILABLE"


def test_429_is_not_retried(monkeypatch: pytest.MonkeyPatch, sleeps: list[float]) -> None:
    fake = _install(monkeypatch, [_http_error(429)])
    with pytest.raises(ProviderError) as info:
        http_mod.get_json_with_retry("https://x.test", provider="p")
    assert info.value.status == 429
    assert info.value.code == "RATE_LIMITED"
    assert len(fake.timeouts) == 1
    assert sleeps == []


def test_4xx_is_not_retried(monkeypatch: pytest.MonkeyPatch, sleeps: list[float]) -> None:
    fake = _install(monkeypatch, [_http_error(404)])
    with pytest.raises(ProviderError) as info:
        http_mod.get_json_with_retry("https://x.test", provider="p")
    assert info.value.code == "PROVIDER_UNAVAILABLE"
    assert len(fake.timeouts) == 1


def test_transport_timeout_retries_then_maps_to_504(
    monkeypatch: pytest.MonkeyPatch, sleeps: list[float]
) -> None:
    fake = _install(monkeypatch, [TimeoutError(), URLError("down"), TimeoutError()])
    with pytest.raises(ProviderError) as info:
        http_mod.get_json_with_retry("https://x.test", provider="p")
    assert info.value.status == 504
    assert info.value.code == "PROVIDER_TIMEOUT"
    assert len(fake.timeouts) == 3


def test_invalid_json_is_not_retried(monkeypatch: pytest.MonkeyPatch, sleeps: list[float]) -> None:
    calls = {"n": 0}

    def bad_json(req: Any, timeout: float) -> _FakeResponse:
        calls["n"] += 1
        return _FakeResponse(b"not json")

    monkeypatch.setattr(http_mod, "urlopen", bad_json)
    with pytest.raises(ProviderError) as info:
        http_mod.get_json_with_retry("https://x.test", provider="p")
    assert info.value.code == "PROVIDER_TIMEOUT"
    assert calls["n"] == 1
    assert sleeps == []
