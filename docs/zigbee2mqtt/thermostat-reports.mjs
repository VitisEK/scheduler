// Zigbee2MQTT 2.14.3 external extension. Copy this file into data/external_extensions/.
// For each entry, verify that this endpoint reports the standard ZCL attributes
// occupiedHeatingSetpoint (hundredths of a degree Celsius) and systemMode.

// Standard names used by zigbee-herdsman-converters 26.125.0.
const SYSTEM_MODES = new Map([
    [0, "off"],
    [1, "auto"],
    [3, "cool"],
    [4, "heat"],
    [5, "emergency_heating"],
    [6, "precooling"],
    [7, "fan_only"],
    [8, "dry"],
    [9, "sleep"],
]);

export default class ThermostatReports {
    static verifiedEndpoints = [
        // {ieee: "0x0011223344556677", endpoint: 1}, // Example only. Replace with a verified pair.
    ];

    constructor(_zigbee, mqtt, _state, _publishEntityState, eventBus) {
        this.mqtt = mqtt;
        this.eventBus = eventBus;
        this.endpoints = new Set();

        for (const {ieee, endpoint} of this.constructor.verifiedEndpoints) {
            if (typeof ieee !== "string" || !/^0x[0-9a-f]{16}$/i.test(ieee) ||
                !Number.isInteger(endpoint) || endpoint < 1 || endpoint > 240) {
                throw new Error("ThermostatReports requires a Zigbee IEEE address and an integer endpoint (1–240) in every mapping");
            }
            this.endpoints.add(`${ieee.toLowerCase()}/${endpoint}`);
        }
    }

    start() {
        if (this.endpoints.size > 0) {
            this.eventBus.onDeviceMessage(this, (message) => this.onDeviceMessage(message));
        }
    }

    stop() {
        this.eventBus.removeListeners(this);
    }

    async onDeviceMessage({type, device, endpoint, cluster, data, meta}) {
        if ((type !== "attributeReport" && type !== "readResponse") ||
            cluster !== "hvacThermostat" || meta?.manufacturerCode !== undefined ||
            meta?.frameControl?.manufacturerSpecific ||
            typeof device?.ieeeAddr !== "string" || !Number.isInteger(endpoint?.ID) ||
            !data || typeof data !== "object" || Array.isArray(data)) {
            return;
        }

        const address = `${device.ieeeAddr.toLowerCase()}/${endpoint.ID}`;
        if (!this.endpoints.has(address)) {
            return;
        }

        const observedAt = Date.now() / 1000;
        const values = {};
        if (Object.hasOwn(data, "occupiedHeatingSetpoint")) {
            const setpoint = data.occupiedHeatingSetpoint;
            if (Number.isInteger(setpoint) && setpoint >= -27315 && setpoint <= 32767) {
                values.current_heating_setpoint = setpoint / 100;
            }
        }
        if (Object.hasOwn(data, "systemMode") && SYSTEM_MODES.has(data.systemMode)) {
            values.system_mode = SYSTEM_MODES.get(data.systemMode);
        }
        if (Object.keys(values).length === 0) {
            return;
        }

        await this.mqtt.publish(
            `profile_scheduler/thermostat_reports/${address}`,
            JSON.stringify({observed_at: observedAt, ...values}),
            {clientOptions: {retain: false, qos: 0}},
        );
    }
}
