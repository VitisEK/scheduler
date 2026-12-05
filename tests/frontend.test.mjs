import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { JSDOM } from "jsdom";

const source = (await readFile(new URL("../custom_components/profile_scheduler/frontend/panel.js", import.meta.url), "utf8"))
  .replace("export class ProfileSchedulerPanel", "class ProfileSchedulerPanel");

async function setup({ editors = true, nativeTabs = false, validate, document = { enabled: false, topics: [] } } = {}) {
  const dom = new JSDOM("<!doctype html><body></body>", { url: "http://ha.test/profile-scheduler", runScripts: "outside-only" });
  const { window } = dom;
  const confirmations = [];
  if (editors) {
    for (const tag of ["ha-form", "ha-selector", "ha-dialog", "ha-button"]) window.customElements.define(tag, class extends window.HTMLElement {});
    window.loadCardHelpers = async () => ({ showConfirmationDialog: async (_host, params) => { confirmations.push(params); return true; } });
  }
  if (nativeTabs) {
    for (const tag of ["ha-tab-group", "ha-tab-group-tab"]) {
      window.customElements.define(tag, class extends window.HTMLElement {});
    }
  }
  window.eval(source);
  let stored = structuredClone(document);
  let revision = 0;
  const calls = [];
  const panel = window.document.createElement("profile-scheduler-panel");
  const snapshot = () => ({ document: structuredClone(stored), revision, next_change: null, last_error: null });
  panel.hass = {
    language: "cs", config: { time_zone: "Europe/Prague" }, states: { "climate.office": { attributes: { friendly_name: "Pracovna" } } },
    callWS: async (message) => {
      calls.push(structuredClone(message));
      if (message.type.endsWith("/validate")) return validate?.(message.document);
      if (message.type.endsWith("/save")) {
        if (message.revision !== revision) throw { code: "conflict" };
        stored = structuredClone(message.document); revision++;
      } else if (message.type.endsWith("/set_profile")) { stored.topics.find((topic) => topic.id === message.topic_id).active_profile = message.profile_id; revision++; }
      else if (message.type.endsWith("/set_enabled")) { stored.enabled = message.enabled; revision++; }
      return snapshot();
    },
  };
  window.document.body.append(panel);
  await new Promise((resolve) => window.setTimeout(resolve, 0));
  return { dom, window, panel, calls, confirmations, read: () => stored, externalEdit: (change) => { change(stored); revision++; } };
}
function change(window, form, value) {
  form.dispatchEvent(new window.CustomEvent("value-changed", { detail: { value }, bubbles: true, composed: true }));
}
async function click(window, root, text) {
  const button = [...root.querySelectorAll("ha-button, button[role=tab]")].find((item) => item.textContent === text);
  assert.ok(button, `Button ${text} exists`);
  button.click();
  await new Promise((resolve) => window.setTimeout(resolve, 0));
}

const tick = (window) => new Promise((resolve) => window.setTimeout(resolve, 0));
const plain = (value) => JSON.parse(JSON.stringify(value));
async function edit(window, panel, button, value) {
  await click(window, panel.shadowRoot, button);
  const dialog = panel.shadowRoot.querySelector("ha-dialog");
  change(window, dialog.querySelector("ha-form"), value);
  await click(window, dialog, "Použít změny");
}

test("topic entities, profiles, native editors and independent activation", async () => {
  const app = await setup();
  const { window, panel, calls } = app;
  try {
    Object.defineProperty(window.crypto, "randomUUID", { value: undefined });
    await edit(window, panel, "Přidat téma", { name: "Topení" });
    await click(window, panel.shadowRoot, "Přidat řádek");
    let dialog = panel.shadowRoot.querySelector("ha-dialog");
    assert.deepEqual(plain(dialog.querySelector("ha-form").schema[1].selector), { entity: { multiple: true } });
    change(window, dialog.querySelector("ha-form"), { name: "Pracovna", entity_ids: ["climate.office"] });
    await click(window, dialog, "Použít změny");
    await click(window, panel.shadowRoot, "Profily");
    await edit(window, panel, "Přidat profil", { name: "Doma", schedule_mode: "daily" });
    await click(window, panel.shadowRoot, "Plán");
    await click(window, panel.shadowRoot, "Přidat úsek");
    dialog = panel.shadowRoot.querySelector("ha-dialog");
    const form = dialog.querySelector("ha-form");
    change(window, form, { label: "21 °C", start: "06:00", end: "22:00", mode: "state" });
    const orange = [...dialog.querySelectorAll(".color-choice")].find((button) => button.textContent === "Oranžová");
    orange.click();
    assert.equal(orange.getAttribute("aria-pressed"), "true");
    const actions = dialog.querySelector("ha-selector");
    assert.deepEqual(plain(actions.selector), { action: { optionsInSidebar: false } });
    change(window, actions, [{ action: "climate.set_temperature", target: {}, data: { temperature: 21 } }]);
    assert.equal(actions.value[0].target.entity_id[0], "climate.office");
    change(window, actions, [...actions.value, { action: "climate.turn_on" }]);
    change(window, form, { ...form.data, label: "21 °C", start: "06:00", end: "23:00", mode: "state", actions: [] });
    app.panel.hass = { ...app.panel.hass, states: {} };
    assert.equal(panel.shadowRoot.querySelector("ha-dialog"), dialog);
    await click(window, dialog, "Použít změny");
    await click(window, panel.shadowRoot, "Uložit plán");
    const saved = app.read().topics[0];
    assert.equal(saved.profiles[0].schedules.all[0].id, saved.entities[0].id);
    assert.equal(saved.profiles[0].schedules.all[0].blocks[0].end, "23:00");
    assert.equal(saved.profiles[0].schedules.all[0].blocks[0].color, "#a94f00");
    assert.equal(panel.shadowRoot.querySelector(".block").style.backgroundColor, "rgb(169, 79, 0)");
    assert.equal(panel.shadowRoot.querySelector(".block-list .color-swatch").style.backgroundColor, "rgb(169, 79, 0)");
    assert.equal(saved.profiles[0].schedules.all[0].blocks[0].actions.length, 2);
    assert.deepEqual(saved.profiles[0].schedules.all[0].blocks[0].actions[0].target, { entity_id: ["climate.office"] });
    await click(window, panel.shadowRoot, "Profily");
    change(window, panel.shadowRoot.querySelector("ha-form"), { active: saved.profiles[0].id });
    await tick(window);
    assert.deepEqual(calls.find((call) => call.type.endsWith("/set_profile")), { type: "profile_scheduler/set_profile", topic_id: saved.id, profile_id: saved.profiles[0].id });
    await edit(window, panel, "Přidat téma", { name: "Světla" });
    await edit(window, panel, "Přidat profil", { name: "Večer", schedule_mode: "daily" });
    await click(window, panel.shadowRoot, "Uložit plán");
    const second = app.read().topics[1];
    change(window, panel.shadowRoot.querySelector("ha-form"), { active: second.profiles[0].id });
    await tick(window);
    assert.equal(app.read().topics[0].active_profile, saved.profiles[0].id);
    assert.equal(app.read().topics[1].active_profile, second.profiles[0].id);
    change(window, panel.shadowRoot.querySelector("ha-form"), { active: "__none__" });
    await tick(window);
    assert.equal(app.read().topics[1].active_profile, null);
    await click(window, panel.shadowRoot, "Zapnout");
    assert.equal(app.read().enabled, true);
  } finally { panel.remove(); app.dom.window.close(); }
});

test("topic block delay uses a native number selector and persists on save/reload", async () => {
  const app = await setup({ document: { enabled: false, topics: [{
    id: "heating", name: "Topení", active_profile: null, entities: [], profiles: [],
  }] } });
  const { window, panel } = app;
  try {
    await click(window, panel.shadowRoot, "Upravit téma");
    let dialog = panel.shadowRoot.querySelector("ha-dialog");
    let form = dialog.querySelector("ha-form");
    assert.equal(form.data.block_delay, 0, "legacy topics default to no extra gap");
    assert.equal(form.schema.find((field) => field.name === "block_delay").selector.number.unit_of_measurement, "s");
    change(window, form, { ...form.data, block_delay: 20 });
    await click(window, dialog, "Použít změny");
    await click(window, panel.shadowRoot, "Uložit plán");
    await panel._load();
    assert.equal(app.read().topics[0].block_delay, 20);
    await click(window, panel.shadowRoot, "Upravit téma");
    dialog = panel.shadowRoot.querySelector("ha-dialog");
    form = dialog.querySelector("ha-form");
    assert.equal(form.data.block_delay, 20);
  } finally { panel.remove(); app.dom.window.close(); }
});

test("thermostat command delay is editable and persists with the block", async () => {
  const app = await setup({ document: { enabled: true, topics: [{
    id: "t", name: "Topic", active_profile: "p",
    entities: [{ id: "e", name: "Room", entity_ids: ["climate.office"] }],
    profiles: [{ id: "p", name: "Daily", schedule_mode: "daily", schedules: { all: [{
      id: "e", blocks: [{ id: "b", label: "Heat", start: "06:00", end: "07:00", mode: "state",
        color: "#1976d2", actions: [{ action: "climate.set_temperature",
          target: { entity_id: "climate.office" }, data: { temperature: 21 } }] }],
    }] } }],
  }] } });
  const { window, panel } = app;
  try {
    await click(window, panel.shadowRoot, "Plán");
    panel.shadowRoot.querySelector(".block").click();
    await tick(window);
    const dialog = panel.shadowRoot.querySelector("ha-dialog");
    const form = [...dialog.querySelectorAll("ha-form")].find((item) => item.schema.some((field) => field.name === "command_delay"));
    assert.equal(form.data.command_delay, 0);
    change(window, form, { ...form.data, command_delay: 5 });
    await click(window, dialog, "Použít změny");
    await click(window, panel.shadowRoot, "Uložit plán");
    assert.equal(app.read().topics[0].profiles[0].schedules.all[0].blocks[0].command_delay, 5);
  } finally { panel.remove(); app.dom.window.close(); }
});

test("weekly days and profiles stay isolated; deleting an entity cleans all schedules", async () => {
  const block = { id: "b", label: "Heat", start: "06:00", end: "07:00", mode: "state", color: "#1976d2", actions: [{ action: "climate.turn_on" }] };
  const document = { enabled: true, topics: [{ id: "t", name: "Topic", active_profile: "p", entities: [{ id: "e", name: "Room", entity_ids: ["climate.office"] }], profiles: [
    { id: "p", name: "Weekly", schedule_mode: "weekly", schedules: { "0": [{ id: "e", blocks: [block] }], "1": [] } },
    { id: "q", name: "Daily", schedule_mode: "daily", schedules: { all: [{ id: "e", blocks: [block] }] } },
  ] }] };
  const app = await setup({ document });
  const { window, panel } = app;
  try {
    await click(window, panel.shadowRoot, "Plán");
    assert.match(panel.shadowRoot.querySelector(".block").textContent, /Heat/);
    let day = [...panel.shadowRoot.querySelectorAll("ha-form")].find((form) => form.schema[0].name === "day");
    change(window, day, { day: "1" });
    assert.equal(panel.shadowRoot.querySelector(".block"), null);
    await click(window, panel.shadowRoot, "Přidat úsek");
    let dialog = panel.shadowRoot.querySelector("ha-dialog");
    change(window, dialog.querySelector("ha-form"), { label: "Tuesday", start: "09:00", end: "10:00", mode: "once" });
    change(window, dialog.querySelector("ha-selector"), [{ action: "climate.turn_on" }]);
    await click(window, dialog, "Použít změny");
    day = [...panel.shadowRoot.querySelectorAll("ha-form")].find((form) => form.schema[0].name === "day");
    change(window, day, { day: "0" });
    assert.match(panel.shadowRoot.querySelector(".block").textContent, /Heat/);
    await click(window, panel.shadowRoot, "Uložit plán");
    let profiles = app.read().topics[0].profiles;
    assert.equal(profiles[0].schedules["1"][0].blocks[0].label, "Tuesday");
    assert.equal(profiles[1].schedules.all[0].blocks[0].label, "Heat");
    await click(window, panel.shadowRoot, "Entity");
    await click(window, panel.shadowRoot, "Upravit řádek");
    dialog = panel.shadowRoot.querySelector("ha-dialog");
    await click(window, dialog, "Smazat");
    await click(window, panel.shadowRoot, "Uložit plán");
    profiles = app.read().topics[0].profiles;
    assert.equal(app.read().topics[0].entities.length, 0);
    assert.deepEqual(profiles[0].schedules["0"], []);
    assert.deepEqual(profiles[0].schedules["1"], []);
    assert.deepEqual(profiles[1].schedules.all, []);
  } finally { panel.remove(); app.dom.window.close(); }
});

test("editing row entities updates only matching direct targets across profiles and days", async () => {
  const actions = [
    { action: "climate.turn_on", target: { entity_id: "climate.office" } },
    { service: "climate.turn_on", data: { entity_id: ["climate.office"], temperature: 21 } },
    { action: "climate.turn_on", target: { entity_id: ["climate.office", "climate.other"] } },
    { action: "climate.turn_on", target: { area_id: "office", entity_id: "climate.office" } },
    { action: "climate.turn_on", target: { entity_id: "climate.other" } },
    { if: [], then: [{ action: "climate.turn_on", target: { entity_id: "climate.office" } }] },
  ];
  const block = { id: "b", label: "Heat", start: "06:00", end: "07:00", mode: "state", color: "#1976d2", actions };
  const row = (id) => ({ id, blocks: [structuredClone(block)] });
  const document = { enabled: false, topics: [{ id: "t", name: "Topic", active_profile: null, entities: [
    { id: "e", name: "Room", entity_ids: ["climate.office"] }, { id: "other", name: "Other", entity_ids: ["climate.office"] },
  ], profiles: [
    { id: "p", name: "Weekly", schedule_mode: "weekly", schedules: { "0": [row("e"), row("other")], "1": [row("e")] } },
    { id: "q", name: "Daily", schedule_mode: "daily", schedules: { all: [row("e")] } },
  ] }] };
  const app = await setup({ document });
  const { window, panel } = app;
  try {
    await click(window, panel.shadowRoot, "Upravit řádek");
    let dialog = panel.shadowRoot.querySelector("ha-dialog");
    change(window, dialog.querySelector("ha-form"), { name: "Room", entity_ids: [] });
    await click(window, dialog, "Použít změny");
    assert.match(dialog.querySelector(".error").textContent, /časovými úseky/);
    assert.deepEqual(plain(panel._document), document);
    change(window, dialog.querySelector("ha-form"), { name: "Room", entity_ids: ["climate.new", "climate.second"] });
    await click(window, dialog, "Použít změny");
    await click(window, panel.shadowRoot, "Uložit plán");
    const topic = app.read().topics[0];
    assert.deepEqual(topic.entities[0].entity_ids, ["climate.new", "climate.second"]);
    for (const entry of [topic.profiles[0].schedules["0"][0], topic.profiles[0].schedules["1"][0], topic.profiles[1].schedules.all[0]]) {
      const updated = entry.blocks[0].actions;
      assert.deepEqual(updated[0].target.entity_id, ["climate.new", "climate.second"]);
      assert.deepEqual(updated[1].data, { entity_id: ["climate.new", "climate.second"], temperature: 21 });
      assert.deepEqual(updated.slice(2), actions.slice(2));
    }
    assert.deepEqual(topic.profiles[0].schedules["0"][1].blocks[0].actions, actions);
    await click(window, panel.shadowRoot, "Upravit řádek");
    dialog = panel.shadowRoot.querySelector("ha-dialog");
    change(window, dialog.querySelector("ha-form"), { name: "Room", entity_ids: ["climate.final"] });
    await click(window, dialog, "Použít změny");
    await click(window, panel.shadowRoot, "Uložit plán");
    assert.deepEqual(app.read().topics[0].profiles[1].schedules.all[0].blocks[0].actions[0].target.entity_id, ["climate.final"]);
  } finally { panel.remove(); app.dom.window.close(); }
});

test("mode conversion copies selected schedule after confirmation", async () => {
  const document = { enabled: false, topics: [{ id: "t", name: "T", entities: [], active_profile: null, profiles: [{ id: "p", name: "P", schedule_mode: "daily", schedules: { all: [] } }] }] };
  const app = await setup({ document });
  try {
    await click(app.window, app.panel.shadowRoot, "Profily");
    await edit(app.window, app.panel, "Upravit profil", { name: "P", schedule_mode: "weekly" });
    assert.equal(app.confirmations.length, 1);
    await click(app.window, app.panel.shadowRoot, "Uložit plán");
    assert.deepEqual(Object.keys(app.read().topics[0].profiles[0].schedules), ["0", "1", "2", "3", "4", "5", "6"]);
  } finally { app.panel.remove(); app.dom.window.close(); }
});

test("renaming and deleting topics and profiles updates only the selected topic", async () => {
  const document = { enabled: false, topics: [
    { id: "t1", name: "First", entities: [], active_profile: "p1", profiles: [{ id: "p1", name: "Old", schedule_mode: "daily", schedules: { all: [] } }] },
    { id: "t2", name: "Second", entities: [], active_profile: null, profiles: [] },
  ] };
  const app = await setup({ document });
  const { window, panel } = app;
  try {
    await edit(window, panel, "Upravit téma", { name: "Renamed" });
    await click(window, panel.shadowRoot, "Profily");
    await edit(window, panel, "Upravit profil", { name: "New", schedule_mode: "daily" });
    await click(window, panel.shadowRoot, "Uložit plán");
    assert.equal(app.read().topics[0].name, "Renamed");
    assert.equal(app.read().topics[0].profiles[0].name, "New");
    await click(window, panel.shadowRoot, "Upravit profil");
    await click(window, panel.shadowRoot.querySelector("ha-dialog"), "Smazat");
    await click(window, panel.shadowRoot, "Uložit plán");
    assert.equal(app.read().topics[0].active_profile, null);
    assert.deepEqual(app.read().topics[0].profiles, []);
    await click(window, panel.shadowRoot, "Upravit téma");
    await click(window, panel.shadowRoot.querySelector("ha-dialog"), "Smazat");
    await click(window, panel.shadowRoot, "Uložit plán");
    assert.deepEqual(app.read().topics.map((topic) => topic.id), ["t2"]);
  } finally { panel.remove(); app.dom.window.close(); }
});

test("cold panel explains native editor bootstrap", async () => {
  const app = await setup({ editors: false });
  try {
    assert.match(app.panel.shadowRoot.textContent, /standardních editorů/);
    assert.equal(app.panel.shadowRoot.querySelector("a").getAttribute("href"), "/lovelace/0");
    await click(app.window, app.panel.shadowRoot, "Přidat téma");
    assert.equal(app.panel.shadowRoot.querySelector("ha-dialog"), null);
  } finally { app.panel.remove(); app.dom.window.close(); }
});

test("topic sections separate editing and preserve unsaved changes and profile selection", async () => {
  const document = { enabled: false, topics: [{ id: "t", name: "Topení", active_profile: null,
    entities: [{ id: "e", name: "Obývák", entity_ids: ["climate.office"] }], profiles: [
      { id: "p1", name: "Doma", schedule_mode: "daily", schedules: { all: [] } },
      { id: "p2", name: "Pryč", schedule_mode: "daily", schedules: { all: [] } },
    ] }] };
  const app = await setup({ document });
  const { window, panel } = app;
  const hasButton = (name) => [...panel.shadowRoot.querySelectorAll("ha-button")].some((button) => button.textContent === name);
  try {
    const header = panel.shadowRoot.querySelector("header");
    const tabs = header.querySelector('[role="tablist"]');
    assert.deepEqual([...tabs.children].map((tab) => tab.textContent), ["Entity", "Profily", "Plán"]);
    assert.equal(tabs.children[0].getAttribute("aria-selected"), "true");
    assert.equal(panel.shadowRoot.querySelector('[role="tabpanel"]').getAttribute("aria-labelledby"), tabs.children[0].id);
    assert.equal(hasButton("Přidat řádek"), true);
    assert.equal(hasButton("Přidat profil"), false);
    assert.equal(hasButton("Přidat úsek"), false);
    await edit(window, panel, "Přidat řádek", { name: "Ložnice", entity_ids: ["climate.bedroom"] });
    await click(window, panel.shadowRoot, "Profily");
    assert.equal(hasButton("Přidat řádek"), false);
    assert.equal(hasButton("Přidat profil"), true);
    await click(window, panel.shadowRoot, "Pryč");
    const profilesTab = panel.shadowRoot.getElementById("section-tab-profiles");
    profilesTab.dispatchEvent(new window.KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true, cancelable: true }));
    const planTab = panel.shadowRoot.getElementById("section-tab-plan");
    assert.equal(planTab.getAttribute("aria-selected"), "true");
    assert.equal(panel.shadowRoot.activeElement, planTab);
    assert.equal(hasButton("Přidat profil"), false);
    assert.equal(hasButton("Přidat úsek"), true);
    assert.equal(panel._selected, "p2");
    assert.match(panel.shadowRoot.textContent, /Ložnice/);
    await click(window, panel.shadowRoot, "Entity");
    assert.match(panel.shadowRoot.textContent, /Neuložené změny/);
    assert.equal(panel._selected, "p2");
    await click(window, panel.shadowRoot, "Uložit plán");
    assert.equal(app.read().topics[0].entities[1].name, "Ložnice");
  } finally { panel.remove(); app.dom.window.close(); }
});

test("block editor offers entity-specific values and saves ordinary HA actions", async () => {
  const entity_ids = ["climate.office", "switch.pump", "input_select.speed", "number.limit", "binary_sensor.door"];
  const document = { enabled: false, topics: [{ id: "t", name: "T", active_profile: null,
    entities: [{ id: "e", name: "Mixed", entity_ids }],
    profiles: [{ id: "p", name: "P", schedule_mode: "daily", schedules: { all: [] } }],
  }] };
  const app = await setup({ document });
  const { window, panel } = app;
  try {
    panel.hass = { ...panel.hass, config: { ...panel.hass.config, unit_system: { temperature: "°C" } }, states: {
      "climate.office": { attributes: { supported_features: 1, min_temp: 7, max_temp: 30, target_temp_step: 0.5 } },
      "switch.pump": { attributes: {} },
      "input_select.speed": { attributes: { options: ["Low", "High"] } },
      "number.limit": { attributes: { min: 6, max: 32, step: 1, unit_of_measurement: "A" } },
      "binary_sensor.door": { attributes: {} },
    } };
    await click(window, panel.shadowRoot, "Plán");
    await click(window, panel.shadowRoot, "Přidat úsek");
    let dialog = panel.shadowRoot.querySelector("ha-dialog");
    const controls = () => [...dialog.querySelectorAll("ha-form")].filter((form) => form.schema[0].name === "value");
    const [temperature, power, options, limit] = controls();
    assert.equal(controls().length, 4);
    assert.deepEqual(plain(temperature.schema[0].selector.number), { min: 7, max: 30, step: 0.5, mode: "box", unit_of_measurement: "°C" });
    assert.deepEqual(plain(power.schema[0].selector.select.options.map((item) => item.value)), ["on", "off"]);
    assert.deepEqual(plain(options.schema[0].selector.select.options.map((item) => item.value)), ["Low", "High"]);
    change(window, temperature, { value: 90 });
    assert.equal(dialog.querySelector("ha-selector").value.length, 0);
    change(window, temperature, { value: 21.5 });
    change(window, power, { value: "off" });
    change(window, options, { value: "High" });
    change(window, limit, { value: 16 });
    await click(window, dialog, "Použít změny");
    await click(window, panel.shadowRoot, "Uložit plán");
    const saved = () => app.read().topics[0].profiles[0].schedules.all[0].blocks[0];
    assert.deepEqual(saved().actions, [
      { action: "climate.set_temperature", target: { entity_id: ["climate.office"] }, data: { temperature: 21.5 } },
      { action: "switch.turn_off", target: { entity_id: ["switch.pump"] } },
      { action: "input_select.select_option", target: { entity_id: ["input_select.speed"] }, data: { option: "High" } },
      { action: "number.set_value", target: { entity_id: ["number.limit"] }, data: { value: 16 } },
    ]);
    panel.shadowRoot.querySelector(".block").click();
    await tick(window);
    dialog = panel.shadowRoot.querySelector("ha-dialog");
    assert.equal(controls()[0].data.value, 21.5);
    change(window, controls()[0], { value: 19 });
    await click(window, dialog, "Použít změny");
    await click(window, panel.shadowRoot, "Uložit plán");
    assert.equal(saved().actions.length, 4);
    assert.equal(saved().actions[0].data.temperature, 19);
  } finally { panel.remove(); app.dom.window.close(); }
});

test("registered HA tabs switch the top bar through the native selection event", async () => {
  const app = await setup({ nativeTabs: true, document: { enabled: false, topics: [
    { id: "t", name: "Topení", active_profile: null, entities: [], profiles: [] },
  ] } });
  const { panel, window } = app;
  try {
    const root = panel.shadowRoot;
    const group = root.querySelector("header ha-tab-group");
    assert.equal(group.querySelector("[active]").getAttribute("panel"), "entities");
    group.dispatchEvent(new window.CustomEvent("wa-tab-show", { detail: { name: "profiles" } }));
    assert.equal(root.querySelector("header ha-tab-group [active]").getAttribute("panel"), "profiles");
    assert.equal(root.querySelector('[role="tabpanel"]').getAttribute("aria-labelledby"), "section-tab-profiles");
    assert.match(root.querySelector('[role="tabpanel"]').textContent, /Přidat profil/);
  } finally { panel.remove(); app.dom.window.close(); }
});

const oneProfile = (enabled = false) => ({ enabled, topics: [{
  id: "t", name: "Topení", active_profile: "p",
  entities: [{ id: "r", name: "Pracovna", entity_ids: ["climate.office"] }],
  profiles: [{ id: "p", name: "Doma", schedule_mode: "daily", schedules: { all: [] } }],
}] });

test("a new view opens the active profile and labels the profile being edited", async () => {
  const document = oneProfile(true);
  document.topics[0].profiles.unshift({ id: "other", name: "Pryč", schedule_mode: "daily", schedules: { all: [] } });
  const app = await setup({ document });
  const { window, panel } = app;
  try {
    await click(window, panel.shadowRoot, "Plán");
    assert.match(panel.shadowRoot.textContent, /Upravovaný profil: Doma/);
    await click(window, panel.shadowRoot, "Pryč");
    assert.match(panel.shadowRoot.textContent, /Upravovaný profil: Pryč/);
    assert.match(panel.shadowRoot.querySelector(".status").textContent, /Aktivní profil: Doma/);
    assert.match(panel.shadowRoot.querySelector(".status").textContent, /Další vyhodnocení Scheduleru/);
  } finally { panel.remove(); app.dom.window.close(); }
});

for (const concurrent of [false, true]) {
  test(`disabling with a draft preserves it and ${concurrent ? "protects a concurrent edit" : "allows saving afterward"}`, async () => {
    const app = await setup({ document: oneProfile(true) });
    const { window, panel } = app;
    try {
      await edit(window, panel, "Upravit téma", { name: "Nové topení" });
      if (concurrent) app.externalEdit((stored) => { stored.topics[0].profiles[0].name = "Jiný profil"; });
      await click(window, panel.shadowRoot, "Vypnout");
      assert.equal(app.read().enabled, false);
      assert.equal(app.read().topics[0].name, "Topení");
      assert.match(panel.shadowRoot.textContent, /Nové topení/);
      assert.match(panel.shadowRoot.textContent, /Neuložené změny/);
      await click(window, panel.shadowRoot, "Uložit plán");
      if (concurrent) {
        assert.match(panel.shadowRoot.querySelector('[role="alert"]').textContent, /Plán se mezitím změnil/);
        assert.equal(app.read().topics[0].profiles[0].name, "Jiný profil");
        assert.equal(app.read().topics[0].name, "Topení");
      } else {
        assert.equal(app.read().topics[0].name, "Nové topení");
        assert.equal(app.read().enabled, false);
      }
    } finally { panel.remove(); app.dom.window.close(); }
  });
}

test("weekly conversion requires an explicit source and identifies an empty day", async () => {
  const document = oneProfile();
  const profile = document.topics[0].profiles[0];
  profile.schedule_mode = "weekly";
  profile.schedules = Object.fromEntries(Array.from({ length: 7 }, (_, day) => [String(day), []]));
  profile.schedules["0"] = [{ id: "r", blocks: [{ id: "heat", start: "09:00", end: "10:00", label: "Teplo", mode: "state", color: "#1976d2", actions: [{ action: "climate.set_temperature", target: { entity_id: "climate.office" }, data: { temperature: 22 } }] }] }];
  const app = await setup({ document });
  const { window, panel } = app;
  try {
    await click(window, panel.shadowRoot, "Profily");
    await click(window, panel.shadowRoot, "Upravit profil");
    const dialog = panel.shadowRoot.querySelector("ha-dialog");
    const form = dialog.querySelector("ha-form");
    change(window, form, { name: "Doma", schedule_mode: "daily" });
    assert.ok(form.schema.some((field) => field.name === "sourceDay"));
    await click(window, dialog, "Použít změny");
    assert.match(dialog.querySelector(".error").textContent, /Vyberte den/);
    assert.equal(app.confirmations.length, 0);
    change(window, form, { name: "Doma", schedule_mode: "daily", sourceDay: "1" });
    await click(window, dialog, "Použít změny");
    assert.match(app.confirmations[0].title, /Úterý.*prázdný/);
    assert.equal(app.confirmations[0].confirmText, "Převést");
    await click(window, panel.shadowRoot, "Uložit plán");
    assert.deepEqual(app.read().topics[0].profiles[0].schedules, { all: [] });
  } finally { panel.remove(); app.dom.window.close(); }
});

test("block validation rejects a draft in its dialog before saving", async () => {
  const app = await setup({ document: oneProfile(), validate: (candidate) => {
    const topic = candidate.topics[0];
    assert.equal(topic.entities[0].id, "r");
    const [block] = topic.profiles[0].schedules.all[0].blocks;
    if (block.mode === "state") throw new Error("Topení / Doma / Pracovna / Scéna: incompatible state action");
  } });
  const { window, panel } = app;
  try {
    await click(window, panel.shadowRoot, "Plán");
    await click(window, panel.shadowRoot, "Přidat úsek");
    const dialog = panel.shadowRoot.querySelector("ha-dialog");
    const form = dialog.querySelector("ha-form");
    change(window, form, { ...form.data, label: "Scéna" });
    change(window, dialog.querySelector("ha-selector"), [{ action: "scene.turn_on", target: { entity_id: "scene.party" } }]);
    await click(window, dialog, "Použít změny");
    assert.equal(panel.shadowRoot.querySelector("ha-dialog"), dialog);
    assert.match(dialog.querySelector(".error").textContent, /Pracovna/);
    assert.deepEqual(app.read().topics[0].profiles[0].schedules.all, []);
    change(window, form, { ...form.data, label: "Scéna", mode: "once" });
    await click(window, dialog, "Použít změny");
    assert.equal(panel.shadowRoot.querySelector("ha-dialog"), null);
    await click(window, panel.shadowRoot, "Uložit plán");
    assert.equal(app.read().topics[0].profiles[0].schedules.all[0].blocks[0].mode, "once");
  } finally { panel.remove(); app.dom.window.close(); }
});

test("reload prevents opening an editor against a stale document", async () => {
  const app = await setup({ document: oneProfile() });
  const { window, panel } = app;
  const realCall = panel.hass.callWS;
  const { promise: pending, resolve: completeReload } = Promise.withResolvers();
  try {
    await click(window, panel.shadowRoot, "Profily");
    panel.hass = { ...panel.hass, callWS: async (msg) => {
      if (msg.type.endsWith("/get")) await pending;
      return realCall(msg);
    } };
    await click(window, panel.shadowRoot, "Znovu načíst");
    await click(window, panel.shadowRoot, "Upravit profil");
    assert.equal(panel.shadowRoot.querySelector("ha-dialog"), null);
    app.externalEdit((stored) => { stored.topics[0].profiles[0].name = "Novější profil"; });
    completeReload();
    await tick(window);
    await click(window, panel.shadowRoot, "Upravit profil");
    assert.equal(panel.shadowRoot.querySelector("ha-dialog ha-form").data.name, "Novější profil");
  } finally {
    completeReload();
    panel.remove();
    app.dom.window.close();
  }
});
