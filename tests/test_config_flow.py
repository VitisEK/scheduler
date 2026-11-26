"""Config-flow tests for the single profile scheduler instance."""

from __future__ import annotations

import json
from unittest.mock import AsyncMock, patch

import pytest
from homeassistant.config_entries import SOURCE_USER
from homeassistant.core import HomeAssistant
from homeassistant.data_entry_flow import FlowResultType, InvalidData
from pytest_homeassistant_custom_component.common import MockConfigEntry

DOMAIN = "profile_scheduler"


async def test_user_flow(hass: HomeAssistant, enable_custom_integrations: None) -> None:
    """Confirm the native UI flow creates an entry with no YAML configuration."""
    result = await hass.config_entries.flow.async_init(DOMAIN, context={"source": SOURCE_USER})
    assert result["type"] is FlowResultType.FORM
    assert result["step_id"] == "user"
    with patch(
        "custom_components.profile_scheduler.async_setup_entry",
        new_callable=AsyncMock,
        return_value=True,
    ) as setup:
        result = await hass.config_entries.flow.async_configure(result["flow_id"], {})
        await hass.async_block_till_done()
    assert result["type"] is FlowResultType.CREATE_ENTRY
    assert result["data"] == {}
    assert result["result"].unique_id is not None
    setup.assert_awaited_once()


async def test_duplicate_user_flow(hass: HomeAssistant, enable_custom_integrations: None) -> None:
    """A second entry cannot contend for the same sidebar panel or plan."""
    entry = MockConfigEntry(domain=DOMAIN, unique_id=DOMAIN, data={})
    entry.add_to_hass(hass)
    result = await hass.config_entries.flow.async_init(DOMAIN, context={"source": SOURCE_USER})
    if result["type"] is FlowResultType.FORM:
        result = await hass.config_entries.flow.async_configure(result["flow_id"], {})
    assert result["type"] is FlowResultType.ABORT
    assert result["reason"] == "already_configured"


async def test_thermostat_options(hass: HomeAssistant, enable_custom_integrations: None) -> None:
    """Round-trip exact topics and timing and preserve unrelated options without MQTT."""
    entry = MockConfigEntry(domain=DOMAIN, unique_id=DOMAIN, options={"existing": "keep"})
    entry.add_to_hass(hass)
    manager = hass.config_entries.options
    result = await manager.async_init(entry.entry_id)
    assert result["type"] is FlowResultType.FORM
    assert result["step_id"] == "init"
    assert result["data_schema"]({}) == {
        "zigbee_thermostats": "{}",
        "zigbee_write_interval": 25,
        "zigbee_report_timeout": 25,
    }

    assert json.loads(result["description_placeholders"]["example"]) == {
        "climate.living_room": "zigbee2mqtt/profile_scheduler/thermostat_reports/0x0011223344556677/1",
    }

    topics = {
        "climate.living_room": "profile_scheduler/thermostat/Living Room",
        "climate.hall": "profile_scheduler/thermostat/předsíň",
    }
    result = await manager.async_configure(
        result["flow_id"],
        {"zigbee_thermostats": json.dumps(topics), "zigbee_write_interval": 1},
    )
    assert result["type"] is FlowResultType.CREATE_ENTRY
    assert entry.options == {
        "existing": "keep",
        "zigbee_thermostats": topics,
        "zigbee_write_interval": 1,
        "zigbee_report_timeout": 25,
    }
    assert "mqtt" not in hass.config.components

    result = await manager.async_init(entry.entry_id)
    defaults = result["data_schema"]({})
    assert json.loads(defaults["zigbee_thermostats"]) == topics
    result = await manager.async_configure(result["flow_id"], {"zigbee_thermostats": "{}"})
    assert result["type"] is FlowResultType.CREATE_ENTRY
    assert entry.options["zigbee_thermostats"] == {}
    assert entry.options["zigbee_write_interval"] == 1


@pytest.mark.parametrize(
    ("mapping", "error"),
    [
        ("{", "invalid_thermostat_mapping"),
        ("[]", "invalid_thermostat_mapping"),
        ('{"climate.hall": "a", "climate.hall": "b"}', "invalid_thermostat_mapping"),
        ('{"switch.hall": "zigbee2mqtt/hall"}', "invalid_thermostat_entity"),
        ('{"climate.Uppercase": "zigbee2mqtt/hall"}', "invalid_thermostat_entity"),
        ('{"climate.hall": ""}', "invalid_confirmation_topic"),
        ('{"climate.hall": 1}', "invalid_confirmation_topic"),
        ('{"climate.hall": "zigbee2mqtt/+"}', "invalid_confirmation_topic"),
        ('{"climate.hall": "zigbee2mqtt/#"}', "invalid_confirmation_topic"),
        ('{"climate.hall": "$share/group/zigbee2mqtt/hall"}', "invalid_confirmation_topic"),
        ('{"climate.hall": "zigbee2mqtt/\\u0000"}', "invalid_confirmation_topic"),
        ('{"climate.hall": "a", "climate.kitchen": "a"}', "duplicate_confirmation_topic"),
    ],
)
async def test_invalid_thermostat_options(
    hass: HomeAssistant, enable_custom_integrations: None, mapping: str, error: str
) -> None:
    """Show a field error without saving invalid thermostat mappings."""
    entry = MockConfigEntry(domain=DOMAIN, unique_id=DOMAIN, options={"existing": "keep"})
    entry.add_to_hass(hass)
    manager = hass.config_entries.options
    result = await manager.async_init(entry.entry_id)
    result = await manager.async_configure(result["flow_id"], {"zigbee_thermostats": mapping})
    assert result["type"] is FlowResultType.FORM
    assert result["errors"] == {"zigbee_thermostats": error}
    assert entry.options == {"existing": "keep"}


@pytest.mark.parametrize("key", ["zigbee_write_interval", "zigbee_report_timeout"])
async def test_invalid_thermostat_timing(
    hass: HomeAssistant, enable_custom_integrations: None, key: str
) -> None:
    """Reject non-finite durations and durations below one second."""
    entry = MockConfigEntry(domain=DOMAIN, unique_id=DOMAIN)
    entry.add_to_hass(hass)
    manager = hass.config_entries.options
    result = await manager.async_init(entry.entry_id)
    with pytest.raises(InvalidData):
        await manager.async_configure(result["flow_id"], {key: 0})
    result = await manager.async_configure(result["flow_id"], {key: "Infinity"})
    assert result["type"] is FlowResultType.FORM
    assert result["errors"] == {key: "invalid_seconds"}
    assert entry.options == {}
