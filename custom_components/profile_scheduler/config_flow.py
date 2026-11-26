"""Configure the single local Profile Scheduler."""

import json
from math import isfinite
from typing import Any

import probatio
from homeassistant import config_entries
from homeassistant.components.mqtt.util import valid_publish_topic
from homeassistant.config_entries import ConfigEntry, ConfigFlowResult, OptionsFlow
from homeassistant.core import callback, valid_entity_id
from homeassistant.helpers.selector import NumberSelector, NumberSelectorMode, TextSelector

from .const import DOMAIN

ZIGBEE_THERMOSTATS = "zigbee_thermostats"
ZIGBEE_WRITE_INTERVAL = "zigbee_write_interval"
ZIGBEE_REPORT_TIMEOUT = "zigbee_report_timeout"
ZIGBEE_TIMING_DEFAULTS = {ZIGBEE_WRITE_INTERVAL: 25, ZIGBEE_REPORT_TIMEOUT: 25}


def _unique_json_object(pairs: list[tuple[str, Any]]) -> dict[str, Any]:
    result = dict(pairs)
    if len(result) != len(pairs):
        raise ValueError("Duplicate JSON object key")
    return result


def _thermostat_mapping_error(mapping: Any) -> str | None:
    if not isinstance(mapping, dict):
        return "invalid_thermostat_mapping"

    topics: set[str] = set()
    for entity_id, topic in mapping.items():
        if (
            not entity_id.startswith("climate.")
            or entity_id != entity_id.strip()
            or not valid_entity_id(entity_id)
        ):
            return "invalid_thermostat_entity"
        if not isinstance(topic, str) or not topic.strip() or topic.startswith("$share/"):
            return "invalid_confirmation_topic"
        try:
            valid_publish_topic(topic)
        except probatio.Invalid:
            return "invalid_confirmation_topic"
        if topic in topics:
            return "duplicate_confirmation_topic"
        topics.add(topic)
    return None


class ProfileSchedulerConfigFlow(config_entries.ConfigFlow, domain=DOMAIN):
    """Set up one scheduler from the UI."""

    VERSION = 1

    @staticmethod
    @callback
    def async_get_options_flow(config_entry: ConfigEntry) -> OptionsFlow:
        """Return the Zigbee thermostat queue options flow."""
        return ProfileSchedulerOptionsFlow()

    async def async_step_user(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """Confirm creation without requiring YAML or credentials."""
        await self.async_set_unique_id(DOMAIN)
        self._abort_if_unique_id_configured()
        if user_input is not None:
            return self.async_create_entry(title="Profile Scheduler", data={})
        return self.async_show_form(step_id="user")


class ProfileSchedulerOptionsFlow(OptionsFlow):
    """Edit the Zigbee thermostat queue settings."""

    async def async_step_init(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """Validate and save the queue options."""
        options = self.config_entry.options
        errors: dict[str, str] = {}
        if user_input is not None:
            try:
                thermostats = json.loads(
                    user_input[ZIGBEE_THERMOSTATS], object_pairs_hook=_unique_json_object
                )
            except (ValueError, RecursionError):
                errors[ZIGBEE_THERMOSTATS] = "invalid_thermostat_mapping"
            else:
                if error := _thermostat_mapping_error(thermostats):
                    errors[ZIGBEE_THERMOSTATS] = error

            for key in ZIGBEE_TIMING_DEFAULTS:
                if not isfinite(user_input[key]):
                    errors[key] = "invalid_seconds"

            if not errors:
                return self.async_create_entry(
                    data={**options, **user_input, ZIGBEE_THERMOSTATS: thermostats},
                )

        seconds = NumberSelector(
            {"min": 1, "mode": NumberSelectorMode.BOX, "unit_of_measurement": "s"}
        )
        schema = probatio.Schema(
            {
                probatio.Required(
                    ZIGBEE_THERMOSTATS,
                    default=json.dumps(
                        options.get(ZIGBEE_THERMOSTATS, {}), ensure_ascii=False, indent=2
                    ),
                ): TextSelector({"multiline": True}),
                **{
                    probatio.Required(key, default=options.get(key, default)): seconds
                    for key, default in ZIGBEE_TIMING_DEFAULTS.items()
                },
            }
        )
        return self.async_show_form(
            step_id="init",
            data_schema=self.add_suggested_values_to_schema(schema, user_input),
            description_placeholders={
                "example": '{"climate.living_room": "zigbee2mqtt/profile_scheduler/thermostat_reports/0x0011223344556677/1"}',
                "empty_mapping": "{}",
            },
            errors=errors,
        )
