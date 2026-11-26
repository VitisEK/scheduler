import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { JSDOM } from "jsdom";

const source = (await readFile(new URL("../custom_components/profile_scheduler/frontend/panel.js", import.meta.url), "utf8"))
  .replace("export class ProfileSchedulerPanel", "class ProfileSchedulerPanel");

const makeBlock = (id, label, start, end) => ({
  id, label, start, end, mode: "state", color: "#1976d2", actions: [{ action: "switch.turn_on" }],
});
const row = (...blocks) => [{ id: "room", blocks }];
const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

async function setup(t, schedules, language = "cs", schedule_mode = "weekly") {
  const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only" });
  const { window } = dom;
  t.after(() => window.close());
  for (const tag of ["ha-form", "ha-selector", "ha-dialog", "ha-button"]) {
    window.customElements.define(tag, class extends window.HTMLElement {});
  }
  window.loadCardHelpers = async () => ({ showConfirmationDialog: async () => true });
  window.eval(source);
  const panel = window.document.createElement("profile-scheduler-panel");
  const validations = [];
  const document = { enabled: false, topics: [{
    id: "heating", name: "Heating", active_profile: null,
    entities: [{ id: "room", name: "Room", entity_ids: [] }],
    profiles: [{ id: "home", name: "Home", schedule_mode, schedules }],
  }] };
  panel.hass = {
    language, config: { time_zone: "Europe/Prague" }, states: {},
    callWS: async (message) => {
      if (message.type.endsWith("/validate")) validations.push(structuredClone(message.document));
      return { document: structuredClone(document), revision: 0, next_change: null, last_error: null };
    },
  };
  window.document.body.append(panel);
  await tick();
  panel.shadowRoot.getElementById("section-tab-plan").click();
  const root = panel.shadowRoot;
  const change = (form, value) => form.dispatchEvent(new window.CustomEvent("value-changed", { detail: { value } }));
  return {
    root, change, validations,
    selectDay: (day) => change(root.querySelector("ha-form"), { day }),
    list: () => [...root.querySelectorAll(".block-list ha-button")],
    timeline: () => [...root.querySelectorAll(".track .block")],
  };
}

test("weekly Sunday carry-in edits and deletes the stored Sunday block", async (t) => {
  const monday = makeBlock("shared", "Monday", "23:00", "01:00");
  const sunday = makeBlock("shared", "Sunday", "22:00", "02:00");
  const { root, change, validations, selectDay, list, timeline } = await setup(t, { "0": row(monday), "6": row(sunday) });
  assert.match(timeline()[0].getAttribute("aria-label"), /Sunday \(z neděle\): 00:00–02:00/);
  assert.match(timeline()[1].getAttribute("aria-label"), /Monday: 23:00–24:00/);
  assert.match(list()[0].textContent, /00:00–02:00 · Sunday \(z neděle\)/);
  assert.equal(list().length, 2);

  timeline()[0].click();
  await tick();
  const dialog = root.querySelector("ha-dialog");
  const form = dialog.querySelector("ha-form");
  assert.equal(form.data.start, "22:00");
  assert.equal(form.data.end, "02:00");
  change(form, { label: "Updated Sunday" });
  [...dialog.querySelectorAll("ha-button")].find((button) => /Použít/.test(button.textContent)).click();
  await tick();
  const validated = validations[0].topics[0].profiles[0].schedules;
  assert.equal(validated["6"][0].blocks[0].label, "Updated Sunday");
  assert.deepEqual(validated["0"], row(monday));
  assert.match(list()[0].textContent, /Updated Sunday/);

  selectDay("6");
  assert.match(list()[0].textContent, /22:00–24:00 · Updated Sunday/);
  selectDay("1");
  assert.match(list()[0].textContent, /00:00–01:00 · Monday \(z pondělí\)/);
  selectDay("0");
  list()[0].click();
  await tick();
  const deleteDialog = root.querySelector("ha-dialog");
  [...deleteDialog.querySelectorAll("ha-button")].find((button) => button.textContent === "Smazat").click();
  await tick();
  assert.equal(list().length, 1);
  assert.match(list()[0].textContent, /Monday/);
  selectDay("6");
  assert.equal(list().length, 0);
});

test("weekly blocks ending at midnight do not create zero-length carry-ins", async (t) => {
  const { selectDay, list, timeline } = await setup(t, { "0": row(makeBlock("night", "Night", "23:00", "00:00")) }, "en");
  assert.match(list()[0].textContent, /23:00–24:00 · Night/);
  selectDay("1");
  assert.equal(list().length, 0);
  assert.equal(timeline().length, 0);
});

test("daily overnight blocks keep two timeline pieces and one list control", async (t) => {
  const { list, timeline } = await setup(t, { all: row(makeBlock("night", "Night", "22:00", "02:00")) }, "en", "daily");
  assert.deepEqual(timeline().map((button) => button.getAttribute("aria-label").split(" · ")[0]),
    ["Night: 00:00–02:00", "Night: 22:00–24:00"]);
  assert.equal(list().length, 1);
  assert.match(list()[0].textContent, /22:00–02:00 · Night/);
});
