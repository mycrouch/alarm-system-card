/* Alarm System Card v1.0.0 — https://github.com/mycrouch/alarm-system-card */
const ASC_VERSION = "1.0.0";
const ASC_ICON = {
  msg: "M12 3C6.5 3 2 6.58 2 11a7.2 7.2 0 0 0 2.24 5c0 .6-.42 2.17-2.24 4 2.31-.1 4.08-1.23 4.93-2.15A11.3 11.3 0 0 0 12 19c5.5 0 10-3.58 10-8s-4.5-8-10-8",
  siren: "M6 6.9 3.87 4.78l1.41-1.41L7.4 5.5zM13 1v3h-2V1zm7.13 3.78L18 6.9l-1.4-1.4 2.12-2.13zM4.5 10.5v2h-3v-2zm15 0h3v2h-3zM6 20h12a2 2 0 0 1 2 2H4a2 2 0 0 1 2-2m6-15a6 6 0 0 1 6 6v8H6v-8a6 6 0 0 1 6-6",
  off: "M20.84 22.73 18.11 20H3v-1l2-2v-6c0-1.14.25-2.21.71-3.17L1.11 3.27 2.39 2 22.11 21.72zM19 15.8V11c0-3.08-1.64-5.64-4.5-6.32V4a1.5 1.5 0 0 0-3 0v.68c-.61.14-1.19.36-1.72.65zM12 23a2 2 0 0 0 2-2h-4a2 2 0 0 0 2 2",
  reboot: "M12 4c2.1 0 4.1.8 5.6 2.3 3.1 3.1 3.1 8.2 0 11.3a7.78 7.78 0 0 1-6.7 2.3l.5-2a5.9 5.9 0 0 0 4.8-1.7c2.3-2.3 2.3-6.1 0-8.5A6.03 6.03 0 0 0 12 6v4.6l-5-5 5-5zM6.3 17.6C3.7 15 3.3 11 5.1 7.9l1.5 1.5c-1.1 2.2-.7 5 1.2 6.8.5.5 1.1.9 1.8 1.2l-.6 2c-1-.4-1.9-1-2.7-1.8",
};
const ASC_ALARM_LABEL = { disarmed: "Disarmed", armed_home: "Armed home", armed_away: "Armed away", armed_night: "Armed night",
  armed_vacation: "Armed vacation", armed_custom_bypass: "Armed custom", arming: "Arming", pending: "Entry delay", triggered: "Triggered" };

class AlarmSystemCard extends HTMLElement {
  static getConfigElement() { return document.createElement("alarm-system-card-editor"); }
  static getStubConfig() { return { title: "Alarm system", base: { name: "Home Base" }, keypads: [] }; }
  setConfig(config) {
    if (!config.base) throw new Error("base is required");
    this._config = { hold_ms: 2000, ...config };
    this._built = false;
    this._lastKey = null;
    if (this._hass) this.hass = this._hass;
  }
  getCardSize() { return 7; }
  getGridOptions() { return { columns: 12, rows: "auto", min_columns: 6 }; }

  _st(id) { return id && this._hass ? this._hass.states[id] : undefined; }
  _num(id) { const s = this._st(id); if (!s) return null; const v = parseFloat(s.state); return isNaN(v) ? null : v; }
  _on(id) { const s = this._st(id); return !!s && s.state === "on"; }
  _ids() {
    const b = this._config.base;
    const ids = [this._config.alarm, b.connected, b.siren, b.arm_delay, b.entry_delay, b.siren_volume, b.prompt_volume];
    (this._config.keypads || []).forEach(k => ids.push(k.battery_low, k.debug, k.connected));
    return ids.filter(Boolean);
  }

  set hass(hass) {
    this._hass = hass;
    if (!this._config) return;
    if (!this._built) { this._build(); this._built = true; }
    const key = JSON.stringify(this._ids().map(id => { const s = this._st(id); return s ? [s.state, s.attributes.properties && s.attributes.properties.wifiRssi] : null; }));
    if (key !== this._lastKey) { this._lastKey = key; this._render(); }
  }
  _call(domain, service, data) { this._hass.callService(domain, service, data); }
  _more(id) {
    if (!id) return;
    const ev = new Event("hass-more-info", { bubbles: true, composed: true });
    ev.detail = { entityId: id };
    this.dispatchEvent(ev);
  }
  _ic(k) { return `<svg viewBox="0 0 24 24"><path fill="currentColor" d="${ASC_ICON[k]}"/></svg>`; }

  _build() {
    const root = this.shadowRoot || this.attachShadow({ mode: "open" });
    const c = this._config, b = c.base;
    root.innerHTML = `<style>
      :host{display:block}
      ha-card{display:block;container-type:inline-size;padding:14px 16px 16px;color:var(--primary-text-color,#212121)}
      button{all:unset;box-sizing:border-box;cursor:pointer;-webkit-tap-highlight-color:transparent;user-select:none;-webkit-user-select:none}
      .head{display:flex;justify-content:space-between;align-items:center;gap:8px}
      .t{font-size:16px}
      .pill{font-size:11px;padding:3px 9px;border-radius:999px;white-space:nowrap}
      .pill.ok{background:rgba(46,157,91,.12);color:#1f7a45}.pill.warn{background:rgba(240,164,0,.15);color:#8a5a00}.pill.bad{background:rgba(229,83,61,.12);color:#b8392a}
      .devs{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:8px;margin-top:12px}
      .dev{background:rgba(127,127,127,.06);border-radius:14px;padding:10px 12px;display:grid;grid-template-columns:52px minmax(0,1fr);gap:10px;align-items:center;transition:background .3s}
      .dev.alarm{background:rgba(229,83,61,.1)}
      .art{width:52px;height:52px;display:block}
      .nm{font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      .stt{font-size:12.5px;margin-top:3px;font-weight:500}
      .sub{font-size:12px;color:var(--secondary-text-color,#727272);margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      .ok{color:#2e9d5b}.warn{color:#c98500}.bad{color:#d0392b}
      .bars{display:inline-flex;gap:2px;align-items:flex-end;height:10px;margin-left:4px;vertical-align:-1px}
      .bars i{width:3px;background:#2e9d5b;border-radius:1px}.bars i.o{background:rgba(127,127,127,.3)}
      .lbl{font-size:12px;color:var(--secondary-text-color,#727272);margin:14px 2px 6px;display:flex;justify-content:space-between}
      .delays{display:grid;grid-template-columns:1fr 1fr;gap:8px}
      .step{background:rgba(127,127,127,.06);border-radius:14px;padding:9px 10px 9px 12px;display:flex;align-items:center;justify-content:space-between;gap:6px;min-width:0}
      .step .k{font-size:12px;color:var(--secondary-text-color,#727272)}.step .v{font-size:18px;margin-top:1px}.step .v small{font-size:11.5px;color:var(--secondary-text-color,#727272);margin-left:2px}
      .pm{display:flex;gap:6px}
      .pm button{width:30px;height:30px;border-radius:50%;background:var(--card-background-color,#fff);box-shadow:0 1px 3px rgba(0,0,0,.15);display:flex;align-items:center;justify-content:center;font-size:17px;color:var(--secondary-text-color,#555)}
      .pm button:active{transform:scale(.92)}
      .sl{display:grid;grid-template-columns:96px minmax(0,1fr) 46px;align-items:center;gap:10px;padding:6px 2px}
      .sl .k{font-size:13px;display:flex;align-items:center;gap:6px}
      .sl svg{width:18px;height:18px;color:var(--secondary-text-color,#727272)}
      .sl .v{font-size:12.5px;color:var(--secondary-text-color,#555);text-align:right}
      input[type=range]{width:100%;-webkit-appearance:none;appearance:none;height:6px;border-radius:3px;background:linear-gradient(to right,#3d7fd9 var(--p,0%),rgba(127,127,127,.18) var(--p,0%));outline:none;margin:0}
      input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;width:18px;height:18px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.3);cursor:pointer}
      input[type=range]::-moz-range-thumb{width:18px;height:18px;border:0;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.3)}
      .acts{display:grid;grid-template-columns:repeat(auto-fit,minmax(90px,1fr));gap:8px;margin-top:14px}
      .act{border-radius:14px;padding:10px 6px;display:flex;flex-direction:column;align-items:center;gap:6px;background:rgba(127,127,127,.06);font-size:12px;text-align:center;touch-action:none}
      .act .r{width:40px;height:40px;border-radius:50%;display:flex;align-items:center;justify-content:center;position:relative}
      .act .r svg.i{width:20px;height:20px}
      .act .h{font-size:10.5px;color:var(--secondary-text-color,#999)}
      .act.red .r{background:rgba(229,83,61,.12);color:#d0392b}
      .act.amber .r{background:rgba(240,164,0,.15);color:#b07400}
      .act.grey .r{background:rgba(127,127,127,.12);color:var(--secondary-text-color,#555)}
      .act.done .r{background:rgba(46,157,91,.15);color:#2e9d5b}
      svg.ring{position:absolute;inset:-3px;width:46px;height:46px;pointer-events:none}
      svg.ring circle{transition:stroke-dashoffset 0s}
      .act.holding svg.ring circle{transition:stroke-dashoffset var(--hold,2000ms) linear;stroke-dashoffset:0!important}
      [hidden]{display:none!important}
      @container (max-width:400px){.sl{grid-template-columns:84px minmax(0,1fr) 40px}}
    </style>
    <ha-card>
      <div class="head"><span class="t" id="title"></span><span class="pill ok" id="pill"></span></div>
      <div class="devs" id="devs"></div>
      <div id="dsec"><div class="lbl"><span>Delays</span><span>0 = instant</span></div><div class="delays" id="delays"></div></div>
      <div id="vsec"><div class="lbl"><span>Volume</span></div><div id="vols"></div></div>
      <div class="acts" id="acts"></div>
    </ha-card>`;
    this._root = root;
    const $ = (id) => root.getElementById(id);
    this._$ = $;
    $("title").textContent = c.title || "Alarm system";
    $("pill").addEventListener("click", () => this._more(c.alarm || b.connected));

    // devices
    const devs = $("devs");
    const baseArt = `<svg class="art" viewBox="0 0 52 52"><defs><linearGradient id="ascg" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#fdfdfd"/><stop offset="1" stop-color="#dfe2e6"/></linearGradient></defs><rect x="9" y="7" width="34" height="40" rx="9" fill="url(#ascg)" stroke="#c4c8ce"/><circle cx="26" cy="22" r="6.5" fill="#eef0f3" stroke="#c4c8ce"/><circle class="led" cx="26" cy="22" r="2.2" fill="#2e9d5b"/><rect x="17" y="36" width="18" height="2.4" rx="1.2" fill="#cfd3d8"/></svg>`;
    const padArt = `<svg class="art" viewBox="0 0 52 52"><rect x="12" y="5" width="28" height="42" rx="5" fill="#2b2f35"/><rect x="15" y="8" width="22" height="9" rx="2" fill="#3c434c"/><circle class="led" cx="26" cy="12.5" r="1.4" fill="#2e9d5b"/>${[0, 1, 2].map(r => [0, 1, 2].map(cc => `<circle cx="${19.5 + cc * 6.5}" cy="${23 + r * 6.5}" r="2.2" fill="#8f98a3"/>`).join("")).join("")}<rect x="17" y="41" width="18" height="2" rx="1" fill="#8f98a3"/></svg>`;
    const mkDev = (art, name, more) => {
      const d = document.createElement("button");
      d.className = "dev";
      d.innerHTML = `${art}<div style="min-width:0"><div class="nm"></div><div class="stt"></div><div class="sub"></div></div>`;
      d.querySelector(".nm").textContent = name;
      d.addEventListener("click", () => this._more(more));
      devs.appendChild(d);
      return d;
    };
    this._baseEl = mkDev(baseArt, b.name || "Home Base", b.connected || b.siren);
    this._padEls = (c.keypads || []).map(k => [k, mkDev(padArt, k.name || "Keypad", k.battery_low || k.debug)]);

    // delays
    const delays = $("delays");
    this._steps = [["Arm delay", b.arm_delay], ["Entry delay", b.entry_delay]].filter(x => x[1]).map(([k, id]) => {
      const el = document.createElement("div");
      el.className = "step";
      el.innerHTML = `<div><div class="k"></div><div class="v"><span></span><small>s</small></div></div><div class="pm"><button data-d="-1">−</button><button data-d="1">+</button></div>`;
      el.querySelector(".k").textContent = k;
      el.querySelectorAll("button").forEach(bt => bt.addEventListener("click", () => {
        const s = this._st(id); if (!s) return;
        const step = s.attributes.step || 1, min = s.attributes.min ?? 0, max = s.attributes.max ?? 100;
        const v = Math.min(max, Math.max(min, (parseFloat(s.state) || 0) + step * +bt.dataset.d));
        this._call("number", "set_value", { entity_id: id, value: v });
      }));
      delays.appendChild(el);
      return [id, el];
    });
    $("dsec").hidden = !this._steps.length;

    // volumes
    const vols = $("vols");
    this._sliders = [["Siren", "siren", b.siren_volume], ["Prompts", "msg", b.prompt_volume]].filter(x => x[2]).map(([k, icon, id]) => {
      const el = document.createElement("div");
      el.className = "sl";
      el.innerHTML = `<span class="k">${this._ic(icon)}<span></span></span><input type="range"><span class="v"></span>`;
      el.querySelector(".k span").textContent = k;
      const r = el.querySelector("input");
      r.addEventListener("input", () => { el._drag = true; this._paint(el, +r.value); });
      r.addEventListener("change", () => { el._drag = false; this._call("number", "set_value", { entity_id: id, value: +r.value }); });
      vols.appendChild(el);
      return [id, el];
    });
    $("vsec").hidden = !this._sliders.length;

    // actions
    const acts = $("acts");
    const hold = c.hold_ms;
    const list = [
      [b.trigger, "red", "siren", "Test siren", true],
      [b.reset, "amber", "off", "Silence", false],
      [b.reboot, "grey", "reboot", "Reboot hub", true],
    ].filter(x => x[0]);
    list.forEach(([id, cls, icon, label, needHold]) => {
      const el = document.createElement("button");
      el.className = `act ${cls}`;
      el.style.setProperty("--hold", `${hold}ms`);
      el.innerHTML = `<span class="r">${needHold ? `<svg class="ring" viewBox="0 0 46 46"><circle cx="23" cy="23" r="21" fill="none" stroke="${cls === "red" ? "#d0392b" : "#727272"}" stroke-width="3" stroke-dasharray="132" stroke-dashoffset="132" transform="rotate(-90 23 23)" stroke-linecap="round"/></svg>` : ""}<svg class="i" viewBox="0 0 24 24"><path fill="currentColor" d="${ASC_ICON[icon]}"/></svg></span><span></span><span class="h"></span>`;
      el.children[1].textContent = label;
      el.querySelector(".h").textContent = needHold ? `Hold ${(hold / 1000).toFixed(hold % 1000 ? 1 : 0)} s` : "Tap";
      const fire = () => {
        this._call("button", "press", { entity_id: id });
        el.classList.add("done");
        clearTimeout(el._dt);
        el._dt = setTimeout(() => el.classList.remove("done"), 1500);
      };
      if (!needHold) { el.addEventListener("click", fire); }
      else {
        let t = null;
        const cancel = () => { clearTimeout(t); t = null; el.classList.remove("holding"); };
        el.addEventListener("pointerdown", (e) => {
          e.preventDefault();
          el.classList.add("holding");
          t = setTimeout(() => { t = null; el.classList.remove("holding"); fire(); }, hold);
        });
        ["pointerup", "pointerleave", "pointercancel"].forEach(ev => el.addEventListener(ev, cancel));
        el.addEventListener("contextmenu", e => e.preventDefault());
      }
      acts.appendChild(el);
    });
    acts.hidden = !list.length;
  }

  _paint(el, v) {
    const r = el.querySelector("input");
    const max = +r.max || 100, min = +r.min || 0;
    r.style.setProperty("--p", `${((v - min) / (max - min || 1)) * 100}%`);
    el.querySelector(".v").textContent = `${Math.round(v)}/${max}`;
  }

  _render() {
    if (!this._root) return;
    const $ = this._$, c = this._config, b = c.base;
    const conn = b.connected ? this._on(b.connected) : true;
    const siren = this._on(b.siren);
    const alarm = this._st(c.alarm);

    // header
    const pill = $("pill");
    if (siren || (alarm && alarm.state === "triggered")) { pill.className = "pill bad"; pill.textContent = "Siren sounding"; }
    else if (!conn) { pill.className = "pill bad"; pill.textContent = "Hub offline"; }
    else {
      const lowPad = (c.keypads || []).some(k => this._on(k.battery_low));
      pill.className = `pill ${lowPad ? "warn" : "ok"}`;
      pill.textContent = ["Connected", alarm ? (ASC_ALARM_LABEL[alarm.state] || alarm.state) : null, lowPad ? "keypad battery low" : null].filter(Boolean).join(" · ");
    }

    // base
    const be = this._baseEl;
    be.classList.toggle("alarm", siren);
    const bs = be.querySelector(".stt");
    bs.className = `stt ${siren || !conn ? "bad" : "ok"}`;
    bs.textContent = siren ? "Siren on" : conn ? "Online · siren off" : "Offline";
    be.querySelector(".led").setAttribute("fill", siren || !conn ? "#d0392b" : "#2e9d5b");
    be.querySelector(".sub").textContent = `Hub · ${(c.keypads || []).length} keypad${(c.keypads || []).length === 1 ? "" : "s"} paired`;

    // keypads
    (this._padEls || []).forEach(([k, el]) => {
      const low = this._on(k.battery_low);
      const dbg = this._st(k.debug);
      const p = dbg && dbg.attributes.properties || {};
      const charging = p.batteryIsCharging;
      const stt = el.querySelector(".stt");
      stt.className = `stt ${low ? "warn" : "ok"}`;
      stt.textContent = low ? "Battery low" : charging ? "Charging" : "Battery OK";
      el.querySelector(".led").setAttribute("fill", low ? "#f0a400" : "#2e9d5b");
      const sub = el.querySelector(".sub");
      if (typeof p.wifiRssi === "number") {
        const n = Math.max(0, Math.min(4, p.wifiSignalLevel ?? (p.wifiRssi > -55 ? 4 : p.wifiRssi > -65 ? 3 : p.wifiRssi > -75 ? 2 : 1)));
        sub.innerHTML = `Wi-Fi ${String(p.wifiRssi).replace("-", "−")} dBm<span class="bars">${[4, 6, 8, 10].map((h, i) => `<i class="${i < n ? "" : "o"}" style="height:${h}px"></i>`).join("")}</span>`;
      } else sub.textContent = k.debug ? "No signal data" : "";
    });

    // delays
    (this._steps || []).forEach(([id, el]) => {
      const v = this._num(id);
      el.querySelector(".v span").textContent = v === null ? "—" : Math.round(v);
    });

    // volumes
    (this._sliders || []).forEach(([id, el]) => {
      const s = this._st(id), r = el.querySelector("input");
      if (!s) { r.disabled = true; return; }
      r.min = s.attributes.min ?? 0; r.max = s.attributes.max ?? 100; r.step = s.attributes.step || 1;
      r.disabled = s.state === "unavailable";
      if (!el._drag) { r.value = parseFloat(s.state) || 0; this._paint(el, +r.value); }
    });
  }
}

const ASC_LABELS = {
  title: "Title", alarm: "Alarm panel (for status)", hold_ms: "Hold time (ms)", name: "Name",
  connected: "Connected sensor", siren: "Siren / alarm sensor", trigger: "Trigger alarm button", reset: "Reset alarm button", reboot: "Reboot button",
  arm_delay: "Arm delay number", entry_delay: "Entry delay number", siren_volume: "Siren volume number", prompt_volume: "Prompt volume number",
  battery_low: "Battery low sensor", debug: "Debug sensor (Wi-Fi signal)",
};
const ASC_BASE_SCHEMA = [
  { name: "name", selector: { text: {} } },
  { name: "", type: "grid", schema: [
    { name: "connected", selector: { entity: { domain: "binary_sensor" } } }, { name: "siren", selector: { entity: { domain: "binary_sensor" } } },
    { name: "trigger", selector: { entity: { domain: "button" } } }, { name: "reset", selector: { entity: { domain: "button" } } },
    { name: "reboot", selector: { entity: { domain: "button" } } }, { name: "arm_delay", selector: { entity: { domain: "number" } } },
    { name: "entry_delay", selector: { entity: { domain: "number" } } }, { name: "siren_volume", selector: { entity: { domain: "number" } } },
    { name: "prompt_volume", selector: { entity: { domain: "number" } } }] },
];
const ASC_PAD_SCHEMA = [
  { name: "name", selector: { text: {} } },
  { name: "", type: "grid", schema: [{ name: "battery_low", selector: { entity: { domain: "binary_sensor" } } }, { name: "debug", selector: { entity: { domain: "binary_sensor" } } }] },
];

class AlarmSystemCardEditor extends HTMLElement {
  setConfig(config) {
    const norm = JSON.stringify({ ...config, type: undefined });
    if (norm === this._norm) return;
    this._norm = norm;
    this._config = { ...config };
    this._render();
  }
  set hass(hass) { this._hass = hass; (this._forms || []).forEach(f => (f.hass = hass)); }
  _emit() {
    const out = { ...this._config, type: this._config.type || "custom:alarm-system-card" };
    this._norm = JSON.stringify({ ...out, type: undefined });
    this.dispatchEvent(new CustomEvent("config-changed", { detail: { config: out }, bubbles: true, composed: true }));
  }
  _clean(o) { const n = { ...o }; Object.keys(n).forEach(k => { if (n[k] === "" || n[k] == null) delete n[k]; }); return n; }
  _form(schema, data, onChange) {
    const f = document.createElement("ha-form");
    f.computeLabel = (s) => ASC_LABELS[s.name] || s.name;
    f.schema = schema; f.data = data; f.hass = this._hass;
    f.addEventListener("value-changed", (e) => onChange(this._clean(e.detail.value)));
    this._forms.push(f);
    return f;
  }
  _box(title, body, ctl) {
    const box = document.createElement("details");
    box.style.cssText = "border:1px solid var(--divider-color);border-radius:12px;padding:8px 12px;margin-top:10px";
    const s = document.createElement("summary");
    s.style.cssText = "cursor:pointer;display:flex;justify-content:space-between;align-items:center";
    const t = document.createElement("span"); t.textContent = title; s.appendChild(t);
    if (ctl) s.appendChild(ctl);
    box.appendChild(s); box.appendChild(body);
    return box;
  }
  _render() {
    this.innerHTML = ""; this._forms = [];
    this.appendChild(this._form([{ name: "title", selector: { text: {} } }, { name: "", type: "grid", schema: [
      { name: "alarm", selector: { entity: { domain: "alarm_control_panel" } } }, { name: "hold_ms", selector: { number: { mode: "box", min: 500, max: 5000, step: 100 } } }] }],
      { hold_ms: 2000, ...this._config }, (v) => { this._config = { ...this._config, ...v }; if (this._config.hold_ms === 2000) delete this._config.hold_ms; this._emit(); }));
    this.appendChild(this._box("Hub", this._form(ASC_BASE_SCHEMA, this._config.base || {}, (v) => { this._config.base = v; this._emit(); })));
    (this._config.keypads || []).forEach((k, i) => {
      const ctl = document.createElement("mwc-button");
      ctl.textContent = "Remove";
      ctl.addEventListener("click", (e) => { e.preventDefault(); this._config.keypads = this._config.keypads.filter((_, j) => j !== i); this._emit(); this._render(); });
      this.appendChild(this._box(k.name || "Keypad", this._form(ASC_PAD_SCHEMA, k, (v) => { this._config.keypads = this._config.keypads.map((x, j) => (j === i ? v : x)); this._emit(); }), ctl));
    });
    const add = document.createElement("mwc-button");
    add.textContent = "Add keypad"; add.style.marginTop = "8px";
    add.addEventListener("click", () => { this._config.keypads = [...(this._config.keypads || []), {}]; this._emit(); this._render(); });
    this.appendChild(add);
  }
}

if (!customElements.get("alarm-system-card")) customElements.define("alarm-system-card", AlarmSystemCard);
if (!customElements.get("alarm-system-card-editor")) customElements.define("alarm-system-card-editor", AlarmSystemCardEditor);
window.customCards = window.customCards || [];
if (!window.customCards.find(c => c.type === "alarm-system-card")) {
  window.customCards.push({
    type: "alarm-system-card",
    name: "Alarm System Card",
    description: "Alarm hub and keypads: health, delays, volumes and hold-to-run siren test and reboot.",
    preview: true,
    documentationURL: "https://github.com/mycrouch/alarm-system-card",
  });
}
console.info(`%c ALARM-SYSTEM-CARD %c v${ASC_VERSION} `, "background:#2b2f35;color:#fff", "background:#d0392b;color:#fff");
