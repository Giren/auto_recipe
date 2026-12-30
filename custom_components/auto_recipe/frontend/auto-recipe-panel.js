/* Seite "Rezepte": Rezepte sammeln, Produkte pruefen, Warenkorb fuellen. */

const OCR = "/auto_recipe_static/ocr";
const IMG = "https://storefront-prod.de.picnicinternational.com/static/images";

const STYLE = `
:host { display:block; min-height:100vh; background:var(--primary-background-color,#fafafa);
  color:var(--primary-text-color,#212121); font-family:var(--paper-font-body1_-_font-family,Roboto,sans-serif);
  font-size:15px; line-height:1.45; }
* { box-sizing:border-box; }
header { position:sticky; top:0; z-index:3; display:flex; align-items:center; gap:4px; height:56px; padding:0 8px;
  background:var(--app-header-background-color,var(--primary-color,#03a9f4)); color:var(--app-header-text-color,#fff); }
header h1 { flex:1; font-size:20px; font-weight:400; margin:0 8px; }
main { max-width:760px; margin:0 auto; padding:16px 16px 112px; }
.card { background:var(--card-background-color,#fff); border:1px solid var(--divider-color,#e0e0e0);
  border-radius:12px; padding:16px; margin-bottom:16px; }
h2 { font-size:18px; font-weight:500; margin:0 0 12px; }
h3 { font-size:16px; font-weight:500; margin:0; overflow-wrap:anywhere; }
p { margin:0 0 12px; }
.muted { color:var(--secondary-text-color,#666); font-size:14px; }
.row { display:flex; align-items:center; gap:8px; flex-wrap:wrap; }
.grow { flex:1; min-width:0; }
button, .file { font:inherit; min-height:44px; padding:8px 16px; border-radius:8px; border:1px solid var(--divider-color,#ccc);
  background:transparent; color:var(--primary-text-color,#212121); cursor:pointer; display:inline-flex; align-items:center; justify-content:center; }
button.main { background:var(--primary-color,#03a9f4); border-color:var(--primary-color,#03a9f4);
  color:var(--text-primary-color,#fff); font-weight:500; }
button.link { border-color:transparent; color:var(--primary-color,#0277bd); padding:8px; }
header button { border:0; color:inherit; padding:8px 12px; }
button:disabled { opacity:.5; cursor:default; }
button:focus-visible, .file:focus-within, input:focus-visible, textarea:focus-visible, summary:focus-visible {
  outline:2px solid var(--primary-color,#03a9f4); outline-offset:2px; }
input[type=text], input[type=url], input[type=number], textarea { font:inherit; font-size:16px; width:100%; min-height:44px; padding:8px 12px; border-radius:8px;
  border:1px solid var(--divider-color,#ccc); background:var(--primary-background-color,#fafafa); color:inherit; }
input[type=number] { width:80px; }
input[type=checkbox] { width:22px; height:22px; margin:0; accent-color:var(--primary-color,#03a9f4); }
input[type=file] { position:absolute; opacity:0; width:1px; height:1px; }
textarea { min-height:180px; resize:vertical; }
label.field { display:block; margin-bottom:12px; }
label.field span { display:block; margin-bottom:4px; font-size:14px; color:var(--secondary-text-color,#666); }
.msg { padding:12px 16px; border-radius:8px; margin-bottom:16px; border:1px solid; overflow-wrap:anywhere; }
.msg.error { border-color:var(--error-color,#c62828); }
.msg.ok { border-color:var(--success-color,#2e7d32); }
.msg.warn { border-color:var(--warning-color,#ef6c00); }
.item { padding:12px 0; border-top:1px solid var(--divider-color,#e0e0e0); }
.item:first-of-type { border-top:0; }
.item.off .choice { opacity:.55; }
.bad { color:var(--error-color,#c62828); }
.check { display:flex; align-items:center; gap:12px; min-height:44px; cursor:pointer; }
.choice { display:flex; align-items:center; gap:12px; margin-left:34px; }
.choice img, .option img { width:48px; height:48px; object-fit:contain; background:#fff; border-radius:6px; flex:none; }
.stepper { display:flex; align-items:center; }
.stepper button { width:44px; padding:0; font-size:20px; }
.stepper output { min-width:28px; text-align:center; }
.option { width:100%; justify-content:flex-start; text-align:left; gap:12px; margin-top:8px; }
.option[aria-pressed=true] { border:2px solid var(--primary-color,#03a9f4); }
.price { margin-left:auto; white-space:nowrap; }
.bar { position:fixed; left:0; right:0; bottom:0; z-index:3; padding:12px 16px calc(12px + env(safe-area-inset-bottom));
  background:var(--card-background-color,#fff); border-top:1px solid var(--divider-color,#e0e0e0); }
:host([wide]) .bar { left:var(--ha-sidebar-width,256px); }
.bar .row { max-width:728px; margin:0 auto; flex-wrap:nowrap; }
summary { cursor:pointer; min-height:44px; display:flex; align-items:center; }
summary::before { content:"▸"; margin-right:8px; }
details[open] > summary::before { content:"▾"; }
ul { margin:0 0 12px; padding-left:20px; }
`;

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
    this._draft = { url: "", text: "", title: "", showText: false };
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
    const title = { collect: "Rezepte", shop: "Einkauf prüfen", result: "Ergebnis", settings: "Einstellungen" }[this._view];
    this._menu = document.createElement("ha-menu-button");
    this._menu.hass = this._hass;
    this._menu.narrow = this._narrow;
    const body = this._state
      ? this[`_${this._view}`]()
      : [h("p", { class: "muted" }, this._message ? "" : "Wird geladen …")];
    this.shadowRoot.replaceChildren(
      h("style", {}, STYLE),
      h("header", {},
        this._view === "collect" ? this._menu : h("button", { onclick: () => this._go("collect"), "aria-label": "Zurück" }, "←"),
        h("h1", {}, title),
        this._view === "collect" && h("button", { onclick: () => this._go("settings") }, "Vorräte")
      ),
      h("main", {},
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
    const { collection, history, picnic_ready: ready } = this._state;
    const draft = this._draft;
    const busy = Boolean(this._busy);
    return [
      !ready && h("div", { class: "msg warn" },
        "Picnic ist nicht verbunden. Prüfe die Picnic-Integration unter Einstellungen > Geräte & Dienste."),
      h("section", { class: "card" },
        h("h2", {}, "Rezept hinzufügen"),
        h("form", { class: "row", onsubmit: (e) => { e.preventDefault(); this._importUrl(); } },
          h("input", { type: "text", inputmode: "url", class: "grow", placeholder: "Link zum Rezept", "aria-label": "Link zum Rezept",
            value: draft.url, oninput: (e) => { draft.url = e.target.value; } }),
          h("button", { class: "main", disabled: busy }, "Laden")
        ),
        h("div", { class: "row", style: "margin-top:12px" },
          h("label", { class: "file" }, "Foto lesen",
            h("input", { type: "file", accept: "image/*", disabled: busy,
              onchange: (e) => e.target.files[0] && this._readPhoto(e.target.files[0]) })),
          h("button", { disabled: busy, onclick: () => { draft.showText = !draft.showText; this._render(); } }, "Text eingeben")
        ),
        draft.showText && h("div", { style: "margin-top:16px" },
          h("label", { class: "field" }, h("span", {}, "Name"),
            h("input", { type: "text", value: draft.title, oninput: (e) => { draft.title = e.target.value; } })),
          h("label", { class: "field" }, h("span", {}, "Zutaten, eine pro Zeile"),
            h("textarea", { value: draft.text, placeholder: "500 g Hackfleisch\n2 Zwiebeln\n200 ml Sahne",
              oninput: (e) => { draft.text = e.target.value; } })),
          h("button", { class: "main", disabled: busy, onclick: () => this._importText() }, "Rezept übernehmen")
        )
      ),
      collection.length
        ? collection.map((recipe) => this._recipeCard(recipe))
        : h("p", { class: "muted" }, "Noch kein Rezept gesammelt. Du kannst mehrere sammeln und zusammen einkaufen."),
      history.length > 0 && h("details", { class: "card" },
        h("summary", {}, `Zuletzt eingekauft (${history.length})`),
        history.map((recipe) => h("div", { class: "item row" },
          h("div", { class: "grow" }, h("h3", {}, recipe.title),
            h("div", { class: "muted" }, new Date(recipe.ordered).toLocaleDateString("de-DE"))),
          h("button", { disabled: busy, onclick: () => this._do("Wird hinzugefügt …", () => this._call("reuse", { recipe_id: recipe.id })) }, "Nochmal")
        ))
      ),
      collection.length > 0 && h("div", { class: "bar" }, h("div", { class: "row" },
        h("span", { class: "grow" }, collection.length === 1 ? "1 Rezept" : `${collection.length} Rezepte`),
        h("button", { class: "main", disabled: busy || !ready, onclick: () => this._startShopping() }, "Produkte suchen")
      )),
    ];
  }

  _recipeCard(recipe) {
    const pieces = recipe.yield_kind === "stück";
    const number = (label, field, value) =>
      h("label", { class: "row" }, h("span", { class: "muted" }, label),
        h("input", { type: "number", min: "0.5", max: "200", step: "0.5", value: value ?? "",
          onchange: (e) => {
            const n = Number(e.target.value);
            if (n >= 0.5 && n <= 200) this._do("Wird gespeichert …", () => this._call("update_recipe", { recipe_id: recipe.id, [field]: n }));
          } }));
    let edited = recipe.ingredients.join("\n");
    return h("section", { class: "card" },
      h("div", { class: "row", style: "flex-wrap:nowrap" },
        h("h3", { class: "grow" }, recipe.title),
        h("button", { class: "link", onclick: () => this._do("Wird entfernt …", () => this._call("remove_recipe", { recipe_id: recipe.id })) }, "Entfernen")),
      recipe.error && h("p", { class: "bad" }, recipe.error),
      !recipe.servings && h("p", { class: "bad" }, "Für wie viele Portionen gilt das Rezept?"),
      h("div", { class: "row" },
        number(pieces ? "Stück im Rezept" : "Portionen im Rezept", "servings", recipe.servings),
        number(pieces ? "Stück, die ihr backt" : "Portionen, die ihr kocht", "target", recipe.target)),
      h("details", { open: Boolean(recipe.error) },
        h("summary", {}, `${recipe.ingredients.length} Zutaten`),
        h("textarea", { "aria-label": "Zutaten", value: edited, oninput: (e) => { edited = e.target.value; } }),
        h("button", { style: "margin-top:8px", onclick: () => {
          const ingredients = edited.split("\n").map((l) => l.trim().slice(0, 200)).filter(Boolean);
          this._do("Wird gespeichert …", () => this._call("update_recipe", { recipe_id: recipe.id, ingredients }));
        } }, "Zutaten speichern"))
    );
  }

  _importUrl() {
    const url = this._draft.url.trim();
    if (!url) return;
    this._do("Rezept wird geladen …", async () => {
      await this._call("import_url", { url });
      this._draft.url = "";
    });
  }

  _importText() {
    const { text, title } = this._draft;
    if (!text.trim()) return;
    this._do("Rezept wird übernommen …", async () => {
      await this._call("import_text", { text, title });
      this._draft = { url: this._draft.url, text: "", title: "", showText: false };
    });
  }

  /** Texterkennung komplett im Browser; das Foto wird nicht hochgeladen. */
  async _readPhoto(file) {
    const ok = await this._do("Foto wird gelesen. Das dauert beim ersten Mal etwas länger …", async () => {
      const image = await this._prepare(file);
      const { default: Tesseract } = await import(`${OCR}/tesseract.esm.min.js`);
      let worker;
      try {
        worker = await Tesseract.createWorker("deu", 1, {
          workerPath: new URL(`${OCR}/worker.min.js`, location.origin).href,
          corePath: new URL(`${OCR}/tesseract-core-simd-lstm.wasm.js`, location.origin).href,
          langPath: new URL(OCR, location.origin).href,
          workerBlobURL: false,
        });
        // Modus 3 trennt Spalten, etwa Zutaten links und Zubereitung rechts.
        await worker.setParameters({ tessedit_pageseg_mode: "3" });
        const { data } = await worker.recognize(image);
        // Am Zeilenanfang ist ein gelesenes "%" fast immer ein Bruch wie ½.
        const text = data.text.replace(/\n{2,}/g, "\n").replace(/^(\d+ ?)?%/gm, "$1½").trim();
        if (!text) throw new Error("Auf dem Foto wurde kein Text erkannt. Fotografiere nur die Zutatenliste, gerade und bei gutem Licht.");
        this._draft.text = text;
        this._draft.showText = true;
      } finally {
        await worker?.terminate();
      }
    });
    if (ok) {
      this._message = { kind: "ok", text: "Text erkannt. Prüfe die Mengen, vor allem Brüche: ½, ¼ und ¾ werden leicht verwechselt." };
      this._render();
    }
  }

  async _prepare(file) {
    let bitmap;
    try {
      bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    } catch {
      throw new Error("Dieses Bild lässt sich nicht öffnen. Nimm ein JPG oder PNG.");
    }
    const scale = Math.min(1, 2400 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const context = canvas.getContext("2d");
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return canvas;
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
