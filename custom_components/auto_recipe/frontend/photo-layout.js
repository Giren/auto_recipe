/* Aus erkannten Woertern mit Position wieder ganze Zutatenzeilen machen.
   Ein Wort ist { t: Text, c: Sicherheit 0-100, x0, y0, x1, y1 }, eine Zeile eine Liste davon. */

const FRACTION = "½⅓⅔¼¾⅛";
const NUMBER = `(?:\\d+(?:[.,]\\d+)?\\s*[${FRACTION}]?|[${FRACTION}])(?:\\s*/\\s*\\d+)?`;
const QUANTITY = `(?:ca\\.?\\s*)?${NUMBER}(?:\\s*(?:-|–|bis)\\s*${NUMBER})?`;
const UNIT =
  "kg|mg|gr?|gramm|ml|cl|dl|l|liter|el|tl|esslöffel|teelöffel|tassen?|stücke?|stk|st|köpfe|kopf|knollen?|dosen?|becher|glas|gläser|" +
  "packung(?:en)?|pck|pckg|pkg|pk|päckchen|beutel|tüten?|flaschen?|tube|rollen?|würfel|bund|bd|zehen?|scheiben?|blatt|blätter|" +
  "zweige?|stiele?|stangen?|prisen?|msp|messerspitze|spritzer|tropfen|schuss|handvoll";
const SIZE = "(?:mittel)?(?:klein|groß|gross)(?:e[rsnm]?)?|mittlere[rsnm]?";
const VAGUE = "nach\\s+(?:geschmack|belieben|bedarf)|etwas|n\\.\\s?b\\.?";

const STARTS_WITH_QUANTITY = new RegExp(`^${QUANTITY}(?=\\s|[a-zäöü(]|$)`, "i");
const ONLY_AMOUNT = new RegExp(
  `^(?:${QUANTITY}\\s*(?:(?:${SIZE})\\s*)?(?:(?:${UNIT})\\b\\.?)?(?:\\s*(?:${SIZE}))?\\s*(?:\\([^)]*\\)?)?|${VAGUE})$`, "i");
const ONLY_VAGUE = new RegExp(`^(?:${VAGUE})$`, "i");
const WEIGHT_IN_BRACKETS = /^(.*?)\s*\(\s*(\d+(?:[.,]\d+)?)\s*(kg|g|ml|l)\s*\)?$/i;
const HEADER = /^\W*(?:zutaten|einkaufsliste|ingredients)\b/i;
const STOP = /^\W*(?:zubereitung|anleitung|so geht'?s|arbeitsschritte|nährwerte|schritt \d|instructions|directions)\b/i;
const OPEN_END = /(?:-|\b(?:oder|und|ohne|mit|von|vom|aus|für|in|z\.\s?b\.))$/i;

const median = (values) => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted.length ? sorted[Math.floor(sorted.length / 2)] : 0;
};
const hasWord = (text) => /\p{L}{2}/u.test(text);

/** Typische Lesefehler: "%" steht fuer ½, "mI" fuer "ml", "300g" fuer "300 g". */
function tidy(text) {
  return text
    .replace(/\s+/g, " ")
    .replace(/^(\d+ ?)?%(?= )/, "$1½")
    .replace(/^[|_~=<>«»•·*©®°\s]+/, "")
    .replace(/(\d ?)m[I1|]\b/g, "$1ml")
    .replace(/\((\d{2,}) 9\)?$/, "($1 g)")
    .replace(/(\d)(kg|g|ml|l|EL|TL)\b/g, "$1 $2")
    .trim();
}

/** Mitte eines Wortes; Unterlaengen wie in "g" sollen sie nicht verschieben. */
function middle(word) {
  const depth = /[gjpqyß,;()]/.test(word.t) ? 0.2 : 0;
  return (word.y0 + word.y1 - depth * (word.y1 - word.y0)) / 2;
}

/** Schriftgroesse eines Wortes: Hoehe, die ein Grossbuchstabe darin haette. */
function letter(word) {
  const below = /[gjpqy()]/.test(word.t) ? 0.28 : /[,;]/.test(word.t) ? 0.14 : 0;
  const above = /[ÄÖÜ]/.test(word.t) ? 1.2 : /[\p{Lu}\dbdfhkltßäöü()]/u.test(word.t) ? 1 : 0.75;
  return (word.y1 - word.y0) / (above + below);
}

/** Zeilen an grossen Luecken trennen und Bildrauschen weglassen. */
function segments(lines) {
  const heights = lines.flat().filter((w) => w.c >= 80 && hasWord(w.t)).map((w) => w.y1 - w.y0);
  const size = median(heights) || 20;
  const result = [];
  for (const line of lines) {
    let part = [];
    const flush = () => {
      if (!part.length) return;
      const text = tidy(part.map((w) => w.t).join(" "));
      const sure = Math.max(...part.map((w) => w.c));
      const height = median(part.map((w) => w.y1 - w.y0));
      const font = median(part.filter((w) => /[\p{L}\d]/u.test(w.t)).map(letter));
      const amount = ONLY_AMOUNT.test(text);
      if ((amount || (hasWord(text) && sure >= 55)) && height > size * 0.4) {
        result.push({
          text, font, amount, words: part,
          x0: part[0].x0, x1: part[part.length - 1].x1,
          x: (part[0].x0 + part[part.length - 1].x1) / 2,
          y: part.reduce((sum, w) => sum + middle(w), 0) / part.length,
        });
      }
      part = [];
    };
    for (const word of [...line].sort((a, b) => a.x0 - b.x0)) {
      const last = part[part.length - 1];
      if (last && word.x0 - last.x1 > 2 * size) flush();
      part.push(word);
    }
    flush();
  }
  return { parts: result, size };
}

/** Schraeg fotografiert: Neigung der Zeilen schaetzen, abhaengig von der Hoehe im Bild. */
function straighten(parts, size) {
  const slopes = [];
  for (const part of parts) {
    if (part.words.length < 2 || part.x1 - part.x0 < 5 * size) continue;
    const first = part.words[0];
    const last = part.words[part.words.length - 1];
    const run = (last.x0 + last.x1 - first.x0 - first.x1) / 2;
    slopes.push({ y: part.y, s: (middle(last) - middle(first)) / run });
  }
  let slope = () => 0;
  if (slopes.length >= 3) {
    const typical = median(slopes.map((p) => p.s));
    const good = slopes.filter((p) => Math.abs(p.s - typical) < 0.06);
    const n = good.length;
    const my = good.reduce((a, p) => a + p.y, 0) / n;
    const ms = good.reduce((a, p) => a + p.s, 0) / n;
    const spread = good.reduce((a, p) => a + (p.y - my) ** 2, 0);
    const change = n >= 5 && spread ? good.reduce((a, p) => a + (p.y - my) * (p.s - ms), 0) / spread : 0;
    slope = (y) => ms + change * (y - my);
  }
  for (const part of parts) part.row = part.y - slope(part.y) * part.x;
}

/** Zeilen aus dem zweiten Durchgang: nur Mengen, die der erste uebersehen hat. */
function missedAmounts(extra, parts) {
  const overlaps = (a) => (b) =>
    b.words.some((w) => a.words.some((v) => v.x0 < w.x1 && w.x0 < v.x1 && v.y0 < w.y1 && w.y0 < v.y1));
  return segments(extra).parts.filter((p) =>
    p.amount && /\d|[½⅓⅔¼¾⅛]/.test(p.text) && Math.min(...p.words.map((w) => w.c)) >= 60 && !parts.some(overlaps(p)));
}

/** Nur den Bereich der Zutatenliste behalten. */
function ingredientArea(parts, size, font) {
  const header = parts.find((p) => HEADER.test(p.text));
  let area = parts;
  if (header) {
    area = parts.filter((p) => p === header || p.row > header.row + size * 0.5);
  } else {
    // Ohne "Zutaten" ist eine deutlich groessere Zeile oben die Ueberschrift.
    const firstAmount = Math.min(...parts.filter((p) => STARTS_WITH_QUANTITY.test(p.text)).map((p) => p.row));
    const heading = parts.filter((p) => p.row < firstAmount - size * 0.5 && p.font > font * 1.12).pop();
    if (heading) area = parts.filter((p) => p.row > heading.row + size * 0.5);
  }
  const top = header ? header.row : -Infinity;
  const stop = area.filter((p) => STOP.test(p.text) && p.row > top - size * 3).sort((a, b) => a.row - b.row)[0]
    || parts.find((p) => STOP.test(p.text) && header && Math.abs(p.row - header.row) < size * 3);
  if (stop) {
    if (header && stop.x0 > header.x1) area = area.filter((p) => p.x0 < stop.x0 - size);
    else if (header && stop.x1 < header.x0) area = area.filter((p) => p.x0 >= header.x0 - 2 * size);
    else area = area.filter((p) => p.row < stop.row - size * 0.5);
  }
  return { header, area: area.filter((p) => p !== header) };
}

function findTitle(parts, header, font) {
  const above = parts.filter((p) => p !== header && hasWord(p.text) && (!header || p.row < header.row));
  const best = above
    .filter((p) => (p.text.match(/\p{L}/gu) || []).length >= 4 && !p.amount && !STARTS_WITH_QUANTITY.test(p.text))
    .sort((a, b) => b.font - a.font)[0];
  if (!best || best.font < font * 1.12) return "";
  return best.text.replace(/^(?:[^\p{L}\d]|\S(?=\s))+\s*/u, "").replace(/\s*(?:\.{2,}|…)$/, " …").trim();
}

/** "1 Packung (500 g)" + "Tomaten": das Gewicht gilt fuer die ganze Menge. */
function join(amount, name) {
  if (!amount) return name;
  if (ONLY_VAGUE.test(amount)) return name;
  const weight = amount.match(WEIGHT_IN_BRACKETS);
  return weight ? `${weight[2]} ${weight[3]} ${name} (${weight[1]})` : `${amount} ${name}`;
}

function continues(item, text) {
  if (!item || STARTS_WITH_QUANTITY.test(text)) return false;
  const before = item.name;
  if ((before.match(/\(/g) || []).length > (before.match(/\)/g) || []).length) return true;
  if (text.startsWith("(")) return true;
  if (OPEN_END.test(before)) return true;
  const measured = STARTS_WITH_QUANTITY.test(item.amount || before);
  if (!measured || item.vague) return false; // "Salz," und "Pfeffer" sind zwei Zutaten.
  return before.endsWith(",") || /^[a-zäöü]+(?:t|en)$/.test(text);
}

/** Liefert { title, lines }; lines enthaelt je Zutat genau eine Zeile. */
export function readLayout(ocrLines, extraLines = []) {
  const { parts, size } = segments(ocrLines);
  parts.push(...missedAmounts(extraLines, parts));
  const font = median(parts.map((p) => p.font));
  straighten(parts, size);
  parts.sort((a, b) => a.row - b.row);
  const { header, area } = ingredientArea(parts, size, font);

  const names = [];
  for (const part of area.filter((p) => !p.amount)) {
    // Eine Spiegelung mitten im Wort reisst eine Luecke: "Gemü   ühe".
    const left = names.find((n) => Math.abs(n.row - part.row) < size * 0.5 && part.x0 > n.x1 && part.x0 - n.x1 < 5 * size);
    if (left && /^\p{Ll}/u.test(part.text)) {
      left.text += ` ${part.text}`;
      left.x1 = part.x1;
    } else {
      names.push(part);
    }
  }
  const amounts = area.filter((p) => p.amount);
  for (const amount of amounts) {
    // Eine einzelne Mengenspalte gehoert immer zur Zeile auf gleicher Hoehe.
    const near = names
      .filter((n) => !n.partner && !STARTS_WITH_QUANTITY.test(n.text))
      .sort((a, b) => Math.abs(a.row - amount.row) - Math.abs(b.row - amount.row) || Math.abs(a.x - amount.x) - Math.abs(b.x - amount.x))[0];
    if (near && Math.abs(near.row - amount.row) < size * 0.9) near.partner = amount.text;
  }

  const items = [];
  for (const { text, partner } of names) {
    const last = items[items.length - 1];
    // "nach Geschmack" gilt fuer alle folgenden Zeilen ohne eigene Menge.
    const vague = partner ? ONLY_VAGUE.test(partner) : Boolean(last?.vague);
    if (!partner && continues(last, text)) {
      last.name = /\p{L}-$/u.test(last.name) && /^\p{Ll}/u.test(text) ? last.name.slice(0, -1) + text : `${last.name} ${text}`;
    } else {
      items.push({ amount: partner || "", name: text, vague });
    }
  }
  const lines = items.map((i) => join(i.amount, i.name.replace(/[,;]$/, "")));
  return { title: findTitle(parts, header, font), lines: header ? [header.text, ...lines] : lines };
}
