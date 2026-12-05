"""Local HA regressions for serial topic lanes, with a controlled clock."""

import asyncio
from collections.abc import AsyncIterator
from copy import deepcopy
from datetime import timedelta
from typing import Any

import pytest
from homeassistant.exceptions import HomeAssistantError
from test_zigbee_thermostats import Clock

from custom_components.profile_scheduler.runtime import SchedulerRuntime
from custom_components.profile_scheduler.validation import async_validate_document

pytestmark = pytest.mark.freeze_time("2026-12-02T05:29:00+00:00", real_asyncio=True)


class QueueClock(Clock):
    @staticmethod
    async def drain() -> None:
        # Settle real Script, service and queue continuations before moving time.
        for _ in range(80):
            await asyncio.sleep(0)


def make_block(name: str, *, start="06:30", end="07:30", mode="state") -> dict[str, Any]:
    domain, entity = name.split(".")
    return {
        "id": entity,
        "start": start,
        "end": end,
        "label": entity,
        "color": "#1976d2",
        "mode": mode,
        "actions": [
            {
                "action": f"{domain}.set_temperature"
                if domain == "climate"
                else f"{domain}.turn_on",
                "target": {"entity_id": name},
                "data": {"temperature": 21} if domain == "climate" else {},
            }
        ],
    }


def make_topic(name="heating", devices=None, delay=None) -> dict[str, Any]:
    devices = devices or ["switch.floor", *(f"climate.head{i}" for i in range(1, 5))]
    result = {
        "id": name,
        "name": "Topení" if name == "heating" else name,
        "active_profile": "home",
        "entities": [
            {"id": entity.split(".")[1], "name": entity, "entity_ids": [entity]}
            for entity in devices
        ],
        "profiles": [
            {
                "id": "home",
                "name": "Doma",
                "schedule_mode": "daily",
                "schedules": {
                    "all": [
                        {"id": entity.split(".")[1], "blocks": [make_block(entity)]}
                        for entity in devices
                    ],
                },
            }
        ],
    }
    if delay is not None:
        result["block_delay"] = delay
    return result


@pytest.fixture
async def lane(hass, enable_custom_integrations, freezer, monkeypatch) -> AsyncIterator:
    await hass.config.async_update(time_zone="Europe/Prague")
    clock = QueueClock(freezer, monkeypatch)
    runtime = SchedulerRuntime(hass, "serial-topics")
    await runtime.async_load()
    await runtime.async_start()
    calls = []

    async def record(call):
        targets = call.data["entity_id"]
        target = targets if isinstance(targets, str) else targets[0]
        calls.append((target, clock.now, call.data.get("temperature")))

    for domain, action in [
        ("switch", "turn_on"),
        ("climate", "set_temperature"),
        ("light", "turn_on"),
    ]:
        hass.services.async_register(domain, action, record)
    try:
        yield runtime, clock, calls
    finally:
        await runtime.async_stop()
        await clock.drain()


async def save(runtime, clock, *topics):
    await runtime.async_save({"enabled": True, "topics": list(topics)}, runtime.revision)
    await clock.drain()


@pytest.mark.parametrize("delay,cancel", [(None, None), (5, None), (5, "disabled"), (5, "expired")])
async def test_native_thermostat_command_delay(hass, lane, delay, cancel):
    runtime, clock, calls = lane
    topic = make_topic(delay=20, devices=["climate.head1", "switch.floor"])
    block = topic["profiles"][0]["schedules"]["all"][0]["blocks"][0]
    if delay is not None:
        block["command_delay"] = delay
    target = {"entity_id": "climate.head1"}
    block["actions"].insert(
        0,
        {"action": "climate.set_preset_mode", "target": target, "data": {"preset_mode": "manual"}},
    )
    block["actions"][1]["data"]["hvac_mode"] = "heat"
    commands = []

    async def record(call):
        commands.append((call.service, dict(call.data)))

    for service in ("set_preset_mode", "set_hvac_mode", "set_temperature"):
        hass.services.async_register("climate", service, record)
    await save(runtime, clock, topic)
    await clock.advance(60.001)
    if not delay:
        assert [command for command, _ in commands] == ["set_preset_mode", "set_temperature"]
        assert commands[-1][1]["hvac_mode"] == "heat"
        return
    assert [command for command, _ in commands] == ["set_preset_mode"]
    await clock.advance(4.9)
    assert len(commands) == 1
    if cancel == "disabled":
        await runtime.async_set_enabled(False)
        await clock.advance(30)
    elif cancel == "expired":
        # Wake the command wait after its block has expired, even if the
        # scheduler boundary callback has not been able to reconcile yet.
        assert runtime._timer is not None
        runtime._timer()
        runtime._timer = None
        await clock.advance(3600)
    if cancel:
        assert len(commands) == 1
        assert not calls
        return
    await clock.advance(0.101)
    assert commands[-1][0] == "set_hvac_mode"
    await clock.advance(4.9)
    assert len(commands) == 2
    await clock.advance(0.101)
    assert commands[-1][0] == "set_temperature"
    assert "hvac_mode" not in commands[-1][1]
    await clock.advance(19.9)
    assert not calls
    await clock.advance(0.101)
    assert [call[0] for call in calls] == ["switch.floor"]


async def test_floor_then_four_heads_follow_displayed_row_order_and_20_second_gaps(lane):
    runtime, clock, calls = lane
    topic = make_topic(delay=20)
    # Storage order is not necessarily the order visible in the topic editor.
    topic["profiles"][0]["schedules"]["all"].reverse()
    await save(runtime, clock, topic)
    await clock.advance(60.001)
    assert [call[0] for call in calls] == ["switch.floor"]
    for index in range(1, 5):
        await clock.advance(19.9)
        assert len(calls) == index
        # Step just past the asyncio deadline (clock uses epoch-sized floats).
        await clock.advance(0.101)
        assert calls[-1][0] == f"climate.head{index}"
        assert calls[-1][1] - calls[-2][1] >= timedelta(seconds=20)
    assert runtime.last_error is None


async def test_legacy_zero_delay_still_awaits_the_whole_native_action_sequence(lane):
    runtime, clock, calls = lane
    topic = make_topic(devices=["switch.floor", "climate.head1"])
    first = topic["profiles"][0]["schedules"]["all"][0]["blocks"][0]
    first["mode"] = "once"
    first["actions"].extend(
        [
            {"delay": {"seconds": 5}},
            {"action": "switch.turn_on", "target": {"entity_id": "switch.floor_done"}},
        ]
    )
    await save(runtime, clock, topic)
    await clock.advance(60.001)
    assert [call[0] for call in calls] == ["switch.floor"]
    await clock.advance(4.9)
    assert len(calls) == 1
    await clock.advance(0.2)
    assert [call[0] for call in calls] == ["switch.floor", "switch.floor_done", "climate.head1"]


async def test_delay_is_measured_after_completion_not_after_start(lane):
    runtime, clock, calls = lane
    topic = make_topic(delay=20, devices=["switch.floor", "climate.head1"])
    first = topic["profiles"][0]["schedules"]["all"][0]["blocks"][0]
    first.update(mode="once")
    first["actions"].append({"delay": {"seconds": 5}})
    await save(runtime, clock, topic)
    await clock.advance(60.001)
    await clock.advance(5.1)
    await clock.advance(19.9)
    assert [call[0] for call in calls] == ["switch.floor"]
    await clock.advance(0.101)
    assert calls[-1][0] == "climate.head1"
    assert calls[-1][1] - calls[0][1] >= timedelta(seconds=25)


async def test_a_blocked_topic_does_not_block_another_topic(hass, lane):
    runtime, clock, calls = lane
    gate = asyncio.Event()
    began = []

    async def blocked(call):
        began.append("floor")
        await gate.wait()

    hass.services.async_register("switch", "turn_on", blocked)
    await save(runtime, clock, make_topic(), make_topic("lights", ["light.room"]))
    await clock.advance(60.001)
    assert began == ["floor"]
    assert [call[0] for call in calls] == ["light.room"]
    gate.set()
    await clock.drain()
    assert [call[0] for call in calls] == ["light.room", *(f"climate.head{i}" for i in range(1, 5))]


@pytest.mark.parametrize("mode", ["state", "once"])
async def test_next_boundary_preserves_valid_waiters_and_discards_replaced_block(lane, mode):
    runtime, clock, calls = lane
    topic = make_topic(delay=20)
    rows = topic["profiles"][0]["schedules"]["all"]
    old = rows[-1]["blocks"][0]
    old.update(end="06:31", mode=mode)
    fresh = deepcopy(old)
    fresh.update(id="fresh", start="06:31", end="07:30", mode="state")
    fresh["actions"][0]["data"]["temperature"] = 23
    rows[-1]["blocks"].append(fresh)
    await save(runtime, clock, topic)
    await clock.advance(60.001)
    for _ in range(4):
        await clock.advance(20.001)
    assert [call[0] for call in calls] == [
        "switch.floor",
        *(f"climate.head{i}" for i in range(1, 5)),
    ]
    assert calls[-1][2] == 23
    assert [call[2] for call in calls if call[0] == "climate.head4"] == [23]


async def test_accepted_one_shot_survives_later_boundary_even_after_the_first_minute(lane):
    runtime, clock, calls = lane
    topic = make_topic(delay=20)
    rows = topic["profiles"][0]["schedules"]["all"]
    rows[-1]["blocks"][0]["mode"] = "once"
    first = rows[0]["blocks"][0]
    first["end"] = "06:31"
    fresh = deepcopy(first)
    fresh.update(id="floor_next", start="06:31", end="07:30")
    rows[0]["blocks"].append(fresh)
    await save(runtime, clock, topic)
    await clock.advance(60.001)
    for _ in range(5):
        await clock.advance(20.001)
    assert [call[0] for call in calls] == [
        "switch.floor",
        "climate.head1",
        "climate.head2",
        "climate.head3",
        "climate.head4",
        "switch.floor",
    ]
    assert len([call for call in calls if call[0] == "climate.head4"]) == 1


async def test_running_valid_sequence_survives_another_rows_boundary(hass, lane):
    runtime, clock, calls = lane
    gate = asyncio.Event()
    finished = []

    async def blocked(call):
        await gate.wait()
        finished.append("floor")

    hass.services.async_register("switch", "turn_on", blocked)
    topic = make_topic(devices=["switch.floor", "climate.head1"])
    rows = topic["profiles"][0]["schedules"]["all"]
    rows[0]["blocks"][0]["mode"] = "once"
    rows[1]["blocks"][0]["end"] = "06:31"
    fresh = deepcopy(rows[1]["blocks"][0])
    fresh.update(id="fresh", start="06:31", end="07:30")
    fresh["actions"][0]["data"]["temperature"] = 18
    rows[1]["blocks"].append(fresh)
    await save(runtime, clock, topic)
    await clock.advance(60.001)
    await clock.advance(60)
    assert calls == []
    gate.set()
    await clock.drain()
    assert finished == ["floor"]
    assert [(call[0], call[2]) for call in calls] == [("climate.head1", 18)]


async def test_failure_is_recorded_and_the_next_block_still_runs_after_delay(hass, lane):
    runtime, clock, calls = lane

    async def fail(call):
        raise HomeAssistantError("Synthetic Busy")

    hass.services.async_register("switch", "turn_on", fail)
    await save(runtime, clock, make_topic(delay=20))
    await clock.advance(60.001)
    assert runtime.last_error and "switch.floor" in runtime.last_error
    assert calls == []
    await clock.advance(20.001)
    assert calls[-1][0] == "climate.head1"
    await clock.advance(20.001)
    assert calls[-1][0] == "climate.head2"


@pytest.mark.parametrize("change", ["inactive", "profile", "disable", "stop"])
async def test_invalidated_waiters_never_dispatch(lane, change):
    runtime, clock, calls = lane
    topic = make_topic(delay=20)
    away = deepcopy(topic["profiles"][0])
    away.update(id="away", name="Away", schedules={"all": []})
    topic["profiles"].append(away)
    await save(runtime, clock, topic)
    await clock.advance(60.001)
    if change == "inactive":
        await runtime.async_set_profile("heating", None)
    elif change == "profile":
        await runtime.async_set_profile("heating", "away")
    elif change == "disable":
        await runtime.async_set_enabled(False)
    else:
        await runtime.async_stop()
    await clock.advance(120)
    assert [call[0] for call in calls] == ["switch.floor"]


async def test_profile_change_does_not_clear_other_topics_waiters_or_gap(lane):
    runtime, clock, calls = lane
    await save(
        runtime,
        clock,
        make_topic(delay=20),
        make_topic("lights", ["light.room1", "light.room2"], delay=20),
    )
    await clock.advance(60.001)
    assert [call[0] for call in calls] == ["switch.floor", "light.room1"]
    await clock.advance(10)
    await runtime.async_set_profile("heating", None)
    await clock.drain()
    await clock.advance(10.001)
    assert [call[0] for call in calls] == ["switch.floor", "light.room1", "light.room2"]
    assert calls[-1][1] - calls[-2][1] >= timedelta(seconds=20)


async def test_cooldown_survives_an_idle_queue_and_the_next_minute_boundary(lane):
    runtime, clock, calls = lane
    topic = make_topic(devices=["switch.floor", "climate.head1"], delay=120)
    topic["profiles"][0]["schedules"]["all"][1]["blocks"][0]["start"] = "06:31"
    await save(runtime, clock, topic)
    await clock.advance(60.001)
    await clock.advance(60)
    assert [call[0] for call in calls] == ["switch.floor"]
    await clock.advance(60.001)
    assert [call[0] for call in calls] == ["switch.floor", "climate.head1"]


@pytest.mark.parametrize("delay", [None, True, "20", -1, 3601, float("nan"), float("inf")])
async def test_invalid_topic_delay_rejected(hass, delay):
    document = {"enabled": False, "topics": [make_topic(delay=0)]}
    document["topics"][0]["block_delay"] = delay
    with pytest.raises(HomeAssistantError):
        await async_validate_document(hass, document)


async def test_topic_delay_round_trips_and_legacy_missing_field_still_loads(hass, lane):
    runtime, clock, _ = lane
    topic = make_topic(delay=20)
    legacy = make_topic("legacy", ["light.room"])
    await save(runtime, clock, topic, legacy)
    restored = SchedulerRuntime(hass, runtime.entry_id)
    await restored.async_load()
    assert restored.document["topics"][0]["block_delay"] == 20
    assert "block_delay" not in restored.document["topics"][1]
