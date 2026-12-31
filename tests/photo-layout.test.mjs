/* Erfundene Woerter mit Position, wie sie die Texterkennung liefert. */
import assert from "node:assert/strict";
import { test } from "node:test";

import { cleanPixels } from "../custom_components/auto_recipe/frontend/photo-image.js";
import { readLayout } from "../custom_components/auto_recipe/frontend/photo-layout.js";

/** Zeile ab x; tilt verschiebt weiter rechts stehende Woerter nach oben. */
function line(x, y, text, { height = 30, tilt = 0, c = 95 } = {}) {
  return text.split(" ").map((t) => {
    const x0 = x;
    const width = t.length * 16;
    x += width + 14;
    const top = y - tilt * (x0 + width / 2);
    return { t, c, x0, x1: x0 + width, y0: top, y1: top + height };
  });
}

test("Mengenspalte rechts, schief fotografiert, mit umbrochenen Namen", () => {
  const tilt = 0.04;
  const names = ["Rinderbraten ohne", "Knochen z.B. Schulter,", "tiefgekühlt", "Rapsöl", "Lauch / Porree",
    "Rinderbrühe oder", "Fond (nach", "Geschmack)", "Thymian,", "2-3 Nelken,", "frische Petersilie"];
  const amounts = { 0: "300g", 3: "1EL", 4: "% Stange (90 g)", 5: "1 Becher (250 ml)", 8: "nach Geschmack" };
  const { title, lines } = readLayout([
    line(400, 40, "0:17 @ e", { c: 40 }),
    line(380, 120, "<& Zarter Braten mit...", { height: 46, tilt }),
    line(400, 220, "Hilft mir dieses Rezept?", { tilt }),
    line(380, 340, "Zutaten für 2 Portionen", { tilt }),
    ...names.map((n, i) => line(380, 420 + i * 58, n, { tilt })),
    ...Object.entries(amounts).map(([i, a]) => line(1050, 420 + i * 58, a, { tilt, c: 60 })),
    line(20, 700, "| ES", { c: 20 }),
  ]);
  assert.equal(title, "Zarter Braten mit …");
  assert.deepEqual(lines, [
    "Zutaten für 2 Portionen",
    "300 g Rinderbraten ohne Knochen z.B. Schulter, tiefgekühlt",
    "1 EL Rapsöl",
    "90 g Lauch / Porree (½ Stange)",
    "250 ml Rinderbrühe oder Fond (nach Geschmack) (1 Becher)",
    "Thymian",
    "2-3 Nelken",
    "frische Petersilie",
  ]);
});

test("Mengen links, Zubereitung daneben bleibt weg", () => {
  const { lines } = readLayout([
    line(50, 100, "Zutaten"),
    line(50, 160, "500 g"), line(250, 160, "Hackfleisch"),
    line(50, 220, "2"), line(250, 220, "Zwiebeln"),
    line(250, 280, "Salz"),
    line(900, 100, "Zubereitung"),
    line(900, 160, "Zwiebeln in 2 EL Öl anbraten"),
  ]);
  assert.deepEqual(lines, ["Zutaten", "500 g Hackfleisch", "2 Zwiebeln", "Salz"]);
});

test("Ohne Zutaten-Zeile ist die große Schrift oben keine Zutat", () => {
  const { title, lines } = readLayout([
    line(50, 40, "Schnelle Suppe", { height: 50 }),
    line(50, 160, "500 g Linsen"),
    line(50, 220, "Salz"),
    line(50, 280, "2 Möhren"),
  ]);
  assert.equal(title, "Schnelle Suppe");
  assert.deepEqual(lines, ["500 g Linsen", "Salz", "2 Möhren"]);
});

test("Dunkler Rand wird weiß, Schrift bleibt dunkel", () => {
  const w = 400;
  const h = 400;
  const rgba = new Uint8ClampedArray(w * h * 4).fill(255);
  const set = (x, y, v) => rgba.fill(v, (y * w + x) * 4, (y * w + x) * 4 + 3);
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) set(x, y, x < 60 ? 20 : 200);
  for (let x = 200; x < 230; x += 1) set(x, 200, 60);
  cleanPixels(rgba, w, h);
  const at = (x, y) => rgba[(y * w + x) * 4];
  assert.equal(at(10, 200), 255);
  assert.ok(at(300, 100) > 245);
  assert.ok(at(215, 200) < 100);
});
