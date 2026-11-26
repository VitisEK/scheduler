import assert from "node:assert/strict";
import {test} from "node:test";
import ThermostatReports from "./thermostat-reports.mjs";

const ieee = "0x0011223344556677";
const endpoint = 12;
const topic = `profile_scheduler/thermostat_reports/${ieee}/${endpoint}`;
const verifiedEndpoints = [{ieee: ieee.toUpperCase(), endpoint}];

function setup(mappings) {
    const listeners = new Map();
    const publications = [];
    const mqtt = {
        async publish(topic, payload, options) {
            publications.push({topic, payload: JSON.parse(payload), options});
        },
    };
    const eventBus = {
        onDeviceMessage: (owner, listener) => listeners.set(owner, listener),
        removeListeners: (owner) => listeners.delete(owner),
    };
    const Extension = mappings === undefined ? ThermostatReports : class extends ThermostatReports {
        static verifiedEndpoints = mappings;
    };
    const extension = new Extension({}, mqtt, {}, undefined, eventBus);
    extension.start();
    return {
        extension,
        publications,
        async receive(overrides) {
            const message = {
                type: "attributeReport",
                device: {ieeeAddr: ieee},
                endpoint: {ID: endpoint},
                cluster: "hvacThermostat",
                data: {occupiedHeatingSetpoint: 2125, systemMode: 4},
                ...overrides,
            };
            for (const listener of listeners.values()) {
                await listener(message);
            }
        },
    };
}

test("publishes each received frame on the dedicated topic without retaining or merging", async (t) => {
    const now = t.mock.method(Date, "now", () => 1_800_000_000_123);
    const {extension, publications, receive} = setup(verifiedEndpoints);
    assert.deepEqual(publications, []);

    await receive();
    now.mock.mockImplementation(() => 1_800_000_000_456);
    await receive({type: "readResponse", data: {occupiedHeatingSetpoint: 1900}});
    await receive({data: {systemMode: 0}});
    extension.stop();
    await receive();

    const options = {clientOptions: {retain: false, qos: 0}};
    assert.deepEqual(publications, [
        {topic, options, payload: {observed_at: 1_800_000_000.123, current_heating_setpoint: 21.25, system_mode: "heat"}},
        {topic, options, payload: {observed_at: 1_800_000_000.456, current_heating_setpoint: 19}},
        {topic, options, payload: {observed_at: 1_800_000_000.456, system_mode: "off"}},
    ]);
});

test("requires an explicit valid IEEE and endpoint mapping", async () => {
    const unconfigured = setup();
    await unconfigured.receive();
    assert.deepEqual(unconfigured.publications, []);
    assert.throws(() => setup([...verifiedEndpoints, {ieee, endpoint: "12"}]), /requires a Zigbee IEEE address/);

    const {publications, receive} = setup([...verifiedEndpoints, {ieee, endpoint: 1}]);
    await receive({device: {ieeeAddr: "0x0011223344556600"}});
    await receive({endpoint: {ID: 2}});
    await receive({endpoint: {ID: "12"}});
    assert.deepEqual(publications, []);

    await receive({endpoint: {ID: 1}});
    await receive();
    assert.deepEqual(publications.map((entry) => entry.topic), [
        `profile_scheduler/thermostat_reports/${ieee}/1`,
        topic,
    ]);
});

test("ignores other messages, attributes and invalid values", async () => {
    const {publications, receive} = setup(verifiedEndpoints);
    for (const type of ["write", "read", "raw", "commandDataReport"]) {
        await receive({type});
    }
    await receive({cluster: "manuSpecificTuya"});
    await receive({meta: {manufacturerCode: 0x1234}});
    await receive({meta: {frameControl: {manufacturerSpecific: true}}});
    await receive({data: {localTemp: 2100, unoccupiedHeatingSetpoint: 2000, runningMode: 4}});
    await receive({data: {current_heating_setpoint: 21, system_mode: "heat"}});
    await receive({data: Object.create({occupiedHeatingSetpoint: 2100, systemMode: 4})});
    for (const occupiedHeatingSetpoint of [-32768, 32768, Infinity, 2100.5, "2100", null]) {
        await receive({data: {occupiedHeatingSetpoint}});
    }
    for (const systemMode of [2, 255, "4", true, null]) {
        await receive({data: {systemMode}});
    }
    assert.deepEqual(publications, []);
});
