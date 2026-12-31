/* Seite "Rezepte": Rezepte sammeln, Produkte pruefen, Warenkorb fuellen. */

const OCR = "/auto_recipe_static/ocr";
const IMG = "https://storefront-prod.de.picnicinternational.com/static/images";

const STYLE = `
:host { --accent:var(--primary-color,#0b8f6a); --text:var(--primary-text-color,#1c1c1c); --soft:var(--secondary-text-color,#666);
  --card:var(--ha-card-background,var(--card-background-color,#fff)); --page:var(--primary-background-color,#f6f6f4);
  --line:var(--divider-color,#e3e3e0); --tint:color-mix(in srgb,var(--accent) 12%,var(--card)); --bad:var(--error-color,#c62828);
  display:block; min-height:100vh; background:var(--page); color:var(--text);
  font-family:var(--ha-font-family-body,var(--paper-font-body1_-_font-family,Roboto,system-ui,sans-serif)); font-size:15px; line-height:1.45; }
* { box-sizing:border-box; }
svg { width:20px; height:20px; fill:currentColor; flex:none; }
header { position:sticky; top:0; z-index:3; background:var(--page); border-bottom:1px solid var(--line); }
.top { display:flex; align-items:center; gap:4px; min-height:56px; max-width:1080px; margin:0 auto; padding:4px 16px 0 8px; }
h1 { flex:1; font-size:22px; font-weight:600; letter-spacing:-.01em; margin:0 8px; }
nav { display:flex; gap:4px; max-width:1080px; margin:0 auto; padding:0 12px; }
nav button { flex:0 1 auto; border:0; border-radius:0; background:none; color:var(--soft); font-weight:500; padding:10px 12px; border-bottom:3px solid transparent; gap:8px; }
nav button[aria-current=page] { color:var(--accent); border-bottom-color:var(--accent); }
main { max-width:1080px; margin:0 auto; padding:20px 16px 120px; }
main.slim { max-width:760px; }
.card { background:var(--card); border:1px solid var(--line); border-radius:16px; padding:16px; margin-bottom:16px; }
h2 { font-size:18px; font-weight:600; margin:0 0 12px; }
h3 { font-size:16px; font-weight:600; line-height:1.3; margin:0; overflow-wrap:anywhere; }
p { margin:0 0 12px; }
.muted { color:var(--soft); font-size:14px; }
.row { display:flex; align-items:center; gap:8px; flex-wrap:wrap; }
.grow { flex:1; min-width:0; }
button, .file { font:inherit; min-height:44px; padding:8px 16px; border-radius:12px; border:1px solid var(--line);
  background:transparent; color:var(--text); cursor:pointer; display:inline-flex; align-items:center; justify-content:center; gap:8px; }
button:hover:not(:disabled), .file:hover { background:var(--tint); }
button.main, button.main:hover:not(:disabled) { background:var(--accent); border-color:var(--accent); color:var(--text-primary-color,#fff); font-weight:600; }
button.link { border-color:transparent; color:var(--accent); padding:8px; }
button.icon { border-color:transparent; width:44px; padding:0; color:var(--soft); }
button:disabled { opacity:.5; cursor:default; }
button:focus-visible, .file:focus-within, input:focus-visible, textarea:focus-visible, summary:focus-visible, a:focus-visible {
  outline:2px solid var(--accent); outline-offset:2px; }
input[type=text], input[type=search], input[type=number], textarea { font:inherit; font-size:16px; width:100%; min-height:48px; padding:8px 14px;
  border-radius:12px; border:1px solid var(--line); background:var(--page); color:inherit; }
input[type=number] { width:76px; min-height:44px; text-align:center; }
input[type=checkbox] { width:22px; height:22px; margin:0; accent-color:var(--accent); }
input[type=file] { position:absolute; opacity:0; width:1px; height:1px; }
textarea { min-height:220px; resize:vertical; display:block; }
label.field { display:block; margin-bottom:12px; }
label.field span { display:block; margin-bottom:4px; font-size:14px; color:var(--soft); }
.msg { padding:12px 16px; border-radius:12px; margin-bottom:16px; background:var(--tint); border:1px solid var(--accent); overflow-wrap:anywhere; }
.msg.error { border-color:var(--bad); background:color-mix(in srgb,var(--bad) 10%,var(--card)); }
.msg.ok { border-color:var(--success-color,#2e7d32); }
.msg.warn { border-color:var(--warning-color,#ef6c00); background:color-mix(in srgb,var(--warning-color,#ef6c00) 10%,var(--card)); }
.add input { flex:1 1 220px; }
.pic { position:relative; display:flex; align-items:center; justify-content:center; overflow:hidden; background:var(--tint); color:var(--accent); }
.pic svg { width:36px; height:36px; opacity:.7; }
.pic img { position:absolute; inset:0; width:100%; height:100%; object-fit:cover; }
a.source, button.source { display:inline-flex; align-items:center; gap:6px; min-height:44px; padding:0; border:0; background:none; color:var(--accent);
  font-size:14px; text-decoration:none; max-width:100%; }
button.source:hover:not(:disabled) { background:none; }
.source:hover span { text-decoration:underline; }
.source svg { width:18px; height:18px; }
.tile .source { align-self:flex-start; }
.source span { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.recipe { display:grid; grid-template-columns:96px minmax(0,1fr); column-gap:16px; }
.recipe > .pic { height:96px; border-radius:12px; }
.recipe > .rest { grid-column:1 / -1; }
.lines { list-style:none; margin:0 0 8px; padding:0; }
.lines li { padding:8px 0; border-top:1px solid var(--line); overflow-wrap:anywhere; }
.lines li:first-child { border-top:0; }
.search { position:relative; margin-bottom:16px; }
.search svg { position:absolute; left:14px; top:14px; color:var(--soft); }
.search input { padding-left:44px; background:var(--card); }
.grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(230px,1fr)); gap:16px; }
.tile { display:flex; flex-direction:column; background:var(--card); border:1px solid var(--line); border-radius:16px; overflow:hidden; }
.tile .pic { aspect-ratio:16/10; }
.tile .body { flex:1; display:flex; flex-direction:column; padding:12px 14px 14px; }
.tile .foot { display:flex; gap:4px; margin-top:auto; padding-top:8px; }
.tile .foot .main, .tile .foot .done { flex:1; }
.done { color:var(--accent); border-color:var(--accent); }
.done:disabled { opacity:1; }
.empty { text-align:center; padding:40px 16px; color:var(--soft); }
.empty svg { width:44px; height:44px; color:var(--accent); margin-bottom:8px; }
.item { padding:12px 0; border-top:1px solid var(--line); }
.item:first-of-type { border-top:0; }
.item.off .choice { opacity:.55; }
.bad { color:var(--bad); }
.check { display:flex; align-items:center; gap:12px; min-height:44px; cursor:pointer; }
.choice { display:flex; align-items:center; gap:12px; margin-left:34px; }
.choice img, .option img { width:52px; height:52px; object-fit:contain; background:#fff; border-radius:10px; flex:none; }
.stepper { display:flex; align-items:center; border:1px solid var(--line); border-radius:12px; }
.stepper button { width:44px; padding:0; font-size:20px; border:0; }
.stepper output { min-width:28px; text-align:center; font-variant-numeric:tabular-nums; }
.option { width:100%; justify-content:flex-start; text-align:left; gap:12px; margin-top:8px; }
.option[aria-pressed=true] { border:2px solid var(--accent); }
.price { margin-left:auto; white-space:nowrap; font-variant-numeric:tabular-nums; }
.bar { position:fixed; left:0; right:0; bottom:0; z-index:3; padding:12px 16px calc(12px + env(safe-area-inset-bottom));
  background:var(--card); border-top:1px solid var(--line); }
:host([wide]) .bar { left:var(--ha-sidebar-width,256px); }
.bar .row { max-width:728px; margin:0 auto; flex-wrap:nowrap; }
summary { cursor:pointer; min-height:44px; display:flex; align-items:center; gap:8px; list-style:none; font-weight:500; }
summary::-webkit-details-marker { display:none; }
summary svg { transition:transform .15s; }
details[open] > summary svg { transform:rotate(90deg); }
ul { margin:0 0 12px; padding-left:20px; }
dialog { width:min(760px,calc(100vw - 24px)); max-height:calc(100vh - 24px); padding:0; border:0; border-radius:16px; background:var(--card); color:var(--text); }
dialog::backdrop { background:rgba(0,0,0,.6); }
dialog .head { position:sticky; top:0; display:flex; align-items:center; gap:8px; padding:8px 8px 8px 16px; background:var(--card); }
dialog img { display:block; width:100%; }
dialog pre { margin:0; padding:0 16px 16px; font:inherit; white-space:pre-wrap; overflow-wrap:anywhere; }
@media (max-width:520px) {
  .grid { grid-template-columns:1fr; gap:12px; }
  .tile { display:grid; grid-template-columns:112px minmax(0,1fr); }
  .tile .pic { aspect-ratio:auto; min-height:100%; }
  .add .main { flex:1 1 100%; }
}
@media (prefers-reduced-motion:reduce) { summary svg { transition:none; } }
`;

const ICON = {
  basket: "M5.5 21c-.9 0-1.7-.6-1.9-1.5L1 10.300C.8 9.600 1.300 9 2 9h4.800l4.400-6.600a1 1 0 0 1 1.600 0L17.200 9H22c.7 0 1.200.6 1 1.300l-2.600 9.200c-.2.9-1 1.500-1.900 1.500h-13ZM9.200 9h5.600L12 4.800 9.200 9Z",
  book: "M18 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2ZM9 4h2v5L10 8.200 9 9V4Zm9 16H6V4h1v9l3-2.200L13 13V4h5v16Z",
  jar: "M7 2h10v3H7V2Zm-1 5h12a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2Zm1 5v6h10v-6H7Z",
  camera: "M9 3 7.200 5H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-3.200L15 3H9Zm3 5a5 5 0 1 1 0 10 5 5 0 0 1 0-10Zm0 2a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z",
  text: "M4 5h16v2H4V5Zm0 6h16v2H4v-2Zm0 6h10v2H4v-2Z",
  link: "M14 3v2h3.600l-9.800 9.800 1.400 1.400L19 6.400V10h2V3h-7ZM19 19H5V5h7V3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7h-2v7Z",
  video: "M21.600 7.200a2.500 2.500 0 0 0-1.800-1.800C18.200 5 12 5 12 5s-6.200 0-7.800.4A2.500 2.500 0 0 0 2.400 7.200C2 8.800 2 12 2 12s0 3.200.4 4.800c.2.900.900 1.600 1.800 1.800C5.800 19 12 19 12 19s6.200 0 7.800-.4a2.500 2.500 0 0 0 1.800-1.800c.4-1.600.4-4.800.4-4.800s0-3.200-.4-4.800ZM10 15V9l5.200 3L10 15Z",
  trash: "M9 3v1H4v2h1v13a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V6h1V4h-5V3H9ZM7 6h10v13H7V6Zm2 2v9h2V8H9Zm4 0v9h2V8h-2Z",
  close: "M19 6.400 17.600 5 12 10.600 6.400 5 5 6.400 10.600 12 5 17.600 6.400 19 12 13.400 17.600 19 19 17.600 13.400 12 19 6.400Z",
  plus: "M11 5h2v6h6v2h-6v6h-2v-6H5v-2h6V5Z",
  check: "M9 16.200 4.800 12l-1.400 1.400L9 19 21 7l-1.400-1.400L9 16.200Z",
  search: "M9.500 3a6.500 6.500 0 0 1 5.200 10.400l5.600 5.600-1.400 1.400-5.600-5.600A6.500 6.500 0 1 1 9.500 3Zm0 2a4.500 4.500 0 1 0 0 9 4.500 4.500 0 0 0 0-9Z",
  chevron: "M8.600 16.600 13.200 12 8.600 7.400 10 6l6 6-6 6-1.400-1.400Z",
  back: "M20 11H7.800l5.600-5.600L12 4l-8 8 8 8 1.400-1.400L7.800 13H20v-2Z",
};

function icon(name) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("d", ICON[name]);
  svg.append(path);
  return svg;
}

const LIMIT = 100;
// Mitgelieferte Module muessen zur selben Version gehoeren wie diese Datei.
const load = (file) => import(new URL(file + new URL(import.meta.url).search, import.meta.url).href);

/** Woher ein Rezept stammt; alte Eintraege kennen nur die Adresse. */
function sourceOf(recipe) {
  const link = /^https?:\/\//.test(recipe.url || "") ? recipe.url : "";
  if (recipe.photo) return { kind: "photo", icon: "camera", label: "Foto ansehen" };
  if (link) {
    const video = recipe.source === "youtube";
    return { kind: "link", icon: video ? "video" : "link", href: link, label: video ? "YouTube" : new URL(link).hostname.replace(/^www\./, "") };
  }
  if (recipe.has_text) return { kind: "text", icon: "text", label: "Text ansehen" };
  return { kind: "none", icon: "text", label: "Eigener Text" };
}

/** Element bauen; Texte gehen nie als HTML hinein. */
function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === null || value === false) continue;
    if (key.startsWith("on")) el.addEventListener(key.slice(2), value);
    else if (key === "value" || key === "checked" || key === "disabled" || key === "open") el[key] = value;
    else el.setAttribute(key, value === true ? "" : value);
  }
  el.append(...children.flat(9).filter((c) => c !== null && c !== undefined && c !== false));
  return el;
}

const euro = (cents) =>
  typeof cents === "number"
    ? (cents / 100).toLocaleString("de-DE", { style: "currency", currency: "EUR" })
    : "Preis unbekannt";
const num = (n) => Number(n).toLocaleString("de-DE", { maximumFractionDigits: 1 });
const UNIT = { g: "g", ml: "ml", piece: "Stück", pack: "Packung(en)" };
const amountText = (amounts) =>
  Object.entries(amounts)
    .filter(([dim, value]) => dim !== "small" && value > 0)
    .map(([dim, value]) =>
      value >= 1000 && (dim === "g" || dim === "ml")
        ? `${num(value / 1000)} ${dim === "g" ? "kg" : "l"}`
        : `${num(value)} ${UNIT[dim]}`
    )
    .join(" + ") || "nach Bedarf";

class AutoRecipePanel extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._view = "collect";
    this._state = null;
    this._draft = { url: "", text: "", title: "", photo: "", showText: false };
    this._query = "";
    this._photos = new Map();
    this._deleting = null;
    this._message = null;
    this._busy = "";
    this._plan = null;
    this._results = null;
    this._run = 0;
  }

  set hass(hass) {
    this._hass = hass;
    if (this._menu) this._menu.hass = hass;
    this._subscribe();
  }

  set narrow(value) {
    this._narrow = value;
    this.toggleAttribute("wide", !value);
    if (this._menu) this._menu.narrow = value;
  }

  connectedCallback() {
    this._subscribe();
    this._render();
  }

  disconnectedCallback() {
    this._run += 1;
    this._unsub?.then((unsub) => unsub()).catch(() => {});
    this._unsub = null;
  }

  _subscribe() {
    if (this._unsub || !this._hass || !this.isConnected) return;
    this._unsub = this._hass.connection.subscribeMessage(
      (state) => {
        this._state = state;
        // Waehrend des Pruefens nichts unter den Fingern neu zeichnen.
        if (this._view !== "shop" && !this._typing()) this._render();
      },
      { type: "auto_recipe/subscribe" }
    );
    this._unsub.catch((err) => {
      this._message = { kind: "error", text: err.message || "Keine Verbindung." };
      this._render();
    });
  }

  _typing() {
    return ["INPUT", "TEXTAREA"].includes(this.shadowRoot.activeElement?.tagName);
  }

  _call(type, data = {}) {
    return this._hass.connection.sendMessagePromise({ type: `auto_recipe/${type}`, ...data });
  }

  /** Aktion mit Anzeige und Fehlermeldung ausfuehren. */
  async _do(label, action) {
    if (this._busy) return false;
    this._busy = label;
    this._message = null;
    this._render();
    try {
      await action();
      return true;
    } catch (err) {
      this._message = { kind: "error", text: err.message || "Das hat nicht geklappt." };
      return false;
    } finally {
      this._busy = "";
      this._render();
    }
  }

  _go(view) {
    this._run += 1;
    this._view = view;
    this._message = null;
    this._render();
    window.scrollTo(0, 0);
  }

  _render() {
    if (!this.isConnected) return;
    const tab = { collect: "Rezepte", book: "Rezepte", settings: "Rezepte", shop: "Einkauf prüfen", result: "Ergebnis" };
    const isTab = tab[this._view] === "Rezepte";
    this._menu = document.createElement("ha-menu-button");
    this._menu.hass = this._hass;
    this._menu.narrow = this._narrow;
    const body = this._state
      ? this[`_${this._view}`]()
      : [h("p", { class: "muted" }, this._message ? "" : "Wird geladen …")];
    const tabButton = (view, name, label) =>
      h("button", { "aria-current": this._view === view ? "page" : null, onclick: () => this._go(view) }, icon(name), label);
    this.shadowRoot.replaceChildren(
      h("style", {}, STYLE),
      h("header", {},
        h("div", { class: "top" },
          isTab ? this._menu : h("button", { class: "icon", onclick: () => this._go("collect"), "aria-label": "Zurück" }, icon("back")),
          h("h1", {}, tab[this._view])),
        isTab && h("nav", { "aria-label": "Bereiche" },
          tabButton("collect", "basket", "Einkauf"),
          tabButton("book", "book", "Rezeptbuch"),
          tabButton("settings", "jar", "Vorräte"))
      ),
      h("main", { class: this._view === "book" ? "" : "slim" },
        h("div", { role: "status", "aria-live": "polite" },
          this._message && h("div", { class: `msg ${this._message.kind}` }, this._message.text),
          this._busy && h("div", { class: "msg" }, this._busy)
        ),
        body
      )
    );
  }

  // --- Sammeln -------------------------------------------------------------

  _collect() {
    const { collection, picnic_ready: ready, history } = this._state;
    const draft = this._draft;
    const busy = Boolean(this._busy);
    return [
      !ready && h("div", { class: "msg warn" },
        "Picnic ist nicht verbunden. Prüfe die Picnic-Integration unter Einstellungen > Geräte & Dienste."),
      h("section", { class: "card" },
        h("h2", {}, "Rezept hinzufügen"),
        h("form", { class: "row add", onsubmit: (e) => { e.preventDefault(); this._importUrl(); } },
          h("input", { type: "text", inputmode: "url", placeholder: "Link zu Rezept oder YouTube-Video", "aria-label": "Link zu Rezept oder YouTube-Video",
            value: draft.url, oninput: (e) => { draft.url = e.target.value; } }),
          h("button", { class: "main", disabled: busy }, "Übernehmen")
        ),
        h("div", { class: "row", style: "margin-top:12px" },
          h("label", { class: "file" }, icon("camera"), "Foto",
            h("input", { type: "file", accept: "image/*", disabled: busy,
              onchange: (e) => e.target.files[0] && this._readPhoto(e.target.files[0]) })),
          h("button", { disabled: busy, "aria-expanded": String(draft.showText), onclick: () => { draft.showText = !draft.showText; this._render(); } },
            icon("text"), "Text eingeben")
        ),
        draft.showText && h("div", { style: "margin-top:16px" },
          h("label", { class: "field" }, h("span", {}, "Name"),
            h("input", { type: "text", maxlength: "150", value: draft.title, oninput: (e) => { draft.title = e.target.value; } })),
          h("label", { class: "field" }, h("span", {}, "Zutaten, eine pro Zeile"),
            h("textarea", { value: draft.text, placeholder: "500 g Hackfleisch\n2 Zwiebeln\n200 ml Sahne",
              oninput: (e) => { draft.text = e.target.value; } })),
          draft.photo && h("p", { class: "muted" }, "Das Foto wird als Quelle mitgespeichert, nur in deinem Home Assistant."),
          h("div", { class: "row" },
            h("button", { class: "main", disabled: busy, onclick: () => this._importText() }, "Rezept übernehmen"),
            h("button", { disabled: busy, onclick: () => { this._draft = { url: draft.url, text: "", title: "", photo: "", showText: false }; this._message = null; this._render(); } }, "Verwerfen"))
        )
      ),
      collection.length
        ? collection.map((recipe) => this._recipeCard(recipe))
        : h("div", { class: "empty" }, icon("basket"),
            h("p", {}, "Noch nichts für den Einkauf gesammelt."),
            history.length > 0 && h("button", { onclick: () => this._go("book") }, "Aus dem Rezeptbuch wählen")),
      collection.length > 0 && h("div", { class: "bar" }, h("div", { class: "row" },
        h("span", { class: "grow" }, collection.length === 1 ? "1 Rezept" : `${collection.length} Rezepte`),
        h("button", { class: "main", disabled: busy || !ready, onclick: () => this._startShopping() }, "Produkte suchen")
      )),
    ];
  }

  _recipeCard(recipe) {
    const pieces = recipe.yield_kind === "stück";
    const save = (changes) => this._do("Wird gespeichert …", () => this._call("update_recipe", { recipe_id: recipe.id, ...changes }));
    const number = (label, field, value) =>
      h("label", { class: "row" },
        h("input", { type: "number", min: "0.5", max: "200", step: "0.5", value: value ?? "",
          onchange: (e) => {
            const n = Number(e.target.value);
            if (n >= 0.5 && n <= 200) save({ [field]: n });
          } }),
        h("span", { class: "muted" }, label));
    let edited = recipe.ingredients.join("\n");
    const editing = Boolean(recipe.error) || this._editing === recipe.id;
    return h("section", { class: "card recipe" },
      this._picture(recipe),
      h("div", {},
        h("div", { class: "row", style: "flex-wrap:nowrap; align-items:flex-start" },
          h("h3", { class: "grow", style: "padding-top:10px" }, recipe.title),
          h("button", { class: "icon", "aria-label": `${recipe.title} aus dem Einkauf nehmen`, title: "Aus dem Einkauf nehmen",
            onclick: () => this._do("Wird entfernt …", () => this._call("remove_recipe", { recipe_id: recipe.id })) }, icon("close"))),
        this._source(recipe)),
      h("div", { class: "rest" },
        recipe.error && h("p", { class: "bad", style: "margin-top:12px" }, recipe.error),
        !recipe.servings && h("p", { class: "bad", style: "margin-top:12px" }, "Für wie viele Portionen gilt das Rezept?"),
        h("div", { class: "row", style: "margin:12px 0 4px; gap:12px 20px" },
          number(pieces ? "Stück backen" : "Portionen kochen", "target", recipe.target),
          number(pieces ? "Stück im Rezept" : "Portionen im Rezept", "servings", recipe.servings)),
        h("details", { open: editing || this._open === recipe.id, ontoggle: (e) => {
          if (e.target.open) this._open = recipe.id;
          else if (this._open === recipe.id) this._open = null;
        } },
          h("summary", {}, icon("chevron"), recipe.ingredients.length === 1 ? "1 Zutat" : `${recipe.ingredients.length} Zutaten`),
          editing
            ? [h("textarea", { "aria-label": "Zutaten, eine pro Zeile", value: edited, oninput: (e) => { edited = e.target.value; } }),
              h("div", { class: "row", style: "margin-top:8px" },
                h("button", { class: "main", onclick: () => {
                  const ingredients = edited.split("\n").map((l) => l.trim().slice(0, 200)).filter(Boolean).slice(0, 100);
                  this._editing = null;
                  save({ ingredients });
                } }, "Zutaten speichern"),
                !recipe.error && h("button", { onclick: () => { this._editing = null; this._render(); } }, "Abbrechen"))]
            : [h("ul", { class: "lines" }, recipe.ingredients.map((line) => h("li", {}, line))),
              h("button", { onclick: () => { this._editing = recipe.id; this._open = recipe.id; this._render(); } }, "Zutaten bearbeiten")]))
    );
  }

  // --- Quelle und Bild -------------------------------------------------------

  _source(recipe) {
    const source = sourceOf(recipe);
    const content = [icon(source.icon), h("span", {}, source.label)];
    if (source.kind === "link") return h("a", { class: "source", href: source.href, target: "_blank", rel: "noopener noreferrer" }, content);
    if (source.kind === "none") return h("div", { class: "source muted row", style: "min-height:44px" }, content);
    return h("button", { class: "source", onclick: () => this._showSource(recipe) }, content);
  }

  /** Vorschaubild; ohne Bild bleibt das Symbol der Quelle stehen. */
  _picture(recipe) {
    const box = h("div", { class: "pic" }, icon(sourceOf(recipe).icon));
    const show = (src) => box.append(h("img", { src, alt: "", loading: "lazy", referrerpolicy: "no-referrer", onerror: (e) => e.target.remove() }));
    if (recipe.photo) {
      if (!this._photos.has(recipe.photo)) {
        this._photos.set(recipe.photo, this._call("source", { recipe_id: recipe.id }).then((r) => `data:image/jpeg;base64,${r.photo}`));
        this._photos.get(recipe.photo).catch(() => this._photos.delete(recipe.photo));
      }
      this._photos.get(recipe.photo).then(show).catch(() => {});
    } else if (/^https:\/\//.test(recipe.image || "")) show(recipe.image);
    return box;
  }

  async _showSource(recipe) {
    let result;
    try {
      result = await this._call("source", { recipe_id: recipe.id });
    } catch (err) {
      this._message = { kind: "error", text: err.message || "Die Quelle lässt sich nicht öffnen." };
      this._render();
      window.scrollTo(0, 0);
      return;
    }
    const dialog = h("dialog", { "aria-label": recipe.title, onclose: () => dialog.remove(), onclick: (e) => e.target === dialog && dialog.close() },
      h("div", { class: "head" }, h("h3", { class: "grow" }, recipe.title),
        h("button", { class: "icon", "aria-label": "Schließen", onclick: () => dialog.close() }, icon("close"))),
      result.photo ? h("img", { src: `data:image/jpeg;base64,${result.photo}`, alt: `Foto zu ${recipe.title}` }) : h("pre", {}, result.text || ""));
    this.shadowRoot.append(dialog);
    dialog.showModal();
  }

  // --- Rezeptbuch ------------------------------------------------------------

  _book() {
    const { history } = this._state;
    if (!history.length) {
      return h("div", { class: "empty" }, icon("book"),
        h("p", {}, "Dein Rezeptbuch ist noch leer. Jedes Rezept, das du hinzufügst, landet automatisch hier."),
        h("button", { class: "main", onclick: () => this._go("collect") }, "Rezept hinzufügen"));
    }
    const grid = h("div");
    const fill = () => {
      const words = this._query.toLowerCase().split(/\s+/).filter(Boolean);
      const hits = history.filter((r) => {
        const text = [r.title, ...r.ingredients, sourceOf(r).label].join(" ").toLowerCase();
        return words.every((w) => text.includes(w));
      });
      grid.className = hits.length ? "grid" : "";
      grid.replaceChildren(...(hits.length ? hits.map((r) => this._tile(r)) : [h("div", { class: "empty" }, "Kein Rezept gefunden.")]));
    };
    fill();
    return [
      h("div", { class: "search" }, icon("search"),
        h("input", { type: "search", placeholder: "Nach Name oder Zutat suchen", "aria-label": "Rezeptbuch durchsuchen", value: this._query,
          oninput: (e) => { this._query = e.target.value; fill(); } })),
      grid,
      h("p", { class: "muted", style: "margin-top:16px" }, `${history.length} von ${LIMIT} Rezepten gespeichert. Danach fällt das am längsten nicht genutzte heraus.`),
    ];
  }

  _tile(recipe) {
    const collected = this._state.collection.some((r) => r.saved_id === recipe.id);
    const busy = Boolean(this._busy);
    const date = (value) => new Date(value).toLocaleDateString("de-DE");
    const used = recipe.ordered ? `Zuletzt gekauft ${date(recipe.ordered)}` : recipe.added ? `Hinzugefügt ${date(recipe.added)}` : "";
    const asking = this._deleting === recipe.id;
    return h("article", { class: "tile" },
      this._picture(recipe),
      h("div", { class: "body" },
        h("h3", {}, recipe.title),
        this._source(recipe),
        h("div", { class: "muted" }, `${recipe.ingredients.length} Zutaten${used ? ` · ${used}` : ""}`),
        h("div", { class: "foot" },
          asking
            ? [h("button", { class: "grow bad", disabled: busy, onclick: () => { this._deleting = null; this._do("Wird gelöscht …", () => this._call("delete_saved", { recipe_id: recipe.id })); } }, "Löschen"),
              h("button", { class: "grow", onclick: () => { this._deleting = null; this._render(); } }, "Behalten")]
            : [collected
                ? h("button", { class: "done", disabled: true }, icon("check"), "Im Einkauf")
                : h("button", { class: "main", disabled: busy, "aria-label": `${recipe.title} in den Einkauf übernehmen`,
                    onclick: () => this._do("Wird übernommen …", () => this._call("reuse", { recipe_id: recipe.id })) }, icon("plus"), "Einkaufen"),
              h("button", { class: "icon", "aria-label": `${recipe.title} löschen`, title: "Löschen", onclick: () => { this._deleting = recipe.id; this._render(); } }, icon("trash"))]))
    );
  }

  // --- Hinzufuegen -----------------------------------------------------------

  _importUrl() {
    const url = this._draft.url.trim();
    if (!url) return;
    this._do("Rezept wird gelesen …", async () => {
      await this._call("import_url", { url });
      this._draft.url = "";
    });
  }

  _importText() {
    const { text, title, photo } = this._draft;
    if (!text.trim()) return;
    this._do("Rezept wird übernommen …", async () => {
      await this._call("import_text", { text, title, photo });
      this._draft = { url: this._draft.url, text: "", title: "", photo: "", showText: false };
    });
  }

  /** Texterkennung komplett im Browser; das Foto geht nur an das eigene Home Assistant. */
  async _readPhoto(file) {
    const ok = await this._do("Foto wird gelesen. Das dauert beim ersten Mal etwas länger …", async () => {
      const [{ cleanPixels }, { readLayout }, { default: Tesseract }] = await Promise.all([
        load("photo-image.js"), load("photo-layout.js"), import(`${OCR}/tesseract.esm.min.js`),
      ]);
      const bitmap = await this._openImage(file);
      const canvas = this._scaled(bitmap, 2400);
      const context = canvas.getContext("2d", { willReadFrequently: true });
      const image = context.getImageData(0, 0, canvas.width, canvas.height);
      cleanPixels(image.data, canvas.width, canvas.height);
      context.putImageData(image, 0, 0);
      let worker;
      try {
        worker = await Tesseract.createWorker("deu", 1, {
          workerPath: new URL(`${OCR}/worker.min.js`, location.origin).href,
          corePath: new URL(`${OCR}/tesseract-core-simd-lstm.wasm.js`, location.origin).href,
          langPath: new URL(OCR, location.origin).href,
          workerBlobURL: false,
        });
        // Modus 3 trennt Spalten; readLayout setzt Menge und Zutat wieder zusammen.
        await worker.setParameters({ tessedit_pageseg_mode: "3" });
        const { data } = await worker.recognize(canvas, {}, { blocks: true });
        const lines = (data.blocks || []).flatMap((b) => b.paragraphs.flatMap((p) => p.lines.map((l) =>
          l.words.map((w) => ({ t: w.text, c: w.confidence, ...w.bbox })))));
        const found = readLayout(lines);
        if (!found.lines.length) throw new Error("Auf dem Foto wurden keine Zutaten erkannt. Fotografiere die Zutatenliste gerade und bei gutem Licht.");
        this._draft = { ...this._draft, text: found.lines.join("\n"), title: found.title, photo: this._jpeg(bitmap), showText: true };
      } finally {
        await worker?.terminate();
      }
    });
    if (ok) {
      this._message = { kind: "ok", text: "Zutaten erkannt. Prüfe Name und Mengen kurz: Spiegelungen können Wörter verdecken, und ½, ¼ und ¾ werden leicht verwechselt." };
      this._render();
    }
  }

  async _openImage(file) {
    try {
      return await createImageBitmap(file, { imageOrientation: "from-image" });
    } catch {
      throw new Error("Dieses Bild lässt sich nicht öffnen. Nimm ein JPG oder PNG.");
    }
  }

  _scaled(bitmap, longest) {
    const scale = Math.min(1, longest / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d", { willReadFrequently: true }).drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return canvas;
  }

  /** Verkleinertes Foto als Quelle; Aufnahmeort und andere Metadaten fallen dabei weg. */
  _jpeg(bitmap) {
    return this._scaled(bitmap, 1600).toDataURL("image/jpeg", 0.8).split(",")[1];
  }

  // --- Einkauf pruefen -----------------------------------------------------

  async _startShopping() {
    let plan;
    if (!(await this._do("Zutaten werden zusammengerechnet …", async () => { plan = await this._call("plan"); }))) return;
    this._plan = {
      ...plan,
      items: plan.items
        .map((item) => ({ ...item, term: item.name, active: !item.pantry, products: null, choice: null, count: 1, changed: false, open: false, error: "" }))
        .sort((a, b) => a.pantry - b.pantry),
    };
    this._go("shop");
    const run = this._run;
    for (const item of this._plan.items) {
      if (run !== this._run) return;
      if (item.active) await this._search(item);
    }
  }

  async _search(item) {
    item.loading = true;
    item.error = "";
    this._update(item);
    try {
      const { products, selected } = await this._call("search", { key: item.key, term: item.term, amounts: item.amounts });
      item.products = products;
      const choice = products.find((p) => p.id === selected) || null;
      item.choice = choice;
      item.count = choice?.count || 1;
    } catch (err) {
      item.error = err.message || "Suche fehlgeschlagen.";
      item.products = null;
      item.choice = null;
    }
    item.loading = false;
    this._update(item);
  }

  /** Nur die betroffene Zeile und die Summe neu zeichnen. */
  _update(item) {
    if (this._view !== "shop") return;
    const old = item.el;
    if (old?.isConnected) old.replaceWith(this._itemRow(item));
    const bar = this.shadowRoot.querySelector(".bar");
    if (bar) bar.replaceWith(this._shopBar());
  }

  _shop() {
    return [
      h("p", { class: "muted" }, "Prüfe Produkte und Mengen. Es wird nur in den Warenkorb gelegt, bestellt wird in der Picnic-App."),
      h("section", { class: "card" }, this._plan.items.map((item) => this._itemRow(item))),
      this._shopBar(),
    ];
  }

  _itemRow(item) {
    const choice = item.choice;
    const inCart = choice && this._plan.cart[choice.id];
    const row = h("div", { class: `item ${item.active ? "" : "off"}` },
      h("label", { class: "check" },
        h("input", { type: "checkbox", checked: item.active, onchange: (e) => {
          item.active = e.target.checked;
          if (item.active && !item.products && !item.loading) this._search(item);
          else this._update(item);
        } }),
        h("span", { class: "grow" }, h("strong", {}, item.name), " ",
          h("span", { class: "muted" }, amountText(item.amounts), item.pantry ? " · Vorrat" : ""))),
      item.active && item.loading && h("div", { class: "choice muted" }, "Wird gesucht …"),
      item.active && item.error && h("div", { class: "choice bad" }, item.error),
      item.active && choice && h("div", { class: "choice" },
        this._image(choice),
        h("div", { class: "grow" },
          h("div", {}, choice.name),
          h("div", { class: "muted" }, [choice.unit_quantity, euro(choice.price), choice.remembered && "gemerkt"].filter(Boolean).join(" · ")),
          !choice.certain && h("div", { class: "bad" }, "Menge bitte prüfen"),
          inCart && h("div", { class: "muted" }, `Schon ${inCart}× im Warenkorb, wird zusätzlich dazugelegt`)),
        h("div", { class: "stepper" },
          h("button", { "aria-label": "Weniger", disabled: item.count <= 1, onclick: () => { item.count -= 1; this._update(item); } }, "−"),
          h("output", {}, String(item.count)),
          h("button", { "aria-label": "Mehr", disabled: item.count >= 50, onclick: () => { item.count += 1; this._update(item); } }, "+"))),
      item.active && !item.loading && !choice && !item.error && item.products &&
        h("div", { class: "choice bad" }, item.products.length ? "Kein passendes Produkt. Wähle selbst eines aus." : "Kein Treffer bei Picnic. Ändere den Suchbegriff."),
      item.active && !item.loading && h("div", { style: "margin-left:26px" },
        h("button", { class: "link", "aria-expanded": String(item.open), onclick: () => { item.open = !item.open; this._update(item); } },
          item.open ? "Schließen" : "Ändern"),
        item.open && this._options(item))
    );
    item.el = row;
    return row;
  }

  _options(item) {
    let term = item.term;
    return h("div", { style: "margin-left:8px" },
      h("p", { class: "muted" }, `Im Rezept: ${item.lines.join(" / ")}`),
      h("form", { class: "row", onsubmit: (e) => {
        e.preventDefault();
        if (!term.trim()) return;
        item.term = term.trim();
        item.changed = true;
        this._search(item);
      } },
        h("input", { type: "text", class: "grow", "aria-label": "Suchbegriff", value: item.term, oninput: (e) => { term = e.target.value; } }),
        h("button", {}, "Suchen")),
      (item.products || []).map((product) =>
        h("button", { class: "option", disabled: !product.available, "aria-pressed": String(product.id === item.choice?.id), onclick: () => {
          item.changed = item.changed || product.id !== item.choice?.id;
          item.choice = product;
          item.count = product.count;
          item.open = false;
          this._update(item);
        } },
          this._image(product),
          h("span", { class: "grow" }, product.name, h("br"), h("span", { class: "muted" }, product.available ? product.unit_quantity || "" : "nicht verfügbar")),
          h("span", { class: "price" }, euro(product.price))))
    );
  }

  _image(product) {
    if (!/^[\w-]+$/.test(product.image_id || "")) return null;
    return h("img", { src: `${IMG}/${product.image_id}/tile-small.webp`, alt: "", loading: "lazy", referrerpolicy: "no-referrer",
      onerror: (e) => e.target.remove() });
  }

  _shopBar() {
    const items = this._plan.items.filter((i) => i.active);
    const chosen = items.filter((i) => i.choice);
    const waiting = items.some((i) => i.loading || (!i.products && !i.error));
    const total = chosen.reduce((sum, i) => sum + (i.choice.price || 0) * i.count, 0);
    const missing = items.length - chosen.length;
    return h("div", { class: "bar" }, h("div", { class: "row" },
      h("div", { class: "grow" },
        h("div", {}, `${chosen.length} Produkte · ca. ${euro(total)}`),
        h("div", { class: waiting ? "muted" : "bad" }, waiting ? "Suche läuft …" : missing ? `${missing} ohne Produkt` : "")),
      h("button", { class: "main", disabled: waiting || !chosen.length || Boolean(this._busy), onclick: () => this._addToCart(chosen, false) }, "In den Warenkorb")
    ));
  }

  async _addToCart(items, retry) {
    const payload = items.map((i) => ({
      key: i.key, name: i.name, count: i.count, remember: i.changed,
      product: { id: i.choice.id, name: i.choice.name, unit_quantity: i.choice.unit_quantity, price: i.choice.price, image_id: i.choice.image_id },
    }));
    const ok = await this._do("Warenkorb wird gefüllt. Lass die Seite bitte offen …", async () => {
      const results = await this._call("add_to_cart", { items: payload, recipe_ids: this._plan.recipe_ids, retry });
      const byKey = Object.fromEntries(results.map((r) => [r.key, r]));
      if (retry) for (const item of items) item.result = byKey[item.key];
      else for (const item of this._plan.items) item.result = byKey[item.key] || null;
    });
    if (ok) this._go("result");
    else window.scrollTo(0, 0);
  }

  // --- Ergebnis ------------------------------------------------------------

  _result() {
    const items = this._plan.items.filter((i) => i.active);
    const good = items.filter((i) => i.result?.ok);
    const unclear = items.filter((i) => i.result?.unclear);
    const failed = items.filter((i) => i.result && !i.result.ok && !i.result.unclear);
    const missing = items.filter((i) => !i.choice);
    const rest = [...failed, ...missing];
    const restText = rest.map((i) => `${i.name} (${amountText(i.amounts)})`).join("\n");
    return [
      good.length > 0 && h("div", { class: "msg ok" }, `${good.length} ${good.length === 1 ? "Produkt liegt" : "Produkte liegen"} im Warenkorb. Bestelle jetzt in der Picnic-App.`),
      unclear.length > 0 && h("section", { class: "card" }, h("h2", {}, "Bitte in der Picnic-App prüfen"),
        h("ul", {}, unclear.map((i) => h("li", {}, `${i.count}× ${i.choice.name}: ${i.result.error}`)))),
      rest.length > 0 && h("section", { class: "card" }, h("h2", {}, "Fehlt noch"),
        h("ul", {}, failed.map((i) => h("li", {}, `${i.count}× ${i.choice.name}: ${i.result.error}`)),
          missing.map((i) => h("li", {}, `${i.name} (${amountText(i.amounts)})`))),
        h("div", { class: "row" },
          failed.length > 0 && h("button", { class: "main", disabled: Boolean(this._busy), onclick: () => this._addToCart(failed, true) }, "Erneut versuchen"),
          h("button", { onclick: (e) => this._copy(restText, e.target) }, "Restliste kopieren"))),
      h("button", { onclick: () => this._go("collect") }, "Fertig"),
    ];
  }

  async _copy(text, button) {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Ohne HTTPS gibt es keine Zwischenablage-Schnittstelle.
      const area = h("textarea", { value: text, style: "position:fixed;opacity:0" });
      this.shadowRoot.append(area);
      area.select();
      document.execCommand("copy");
      area.remove();
    }
    button.textContent = "Kopiert";
  }

  // --- Vorraete und gemerkte Produkte ----------------------------------------

  _settings() {
    const { pantry, remembered } = this._state;
    let text = pantry.join("\n");
    const known = Object.entries(remembered);
    return [
      h("section", { class: "card" }, h("h2", {}, "Vorräte"),
        h("p", { class: "muted" }, "Diese Zutaten werden angezeigt, sind aber abgewählt. Eine pro Zeile."),
        h("textarea", { "aria-label": "Vorräte", value: text, oninput: (e) => { text = e.target.value; } }),
        h("button", { class: "main", style: "margin-top:8px", onclick: async () => {
          if (await this._do("Wird gespeichert …", () => this._call("set_pantry", { names: text.split("\n") }))) {
            this._message = { kind: "ok", text: "Vorräte gespeichert." };
            this._render();
          }
        } }, "Speichern")),
      h("section", { class: "card" }, h("h2", {}, "Gemerkte Produkte"),
        known.length
          ? known.map(([key, product]) => h("div", { class: "item row" },
              h("div", { class: "grow" }, h("strong", {}, product.label), h("div", { class: "muted" }, `${product.name} ${product.unit_quantity || ""}`)),
              h("button", { onclick: () => this._do("Wird gelöscht …", () => this._call("forget", { key })) }, "Vergessen")))
          : h("p", { class: "muted" }, "Noch nichts gemerkt. Wenn du beim Prüfen ein anderes Produkt wählst, wird es hier gespeichert.")),
    ];
  }
}

customElements.define("auto-recipe-panel", AutoRecipePanel);
