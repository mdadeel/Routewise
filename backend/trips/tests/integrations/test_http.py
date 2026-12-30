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


class _FakeClock:
    """Stands in for the ``time`` module inside ``trips.integrations.http``."""

    def __init__(self) -> None:
        self.now = 1000.0
        self.sleeps: list[float] = []

    def monotonic(self) -> float:
        return self.now

    def sleep(self, seconds: float) -> None:
        self.sleeps.append(seconds)
        self.now += seconds


class _ScriptedUrlopen:
    """Return or raise the scripted outcomes in order and record each call's timeout.

    With a clock, each call advances it by ``cost`` seconds (a slow upstream).
    """

    def __init__(
        self, outcomes: list[Any], clock: _FakeClock | None = None, cost: float = 0.0
    ) -> None:
        self.outcomes = list(outcomes)
        self.timeouts: list[float] = []
        self.clock = clock
        self.cost = cost

    def __call__(self, req: Any, timeout: float) -> _FakeResponse:
        self.timeouts.append(timeout)
        if self.clock is not None:
            self.clock.now += self.cost
        outcome = self.outcomes.pop(0)
        if isinstance(outcome, BaseException):
            raise outcome
        return _FakeResponse(json.dumps(outcome).encode("utf-8"))


@pytest.fixture
def clock(monkeypatch: pytest.MonkeyPatch) -> _FakeClock:
    fake = _FakeClock()
    monkeypatch.setattr(http_mod, "time", fake)
    return fake


@pytest.fixture
def sleeps(clock: _FakeClock) -> list[float]:
    return clock.sleeps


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


# --- overall time budget (provider_deadline) ---------------------------------


def test_no_budget_means_no_clamp(monkeypatch: pytest.MonkeyPatch, clock: _FakeClock) -> None:
    fake = _install(monkeypatch, [{"ok": 1}])
    assert http_mod.remaining_budget() is None
    http_mod.get_json_with_retry("https://x.test", provider="p", timeout=10.0)
    assert fake.timeouts == [10.0]


def test_budget_clamps_socket_timeout(monkeypatch: pytest.MonkeyPatch, clock: _FakeClock) -> None:
    fake = _install(monkeypatch, [{"ok": 1}])
    with http_mod.provider_deadline(3.0):
        http_mod.get_json_with_retry("https://x.test", provider="p", timeout=10.0)
    assert fake.timeouts == [3.0]
    assert http_mod.remaining_budget() is None  # reset after the block


def test_exhausted_budget_fails_fast_without_calling_upstream(
    monkeypatch: pytest.MonkeyPatch, clock: _FakeClock
) -> None:
    fake = _install(monkeypatch, [{"ok": 1}])
    with http_mod.provider_deadline(5.0):
        clock.now += 5.0
        with pytest.raises(ProviderError) as info:
            http_mod.get_json_with_retry("https://x.test", provider="p")
    assert info.value.status == 504
    assert info.value.code == "PROVIDER_TIMEOUT"
    assert fake.timeouts == []


def test_retries_stop_when_backoff_would_overrun_budget(
    monkeypatch: pytest.MonkeyPatch, clock: _FakeClock
) -> None:
    # Each attempt takes 4 s; with a 4.1 s budget there is no room for a retry.
    fake = _ScriptedUrlopen([TimeoutError(), TimeoutError(), TimeoutError()], clock, cost=4.0)
    monkeypatch.setattr(http_mod, "urlopen", fake)
    with http_mod.provider_deadline(4.1), pytest.raises(ProviderError) as info:
        http_mod.get_json_with_retry("https://x.test", provider="p", timeout=10.0)
    assert info.value.code == "PROVIDER_TIMEOUT"
    assert len(fake.timeouts) == 1
    assert clock.sleeps == []


def test_worst_case_total_time_stays_within_budget(
    monkeypatch: pytest.MonkeyPatch, clock: _FakeClock
) -> None:
    # Upstream always hangs until the socket timeout fires.
    class Hanging:
        def __call__(self, req: Any, timeout: float) -> _FakeResponse:
            clock.now += timeout
            raise TimeoutError()

    monkeypatch.setattr(http_mod, "urlopen", Hanging())
    start = clock.now
    with http_mod.provider_deadline(12.0):
        for _ in range(5):  # several sequential provider calls in one request
            with pytest.raises(ProviderError):
                http_mod.get_json_with_retry("https://x.test", provider="p", timeout=10.0)
    assert clock.now - start <= 12.0 + 1e-9
    # Without the budget the same five calls could take 5 * (3 * 10 s + 0.75 s).


def test_nested_deadline_cannot_extend_outer(clock: _FakeClock) -> None:
    with http_mod.provider_deadline(2.0):
        with http_mod.provider_deadline(60.0):
            assert http_mod.remaining_budget() == pytest.approx(2.0)
        with http_mod.provider_deadline(1.0):
            assert http_mod.remaining_budget() == pytest.approx(1.0)
        assert http_mod.remaining_budget() == pytest.approx(2.0)


@pytest.mark.parametrize("seconds", [None, 0, -1])
def test_disabled_budget(seconds: float | None) -> None:
    with http_mod.provider_deadline(seconds):
        assert http_mod.remaining_budget() is None
