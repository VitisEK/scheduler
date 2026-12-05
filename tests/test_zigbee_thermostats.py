"""Integration regressions for confirmed, rate-limited Zigbee thermostat writes."""

from __future__ import annotations

import asyncio
import json
from collections.abc import AsyncIterator, Awaitable, Callable
from contextlib import asynccontextmanager
from copy import deepcopy
from datetime import UTC, datetime, timedelta
from typing import Any

import pytest
from freezegun.api import FrozenDateTimeFactory
from homeassistant.components import mqtt
from homeassistant.core import HomeAssistant, ServiceCall
from homeassistant.exceptions import HomeAssistantError
from homeassistant.util.unit_system import US_CUSTOMARY_SYSTEM

from custom_components.profile_scheduler.runtime import SchedulerRuntime
from custom_components.profile_scheduler.zigbee import split_thermostat_actions

pytestmark = pytest.mark.freeze_time("2026-11-16T06:29:00+00:00", real_asyncio=True)

HEADS = tuple(f"climate.head_{index}" for index in range(1, 5))
FLOOR = "switch.floor"
TEMPERATURES = dict(zip(HEADS, (23.5, 23.5, 23.5, 22), strict=True))
type ReportCallback = Callable[[mqtt.ReceiveMessage], Awaitable[None] | None]


class Clock:
    """Advance wall time and asyncio deadlines together without real delays."""

    def __init__(self, freezer: FrozenDateTimeFactory, monkeypatch: pytest.MonkeyPatch) -> None:
        self.freezer = freezer
        self.now = datetime.now(UTC)
        loop = asyncio.get_running_loop()
        self.monotonic = loop.time()
        monkeypatch.setattr(loop, "time", lambda: self.monotonic)

    async def advance(self, seconds: float) -> None:
        self.now += timedelta(seconds=seconds)
        self.monotonic += seconds
        self.freezer.move_to(self.now)
        await self.drain()

    @staticmethod
    async def drain() -> None:
        # Let service calls, MQTT callbacks and woken timers settle while leaving
        # the background tasks waiting for subsequent reports or deadlines.
        for _ in range(60):
            await asyncio.sleep(0)


class ThermostatHarness:
    """Use actual HA services and scheduler storage with an in-memory MQTT transport."""

    def __init__(self, hass: HomeAssistant, clock: Clock) -> None:
        self.hass = hass
        self.clock = clock
        self.calls: list[tuple[datetime, str, float]] = []
        self.subscriptions: dict[str, list[ReportCallback]] = {}
        self.subscription_ready = True
        self.acknowledgements: list[Callable[[], None]] = []
        self.fail_once: set[str] = set()
        self.floor_calls: list[datetime] = []
        self.mode_calls: list[tuple[datetime, str, str, str]] = []

    @staticmethod
    def topic(entity_id: str) -> str:
        return f"thermostat_reports/{entity_id.removeprefix('climate.')}"

    async def subscribe(
        self,
        hass: HomeAssistant,
        topic: str,
        msg_callback: ReportCallback,
        qos: int = 0,
        encoding: str | None = "utf-8",
    ) -> Callable[[], None]:
        assert hass is self.hass
        assert encoding == "utf-8"
        callbacks = self.subscriptions.setdefault(topic, [])
        callbacks.append(msg_callback)

        def unsubscribe() -> None:
            callbacks.remove(msg_callback)
            if not callbacks:
                del self.subscriptions[topic]

        return unsubscribe

    def on_subscribe_done(
        self, hass: HomeAssistant, topic: str, qos: int, callback: Callable[[], None]
    ) -> Callable[[], None]:
        assert hass is self.hass and qos == 0 and topic in self.subscriptions
        self.acknowledgements.append(callback)
        if self.subscription_ready:
            callback()
        return lambda: self.acknowledgements.remove(callback)

    async def set_temperature(self, call: ServiceCall) -> None:
        entity_ids = call.data["entity_id"]
        for entity_id in [entity_ids] if isinstance(entity_ids, str) else entity_ids:
            temperature = call.data["temperature"]
            self.calls.append((self.clock.now, entity_id, temperature))
            if entity_id in self.fail_once:
                self.fail_once.remove(entity_id)
                raise HomeAssistantError("Synthetic service failure")
            # Simulate optimistic climate state. Only the MQTT report is a confirmation.
            self.hass.states.async_set(entity_id, "heat", {"temperature": temperature})

    async def turn_floor_on(self, call: ServiceCall) -> None:
        assert call.data["entity_id"] in (FLOOR, [FLOOR])
        self.floor_calls.append(self.clock.now)

    async def set_mode(self, call: ServiceCall) -> None:
        mode_key = {"set_hvac_mode": "hvac_mode", "set_preset_mode": "preset_mode"}[call.service]
        self.mode_calls.append(
            (self.clock.now, call.data["entity_id"], call.service, call.data[mode_key])
        )

    async def report(
        self,
        entity_id: str,
        temperature: float,
        *,
        retained: bool = False,
        observed_offset: float = 0,
        last_seen: bool = False,
        **modes: str,
    ) -> None:
        stamp = self.clock.now.timestamp() + observed_offset
        payload = {"current_heating_setpoint": temperature, **modes}
        if last_seen:
            payload["last_seen"] = round(stamp * 1000)
        else:
            payload["observed_at"] = stamp
        topic = self.topic(entity_id)
        message = mqtt.ReceiveMessage(
            topic=topic,
            payload=json.dumps(payload),
            qos=0,
            retain=retained,
            subscribed_topic=topic,
            timestamp=self.clock.now.timestamp(),
        )
        for msg_callback in tuple(self.subscriptions[topic]):
            if (result := msg_callback(message)) is not None:
                await result
        await self.clock.drain()

    def temperatures(self, entity_id: str) -> list[float]:
        return [temperature for _, target, temperature in self.calls if target == entity_id]

    @asynccontextmanager
    async def running(self, *heads: str, **timing: int) -> AsyncIterator[SchedulerRuntime]:
        options = {"zigbee_thermostats": {head: self.topic(head) for head in heads}, **timing}
        runtime = SchedulerRuntime(self.hass, "zigbee-thermostat-test", options)
        await runtime.async_load()
        try:
            await runtime.async_start()
            await self.clock.drain()
            yield runtime
        finally:
            await runtime.async_stop()
            await self.clock.drain()


@pytest.fixture
async def thermostats(
    hass: HomeAssistant, freezer: FrozenDateTimeFactory, monkeypatch: pytest.MonkeyPatch
) -> ThermostatHarness:
    await hass.config.async_update(time_zone="UTC")
    harness = ThermostatHarness(hass, Clock(freezer, monkeypatch))
    monkeypatch.setattr(mqtt, "async_subscribe", harness.subscribe)
    monkeypatch.setattr(mqtt, "async_on_subscribe_done", harness.on_subscribe_done)
    hass.services.async_register("climate", "set_temperature", harness.set_temperature)
    hass.services.async_register("climate", "set_hvac_mode", harness.set_mode)
    hass.services.async_register("climate", "set_preset_mode", harness.set_mode)
    hass.services.async_register("switch", "turn_on", harness.turn_floor_on)
    return harness


def schedule_for(document: dict[str, Any], *devices: str) -> dict[str, Any]:
    """Make one independent schedule row per device, all due at the same time."""
    topic = document["topics"][0]
    profile = topic["profiles"][0]
    template = profile["schedules"]["all"][0]["blocks"][0]
    topic["entities"] = []
    rows = profile["schedules"]["all"] = []
    for device in devices:
        row_id = device.split(".")[1]
        block = deepcopy(template)
        if device == FLOOR:
            block["actions"] = [{"action": "switch.turn_on", "target": {"entity_id": FLOOR}}]
        else:
            block["actions"][0]["target"]["entity_id"] = device
        topic["entities"].append({"id": row_id, "name": row_id, "entity_ids": [device]})
        rows.append({"id": row_id, "blocks": [block]})
    return document


@pytest.mark.parametrize("interval_options", [{}, {"zigbee_write_interval": 7}], ids=["25s", "7s"])
async def test_four_heads_share_write_interval_while_floor_runs_immediately(
    thermostats: ThermostatHarness,
    schedule_document: dict[str, Any],
    interval_options: dict[str, int],
) -> None:
    clock = thermostats.clock
    interval = interval_options.get("zigbee_write_interval", 25)
    document = schedule_for(schedule_document, FLOOR, *HEADS)
    rows = document["topics"][0]["profiles"][0]["schedules"]["all"]
    for row in rows:
        block = row["blocks"][0]
        block["start"] = "06:30"
        if row["id"] != "floor":
            block["actions"][0]["data"]["temperature"] = TEMPERATURES[f"climate.{row['id']}"]

    async with thermostats.running(*HEADS, **interval_options) as runtime:
        assert set(thermostats.subscriptions) == {thermostats.topic(head) for head in HEADS}
        await runtime.async_save(document, runtime.revision)
        assert runtime.snapshot()["next_change"] == "2026-11-16T06:30:00+00:00"
        await clock.advance(59)
        assert thermostats.calls == []
        # Allow for rounding when HA converts the UTC boundary to loop time.
        await clock.advance(1.001)

        assert thermostats.floor_calls == [clock.now]
        previous_sent_at = None
        for index in range(len(HEADS)):
            head_calls = [call for call in thermostats.calls if call[1] in HEADS]
            assert len(head_calls) == index + 1
            sent_at, head, temperature = head_calls[-1]
            assert temperature == TEMPERATURES[head]
            if previous_sent_at is not None:
                assert sent_at - previous_sent_at >= timedelta(seconds=interval)
            previous_sent_at = sent_at
            await clock.advance(1)
            await thermostats.report(head, temperature)
            if index < len(HEADS) - 1:
                await clock.advance(interval - 2)
                assert len(thermostats.calls) == index + 1
                await clock.advance(2)

        await clock.advance(30)
        assert all(thermostats.temperatures(head) == [TEMPERATURES[head]] for head in HEADS)
        assert len(thermostats.floor_calls) == 1
        assert runtime.snapshot()["last_error"] is None


@pytest.mark.parametrize(
    ("reported_temperature", "report_options"),
    [
        pytest.param(21, {"retained": True}, id="retained"),
        pytest.param(21, {"observed_offset": -2}, id="before-dispatch"),
        pytest.param(21, {"observed_offset": -1}, id="at-dispatch"),
        pytest.param(21, {"observed_offset": 1}, id="future-observation"),
        pytest.param(21, {"last_seen": True}, id="last-seen-without-observed-at"),
        pytest.param(20, {}, id="wrong-setpoint"),
    ],
)
async def test_retry_ignores_unconfirmed_state_and_accepts_fresh_report(
    thermostats: ThermostatHarness,
    schedule_document: dict[str, Any],
    reported_temperature: float,
    report_options: dict[str, Any],
) -> None:
    head = HEADS[0]
    clock = thermostats.clock
    document = schedule_for(schedule_document, head)
    async with thermostats.running(
        head, zigbee_write_interval=7, zigbee_report_timeout=13
    ) as runtime:
        await runtime.async_save(document, runtime.revision)
        await clock.drain()
        assert thermostats.temperatures(head) == [21]
        await clock.advance(1)
        await thermostats.report(head, reported_temperature, **report_options)
        await clock.advance(11)
        assert thermostats.temperatures(head) == [21]

        await clock.advance(2)
        assert thermostats.temperatures(head) == [21, 21]
        await clock.advance(1)
        await thermostats.report(head, 21)
        await clock.advance(30)

        assert thermostats.temperatures(head) == [21, 21]
        assert runtime.snapshot()["last_error"] is None


async def test_permanent_failure_does_not_drop_other_thermostats(
    thermostats: ThermostatHarness, schedule_document: dict[str, Any]
) -> None:
    silent, healthy = HEADS[:2]
    clock = thermostats.clock
    document = schedule_for(schedule_document, FLOOR, silent, healthy)
    async with thermostats.running(silent, healthy) as runtime:
        await runtime.async_save(document, runtime.revision)
        await clock.drain()
        assert len(thermostats.floor_calls) == 1
        await clock.advance(24)
        assert thermostats.temperatures(silent) == [21]
        await thermostats.report(silent, 19)
        assert thermostats.temperatures(healthy) == []
        await clock.advance(2)
        # A block (including its retries) now finishes before the next row.
        assert thermostats.temperatures(silent) == [21, 21]
        assert thermostats.temperatures(healthy) == []
        await clock.advance(26)
        assert thermostats.temperatures(silent) == [21, 21, 21]
        assert thermostats.temperatures(healthy) == []
        await clock.advance(26)
        assert thermostats.temperatures(healthy) == [21]
        await clock.advance(1)
        await thermostats.report(healthy, 21)
        for _ in range(4):
            await clock.advance(26)

        assert thermostats.temperatures(silent) == [21, 21, 21]
        assert thermostats.temperatures(healthy) == [21]
        assert len(thermostats.floor_calls) == 1
        error = runtime.snapshot()["last_error"]
        assert error and silent in error and healthy not in error
        assert "head_1 (climate.head_1): expected 21 °C, last confirmed 19 °C" in error


@pytest.mark.parametrize(
    ("reported_modes", "expected_mode_writes"),
    [
        pytest.param({"system_mode": "heat", "preset": "manual"}, [], id="matching"),
        pytest.param(
            {"system_mode": "heat", "preset": "auto"},
            [("set_preset_mode", "manual")],
            id="mismatching-preset",
        ),
        pytest.param({"preset": "manual"}, [("set_hvac_mode", "heat")], id="unknown-system-mode"),
    ],
)
async def test_only_needed_mode_writes_precede_temperature(
    thermostats: ThermostatHarness,
    schedule_document: dict[str, Any],
    reported_modes: dict[str, str],
    expected_mode_writes: list[tuple[str, str]],
) -> None:
    head = HEADS[0]
    clock = thermostats.clock
    document = schedule_for(schedule_document, head)
    actions = document["topics"][0]["profiles"][0]["schedules"]["all"][0]["blocks"][0]["actions"]
    actions[:0] = [
        {
            "action": "climate.set_hvac_mode",
            "target": {"entity_id": head},
            "data": {"hvac_mode": "heat"},
        },
        {
            "action": "climate.set_preset_mode",
            "target": {"entity_id": head},
            "data": {"preset_mode": "manual"},
        },
    ]
    async with thermostats.running(head, zigbee_write_interval=7) as runtime:
        await thermostats.report(head, 19, **reported_modes)
        await clock.advance(1)
        await runtime.async_save(document, runtime.revision)
        await clock.drain()
        expected_calls = [
            (clock.now, head, service, mode) for service, mode in expected_mode_writes
        ]
        assert thermostats.mode_calls == expected_calls
        if expected_mode_writes:
            await clock.advance(6)
            assert thermostats.temperatures(head) == []
            await clock.advance(2)
        assert thermostats.calls == [(clock.now, head, 21)]
        await clock.advance(1)
        await thermostats.report(head, 21)
        await clock.advance(30)
        assert thermostats.mode_calls == expected_calls
        assert thermostats.temperatures(head) == [21]
        assert runtime.snapshot()["last_error"] is None


async def test_profile_change_replaces_pending_confirmation_and_retry(
    thermostats: ThermostatHarness, schedule_document: dict[str, Any]
) -> None:
    head = HEADS[0]
    clock = thermostats.clock
    document = schedule_for(schedule_document, head)
    topic = document["topics"][0]
    away = deepcopy(topic["profiles"][0])
    away.update(id="away", name="Away")
    away["schedules"]["all"][0]["blocks"][0]["actions"][0]["data"]["temperature"] = 17
    topic["profiles"].append(away)
    async with thermostats.running(head) as runtime:
        await runtime.async_save(document, runtime.revision)
        await clock.drain()
        assert thermostats.temperatures(head) == [21]
        await clock.advance(1)
        await runtime.async_set_profile(topic["id"], "away")
        await clock.drain()
        await clock.advance(25)
        assert thermostats.temperatures(head) == [21, 17]

        await clock.advance(1)
        await thermostats.report(head, 21)
        await thermostats.report(head, 17)
        await clock.advance(30)

        assert runtime.snapshot()["active_profile"] == {topic["id"]: "away"}
        assert thermostats.temperatures(head) == [21, 17]
        assert runtime.snapshot()["last_error"] is None


@pytest.mark.freeze_time("2026-11-16T23:58:00+00:00", real_asyncio=True)
async def test_restart_across_midnight_recovers_only_current_target(
    thermostats: ThermostatHarness, schedule_document: dict[str, Any]
) -> None:
    head = HEADS[0]
    clock = thermostats.clock
    document = schedule_for(schedule_document, head)
    blocks = document["topics"][0]["profiles"][0]["schedules"]["all"][0]["blocks"]
    evening = blocks[0]
    evening.update(start="23:59", end="24:00")
    morning = deepcopy(evening)
    morning.update(id="morning", start="00:00", end="01:00")
    morning["actions"][0]["data"]["temperature"] = 18
    blocks.append(morning)

    async with thermostats.running(head) as runtime:
        await runtime.async_save(document, runtime.revision)
        await clock.advance(60)
        await clock.advance(15)
        assert thermostats.temperatures(head) == [21]
        revision = runtime.revision

    assert thermostats.subscriptions == {}
    await clock.advance(50)
    assert clock.now.date().isoformat() == "2026-11-17"
    assert thermostats.temperatures(head) == [21]
    async with thermostats.running(head) as restored:
        assert restored.revision == revision
        assert restored.document == document
        assert thermostats.temperatures(head) == [21, 18]
        await clock.advance(1)
        await thermostats.report(head, 18)
        await clock.advance(55)

        assert thermostats.temperatures(head) == [21, 18]
        assert restored.snapshot()["last_error"] is None
    assert thermostats.subscriptions == {}


@pytest.mark.freeze_time("2026-11-16T23:59:40+00:00", real_asyncio=True)
async def test_midnight_boundary_preserves_heads_ahead_of_new_floor_block(
    thermostats: ThermostatHarness, schedule_document: dict[str, Any]
) -> None:
    first, second = HEADS[:2]
    clock = thermostats.clock
    document = schedule_for(schedule_document, first, second, FLOOR)
    rows = document["topics"][0]["profiles"][0]["schedules"]["all"]
    for row in rows[:2]:
        row["blocks"][0].update(start="23:00", end="01:00")
    rows[2]["blocks"][0].update(start="00:00", end="01:00")
    async with thermostats.running(first, second) as runtime:
        await runtime.async_save(document, runtime.revision)
        await clock.drain()
        assert thermostats.temperatures(first) == [21]
        assert thermostats.temperatures(second) == []
        await clock.advance(20.001)
        assert thermostats.floor_calls == []
        await clock.advance(1)
        await thermostats.report(first, 21)
        await clock.advance(4)
        assert thermostats.temperatures(first) == [21]
        assert thermostats.temperatures(second) == [21]
        await clock.advance(1)
        await thermostats.report(second, 21)
        assert thermostats.floor_calls == [clock.now]
        await clock.advance(50)
        assert thermostats.temperatures(first) == [21]
        assert thermostats.temperatures(second) == [21]
        assert runtime.last_error is None


async def test_disabling_scheduler_cancels_confirmation_and_unsent_requests(
    thermostats: ThermostatHarness, schedule_document: dict[str, Any]
) -> None:
    first, second = HEADS[:2]
    document = schedule_for(schedule_document, first, second)
    async with thermostats.running(first, second) as runtime:
        await runtime.async_save(document, runtime.revision)
        await thermostats.clock.drain()
        assert thermostats.temperatures(first) == [21]
        await runtime.async_set_enabled(False)
        await thermostats.clock.advance(90)
        assert thermostats.temperatures(first) == [21]
        assert thermostats.temperatures(second) == []
        assert runtime.last_error is None


async def test_waits_for_broker_ack_and_converts_fahrenheit(
    thermostats: ThermostatHarness, schedule_document: dict[str, Any]
) -> None:
    head = HEADS[0]
    thermostats.hass.config.units = US_CUSTOMARY_SYSTEM
    thermostats.subscription_ready = False
    document = schedule_for(schedule_document, head)
    block = document["topics"][0]["profiles"][0]["schedules"]["all"][0]["blocks"][0]
    block["actions"][0]["data"]["temperature"] = 68
    async with thermostats.running(head) as runtime:
        await runtime.async_save(document, runtime.revision)
        await thermostats.clock.advance(3)
        assert thermostats.calls == []
        assert len(thermostats.acknowledgements) == 1
        thermostats.acknowledgements[0]()
        await thermostats.clock.drain()
        assert thermostats.temperatures(head) == [68]
        await thermostats.clock.advance(1)
        await thermostats.report(head, 20)
        await thermostats.clock.advance(30)
        assert thermostats.temperatures(head) == [68]
        assert runtime.last_error is None


def test_indirect_climate_target_preserves_native_sequence() -> None:
    actions = [
        {
            "action": "climate.set_temperature",
            "target": {"entity_id": HEADS[0]},
            "data": {"temperature": 21},
        },
        {
            "action": "climate.set_temperature",
            "target": {"area_id": "room"},
            "data": {"temperature": 18},
        },
    ]
    ordinary, requests = split_thermostat_actions(
        actions, actions, {HEADS[0]: "test"}, "occurrence", "room", datetime.now(UTC)
    )
    assert ordinary == actions
    assert requests == {}


def test_mixed_block_preserves_native_action_order() -> None:
    actions = [
        {
            "action": "climate.set_temperature",
            "target": {"entity_id": HEADS[0]},
            "data": {"temperature": 21},
        },
        {"action": "switch.turn_on", "target": {"entity_id": FLOOR}},
    ]
    ordinary, requests = split_thermostat_actions(
        actions, actions, {HEADS[0]: "test"}, "occurrence", "room", datetime.now(UTC)
    )
    assert ordinary == actions
    assert requests == {}


async def test_confirmed_thermostat_writes_also_obey_the_topic_queue(
    thermostats: ThermostatHarness, schedule_document: dict[str, Any]
) -> None:
    first, second = HEADS[:2]
    clock = thermostats.clock
    document = schedule_for(schedule_document, FLOOR, first, second)
    document["topics"][0]["block_delay"] = 20
    async with thermostats.running(first, second) as runtime:
        await runtime.async_save(document, runtime.revision)
        await clock.drain()
        assert thermostats.floor_calls == [clock.now]
        assert thermostats.calls == []
        await clock.advance(20.001)
        assert thermostats.temperatures(first) == [21]
        assert thermostats.temperatures(second) == []
        await clock.advance(1)
        await thermostats.report(first, 21)
        confirmed_at = clock.now
        await clock.advance(19.9)
        assert thermostats.temperatures(second) == []
        # Both the 20s topic gap and existing 25s Zigbee pacing must hold.
        await clock.advance(5.1)
        assert thermostats.temperatures(second) == [21]
        assert thermostats.calls[-1][0] - confirmed_at >= timedelta(seconds=20)
        assert thermostats.calls[-1][0] - thermostats.calls[0][0] >= timedelta(seconds=25)
        await clock.advance(1)
        await thermostats.report(second, 21)


async def test_command_delay_uses_only_the_confirmed_route(
    thermostats: ThermostatHarness, schedule_document: dict[str, Any]
) -> None:
    head = HEADS[0]
    clock = thermostats.clock
    document = schedule_for(schedule_document, head)
    block = document["topics"][0]["profiles"][0]["schedules"]["all"][0]["blocks"][0]
    block["command_delay"] = 5
    block["actions"].insert(
        0,
        {
            "action": "climate.set_preset_mode",
            "target": {"entity_id": head},
            "data": {"preset_mode": "manual"},
        },
    )
    block["actions"][1]["data"]["hvac_mode"] = "heat"
    async with thermostats.running(head, zigbee_write_interval=2) as runtime:
        await runtime.async_save(document, runtime.revision)
        await clock.drain()
        assert [call[2] for call in thermostats.mode_calls] == ["set_preset_mode"]
        await clock.advance(4.9)
        assert len(thermostats.mode_calls) == 1
        assert not thermostats.calls
        await clock.advance(0.101)
        assert [call[2] for call in thermostats.mode_calls] == ["set_preset_mode", "set_hvac_mode"]
        await clock.advance(5.001)
        assert thermostats.temperatures(head) == [21]
        await clock.advance(1)
        await thermostats.report(head, 21)
        await clock.advance(60)
        assert thermostats.temperatures(head) == [21]
        assert runtime.last_error is None


async def test_cancelled_worker_still_unsubscribes(
    thermostats: ThermostatHarness, schedule_document: dict[str, Any]
) -> None:
    head = HEADS[0]
    async with thermostats.running(head) as runtime:
        await runtime.async_save(schedule_for(schedule_document, head), runtime.revision)
        await thermostats.clock.drain()
        worker = runtime._zigbee._worker
        assert worker is not None
        worker.cancel()
        await runtime.async_stop()
        assert thermostats.subscriptions == {}
        assert thermostats.acknowledgements == []


async def test_expired_request_does_not_strand_next_request(
    thermostats: ThermostatHarness, schedule_document: dict[str, Any]
) -> None:
    from custom_components.profile_scheduler.zigbee import TemperatureRequest

    head = HEADS[0]
    clock = thermostats.clock
    async with thermostats.running(head) as runtime:
        queue = runtime._zigbee
        queue.reconcile({head: TemperatureRequest("expired", "room", 21, clock.now)})
        await clock.drain()
        assert thermostats.temperatures(head) == []
        await runtime.async_save(schedule_for(schedule_document, head), runtime.revision)
        await clock.drain()
        assert thermostats.temperatures(head) == [21]


async def test_service_error_retries_after_write_interval(
    thermostats: ThermostatHarness, schedule_document: dict[str, Any]
) -> None:
    head = HEADS[0]
    thermostats.fail_once.add(head)
    clock = thermostats.clock
    async with thermostats.running(head) as runtime:
        await runtime.async_save(schedule_for(schedule_document, head), runtime.revision)
        await clock.drain()
        assert thermostats.temperatures(head) == [21]
        await clock.advance(24)
        assert thermostats.temperatures(head) == [21]
        await clock.advance(2)
        assert thermostats.temperatures(head) == [21, 21]
        await clock.advance(1)
        await thermostats.report(head, 21)
        await clock.advance(60)
        assert thermostats.temperatures(head) == [21, 21]
        assert runtime.last_error is None
