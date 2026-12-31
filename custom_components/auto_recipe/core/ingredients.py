"""Zutatenzeilen zerlegen, normalisieren und addieren."""

from __future__ import annotations

from dataclasses import asdict, dataclass, field
import re

# Einheit -> (Dimension, Faktor). Dimensionen: g, ml, piece (Stueck),
# pack (Dose, Becher ...), small (Zehe, Prise ...: eine Packung reicht).
UNITS: dict[str, tuple[str, float]] = {
    "mg": ("g", 0.001),
    "g": ("g", 1),
    "gr": ("g", 1),
    "gramm": ("g", 1),
    "kg": ("g", 1000),
    "kilo": ("g", 1000),
    "kilogramm": ("g", 1000),
    "pfund": ("g", 500),
    "ml": ("ml", 1),
    "milliliter": ("ml", 1),
    "cl": ("ml", 10),
    "dl": ("ml", 100),
    "l": ("ml", 1000),
    "liter": ("ml", 1000),
    "el": ("ml", 15),
    "esslöffel": ("ml", 15),
    "essl": ("ml", 15),
    "tl": ("ml", 5),
    "teel": ("ml", 5),
    "teelöffel": ("ml", 5),
    "tasse": ("ml", 200),
    "tassen": ("ml", 200),
    "stück": ("piece", 1),
    "stücke": ("piece", 1),
    "stk": ("piece", 1),
    "st": ("piece", 1),
    "kopf": ("piece", 1),
    "köpfe": ("piece", 1),
    "knolle": ("piece", 1),
    "knollen": ("piece", 1),
    "dose": ("pack", 1),
    "dosen": ("pack", 1),
    "becher": ("pack", 1),
    "glas": ("pack", 1),
    "gläser": ("pack", 1),
    "packung": ("pack", 1),
    "packungen": ("pack", 1),
    "pck": ("pack", 1),
    "pckg": ("pack", 1),
    "pkg": ("pack", 1),
    "pk": ("pack", 1),
    "päckchen": ("pack", 1),
    "beutel": ("pack", 1),
    "tüte": ("pack", 1),
    "tüten": ("pack", 1),
    "flasche": ("pack", 1),
    "flaschen": ("pack", 1),
    "tube": ("pack", 1),
    "rolle": ("pack", 1),
    "rollen": ("pack", 1),
    "würfel": ("small", 1),
    "bund": ("pack", 1),
    "bd": ("pack", 1),
    "zehe": ("small", 1),
    "zehen": ("small", 1),
    "scheibe": ("small", 1),
    "scheiben": ("small", 1),
    "blatt": ("small", 1),
    "blätter": ("small", 1),
    "zweig": ("small", 1),
    "zweige": ("small", 1),
    "stängel": ("small", 1),
    "cm": ("small", 1),
    "kugel": ("pack", 1),
    "kugeln": ("pack", 1),
    "stiel": ("small", 1),
    "stiele": ("small", 1),
    "stange": ("piece", 1),
    "stangen": ("piece", 1),
    "prise": ("small", 1),
    "prisen": ("small", 1),
    "msp": ("small", 1),
    "messerspitze": ("small", 1),
    "spritzer": ("small", 1),
    "tropfen": ("small", 1),
    "schuss": ("small", 1),
    "handvoll": ("small", 1),
}

FRACTIONS = {
    "½": 0.5, "⅓": 1 / 3, "⅔": 2 / 3, "¼": 0.25, "¾": 0.75,
    "⅕": 0.2, "⅛": 0.125, "⅜": 0.375, "⅝": 0.625, "⅞": 0.875,
}  # fmt: skip

NUMBER_WORDS = {
    "ein": 1, "eine": 1, "einen": 1, "einer": 1, "halbe": 0.5, "halber": 0.5,
    "zwei": 2, "drei": 3, "vier": 4, "fünf": 5, "sechs": 6,
}  # fmt: skip

VAGUE = {"etwas", "wenig", "ein wenig", "einige", "n. b", "evtl", "ggf", "optional"}

# Beschreibungen, die bei der Produktsuche nur stoeren.
FILLER = re.compile(
    r"^(?:frisch(?:e[rsnm]?)?|gro(?:ß|ss)(?:e[rsnm]?)?|mittelgro(?:ß|ss)(?:e[rsnm]?)?"
    r"|klein(?:e[rsnm]?)?|mittlere[rsnm]?|reife?[rsnm]?|gehäufte?[rsnm]?"
    r"|gestrichene?[rsnm]?|gestr\.|geh\.|schw\.|x|ca\.?|circa|etwa|evtl\.?|ggf\.?|etwas|einige|wenig"
    r"|fein(?:e[rsnm]?)?|zimmerwarme[rsnm]?|weiche[rsnm]?|kalte[rsnm]?"
    r"|lauwarme[rsnm]?|warme[rsnm]?|gute[rsnm]?)\s+",
    re.I,
)
TAIL = re.compile(
    r"\s+(?:zum\s+\S+|zur\s+\S+|für\s+(?:die|den|das)\s+.*|nach\s+(?:belieben|geschmack|bedarf)"
    r"|n\.\s?b\.?|in\s+(?:scheiben|würfeln|streifen|ringen).*)$",
    re.I,
)
SYNONYMS = {
    "ei": "Eier", "eigelb": "Eier", "eiweiß": "Eier", "eiern": "Eier",
    "knoblauchzehe": "Knoblauch", "knoblauchzehen": "Knoblauch",
    "zitronensaft": "Zitronen", "zitronenschale": "Zitronen",
    "limettensaft": "Limetten",
}  # fmt: skip
SMALL_NAMES = {"knoblauchzehe", "knoblauchzehen"}

_NUM = r"(?:\d+(?:[.,]\d+)?)"
_FRAC = "[" + "".join(FRACTIONS) + "]"
_QTY = rf"(?:\d+\s*/\s*\d+|\d+\s+\d+\s*/\s*\d+|\d+\s*{_FRAC}|{_FRAC}|{_NUM})"
QTY_RE = re.compile(rf"^({_QTY})(?:\s*(?:-|–|bis)\s*({_QTY}))?\s*")
SIZE_RE = re.compile(
    rf"(?:à|a|je|ca\.?|\()\s*(?:à|je|ca\.?)?\s*({_NUM})\s*(kg|g|ml|cl|l)\b", re.I
)


@dataclass
class Ingredient:
    """Eine Zutat; amounts enthaelt je Dimension die Menge."""

    key: str
    name: str
    amounts: dict[str, float] = field(default_factory=dict)
    lines: list[str] = field(default_factory=list)

    def as_dict(self) -> dict:
        """Fuer die Oberflaeche."""
        return asdict(self)


def to_float(text: str) -> float:
    """'1 1/2', '1½', '1/2' oder '1,5' in eine Zahl wandeln."""
    text = text.strip()
    total = 0.0
    for char, value in FRACTIONS.items():
        if char in text:
            total += value
            text = text.replace(char, " ")
    if match := re.search(r"(\d+)\s*/\s*(\d+)", text):
        if int(match[2]):
            total += int(match[1]) / int(match[2])
        text = text.replace(match[0], " ")
    if text.strip():
        total += float(text.strip().replace(",", "."))
    return total


def stem(word: str) -> str:
    """Sehr einfacher Wortstamm, damit 'Zwiebel' und 'Zwiebeln' gleich sind."""
    word = word.lower()
    for suffix in ("en", "er", "e", "n", "s"):
        if len(word) - len(suffix) >= 4 and word.endswith(suffix):
            return word[: -len(suffix)]
    return word


def tokens(text: str) -> list[str]:
    """Wortstaemme eines Textes."""
    return [stem(w) for w in re.findall(r"[a-zäöüßéèêàáç]+", text.lower())]


def make_key(name: str) -> str:
    """Schluessel zum Addieren und Merken."""
    return " ".join(tokens(name)) or name.lower().strip()


def clean_name(name: str) -> str:
    """Aus 'grosse Zwiebel(n), gewuerfelt' wird 'Zwiebel'."""
    if re.search(r"\bpaprika\b.*(?:edelsüß|edelsüss|rosenscharf|geräuchert)", name, re.I):
        return "Paprikapulver"  # Das Gewuerz, nicht das Gemuese.
    name = re.sub(r"(\w)/[a-zäöü]{1,2}(?=\s|,|$)", r"\1", name)
    name = re.sub(r"\([^)]*\)", " ", re.sub(r"(\w)\([a-zäöü]{1,3}\)", r"\1", name))
    name = re.split(r"[,;]|\s+oder\s+|\s+/\s+|\s+z\.\s?b\.", name, flags=re.I)[0]
    name = re.sub(r"[()\[\]*•·]", " ", name)
    name = re.sub(r"\s+", " ", name).strip(" .:-–")
    while (short := FILLER.sub("", name)) != name:
        name = short
    name = TAIL.sub("", name).strip(" .:-–")
    return SYNONYMS.get(name.lower(), name)


def parse_line(line: str) -> list[Ingredient]:
    """Eine Zeile zerlegen. 'Salz und Pfeffer' ergibt zwei Zutaten."""
    original = re.sub(r"\s+", " ", line.replace("\xa0", " ")).strip()
    text = re.sub(r"^[\s•·*\-–▢□☐]+", "", original)
    text = re.sub(r"^(?:ca\.?|circa|etwa)\s+", "", text, flags=re.I)
    if not re.search(r"[A-Za-zÄÖÜäöü]{2}", text):
        return []

    qty: float | None = None
    if match := QTY_RE.match(text):
        # Bei '2-3' zaehlt die groessere Zahl.
        qty = max(to_float(match[1]), to_float(match[2] or "0"))
        text = text[match.end() :]
    else:
        first, _, rest = text.partition(" ")
        if first.lower() in NUMBER_WORDS and rest:
            if first.lower() != "ein" or not rest.lower().startswith(("wenig", "paar")):
                qty, text = NUMBER_WORDS[first.lower()], rest

    while (short := FILLER.sub("", text)) != text:
        text = short

    dim, factor = ("piece", 1.0) if qty is not None else ("small", 1.0)
    if match := re.match(
        r"([A-Za-zÄÖÜäöüß]+)(?:\([a-zäöü]+\)|/[a-zäöü]{1,2}\b)?\.?(?=\s|$)", text
    ):
        # 'Stange(n)' usw.; ohne Menge nur eindeutige Behaelter ('Prise Salz').
        unit = UNITS.get(match[1].lower())
        rest = text[match.end() :].strip()
        if unit and rest and (qty is not None or unit[0] in ("small", "pack")):
            dim, factor = unit
            # '2 cm Stück Ingwer'
            text = re.sub(r"^Stück\s+(?=\S)", "", rest)
            qty = 1 if qty is None else qty

    amount = (qty or 0) * factor
    # '2 Dosen Tomaten (à 400 g)': die Groesse der Packung ist genauer.
    if dim in ("pack", "piece") and qty and (size := SIZE_RE.search(text)):
        dim_was_pack = dim == "pack"
        dim, size_factor = UNITS[size[2].lower()]
        # 'à 400 g' gilt je Dose. '3 Möhren (ca. 250 g)' und '2 Dosen (800 g)'
        # meinen alles zusammen, denn so grosse Dosen sind selten.
        measure = to_float(size[1]) * size_factor
        each = (dim_was_pack and measure <= 500) or re.search(
            r"à|je|\ba\b", size[0], re.I
        )
        amount = (qty if each else 1) * measure
        text = text.replace(size[0], "(")

    raw_name = (
        re.sub(r"\([^)]*\)|\([a-zäöü]+\)", "", text).split(",")[0].strip().lower()
    )
    if raw_name in SMALL_NAMES:
        dim, amount = "small", qty or 1
    listed = re.split(r",\s*|\s+und\s+", text)
    if qty is None and (
        "," not in text
        # 'Salz, Pfeffer' sind zwei Zutaten, 'Butter, weich' ist eine.
        or all(re.search(r"(?:^|\s)[A-ZÄÖÜ][^\s]*$", x) for x in listed)
        and not re.search(r",\s*(?:zum|zur|für|in|nach|aus|vom|z\.)\b", text)
    ):
        names = listed
    else:
        names = [text]

    result = []
    for part in names:
        name = clean_name(part)
        if len(name) < 2 or name.lower() in VAGUE:
            continue
        result.append(Ingredient(make_key(name), name, {dim: amount}, [original]))
    return result


def aggregate(recipes: list[tuple[list[str], float]]) -> list[Ingredient]:
    """Zutaten aller Rezepte umrechnen und Gleiches addieren."""
    merged: dict[str, Ingredient] = {}
    for lines, scale in recipes:
        for line in lines:
            for item in parse_line(line):
                target = merged.setdefault(item.key, Ingredient(item.key, item.name))
                target.lines.extend(x for x in item.lines if x not in target.lines)
                for dim, amount in item.amounts.items():
                    target.amounts[dim] = target.amounts.get(dim, 0) + amount * scale
    return list(merged.values())
