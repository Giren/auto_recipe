"""Rezepte aus der Beschreibung von YouTube-Videos lesen."""

from __future__ import annotations

import re
from typing import Any
from urllib.parse import parse_qs, urlsplit

from .ingredients import QTY_RE, UNITS
from .recipe import RecipeError, parse_text

_ID = re.compile(r"[\w-]{11}")
_HEADER = re.compile(
    r"^\W*(?:\w+\s+){0,2}"
    r"(?:zutaten(?:liste)?|einkaufsliste|ingredients|(?:brauchst|braucht|benötigst|benötigt)\b)"
    r"[^:]{0,60}?(?::|$|(?=\())",
    re.I,
)
_STOP = re.compile(
    r"^\W*(?:zubereitung|anleitung|so geht|arbeitsschritte|schritt\b|nährwerte|kapitel"
    r"|instructions|(?:hier )?in diesem video|nutrition|kalorien|brennwert|directions|method\b|preparation|viel spaß|guten appetit|folgt?\b"
    r"|abonnier|musik\b|equipment|küchenhelfer|mein[e]? (?:kamera|equipment|küchen)"
    r"|werbung|\*?affiliate|links?\b|social|instagram|facebook|tiktok)",
    re.I,
)
_NOISE = re.compile(r"https?://|www\.|[#@]\w|^\W*\d{1,2}:\d{2}\b", re.I)
_OTHER = re.compile(
    r"\d\s*(?:°|grad\b|minuten\b|min\b)|auflaufform|"
    r"\d\s*(?:kcal|kj)\b|\d\s*g\s+(?:kohlenhydrate|eiwei(?:ß|ss)|fett|protein)\b", re.I
)
_BULLET = re.compile(r"^[^\w½⅓⅔¼¾⅛(]+")


def video_id(url: str) -> str | None:
    """Kennung des Videos aus allen ueblichen YouTube-Adressen."""
    parts = urlsplit(url)
    host = (parts.hostname or "").lower()
    path = [p for p in parts.path.split("/") if p]
    found = ""
    if host == "youtu.be" and path:
        found = path[0]
    elif host == "youtube.com" or host.endswith(".youtube.com"):
        if path[:1] == ["watch"]:
            found = parse_qs(parts.query).get("v", [""])[0]
        elif len(path) > 1 and path[0] in ("shorts", "live", "embed", "v"):
            found = path[1]
    return found if _ID.fullmatch(found) else None


def is_youtube(url: str) -> bool:
    """Auch Kanaele und Playlists, die kein einzelnes Video sind."""
    host = (urlsplit(url).hostname or "").lower()
    return host == "youtu.be" or host == "youtube.com" or host.endswith(".youtube.com")


def read_player(data: dict[str, Any]) -> tuple[str, str]:
    """Titel und Beschreibung aus der Antwort 'player'."""
    details = data.get("videoDetails") or {}
    return details.get("title") or "", details.get("shortDescription") or ""


def read_next(data: Any) -> tuple[str, str]:
    """Titel und Beschreibung aus der Antwort 'next'."""
    title = description = ""
    stack = [data]
    while stack:
        node = stack.pop()
        if isinstance(node, list):
            stack.extend(node)
        elif isinstance(node, dict):
            if primary := node.get("videoPrimaryInfoRenderer"):
                runs = (primary.get("title") or {}).get("runs") or []
                title = "".join(r.get("text", "") for r in runs)
            if secondary := node.get("videoSecondaryInfoRenderer"):
                attributed = secondary.get("attributedDescription") or {}
                description = attributed.get("content") or ""
            stack.extend(node.values())
    return title, description


def _has_quantity(line: str) -> bool:
    match = QTY_RE.match(line)
    return bool(match and re.match(r"[^\W\d_]", line[match.end() :]))


def _only_amount(line: str) -> bool:
    """'2 Dosen' oder '1 Packung (500 g)': der Name steht in der naechsten Zeile."""
    match = QTY_RE.match(line)
    rest = re.sub(r"\([^)]*\)", "", line[match.end() :]).strip(" .") if match else "-"
    return not rest or rest.lower() in UNITS


def _has_unit(line: str) -> bool:
    match = QTY_RE.match(line)
    word = re.match(r"[^\W\d_]+", line[match.end() :]) if match else None
    return bool(word and word[0].lower() in UNITS)


def _split(text: str) -> list[str]:
    """'500 g Mehl, 2 Eier, Salz' in einzelne Zutaten trennen."""
    parts = [p.strip(" .") for p in re.split(r"\s*,\s+|;\s*|\s+[|•·]\s+", text)]
    return parts if sum(_has_quantity(p) for p in parts) >= 2 else [text]


def _read_block(lines: list[str]) -> list[str]:
    """Zeilen lesen, bis etwas anderes als Zutaten kommt."""
    found: list[str] = []
    headings: set[str] = set()
    gap = False
    for raw in lines:
        if not raw:
            gap = True
            continue
        if _STOP.match(raw) or _OTHER.search(raw):
            break
        text = re.sub(r"^ca\.?\s+(?=\d)", "", _BULLET.sub("", raw), flags=re.I)
        if _NOISE.search(raw):
            if found:
                break
            continue
        parts = _split(text)
        if text.endswith(":") or re.fullmatch(r"\*.+\*", raw):
            # Kommt 'Für den Teig:' ein zweites Mal, folgt die Uebersetzung.
            if text.lower() in headings:
                break
            headings.add(text.lower())
        elif found and _only_amount(found[-1]) and not _has_quantity(text):
            found[-1] += f" {text}"
        elif any(_has_quantity(p) for p in parts):
            found += parts
        elif len(text) > 70 or re.search(r"[!?]|\.$", text):
            if found:
                break
        elif gap and found and raw == text and len(text.split()) > 3:
            break  # Neuer Absatz ohne Menge und Aufzaehlungszeichen.
        elif text:
            found.append(text)
        gap = False
    return found


def _score(lines: list[str]) -> int:
    return sum(_has_quantity(x) for x in lines)


def ingredient_lines(description: str) -> list[str]:
    """Die Zutaten aus der Beschreibung; das Drumherum bleibt weg."""
    lines = [re.sub(r"\s+", " ", x).strip() for x in description.splitlines()]
    best: list[str] = []
    for index, line in enumerate(lines):
        if not (header := _HEADER.match(line)):
            continue
        rest = line[header.end() :].strip(" :")
        found = [p for p in _split(rest) if _has_quantity(p)]
        if re.match(r"\(|(?:für|ergibt)\b", rest, re.I):
            found = []
        found += _read_block(lines[index + 1 :])
        serving = re.search(r"\d+\s*(?:portion|person|stück)\w*", line, re.I)
        if _score(found) > _score(best):
            best = ([f"Zutaten für {serving[0]}"] if serving else []) + found
    if best:
        return best
    # Ohne Ueberschrift: ab der ersten Zeile mit Menge und Einheit.
    for index, line in enumerate(lines):
        if _NOISE.search(line) or len(line) > 90:
            continue
        if _has_unit(_BULLET.sub("", line)):
            start = index
            while start and lines[start - 1] and not _NOISE.search(lines[start - 1]):
                start -= 1
            block = _read_block(lines[start:])
            if sum(_has_unit(x) for x in block) >= 2:
                return block
    return []


def clean_title(title: str) -> str:
    """'Curry 🍛 | cremig | Mein Kanal' wird zu 'Curry'."""
    plain = re.sub(r"[\U0001F000-\U0001FAFF\u2600-\u27BF\uFE0F\u200D]", "", title)
    first = re.split(r"\s+[|►]\s+", plain)[0]
    return re.sub(r"\s+", " ", first).strip(" -–|") or title.strip()


def parse_video(identifier: str, title: str, description: str) -> dict:
    """Rezept aus Titel und Beschreibung bauen."""
    lines = ingredient_lines(description)
    if not lines:
        raise RecipeError(
            "In der Beschreibung dieses Videos stehen keine Zutaten. "
            "Oft ist dort das Rezept verlinkt, dann nimm diesen Link."
        )
    recipe = parse_text("\n".join(lines), clean_title(title))
    if not recipe["servings"] and (
        match := re.search(
            r"(?:für|ergibt)\s+(?:ca\.?\s+)?(?:\d+\s*[-–]\s*)?(\d+)\s*(?:portion|person)",
            description,
            re.I,
        )
    ):
        recipe["servings"] = float(match[1]) or None
    return {
        **recipe,
        "url": f"https://www.youtube.com/watch?v={identifier}",
        "source": "youtube",
        "image": f"https://i.ytimg.com/vi/{identifier}/hqdefault.jpg",
    }
