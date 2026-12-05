/* Native HA controls surround the only custom UI: the daily timeline. */
const TEXT = {
  cs: {
    block_delay: "Prodleva mezi bloky tématu (sekundy)",
    command_delay: "Prodleva mezi povely hlavice (sekundy, 0 = vypnuto)",
    applyChanges: "Použít změny", savePlan: "Uložit plán", convert: "Převést", discardChanges: "Zahodit změny",
    editingProfile: "Upravovaný profil", runtimeNext: "Další vyhodnocení Scheduleru",
    sourceDay: "Zdrojový den", chooseSourceDay: "Vyberte den, jehož plán se má používat každý den.",
    copyToWeek: "Zkopírovat denní plán do všech dnů týdne?",
    copyFromDay: (day) => `Použít tento den jako plán pro každý den? Zdroj: ${day}. Ostatní dny budou nahrazeny.`,
    emptySource: "Zdrojový den nemá žádné úseky. Výsledný denní plán bude prázdný.",
    saveBeforeControl: "Před zapnutím nebo změnou aktivního profilu uložte či zahoďte rozpracované změny.",
    saveEffect: "Uložení může ihned použít aktuální úseky aktivních profilů.",
    invalidTime: "Zadejte platný začátek a konec jako HH:MM. Hodnota 24:00 je povolená jen jako konec.",
    draftChanged: "Návrh se při kontrole změnil. Znovu použijte změny.",
    sectionEntities: "Entity", sectionProfiles: "Profily", sectionPlan: "Plán", topics: "Témata", addTopic: "Přidat téma", editTopic: "Upravit téma", schedule_mode: "Režim plánu", daily: "Každý den", weekly: "Podle dne v týdnu", day: "Den plánu", title: "Scheduler", profiles: "Profily", addProfile: "Přidat profil", editProfile: "Upravit profil",
    addRow: "Přidat řádek", editRow: "Upravit řádek", addBlock: "Přidat úsek", editBlock: "Upravit úsek",
    name: "Název", weekdays: "Dny pro automatický výběr", entities: "Výchozí cílové entity", entity_ids: "Entity",
    start: "Začátek (HH:MM)", end: "Konec (HH:MM nebo 24:00)", label: "Popisek úseku",
    mode: "Vykonávání", state: "Stav – obnovit také po restartu", once: "Jednorázově – pouze na začátku",
    color: "Barva", actions: "Akce Home Assistant", cancel: "Zrušit", remove: "Smazat",
    confirm: "Opravdu smazat?", enabled: "Plán je zapnutý", disabled: "Plán je vypnutý", enable: "Zapnout", disable: "Vypnout",
    active: "Aktivní profil", automatic: "Automaticky podle dnů", manual: "Ruční výběr profilu",
    noProfile: "Žádný profil", empty: "Vyberte nebo vytvořte profil a přidejte řádek s cílovými entitami.",
    noRows: "Přidejte první řádek a pak časové úseky. Kliknutí na prázdnou osu přidá půlhodinový úsek.",
    unsaved: "Neuložené změny", saved: "Uloženo", reload: "Znovu načíst", error: "Chyba",
    bootstrap: "Pro načtení standardních editorů otevřete přehled Home Assistantu a potom se vraťte do Scheduleru. Poté stiskněte Znovu načíst editory.",
    dashboard: "Otevřít přehled", retry: "Znovu načíst editory", unavailable: "Standardní editory HA nejsou dostupné. Zkontrolujte podporovanou verzi HA.",
    stateHelp: "Stavové úseky obnovují teplotu a jiné nastavené hodnoty. Scény, skripty a složité sekvence používejte jednorázově. Za koncem úseku zůstane poslední stav; pro vypnutí přidejte další úsek.",
    entityValues: "Hodnoty entit", temperature: "Teplota", on: "Zapnuto", off: "Vypnuto", value: "Hodnota",
    actionHelp: "Cíle a parametry upravte přímo v nativním editoru akcí. Cíle řádku se předvyplní pouze do první nově vytvořené akce.",
    chooseAction: "Přidejte alespoň jednu akci v editoru Home Assistantu.", conflict: "Plán se mezitím změnil. Neuložený návrh zůstal zde; zkopírujte jej nebo znovu načtěte aktuální plán.",
    discard: "Zahodit neuložené změny a načíst uložený plán?", blankName: "Vyplňte název nebo popisek.",
    clearRowTargets: "Řádek s časovými úseky musí mít cílové entity. Nejprve odstraňte jeho úseky ze všech profilů a dnů.",
    group: "Skupina akcí", timeAxis: "Denní časová osa od 00:00 do 24:00, krok 30 minut",
    colors: ["Modrá", "Zelená", "Oranžová", "Fialová", "Červená", "Tyrkysová"],
    days: ["Pondělí", "Úterý", "Středa", "Čtvrtek", "Pátek", "Sobota", "Neděle"],
    carryFrom: ["z pondělí", "z úterý", "ze středy", "ze čtvrtka", "z pátku", "ze soboty", "z neděle"],
  },
  en: {
    block_delay: "Delay between topic blocks (seconds)",
    command_delay: "Delay between thermostat commands (seconds, 0 = off)",
    applyChanges: "Apply changes", savePlan: "Save schedule", convert: "Convert", discardChanges: "Discard changes",
    editingProfile: "Profile being edited", runtimeNext: "Next scheduler evaluation",
    sourceDay: "Source weekday", chooseSourceDay: "Select the weekday whose schedule will run every day.",
    copyToWeek: "Copy the daily schedule to every weekday?",
    copyFromDay: (day) => `Use this weekday's schedule every day? Source: ${day}. The other days will be replaced.`,
    emptySource: "The source day has no time blocks. The resulting daily schedule will be empty.",
    saveBeforeControl: "Save or discard the draft before enabling the scheduler or changing the active profile.",
    saveEffect: "Saving may immediately apply the current time blocks of active profiles.",
    invalidTime: "Enter a valid start and end as HH:MM. Use 24:00 only as an end time.",
    draftChanged: "The draft changed during validation. Apply the changes again.",
    sectionEntities: "Entities", sectionProfiles: "Profiles", sectionPlan: "Schedule", topics: "Topics", addTopic: "Add topic", editTopic: "Edit topic", schedule_mode: "Schedule mode", daily: "Every day", weekly: "By weekday", day: "Plan day", title: "Scheduler", profiles: "Profiles", addProfile: "Add profile", editProfile: "Edit profile",
    addRow: "Add row", editRow: "Edit row", addBlock: "Add time block", editBlock: "Edit time block",
    name: "Name", weekdays: "Days for automatic selection", entities: "Default target entities", entity_ids: "Entities",
    start: "Start (HH:MM)", end: "End (HH:MM or 24:00)", label: "Block label",
    mode: "Execution", state: "State – also restore on restart", once: "One shot – only at the start",
    color: "Color", actions: "Home Assistant actions", cancel: "Cancel", remove: "Delete",
    confirm: "Delete this item?", enabled: "Schedule is enabled", disabled: "Schedule is disabled", enable: "Enable", disable: "Disable",
    active: "Active profile", automatic: "Automatic by weekday", manual: "Manual profile override",
    noProfile: "No profile", empty: "Select or create a profile, then add a row with target entities.",
    noRows: "Add your first row, then time blocks. Click an empty timeline to add a 30-minute block.",
    unsaved: "Unsaved changes", saved: "Saved", reload: "Reload", error: "Error",
    bootstrap: "To load the standard editors, open the Home Assistant dashboard, return to Scheduler, then press Reload editors.",
    dashboard: "Open dashboard", retry: "Reload editors", unavailable: "Standard HA editors are unavailable. Check the supported HA version.",
    stateHelp: "State blocks restore temperature and other set values. Use one-shot mode for scenes, scripts and complex sequences. The last state remains after a block ends; add another block to turn a device off.",
    entityValues: "Entity values", temperature: "Temperature", on: "On", off: "Off", value: "Value",
    actionHelp: "Edit targets and parameters in the native action editor. Row targets prefill only the first newly created action.",
    chooseAction: "Add at least one action in the Home Assistant editor.", conflict: "The schedule changed elsewhere. Your draft is still here; copy it or reload the current schedule.",
    discard: "Discard unsaved changes and reload the saved schedule?", blankName: "Enter a name or label.",
    clearRowTargets: "A row with time blocks must have target entities. First remove its blocks from every profile and day.",
    group: "Action group", timeAxis: "Daily timeline from 00:00 to 24:00 in 30-minute steps",
    colors: ["Blue", "Green", "Orange", "Purple", "Red", "Teal"],
    days: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
    carryFrom: ["from Monday", "from Tuesday", "from Wednesday", "from Thursday", "from Friday", "from Saturday", "from Sunday"],
  },
};
const COLORS = ["#1976d2", "#287d3c", "#a94f00", "#8050ad", "#bc3039", "#007b83"];
const SECTIONS = [
  ["entities", "sectionEntities"],
  ["profiles", "sectionProfiles"],
  ["plan", "sectionPlan"],
];
const blockColor = (color) => /^#[0-9a-f]{6}$/i.test(color) ? color.toLowerCase() : COLORS[0];
const clone = (value) => JSON.parse(JSON.stringify(value));
// getRandomValues is also available on local HTTP installations of HA, where
// the secure-context-only randomUUID API may be absent.
const newId = () => crypto.randomUUID?.() || Array.from(crypto.getRandomValues(new Uint8Array(16)), (value) => value.toString(16).padStart(2, "0")).join("");
const minutes = (time) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
const clock = (value) => `${String(Math.floor(value / 60)).padStart(2, "0")}:${String(value % 60).padStart(2, "0")}`;
const el = (tag, text, className) => {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
};

// Use the entity metadata supplied by HA, and generate ordinary HA actions so
// saved plans can still be edited in the native action editor.
const POWER_DOMAINS = new Set(["switch", "input_boolean", "light", "fan"]);

function valueControl(entityId, hass, translate) {
  const domain = entityId.split(".")[0];
  const attributes = hass.states[entityId]?.attributes;
  if (!attributes) return undefined;
  if (POWER_DOMAINS.has(domain)) {
    const options = ["on", "off"].map((value) => ({ value, label: translate(value) }));
    return { label: translate("value"), selector: { select: { options } }, options, domain };
  }
  if (["select", "input_select"].includes(domain)) {
    if (!Array.isArray(attributes.options) || !attributes.options.length) return undefined;
    const options = attributes.options.map((value) => ({ value, label: value }));
    return { label: translate("value"), selector: { select: { options } },
      options, service: domain + ".select_option", field: "option" };
  }

  const climate = domain === "climate";
  // ClimateEntityFeature.TARGET_TEMPERATURE in HA.
  if (climate && !(attributes.supported_features & 1)) return undefined;
  if (!climate && !["number", "input_number"].includes(domain)) return undefined;
  const { min, max, step, unit_of_measurement: unit } = climate
    ? { min: attributes.min_temp, max: attributes.max_temp, step: attributes.target_temp_step, unit_of_measurement: hass.config.unit_system?.temperature }
    : attributes;
  if (!Number.isFinite(min) || !Number.isFinite(max) || max < min) return undefined;
  const number = { min, max, step: step > 0 ? step : "any", mode: "box" };
  if (unit) number.unit_of_measurement = unit;
  return { label: translate(climate ? "temperature" : "value"), selector: { number },
    service: climate ? "climate.set_temperature" : domain + ".set_value",
    field: climate ? "temperature" : "value", unit };
}

function readSimpleValue(action, entityId, control) {
  if (Object.keys(action).some((key) => !["action", "service", "target", "data"].includes(key))) return undefined;
  const target = action.target;
  if (!target || Object.keys(target).length !== 1) return undefined;
  const ids = Array.isArray(target.entity_id) ? target.entity_id : [target.entity_id];
  if (ids.length !== 1 || ids[0] !== entityId) return undefined;
  const service = action.action || action.service;
  const data = action.data || {};
  if (control.field) {
    if (service === control.service && Object.keys(data).length === 1) return data[control.field];
  } else if (!Object.keys(data).length) {
    return ["on", "off"].find((value) => service === control.domain + ".turn_" + value);
  }
  return undefined;
}

export class ProfileSchedulerPanel extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._dirty = false;
    this._busy = false;
    this._editors = false;
    this._error = "";
    this._onUnload = (event) => { if (this._dirty) { event.preventDefault(); event.returnValue = ""; } };
  }

  set hass(value) {
    this._hass = value;
    if (!this.isConnected) return;
    // Preserve an open native editor, focus and draft across HA state updates.
    for (const node of this.shadowRoot.querySelectorAll("ha-form, ha-selector")) node.hass = value;
    if (this._dialog) for (const node of this._dialog.querySelectorAll("ha-form, ha-selector")) node.hass = value;
    if (!this._loaded && !this._loading) void this._load();
  }
  get hass() { return this._hass; }
  set narrow(value) { this._narrow = value; }

  connectedCallback() {
    window.addEventListener("beforeunload", this._onUnload);
    if (this.hass && !this._loaded) void this._load();
    this._timer = window.setInterval(() => {
      if (this._loaded && !this._loading && !this._dirty && !this._dialog && !this._busy) void this._refreshStatus();
    }, 30000);
  }
  disconnectedCallback() {
    clearInterval(this._timer);
    window.removeEventListener("beforeunload", this._onUnload);
    this._dialog?.remove();
    this._dialog = undefined;
  }
  _t(key) { return (TEXT[this.hass?.language?.startsWith("cs") ? "cs" : "en"])[key]; }
  _button(label, action, secondary = false) {
    const button = el("ha-button", label);
    if (secondary) button.setAttribute("appearance", "plain");
    button.disabled = this._busy || this._loading;
    button.addEventListener("click", async () => {
      if (this._busy || this._loading) return;
      button.disabled = true;
      try { await action(); }
      catch (err) {
        if (this._dialog) this._dialog.querySelector(".error").textContent = err.message || String(err);
        else { this._error = err.message || String(err); this._render(); }
      } finally { button.disabled = this._busy || this._loading; }
    });
    return button;
  }
  async _nativeEditors() {
    if (!customElements.get("ha-form") || !customElements.get("ha-selector")) {
      if (!window.loadCardHelpers) return false;
      const helpers = await window.loadCardHelpers();
      const card = helpers.createCardElement({ type: "button" });
      await card.constructor.getConfigElement();
    }
    if (window.loadCardHelpers) this._helpers = await window.loadCardHelpers();
    this._editors = !!customElements.get("ha-form") && !!customElements.get("ha-selector") && !!this._helpers;
    return this._editors;
  }
  async _load() {
    if (this._loading || this._dialog) return;
    this._loading = true;
    if (this._loaded) this._render();
    try {
      const result = await this.hass.callWS({ type: "profile_scheduler/get" });
      this._document = clone(result.document);
      this._status = result;
      this._revision = result.revision;
      this._syncSelection();
      this._dirty = false;
      this._error = "";
      this._loaded = true;
      await this._nativeEditors();
    } catch (err) { this._error = err.message || String(err); }
    finally { this._loading = false; this._render(); }
  }
  async _refreshStatus() {
    try {
      const result = await this.hass.callWS({ type: "profile_scheduler/get" });
      if (this._loading || this._dirty || this._dialog || this._busy || result.revision < this._revision) return;
      this._document = clone(result.document);
      this._revision = result.revision;
      this._status = result;
      this._syncSelection();
      this._render();
    } catch (err) { this._error = err.message || String(err); this._render(); }
  }
  _syncSelection() {
    const topics = this._document.topics;
    this._topic = topics.some((topic) => topic.id === this._topic) ? this._topic : topics[0]?.id;
    const topic = topics.find((item) => item.id === this._topic);
    if (!topic?.profiles.some((profile) => profile.id === this._selected)) {
      this._selected = this._defaultProfile(topic);
    }
    this._day ??= "0";
  }
  _defaultProfile(topic) {
    return topic?.profiles.find((profile) => profile.id === topic.active_profile)?.id ?? topic?.profiles[0]?.id;
  }
  _changed() { this._dirty = true; this._error = ""; this._render(); }
  async _save() {
    if (this._busy || this._loading || !this._dirty) return;
    this._busy = true;
    this._render();
    try {
      await this.hass.callWS({ type: "profile_scheduler/save", document: clone(this._document), revision: this._revision });
      await this._load();
    } catch (err) {
      this._error = err.code === "conflict" ? this._t("conflict") : err.message || String(err);
    } finally { this._busy = false; this._render(); }
  }
  async _mutate(command) {
    if (this._busy || this._loading) return;
    const disabling = command.type === "profile_scheduler/set_enabled" && !command.enabled;
    if (this._dirty && !disabling) { this._error = this._t("saveBeforeControl"); this._render(); return; }
    this._busy = true;
    this._render();
    try {
      const result = await this.hass.callWS(command);
      if (this._dirty) {
        // Merge only the toggle into the draft. An unrelated concurrent update
        // must still trigger the server's revision conflict on the next save.
        const expected = { ...this._status.document, enabled: false };
        if (this._status.revision === this._revision &&
            JSON.stringify(result.document) === JSON.stringify(expected)) {
          this._revision = result.revision;
        }
        this._document.enabled = false;
        this._status = result;
        this._error = this._revision === result.revision ? "" : this._t("conflict");
      } else {
        await this._load();
      }
    }
    catch (err) { this._error = err.message || String(err); }
    finally { this._busy = false; this._render(); }
  }
  async _confirm(text, confirmText = this._t("remove")) {
    if (!this._helpers) throw new Error(this._t("unavailable"));
    return this._helpers.showConfirmationDialog(this, { title: text, confirmText, dismissText: this._t("cancel"), destructive: true });
  }
  _form(schema, data, update) {
    const form = el("ha-form");
    form.hass = this.hass;
    form.schema = schema;
    form.data = data;
    form.computeLabel = (item) => item.label || this._t(item.name);
    form.addEventListener("value-changed", (event) => { event.stopPropagation(); update(event.detail.value); });
    return form;
  }

  async _validateProfile(topic, profile, entities = topic.entities) {
    await this.hass.callWS({
      type: "profile_scheduler/validate",
      document: { enabled: false, topics: [{ ...topic, entities, active_profile: null, profiles: [profile] }] },
    });
  }

  async _editor(kind, profile, row, existing, startMinute = 0, commitRow = () => {}, scheduleKey) {
    if (this._busy || this._loading || this._dialog) return;
    const document = this._document;
    if (!await this._nativeEditors()) { this._error = this._t("bootstrap"); this._render(); return; }
    if (this._busy || this._loading || this._dialog || this._document !== document) return;
    const draft = clone(existing || (kind === "topic" ? { id: newId(), name: "", block_delay: 0, entities: [], active_profile: null, profiles: [] }
      : kind === "profile" ? { id: newId(), name: "", schedule_mode: "daily", schedules: { all: [] } }
      : kind === "row" ? { id: newId(), name: "", entity_ids: [] }
        : { id: newId(), label: "", start: clock(startMinute), end: clock(Math.min(1440, startMinute + 30)), mode: "state", color: COLORS[0], actions: [] }));
    // A native prompt loads HA's dialog bundle through the public helper when
    // it has not yet been imported in this browser session.
    if (!customElements.get("ha-dialog")) {
      const name = await this._helpers.showPromptDialog(this, { title: this._t(kind === "block" ? "label" : "name"), defaultValue: draft.name || draft.label || "" });
      if (name === null || this._busy || this._loading || this._dialog || this._document !== document) return;
      draft[kind === "block" ? "label" : "name"] = name;
    }
    if (!customElements.get("ha-dialog")) { this._error = this._t("unavailable"); this._render(); return; }
    const dialog = el("ha-dialog");
    dialog.headerTitle = this._t(`${existing ? "edit" : "add"}${kind[0].toUpperCase()}${kind.slice(1)}`);
    dialog.setAttribute("heading", dialog.headerTitle); // compatible pre-WebAwesome HA dialogs
    dialog.width = "large";
    dialog.open = true;
    const body = el("div", undefined, "editor-body");
    const dialogError = el("p", "", "error");
    dialogError.setAttribute("role", "alert");
    dialogError.tabIndex = -1;
    const showError = (message) => {
      dialogError.textContent = message;
      dialogError.focus();
    };
    const checkProfile = async (...args) => {
      try {
        await this._validateProfile(...args);
        return this._dialog === dialog;
      } catch (err) {
        if (this._dialog === dialog) showError(err.message || String(err));
        return false;
      }
    };
    let form;
    let sourceDay;
    if (kind === "topic" || kind === "profile") {
      const schema = [{ name: "name", required: true, selector: { text: {} } }];
      if (kind === "topic") schema.push({ name: "block_delay", selector: { number: {
        min: 0, max: 3600, step: 1, mode: "box", unit_of_measurement: "s",
      } } });
      if (kind === "profile") schema.push({ name: "schedule_mode", selector: { select: { options: [
        { value: "daily", label: this._t("daily") }, { value: "weekly", label: this._t("weekly") },
      ] } } });
      const sourceField = { name: "sourceDay", required: true, selector: { select: {
        options: this._t("days").map((label, index) => ({ label, value: String(index) })),
      } } };
      form = this._form(schema, { name: draft.name, block_delay: draft.block_delay ?? 0, schedule_mode: draft.schedule_mode }, (value) => {
        if ("name" in value) draft.name = value.name;
        if (kind === "topic") {
          draft.block_delay = value.block_delay ?? 0;
          return;
        }
        if (kind !== "profile" || !value.schedule_mode) return;
        draft.schedule_mode = value.schedule_mode;
        const needsSource = existing?.schedule_mode === "weekly" && draft.schedule_mode === "daily";
        sourceDay = needsSource ? value.sourceDay : undefined;
        if (needsSource !== form.schema.includes(sourceField)) {
          form.schema = needsSource ? [...schema, sourceField] : schema;
        }
        form.data = { name: draft.name, schedule_mode: draft.schedule_mode, sourceDay };
      });
    } else if (kind === "row") {
      form = this._form([
        { name: "name", required: true, selector: { text: {} } },
        { name: "entity_ids", selector: { entity: { multiple: true } } },
      ], { name: draft.name, entity_ids: draft.entity_ids }, (value) => {
        draft.name = value.name;
        draft.entity_ids = value.entity_ids || [];
      });
    } else {
      form = this._form([
        { name: "label", required: true, selector: { text: {} } },
        { name: "start", required: true, selector: { text: {} } },
        { name: "end", required: true, selector: { text: {} } },
        { name: "mode", selector: { select: { options: [{ value: "state", label: this._t("state") }, { value: "once", label: this._t("once") }] } } },
        { name: "command_delay", selector: { number: { min: 0, max: 30, step: 1, mode: "box", unit_of_measurement: "s" } } },
      ], { label: draft.label, start: draft.start, end: draft.end, mode: draft.mode, command_delay: draft.command_delay ?? 0 }, (value) => {
        for (const key of ["label", "start", "end", "mode"]) {
          if (key in value) draft[key] = value[key];
        }
        if ("command_delay" in value) {
          if (value.command_delay) draft.command_delay = value.command_delay;
          else delete draft.command_delay;
        }
      });
    }
    body.append(form);
    if (kind === "block") {
      const palette = el("fieldset", undefined, "palette");
      palette.append(el("legend", this._t("color")));
      const selectedColor = blockColor(draft.color);
      const colors = COLORS.includes(selectedColor) ? COLORS : [...COLORS, selectedColor];
      const choices = colors.map((color, index) => {
        const choice = el("button", this._t("colors")[index] ?? color, "color-choice");
        choice.type = "button";
        choice.prepend(this._colorSwatch(color));
        choice.setAttribute("aria-pressed", String(color === selectedColor));
        choice.addEventListener("click", () => {
          draft.color = color;
          for (const option of choices) option.setAttribute("aria-pressed", String(option === choice));
        });
        return choice;
      });
      palette.append(...choices);
      body.append(palette);
      const actions = el("ha-selector");
      actions.hass = this.hass;
      actions.narrow = !!this._narrow;
      actions.selector = { action: { optionsInSidebar: false } };
      actions.label = this._t("actions");
      actions.value = draft.actions;
      const valueForms = [];
      const values = el("div");
      for (const entityId of new Set(row.entity_ids)) {
        const control = valueControl(entityId, this.hass, (key) => this._t(key));
        if (!control) continue;
        const current = (action) => readSimpleValue(action, entityId, control);
        const sync = () => {
          const value = draft.actions.map(current).findLast((item) => item !== undefined);
          valueForm.data = { value };
        };
        const name = this.hass.states[entityId].attributes.friendly_name || entityId;
        const valueForm = this._form([{ name: "value", label: name + " · " + control.label, selector: control.selector }], {}, ({ value }) => {
          const option = control.options?.find((item) => item.value === value);
          const limits = control.selector.number;
          const validNumber = limits && Number.isFinite(value) && value >= limits.min && value <= limits.max;
          if (!option && !validNumber) {
            sync();
            return;
          }
          const action = {
            action: control.service || control.domain + ".turn_" + value,
            target: { entity_id: [entityId] },
          };
          if (control.field) action.data = { [control.field]: value };
          const prior = draft.actions.findLastIndex((item) => current(item) !== undefined);
          if (prior < 0) draft.actions.push(action);
          else draft.actions[prior] = action;
          targetsInitialized = true;
          actions.value = clone(draft.actions);
          if (!draft.label.trim()) {
            const display = option?.label ?? [value, control.unit].filter((item) => item != null).join(" ");
            draft.label = display;
            form.data = { label: draft.label, start: draft.start, end: draft.end, mode: draft.mode, command_delay: draft.command_delay ?? 0 };
          }
          sync();
        });
        sync();
        valueForms.push(sync);
        values.append(valueForm);
      }
      if (valueForms.length) body.append(el("h3", this._t("entityValues")), values);
      let targetsInitialized = !!existing || draft.actions.length > 0;
      actions.addEventListener("value-changed", (event) => {
        event.stopPropagation();
        draft.actions = clone(Array.isArray(event.detail.value) ? event.detail.value : [event.detail.value]);
        if (!targetsInitialized && draft.actions.length === 1) {
          const action = draft.actions[0];
          if (action.action || action.service) {
            targetsInitialized = true;
            const hasTarget = Object.values(action.target || {}).some((value) => Array.isArray(value) ? value.length > 0 : !!value);
            if (row.entity_ids.length && !hasTarget && !action.data?.entity_id) action.target = { entity_id: [...row.entity_ids] };
          }
        }
        // HA action selectors are controlled elements: feed every edit back,
        // including edits to existing sequences and rows without default targets.
        actions.value = clone(draft.actions);
        for (const sync of valueForms) sync();
      });
      body.append(el("p", this._t("stateHelp")), el("p", this._t("actionHelp")), actions);
    }
    body.append(dialogError);
    const footer = el("div", undefined, "footer");
    footer.slot = "footer";
    const close = () => { dialog.open = false; dialog.remove(); this._dialog = undefined; };
    if (existing) footer.append(this._button(this._t("remove"), async () => {
      if (!await this._confirm(this._t("confirm"))) return;
      const topic = this._document.topics.find((item) => item.id === this._topic);
      if (kind === "topic") {
        this._document.topics = this._document.topics.filter((item) => item.id !== draft.id);
        this._syncSelection();
      } else if (kind === "profile") {
        topic.profiles = topic.profiles.filter((item) => item.id !== draft.id);
        if (topic.active_profile === draft.id) topic.active_profile = null;
        this._syncSelection();
      } else if (kind === "row") {
        topic.entities = topic.entities.filter((item) => item.id !== draft.id);
        for (const item of topic.profiles) for (const key of Object.keys(item.schedules)) {
          item.schedules[key] = item.schedules[key].filter((entry) => entry.id !== draft.id);
        }
      } else row.blocks.splice(row.blocks.findIndex((block) => block.id === draft.id), 1);
      close(); this._changed();
    }, true));
    footer.append(this._button(this._t("cancel"), close, true), this._button(this._t("applyChanges"), async () => {
      dialogError.textContent = "";
      if (!(draft.name || draft.label || "").trim()) { showError(this._t("blankName")); return; }
      const topic = this._document.topics.find((item) => item.id === this._topic);
      if (kind === "block") {
        if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(draft.start) || !/^(([01]\d|2[0-3]):[0-5]\d|24:00)$/.test(draft.end) || draft.start === draft.end) {
          showError(this._t("invalidTime")); return;
        }
        if (!draft.actions.length) { showError(this._t("chooseAction")); return; }
        const key = scheduleKey ?? (profile.schedule_mode === "daily" ? "all" : this._day);
        const checked = clone(draft);
        const schedules = Object.fromEntries(Object.entries(profile.schedules).map(([day, rows]) => [
          day, rows.filter((item) => item.id === row.id),
        ]));
        schedules[key] = [{
          id: row.id,
          blocks: [...row.blocks.filter((block) => block.id !== checked.id), checked],
        }];
        const entity = { id: row.id, name: row.name, entity_ids: row.entity_ids };
        if (!await checkProfile(topic, { ...profile, schedules }, [entity])) return;
        if (JSON.stringify(checked) !== JSON.stringify(draft)) {
          showError(this._t("draftChanged"));
          return;
        }
      }
      if (kind === "row" && existing) {
        const rows = topic.profiles.flatMap((item) => Object.values(item.schedules).flat().filter((entry) => entry.id === existing.id));
        if (existing.entity_ids.length && !draft.entity_ids.length && rows.some((entry) => entry.blocks.length)) {
          showError(this._t("clearRowTargets")); return;
        }
        const previous = existing.entity_ids;
        const matches = (value) => {
          const ids = Array.isArray(value) ? value : [value];
          return previous.length > 0 && ids.length === previous.length &&
            [...ids].sort().every((id, index) => id === [...previous].sort()[index]);
        };
        if (draft.entity_ids.length) for (const entry of rows) for (const block of entry.blocks) for (const action of block.actions) {
          if (!action.action && !action.service) continue;
          const target = action.target || {};
          if (Object.entries(target).some(([key, value]) => key !== "entity_id" && (Array.isArray(value) ? value.length : value))) continue;
          const fields = [target, action.data].filter((value) => value && Object.hasOwn(value, "entity_id"));
          if (!fields.length || !fields.every((value) => matches(value.entity_id))) continue;
          for (const value of fields) value.entity_id = draft.entity_ids.length === 1 && !Array.isArray(value.entity_id) ? draft.entity_ids[0] : [...draft.entity_ids];
        }
      }
      if (kind === "profile" && existing && draft.schedule_mode !== existing.schedule_mode) {
        const toDaily = draft.schedule_mode === "daily";
        if (toDaily && (typeof sourceDay !== "string" || !/^[0-6]$/.test(sourceDay))) {
          showError(this._t("chooseSourceDay"));
          return;
        }
        const source = existing.schedules[toDaily ? sourceDay : "all"] || [];
        let message = toDaily ? this._t("copyFromDay")(this._t("days")[Number(sourceDay)]) : this._t("copyToWeek");
        if (toDaily && !source.some((row) => row.blocks.length)) message += " " + this._t("emptySource");
        const selectedDay = sourceDay;
        const checked = {
          ...draft,
          schedules: toDaily ? { all: clone(source) }
            : Object.fromEntries(this._t("days").map((_, day) => [String(day), clone(source)])),
        };
        if (!await this._confirm(message, this._t("convert")) || this._dialog !== dialog) return;
        if (!await checkProfile(topic, checked)) return;
        if (draft.schedule_mode !== checked.schedule_mode || draft.name !== checked.name || sourceDay !== selectedDay) {
          showError(this._t("draftChanged"));
          return;
        }
        draft.schedules = checked.schedules;
      } else if (kind === "profile" && !existing && draft.schedule_mode === "weekly") {
        draft.schedules = Object.fromEntries(Array.from({ length: 7 }, (_, day) => [String(day), []]));
      }
      const items = kind === "topic" ? this._document.topics : kind === "profile" ? topic.profiles : kind === "row" ? topic.entities : row.blocks;
      const index = items.findIndex((item) => item.id === draft.id);
      if (index < 0) items.push(draft); else items[index] = draft;
      if (kind === "topic") { this._topic = draft.id; if (!existing) this._selected = undefined; }
      if (kind === "profile") this._selected = draft.id;
      if (kind === "block") commitRow();
      close(); this._changed();
    }));
    dialog.append(body, footer);
    dialog.addEventListener("closed", () => { if (this._dialog === dialog) close(); });
    this._dialog = dialog;
    this.shadowRoot.append(dialog);
  }

  _colorSwatch(color) {
    const swatch = el("span", undefined, "color-swatch");
    swatch.style.backgroundColor = blockColor(color);
    swatch.setAttribute("aria-hidden", "true");
    return swatch;
  }

  _sectionTabs() {
    this._section ??= "entities";
    const native = customElements.get("ha-tab-group") && customElements.get("ha-tab-group-tab");
    const list = el(native ? "ha-tab-group" : "div", undefined, native ? "header-tabs" : "header-tabs fallback-tabs");
    list.setAttribute("aria-label", this._t("title"));
    if (!native) list.setAttribute("role", "tablist");

    const select = (section) => {
      if (section === this._section || !SECTIONS.some(([id]) => id === section)) return;
      this._section = section;
      this._render();
      this.shadowRoot.getElementById(`section-tab-${section}`)?.focus({ preventScroll: true });
    };
    for (const [section, label] of SECTIONS) {
      const tab = el(native ? "ha-tab-group-tab" : "button", this._t(label));
      const active = section === this._section;
      tab.id = `section-tab-${section}`;
      tab.setAttribute("aria-controls", "scheduler-section");
      if (native) {
        tab.slot = "nav";
        tab.setAttribute("panel", section);
        tab.toggleAttribute("active", active);
      } else {
        tab.type = "button";
        tab.tabIndex = active ? 0 : -1;
        tab.setAttribute("role", "tab");
        tab.setAttribute("aria-selected", String(active));
        tab.addEventListener("click", () => select(section));
      }
      list.append(tab);
    }
    if (native) {
      list.addEventListener("wa-tab-show", (event) => {
        if (list.isConnected) select(event.detail?.name);
      });
    } else {
      list.addEventListener("keydown", (event) => {
        if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
        const index = SECTIONS.findIndex(([id]) => id === this._section);
        const direction = getComputedStyle(list).direction === "rtl" ? -1 : 1;
        const next = {
          ArrowLeft: (index - direction + SECTIONS.length) % SECTIONS.length,
          ArrowRight: (index + direction + SECTIONS.length) % SECTIONS.length,
          Home: 0,
          End: SECTIONS.length - 1,
        }[event.key];
        if (!Number.isInteger(next)) return;
        event.preventDefault();
        select(SECTIONS[next][0]);
      });
    }
    return list;
  }

  _render() {
    // Never detach a live native dialog: disconnecting it can reset its editor.
    if (this._dialog) return;
    this.shadowRoot.replaceChildren();
    const style = el("style");
    style.textContent = `
      :host{display:block;height:100%;overflow:auto;background:var(--primary-background-color);color:var(--primary-text-color);font-family:var(--ha-font-family-body,Roboto,sans-serif)}
      *{box-sizing:border-box} main{padding:24px;max-width:1600px;margin:auto} h2{font-size:20px}
      .app-header{position:sticky;top:0;z-index:5;color:var(--app-header-text-color,#fff);background:var(--app-header-background-color,var(--primary-color,#1976d2));border-bottom:var(--app-header-border-bottom,1px solid var(--divider-color));padding:var(--safe-area-inset-top,0px) var(--safe-area-inset-right,0px) 0 var(--safe-area-inset-left,0px)}
      .header-title{display:flex;align-items:center;gap:12px;min-height:var(--header-height,56px);padding:0 16px}
      .header-title h1{font-size:var(--ha-font-size-xl,20px);font-weight:400;margin:0}
      .header-tabs{display:block;--ha-tab-active-text-color:currentColor;--ha-tab-indicator-color:currentColor;--ha-tab-track-color:transparent}
      .header-tabs ha-tab-group-tab::part(base){padding:0.85em 1.5em}
      .fallback-tabs{display:flex;overflow-x:auto}
      .fallback-tabs button{flex:0 0 auto;min-height:44px;padding:0.85em 1.5em;border:0;border-bottom:2px solid transparent;background:none;color:inherit;font:inherit;white-space:nowrap;cursor:pointer;opacity:.8}
      .fallback-tabs button[aria-selected="true"]{border-bottom-color:currentColor;opacity:1}
      .fallback-tabs button:focus-visible{outline:2px solid currentColor;outline-offset:-3px}
      .toolbar,.status,.footer{display:flex;align-items:center;gap:12px;flex-wrap:wrap}.toolbar{margin:16px 0}.status{padding:16px;border-radius:var(--ha-card-border-radius,12px);background:var(--card-background-color)}
      .error{color:var(--error-color);white-space:pre-wrap}.notice{padding:16px;background:var(--card-background-color);border:1px solid var(--divider-color);border-radius:12px}
      .profiles{display:flex;gap:8px;flex-wrap:wrap}.selected{outline:2px solid var(--primary-color);border-radius:var(--ha-card-border-radius,12px)}
      .scroll{container-type:inline-size;overflow-x:auto;padding:4px}.grid{min-width:850px}.row{display:grid;grid-template-columns:200px minmax(0,1fr);gap:12px;margin-bottom:12px}.row-label{display:flex;flex-direction:column;align-items:flex-start;gap:4px;overflow-wrap:anywhere}
      .track{position:relative;height:64px;background:repeating-linear-gradient(to right,var(--divider-color) 0,var(--divider-color) 1px,transparent 1px,transparent calc(100% / 48));border:1px solid var(--divider-color);border-radius:8px}
      .ticks{display:flex;justify-content:space-between;font-size:12px;color:var(--secondary-text-color)}.ticks span:last-child{transform:translateX(-2px)}
      .palette{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 16px;padding:8px;border:1px solid var(--divider-color);border-radius:8px;min-inline-size:0}
      .color-choice{display:inline-flex;align-items:center;gap:6px;min-height:40px;padding:6px 10px;border:1px solid var(--divider-color);border-radius:6px;background:var(--card-background-color);color:var(--primary-text-color);font:inherit;cursor:pointer}
      .color-choice[aria-pressed="true"]{outline:2px solid var(--primary-color);outline-offset:-2px;font-weight:bold}
      .color-swatch{display:inline-block;vertical-align:middle;width:1em;height:1em;border:1px solid var(--divider-color);border-radius:3px}
      .block-list .color-swatch{margin-inline-end:6px}
      .block-list{display:flex;flex-wrap:wrap;gap:4px;margin-top:4px}.block-list ha-button{max-width:100%;overflow-wrap:anywhere}
      @container (max-width:600px){
        .grid{min-width:0}
        .row{grid-template-columns:minmax(0,1fr);gap:4px;padding:0 0 12px;border-bottom:1px solid var(--divider-color)}
        .row.axis,.row .track{display:none}
        .block-list{flex-direction:column}
        .block-list ha-button{--ha-button-label-overflow:visible}
        .block-list ha-button::part(base){justify-content:flex-start;min-height:44px;height:auto;padding-block:8px;text-align:start}
        .block-list ha-button::part(label){white-space:normal;overflow-wrap:anywhere}
      }
      .block{position:absolute;top:4px;bottom:4px;min-width:8px;border:1px solid #fff;border-radius:6px;color:#fff;font:inherit;font-size:12px;overflow:hidden;text-align:start;padding:3px 5px;cursor:pointer;text-shadow:0 1px 2px #000}
      .block:focus-visible{outline:3px solid var(--primary-text-color);z-index:2}.block span{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      small{color:var(--secondary-text-color)} .editor-body{padding:16px;min-width:min(70vw,700px)} .footer{padding:12px;justify-content:flex-end}ha-form{display:block;margin-bottom:16px}
      a{color:var(--primary-color)}@media(max-width:600px){main{padding:12px}.editor-body{min-width:0}}
    `;
    this.shadowRoot.append(style);
    const main = el("main");
    const topic = this._loaded ? this._document.topics.find((item) => item.id === this._topic) : undefined;
    const header = el("header", undefined, "app-header");
    const title = el("div", undefined, "header-title");
    const menu = el("ha-menu-button");
    menu.hass = this.hass;
    menu.narrow = !!this._narrow;
    title.append(menu, el("h1", this._t("title")));
    header.append(title);
    if (topic) header.append(this._sectionTabs());
    this.shadowRoot.append(header);
    if (this._error) { const error = el("p", this._error, "error"); error.setAttribute("role", "alert"); main.append(error); }
    if (!this._loaded) { main.append(this._button(this._t("reload"), () => this._load())); this.shadowRoot.append(main); return; }
    if (!this._editors) {
      const notice = el("div", undefined, "notice");
      const link = el("a", this._t("dashboard")); link.href = "/lovelace/0";
      notice.append(el("p", this._t("bootstrap")), link, this._button(this._t("retry"), async () => {
        try { if (!await this._nativeEditors()) this._error = this._t("unavailable"); } catch (err) { this._error = err.message; }
        this._render();
      }));
      main.append(notice);
    }
    const status = el("div", undefined, "status");
    const savedTopic = this._status.document.topics.find((item) => item.id === topic?.id);
    const active = savedTopic?.profiles.find((item) => item.id === savedTopic.active_profile);
    const enabled = this._status.document.enabled;
    const due = this._status.next_change ? new Date(this._status.next_change).toLocaleString(this.hass.language, { timeZone: this.hass.config.time_zone }) : "—";
    status.append(el("strong", this._t(enabled ? "enabled" : "disabled")),
      el("span", `${this._t("runtimeNext")}: ${due}`),
      this._button(this._t(enabled ? "disable" : "enable"), () => this._mutate({ type: "profile_scheduler/set_enabled", enabled: !enabled })));
    if (topic) status.append(el("span", `${savedTopic?.name ?? topic.name} · ${this._t("active")}: ${active?.name ?? this._t("noProfile")}`));
    main.append(status);
    if (this._status.last_error) main.append(el("p", this._status.last_error, "error"));
    const toolbar = el("div", undefined, "toolbar");
    const savePlan = this._button(this._t("savePlan"), () => this._save());
    savePlan.disabled ||= !this._dirty;
    toolbar.append(savePlan, this._button(this._t("reload"), async () => {
      if (this._dirty && !await this._confirm(this._t("discard"), this._t("discardChanges"))) return;
      await this._load();
    }, true), el("span", this._t(this._dirty ? "unsaved" : "saved")));
    main.append(toolbar);
    if (this._dirty && enabled) main.append(el("p", this._t("saveEffect")));
    const topicTabs = el("div", undefined, "profiles");
    for (const item of this._document.topics) {
      const tab = this._button(item.name, () => {
        if (this._topic === item.id) return;
        this._topic = item.id;
        this._selected = this._defaultProfile(item);
        this._render();
      }, true);
      tab.setAttribute("aria-pressed", String(item.id === this._topic));
      if (item.id === this._topic) tab.className = "selected";
      topicTabs.append(tab);
    }
    topicTabs.append(this._button(this._t("addTopic"), () => this._editor("topic"), true));
    main.append(el("h2", this._t("topics")), topicTabs);
    const section = el("section");
    if (topic) {
      section.id = "scheduler-section";
      section.setAttribute("role", "tabpanel");
      section.setAttribute("aria-labelledby", `section-tab-${this._section}`);
      main.append(section);
      const topicControls = el("div", undefined, "toolbar");
      topicControls.append(this._button(this._t("editTopic"), () => this._editor("topic", undefined, undefined, topic), true));
      if (this._section === "entities") topicControls.append(this._button(this._t("addRow"), () => this._editor("row"), true));
      section.append(topicControls);
      if (this._section === "entities") for (const entity of topic.entities) {
        const item = el("div", undefined, "toolbar");
        item.append(el("strong", entity.name), el("small", entity.entity_ids.map((id) => this.hass.states[id]?.attributes.friendly_name || id).join(", ") || this._t("group")),
          this._button(this._t("editRow"), () => this._editor("row", undefined, entity, entity), true));
        section.append(item);
      }
      if (this._section === "profiles" && this._editors) section.append(this._form([{ name: "active", label: this._t("active"), selector: { select: { options: [
        { value: "__none__", label: this._t("noProfile") }, ...topic.profiles.map((item) => ({ value: item.id, label: item.name })),
      ] } } }], { active: topic.active_profile || "__none__" }, (value) => {
        void this._mutate({ type: "profile_scheduler/set_profile", topic_id: topic.id, profile_id: value.active === "__none__" ? null : value.active });
      }));
      if (this._section !== "entities") {
        const tabs = el("div", undefined, "profiles");
        for (const item of topic.profiles) {
          const tab = this._button(item.name, () => { this._selected = item.id; this._render(); }, true);
          tab.setAttribute("aria-pressed", String(this._selected === item.id));
          if (this._selected === item.id) tab.className = "selected";
          tabs.append(tab);
        }
        if (this._section === "profiles") tabs.append(this._button(this._t("addProfile"), () => this._editor("profile"), true));
        section.append(el("h2", this._t("profiles")), tabs);
      }
    }
    const profile = topic?.profiles.find((item) => item.id === this._selected);
    if (profile && this._section !== "entities") {
      section.append(el("h3", `${this._t("editingProfile")}: ${profile.name}`));
    }
    if (profile && this._section === "profiles") {
      const controls = el("div", undefined, "toolbar");
      controls.append(this._button(this._t("editProfile"), () => this._editor("profile", profile, undefined, profile), true));
      section.append(controls);
    }
    if (profile && this._section === "plan") {
      if (profile.schedule_mode === "weekly" && this._editors) section.append(this._form([
        { name: "day", label: this._t("day"), selector: { select: { options: this._t("days").map((label, i) => ({ label, value: String(i) })) } } },
      ], { day: this._day }, (value) => { this._day = value.day; this._render(); }));
      if (!topic.entities.length) section.append(el("p", this._t("noRows")));
      const daily = profile.schedule_mode === "daily";
      const key = daily ? "all" : this._day;
      const schedule = profile.schedules[key] || [];
      const previousKey = daily ? "all" : String((Number(key) + 6) % 7);
      const previousSchedule = profile.schedules[previousKey] || [];
      const scroll = el("div", undefined, "scroll");
      const grid = el("div", undefined, "grid");
      const axis = el("div", undefined, "row axis");
      const ticks = el("div", undefined, "ticks");
      for (let hour = 0; hour <= 24; hour += 3) ticks.append(el("span", `${String(hour).padStart(2, "0")}:00`));
      axis.append(el("div"), ticks); grid.append(axis);
      for (const entity of topic.entities) {
        const entry = schedule.find((item) => item.id === entity.id);
        // A missing row is created only when a block is actually saved.
        const row = { ...entity, blocks: entry?.blocks || [] };
        const commitRow = () => { if (!entry && row.blocks.length) { (profile.schedules[key] ||= []).push({ id: entity.id, blocks: row.blocks }); } };
        const editBlock = (block, minute) => this._editor("block", profile, row, block, minute, commitRow, key);
        const previousEntry = previousSchedule.find((item) => item.id === entity.id);
        const previousRow = daily ? row : { ...entity, blocks: previousEntry?.blocks || [] };
        const editCarry = daily ? editBlock
          : (block) => this._editor("block", profile, previousRow, block, undefined, undefined, previousKey);
        const carryFrom = daily ? "" : this._t("carryFrom")[previousKey];
        const pieces = [];
        for (const block of previousRow.blocks) {
          const end = minutes(block.end);
          if (end > 0 && end < minutes(block.start)) {
            pieces.push({ block, left: 0, right: end, origin: carryFrom,
              open: () => editCarry(block) });
          }
        }
        for (const block of row.blocks) {
          const left = minutes(block.start), end = minutes(block.end);
          pieces.push({ block, left, right: end < left ? 1440 : end, open: () => editBlock(block) });
        }
        pieces.sort((a, b) => a.left - b.left);
        const line = el("div", undefined, "row");
        const label = el("div", undefined, "row-label");
        label.append(el("strong", row.name), el("small", row.entity_ids.map((id) => this.hass.states[id]?.attributes.friendly_name || id).join(", ") || this._t("group")),
          this._button(this._t("addBlock"), () => editBlock(), true));
        const track = el("div", undefined, "track");
        track.setAttribute("aria-label", `${row.name}: ${this._t("timeAxis")}`);
        track.addEventListener("click", (event) => {
          if (event.target !== track) return;
          const rect = track.getBoundingClientRect();
          const minute = Math.max(0, Math.min(1410, Math.floor((event.clientX - rect.left) / rect.width * 48) * 30));
          void editBlock(undefined, minute);
        });
        const timeline = el("div");
        const blockList = el("div", undefined, "block-list");
        const addListButton = (block, range, label, open) => {
          const button = this._button(`${range} · ${label} · ${this._t(block.mode)}`, open, true);
          button.prepend(this._colorSwatch(block.color));
          blockList.append(button);
        };
        for (const { block, left, right, origin, open } of pieces) {
          const range = `${clock(left)}–${clock(right)}`;
          const label = origin ? `${block.label} (${origin})` : block.label;
          const button = el("button", undefined, "block");
          button.type = "button";
          button.style.left = `${left / 14.4}%`; button.style.width = `${(right - left) / 14.4}%`;
          button.style.backgroundColor = blockColor(block.color);
          button.title = `${label}: ${range} · ${this._t(block.mode)}`;
          button.setAttribute("aria-label", button.title);
          button.append(el("span", origin ? `${origin} · ${block.label}` : label),
            el("span", `${range} ${block.mode === "once" ? "▶" : "↻"}`));
          button.addEventListener("click", () => { void open(); });
          track.append(button);
          if (!daily) addListButton(block, range, label, open);
        }
        if (daily) for (const block of [...row.blocks].sort((a, b) => minutes(a.start) - minutes(b.start))) {
          addListButton(block, `${block.start}–${block.end}`, block.label, () => editBlock(block));
        }
        timeline.append(track, blockList);
        line.append(label, timeline); grid.append(line);
      }
      scroll.append(grid); section.append(scroll);
    } else if (topic && !profile && this._section === "plan") section.append(el("p", this._t("empty")));
    this.shadowRoot.append(main);
  }
}

if (!customElements.get("profile-scheduler-panel")) customElements.define("profile-scheduler-panel", ProfileSchedulerPanel);
