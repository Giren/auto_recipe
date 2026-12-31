/* Erzeugt die nachgestellten Beispielfotos neu: node tests/werkzeug/fotos-erzeugen.mjs
   Alle Rezepte sind erfunden. Echte Fotos gehoeren nicht in dieses oeffentliche Repo. */
import path from "node:path";

import { openBrowser } from "./browser.mjs";

const rows = (list, left, right) =>
  `<table>${list.map(([a, b]) => `<tr><td style="width:${left}px">${a}</td><td style="${right}">${b}</td></tr>`).join("")}</table>`;
const NOISE = `<svg style="position:absolute;inset:0;width:100%;height:100%;opacity:.35"><filter id="n"><feTurbulence baseFrequency=".5" numOctaves="2"/>
  <feColorMatrix values="0 0 0 0 .5  0 0 0 0 .35  0 0 0 0 .15  0 0 0 2 -.7"/></filter><rect width="100%" height="100%" filter="url(#n)"/></svg>`;
const page = (body, css = "") => `<!doctype html><style>*{box-sizing:border-box}body{margin:0;width:900px;height:1200px;overflow:hidden;position:relative;
  font:26px/1.55 "Liberation Sans",Arial,sans-serif;color:#222}td{padding:0;vertical-align:top}table{border-collapse:collapse}
  h1{font-size:38px;line-height:1.2;margin:0 0 20px}h2{font-size:28px;margin:0 0 12px}p{margin:0 0 14px}${css}</style>${body}`;

const PHOTOS = {
  "app-schief": page(
    `${NOISE}<div class="phone"><h1>← Milder Linseneintopf...</h1><p class="tip">✦ Passt dieses Gericht zu mir?</p><h2>Zutaten für 2 Portionen</h2>
     ${rows([["Rote Linsen ohne<br>Schale z.B. Berglinsen,<br>getrocknet", "200 g"], ["Rapsöl", "1 EL"], ["Lauch / Porree", "1 Stange (150 g)"],
       ["Kartoffeln", "300 g"], ["passierte Tomaten", "1 Packung (500 g)"], ["Gemüsebrühe oder<br>Fond (nach<br>Geschmack)", "1 Becher (250 ml)"],
       ["Zucchini", "1 mittelgroße (200 g)"], ["Kräuter der Provence,<br>2-3 Lorbeerblätter,<br>frische Petersilie", "nach Geschmack"]],
       330, "width:290px;text-align:right;font-weight:bold")}</div><div class="glare"></div>`,
    `body{background:#1b1208}.phone{position:absolute;left:110px;top:60px;width:690px;height:1080px;padding:50px 34px;border:12px solid #111;border-radius:60px;
      background:linear-gradient(160deg,#dfeef2,#c4d3e4);color:#333;transform:perspective(2600px) rotateY(9deg) rotateZ(-1.500deg)}
     .tip{background:#c3c9ea;border-radius:16px;padding:10px 16px}
     .glare{position:absolute;left:330px;top:560px;width:260px;height:260px;border-radius:50%;background:radial-gradient(#fffc,#fff0 70%)}`),
  "kochbuch-zwei-spalten": page(
    `<h1>Omas Apfelpfannkuchen</h1><div style="display:flex;gap:60px"><div style="width:330px"><h2>Zutaten</h2><p>Für 4 Personen</p>
      ${["250 g Mehl", "500 ml Milch", "4 Eier", "2 Äpfel", "1 Prise Salz", "3 EL Zucker", "Butter zum Braten"].map((x) => `<div>${x}</div>`).join("")}</div>
      <div style="width:400px"><h2>Zubereitung</h2><p>1. Mehl, Milch, Eier und Salz zu einem glatten Teig rühren und 20 Minuten ruhen lassen.</p>
      <p>2. Die Äpfel schälen und in dünne Scheiben schneiden.</p><p>3. In heißer Butter goldbraun backen und mit Zucker bestreuen.</p></div></div><div class="shadow"></div>`,
    `body{background:#f3e7cc;padding:80px 50px;font-family:"Liberation Serif",Georgia,serif;transform:rotate(1.500deg)}
     .shadow{position:absolute;inset:0;background:linear-gradient(115deg,#0000 35%,#0007)}`),
  "dunkle-app": page(
    `<h1>Tomatennudeln</h1><h2>Zutaten für 3 Personen</h2>${rows([["350 g", "Spaghetti"], ["2 Dosen", "gehackte Tomaten"], ["2", "Zwiebeln"],
      ["3 EL", "Olivenöl"], ["1 Bund", "Basilikum"], ["", "Salz"], ["", "Pfeffer"]], 170, "")}`,
    `body{background:#14161a;color:#e8e8e8;padding:70px 50px}`),
  "zettel-ohne-ueberschrift": page(
    `<h1>Schneller Gurkensalat</h1>${["2 Salatgurken", "200 g Joghurt", "2 EL Essig", "1 TL Zucker", "Salz, Pfeffer", "1 Bund Dill"].map((x) => `<div>${x}</div>`).join("")}`,
    `body{background:linear-gradient(200deg,#fff,#b9b4a8);padding:120px 80px;font-size:32px}`),
};

const browser = await openBrowser();
for (const [name, html] of Object.entries(PHOTOS)) {
  const tab = await browser.newPage({ viewport: { width: 900, height: 1200 }, deviceScaleFactor: 1.5 });
  await tab.setContent(html);
  await tab.screenshot({ path: path.join(import.meta.dirname, "..", "beispiele", "fotos", `${name}.jpg`), type: "jpeg", quality: 72 });
  await tab.close();
}
await browser.close();
