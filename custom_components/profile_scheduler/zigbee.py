"""Serialize opted-in thermostat writes and wait for device-origin MQTT reports."""

import asyncio
import json
import logging
import math
from collections.abc import Callable, Mapping
from dataclasses import dataclass
from datetime import datetime
from typing import Any

from homeassistant.components import mqtt
from homeassistant.const import UnitOfTemperature
from homeassistant.core import Context, HomeAssistant, callback, valid_entity_id
from homeassistant.exceptions import HomeAssistantError
from homeassistant.util import dt as dt_util
from homeassistant.util.unit_conversion import TemperatureConverter

from .const import DOMAIN

_LOGGER = logging.getLogger(__name__)
MODE_COMMANDS = {
    "hvac_mode": ("system_mode", "set_hvac_mode", "hvac_mode"),
    "preset": ("preset", "set_preset_mode", "preset_mode"),
}


@dataclass(frozen=True)
class TemperatureRequest:
    """One currently active thermostat target and its optional modes."""

    occurrence: str
    room: str
    temperature: float
    ends_at: datetime
    modes: tuple[tuple[str, str], ...] = ()
    command_delay: float = 0


class ThermostatQueue:
    """Own the queue independently of the scheduler's boundary tasks."""

    def __init__(
        self, hass: HomeAssistant, options: Mapping[str, Any], notify: Callable[[], None]
    ) -> None:
        self._hass = hass
        self._notify = notify
        self.topics: dict[str, str] = options.get("zigbee_thermostats", {})
        self._interval = options.get("zigbee_write_interval", 25)
        self._timeout = options.get("zigbee_report_timeout", 25)
        self._unsubscribe: dict[str, Callable[[], None]] = {}
        self._desired: dict[str, TemperatureRequest] = {}
        self._completed: dict[str, TemperatureRequest] = {}
        self._completed_changed = asyncio.Event()
        self._pending: dict[str, int] = {}
        self._reports: dict[str, dict[str, tuple[float, Any]]] = {}
        self._mode_writes: dict[tuple[str, str], float] = {}
        self._report_changed = asyncio.Event()
        self._next_write = 0.0
        self._worker: asyncio.Task[None] | None = None
        self._attempt: asyncio.Task[None] | None = None
        self._entity: str | None = None
        self._request: TemperatureRequest | None = None
        self.errors: dict[str, str] = {}

    async def async_subscribe(self) -> None:
        """Subscribe before dispatching the initial state."""
        for entity in self.topics:
            try:
                await self._subscribe_entity(entity)
            except HomeAssistantError:
                # Keep ordinary schedules running. An active head retries
                # subscription and reports a failure without writing blindly.
                _LOGGER.warning("Cannot subscribe to confirmation for %s", entity)

    async def _subscribe_entity(self, entity: str) -> None:
        if entity not in self._unsubscribe:
            self._unsubscribe[entity] = await mqtt.async_subscribe(
                self._hass, self.topics[entity], self._receiver(entity)
            )

    def _receiver(self, entity: str) -> Callable[[mqtt.ReceiveMessage], None]:
        @callback
        def receive(message: mqtt.ReceiveMessage) -> None:
            if message.retain:
                return
            try:
                report = json.loads(message.payload)
            except (ValueError, TypeError):
                return
            if not isinstance(report, dict):
                return
            stamp = report.get("observed_at")
            now = dt_util.utcnow().timestamp()
            if not isinstance(stamp, (int, float)) or isinstance(stamp, bool):
                return
            if not now - 120 <= stamp <= now:
                return
            values = self._reports.setdefault(entity, {})
            for key in ("current_heating_setpoint", "system_mode", "preset"):
                value = report.get(key)
                if key == "current_heating_setpoint":
                    if not isinstance(value, (int, float)) or isinstance(value, bool):
                        continue
                    if not math.isfinite(value):
                        continue
                elif not isinstance(value, str):
                    continue
                if stamp <= self._mode_writes.get((entity, key), 0):
                    continue
                previous = values.get(key)
                if previous is None or stamp >= previous[0]:
                    values[key] = (stamp, value)
                    self._report_changed.set()

        return receive

    def reconcile(
        self, desired: dict[str, TemperatureRequest], *, reset: bool = False, enqueue: bool = True
    ) -> None:
        """Abort superseded work and keep unrelated pending work in place."""
        if reset:
            self._desired.clear()
            self.errors.clear()
            self._pending.clear()
            self._completed.clear()
            if self._attempt is not None:
                self._attempt.cancel()
        for entity in self._desired.keys() - desired.keys():
            self._pending.pop(entity, None)
            self.errors.pop(entity, None)
            self._completed.pop(entity, None)
            if self._entity == entity and self._attempt is not None:
                self._attempt.cancel()
        for entity, request in desired.items():
            if self._desired.get(entity) != request:
                self.errors.pop(entity, None)
                self._completed.pop(entity, None)
                self._pending.pop(entity, None)
                if self._entity == entity and self._attempt is not None:
                    self._attempt.cancel()
                if enqueue:
                    self._pending[entity] = 0
        self._desired = desired
        self._completed_changed.set()
        self._ensure_worker()

    def _ensure_worker(self) -> None:
        if self._pending and self._worker is None:
            self._worker = self._hass.async_create_background_task(
                self._run(), f"{DOMAIN}:zigbee", eager_start=False
            )

    async def async_apply(self, requests: dict[str, TemperatureRequest]) -> None:
        """Submit only the current block, and finish its confirmations before returning."""
        for entity, request in requests.items():
            if (
                self._desired.get(entity) == request
                and self._completed.get(entity) != request
                and (self._entity != entity or self._request != request)
            ):
                self._pending.setdefault(entity, 0)
        self._ensure_worker()
        while True:
            self._completed_changed.clear()
            if not any(
                self._desired.get(entity) == request
                and self._completed.get(entity) != request
                and dt_util.utcnow() < request.ends_at
                for entity, request in requests.items()
            ):
                return
            await self._completed_changed.wait()

    def cancel_scope(self, topic_id: str | None) -> None:
        """Invalidate replaced plans before waiting for ordinary tasks to stop."""
        self.reconcile(
            {
                entity: request
                for entity, request in self._desired.items()
                if topic_id is not None and not request.occurrence.startswith(f"{topic_id}:")
            }
        )

    async def async_stop(self) -> None:
        """Cancel work and unsubscribe from MQTT."""
        self.reconcile({})
        try:
            if self._worker is not None:
                await asyncio.gather(self._worker, return_exceptions=True)
        finally:
            for unsubscribe in self._unsubscribe.values():
                unsubscribe()
            self._unsubscribe.clear()

    async def _run(self) -> None:
        worker = asyncio.current_task()
        assert worker is not None
        try:
            while self._pending:
                entity = next(iter(self._pending))
                retries = self._pending.pop(entity)
                request = self._desired[entity]
                if dt_util.utcnow() >= request.ends_at:
                    self._completed[entity] = request
                    self._completed_changed.set()
                    continue
                self._entity = entity
                self._request = request
                self._attempt = self._hass.async_create_background_task(
                    self._write(entity, request), f"{DOMAIN}:zigbee-write", eager_start=False
                )
                try:
                    await self._attempt
                    if self._desired.get(entity) == request:
                        self._completed[entity] = request
                except asyncio.CancelledError:
                    if worker.cancelling():
                        raise
                except Exception as err:
                    if (
                        self._desired.get(entity) == request
                        and entity not in self._pending
                        and dt_util.utcnow() < request.ends_at
                    ):
                        if retries < 2:
                            self._pending[entity] = retries + 1
                        else:
                            self._report_failure(entity, request, type(err).__name__)
                            self._completed[entity] = request
                finally:
                    self._attempt = None
                    self._entity = None
                    self._request = None
                    self._completed_changed.set()
        finally:
            self._worker = None

    def _report_failure(self, entity: str, request: TemperatureRequest, reason: str) -> None:
        value = self._reports.get(entity, {}).get("current_heating_setpoint")
        last = f"{value[1]:g} °C" if value else "unknown"
        unit = self._hass.config.units.temperature_unit
        message = (
            f"{request.room} ({entity}): expected {request.temperature:g} {unit}, "
            f"last confirmed {last}; no confirmation after 3 attempts ({reason})"
        )
        self.errors[entity] = message
        _LOGGER.warning("%s", message)
        self._notify()

    async def _pace(self, minimum: float = 0) -> None:
        delay = self._next_write + max(0, minimum - self._interval) - self._hass.loop.time()
        if delay > 0:
            await asyncio.sleep(delay)

    async def _call(self, entity: str, service: str, data: dict[str, Any]) -> None:
        self._next_write = self._hass.loop.time() + self._interval
        async with asyncio.timeout(self._timeout):
            await self._hass.services.async_call(
                "climate", service, {"entity_id": entity, **data}, blocking=True, context=Context()
            )

    async def _wait_subscription(self, entity: str) -> None:
        await self._subscribe_entity(entity)
        ready = asyncio.Event()
        remove = mqtt.async_on_subscribe_done(self._hass, self.topics[entity], 0, ready.set)
        try:
            async with asyncio.timeout(self._timeout):
                await ready.wait()
        finally:
            remove()

    def _is_current(self, entity: str, request: TemperatureRequest) -> bool:
        return (
            self._desired.get(entity) == request
            and entity not in self._pending
            and dt_util.utcnow() < request.ends_at
        )

    async def _write(self, entity: str, request: TemperatureRequest) -> None:
        await self._pace()
        try:
            await self._wait_subscription(entity)
        except Exception:
            self._next_write = self._hass.loop.time() + self._interval
            raise
        reports = self._reports.setdefault(entity, {})
        minimum = 0.0
        for mode, value in request.modes:
            key, service, argument = MODE_COMMANDS[mode]
            await self._pace(minimum)
            if not self._is_current(entity, request):
                return
            report = reports.get(key)
            if report and report[1] == value and report[0] >= dt_util.utcnow().timestamp() - 120:
                continue
            reports.pop(key, None)
            self._mode_writes[(entity, key)] = dt_util.utcnow().timestamp()
            await self._call(entity, service, {argument: value})
            minimum = request.command_delay

        await self._pace(minimum)
        if not self._is_current(entity, request):
            return
        sent_at = dt_util.utcnow().timestamp()
        expected_celsius = TemperatureConverter.convert(
            request.temperature, self._hass.config.units.temperature_unit, UnitOfTemperature.CELSIUS
        )
        async with asyncio.timeout(self._timeout):
            await self._call(entity, "set_temperature", {"temperature": request.temperature})
            while self._is_current(entity, request):
                self._report_changed.clear()
                report = reports.get("current_heating_setpoint")
                if (
                    report
                    and report[0] > sent_at
                    and math.isclose(report[1], expected_celsius, rel_tol=0, abs_tol=0.001)
                ):
                    return
                await self._report_changed.wait()


def split_thermostat_actions(
    raw: list[dict[str, Any]],
    compiled: list[dict[str, Any]],
    entities: Mapping[str, str],
    occurrence: str,
    room: str,
    ends_at: datetime,
    command_delay: float = 0,
) -> tuple[list[dict[str, Any]], dict[str, TemperatureRequest]]:
    """Extract literal single-setpoint actions and their associated mode writes."""
    if not entities:
        return compiled, {}
    parsed = [_literal_action(action) for action in raw]
    eligible = set(entities)
    for action, item in zip(raw, parsed, strict=True):
        service = action.get("action", action.get("service", ""))
        if (
            item is None
            and isinstance(service, str)
            and service.startswith("climate.")
            and action.get("enabled", True)
        ):
            targets = _entity_targets(action)
            if targets is None:
                # Area, device and other indirect targets may include any head.
                return compiled, {}
            eligible.difference_update(targets)
    settings: dict[str, dict[str, Any]] = {}
    for item in parsed:
        if item is None:
            continue
        _, targets, fields = item
        for entity in targets:
            if entity in eligible:
                values = settings.setdefault(entity, {})
                if any(key in values and values[key] != value for key, value in fields.items()):
                    eligible.discard(entity)
                else:
                    values.update(fields)
    requests = {
        entity: TemperatureRequest(
            occurrence,
            room,
            values["temperature"],
            ends_at,
            tuple((key, value) for key, value in values.items() if key in MODE_COMMANDS),
            command_delay,
        )
        for entity, values in settings.items()
        if entity in eligible and "temperature" in values
    }
    ordinary = []
    for action, item in zip(compiled, parsed, strict=True):
        if item is None:
            ordinary.append(action)
            continue
        location, targets, _ = item
        remaining = [target for target in targets if target not in requests]
        if remaining == targets:
            ordinary.append(action)
        elif remaining:
            ordinary.append({**action, location: {**action[location], "entity_id": remaining}})
    # Never move an ordinary action past an extracted thermostat action. Mixed
    # blocks use the native HA sequence, which preserves their original order.
    if ordinary and requests:
        return compiled, {}
    return ordinary, requests


def thermostat_commands(actions: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Split the individual native commands for one literal thermostat."""
    sequence = []
    entity = None
    fields: set[str] = set()
    for action in actions:
        parsed = _literal_action(action)
        if parsed is None:
            raise ValueError("Command delay requires literal, enabled thermostat actions")
        _, targets, values = parsed
        if (
            len(targets) != 1
            or not targets[0].startswith("climate.")
            or (entity is not None and entity != targets[0])
        ):
            raise ValueError("Command delay requires a single thermostat target")
        if fields.intersection(values):
            raise ValueError("Command delay requires each thermostat setting to appear once")
        entity = targets[0]
        fields.update(values)
        if "temperature" in values and "hvac_mode" in values:
            service_key = "action" if "action" in action else "service"
            data = {**action["data"]}
            mode = data.pop("hvac_mode")
            mode_data = {"hvac_mode": mode}
            if "entity_id" in data:
                mode_data["entity_id"] = data["entity_id"]
            sequence.append({**action, service_key: "climate.set_hvac_mode", "data": mode_data})
            action = {**action, "data": data}
        sequence.append(action)
    if "temperature" not in fields:
        raise ValueError("Command delay requires an explicit target temperature")
    return sequence


def _literal_action(
    action: dict[str, Any],
) -> tuple[str, list[str], dict[str, Any]] | None:
    if action.get("enabled", True) is not True:
        return None
    service = action.get("action", action.get("service"))
    data = action.get("data", {})
    location = "target" if action.get("target") is not None else "data"
    if (targets := _entity_targets(action)) is None:
        return None
    values = {key: value for key, value in data.items() if key != "entity_id"}
    if service == "climate.set_temperature":
        temperature = values.get("temperature")
        if (
            set(values) - {"temperature", "hvac_mode"}
            or not isinstance(temperature, (int, float))
            or isinstance(temperature, bool)
            or not math.isfinite(temperature)
            or ("hvac_mode" in values and not isinstance(values["hvac_mode"], str))
        ):
            return None
        return location, targets, values
    if service == "climate.set_hvac_mode" and set(values) == {"hvac_mode"}:
        if isinstance(values["hvac_mode"], str):
            return location, targets, values
    if service == "climate.set_preset_mode" and set(values) == {"preset_mode"}:
        if isinstance(values["preset_mode"], str):
            return location, targets, {"preset": values["preset_mode"]}
    return None


def _entity_targets(action: dict[str, Any]) -> list[str] | None:
    data = action.get("data", {})
    target = action.get("target")
    if not isinstance(data, dict):
        return None
    if target is not None and (
        not isinstance(target, dict) or set(target) != {"entity_id"} or "entity_id" in data
    ):
        return None
    source = target if target is not None else data
    targets = source.get("entity_id")
    if isinstance(targets, str):
        targets = [targets]
    if (
        isinstance(targets, list)
        and targets
        and all(isinstance(item, str) and valid_entity_id(item) for item in targets)
    ):
        return targets
    return None
