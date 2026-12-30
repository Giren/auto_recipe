"""Produkte bewerten und Packungszahlen berechnen."""

from __future__ import annotations

import math
import re

from .ingredients import UNITS, stem, to_float, tokens

# Durchschnittsgewichte in Gramm, damit '3 Zwiebeln' zu '1 kg' passt.
PIECE_WEIGHT = {
    "zwiebel": 100, "möhr": 100, "karott": 100, "tomat": 100, "kartoffel": 120,
    "paprika": 170, "zitron": 120, "limett": 70, "apfel": 170, "äpfel": 170,
    "birn": 170, "banan": 130, "zucchini": 250, "aubergin": 300, "gurk": 400,
    "lauch": 200, "porre": 200, "schalott": 30, "champignon": 20, "süßkartoffel": 250,
    "brokkoli": 500, "blumenkohl": 900, "kohlrabi": 300, "avocado": 200,
    "frühlingszwiebel": 20, "lauchzwiebel": 20, "chili": 10, "orang": 200,
    "hähnchenbrustfilet": 180, "würstch": 100,
}  # fmt: skip

# Treffer mit diesen Woertern sind meist etwas anderes als die Zutat.
OFF_TOPIC = re.compile(
    r"chips|schokolade|bonbon|joghurt|eis\b|limonade|saft|tee\b|suppe|sauce|soße|babybrei"
    r"|hund|katze|spülmittel|shampoo|seife|aroma|pizza|kuchen|keks|riegel|drink|dressing"
    r"|brotaufstrich|gewürz|pulver|ketchup|salat|fertig|snack",
    re.I,
)

_PACK_UNIT = "|".join(sorted((re.escape(u) for u in UNITS), key=len, reverse=True))
_PACK_RE = re.compile(
    rf"(?:(\d+)\s*[x×]\s*)?(\d+(?:[.,]\d+)?)\s*({_PACK_UNIT})\b", re.I
)


def parse_pack(text: str | None) -> dict[str, float]:
    """'2 x 250 g' -> {'g': 500}; '6 Stück | 330 g' -> beides."""
    sizes: dict[str, float] = {}
    for multi, number, unit in _PACK_RE.findall(text or ""):
        dim, factor = UNITS[unit.lower()]
        if dim == "small":
            dim = "piece"
        sizes.setdefault(dim, int(multi or 1) * to_float(number) * factor)
    return sizes


def packs_needed(
    key: str, amounts: dict[str, float], pack_text: str | None
) -> tuple[int, bool]:
    """Packungen (immer aufgerundet) und ob die Zahl belastbar ist."""
    pack = parse_pack(pack_text)
    weight = next(
        (PIECE_WEIGHT[t] for t in reversed(key.split()) if t in PIECE_WEIGHT), None
    )
    total = 0.0
    certain = True
    for dim, amount in amounts.items():
        if dim == "small" or amount <= 0:
            continue
        if dim == "pack":
            total += amount
        elif dim in pack and pack[dim]:
            total += amount / pack[dim]
        elif dim == "g" and pack.get("ml"):
            total += amount / pack["ml"]
        elif dim == "ml" and pack.get("g"):
            # Loeffelmass zu Gewicht: grob 1 ml = 1 g.
            total += amount / pack["g"]
        elif dim == "piece" and pack.get("g") and weight:
            total += amount * weight / pack["g"]
        elif dim == "g" and pack.get("piece") and weight:
            total += amount / (pack["piece"] * weight)
        elif dim == "piece" and not pack:
            total += amount
        else:
            certain = False
    return max(1, math.ceil(total - 1e-6)), certain


def name_score(query: str, product: str) -> float:
    """0..1: Wie gut passt der Produktname zur Zutat?"""
    wanted, found = tokens(query), tokens(product)
    if not wanted or not found:
        return 0.0
    points = 0.0
    for word in wanted:
        if word in found:
            points += 1
        elif any(f.endswith(word) for f in found):
            points += 0.8  # Weizenmehl passt zu Mehl
        elif any(f.startswith(word) for f in found):
            points += 0.35  # Tomatenmark passt schlecht zu Tomaten
        elif any(word.endswith(f) and len(f) > 3 for f in found):
            points += 0.4
    score = points / len(wanted)
    if (hit := OFF_TOPIC.search(product)) and not OFF_TOPIC.search(query):
        if stem(hit[0]) not in wanted:
            score -= 0.4
    return max(0.0, score - 0.02 * max(0, len(found) - len(wanted)))


def rank(
    query: str, key: str, amounts: dict[str, float], products: list[dict]
) -> list[dict]:
    """Bester Name zuerst, dann passende Packung, dann guenstiger."""
    rated = []
    for index, product in enumerate(products):
        count, certain = packs_needed(key, amounts, product.get("unit_quantity"))
        score = name_score(query, product["name"])
        cost = (product.get("price") or 0) * count
        rated.append(
            (
                (
                    not product.get("available", True),
                    -round(score * 5),
                    not certain,
                    count > 4,
                    cost or 10**9,
                    index,
                ),
                {
                    **product,
                    "count": count,
                    "certain": certain,
                    "score": round(score, 2),
                },
            )
        )
    rated.sort(key=lambda x: x[0])
    return [product for _, product in rated]
