"""Rezepte aus HTML (schema.org) oder freiem Text lesen."""

from __future__ import annotations

from html import unescape
from html.parser import HTMLParser
import json
import re
from typing import Any


class RecipeError(Exception):
    """Fehler mit einer Meldung fuer den Benutzer."""


class _Collector(HTMLParser):
    """Sammelt JSON-LD-Bloecke, Titel und Microdata-Zutaten."""

    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.blocks: list[str] = []
        self.title = ""
        self.image = ""
        self.micro: list[str] = []
        self.micro_yield = ""
        self._target: str | None = None
        self._tag = ""
        self._depth = 0
        self._buffer: list[str] = []

    def handle_starttag(self, tag, attrs):
        data = {k: v or "" for k, v in attrs}
        if self._target:
            if tag == self._tag:
                self._depth += 1
            return
        prop = data.get("itemprop", "").lower()
        if tag == "meta" and data.get("property", "").lower() == "og:image":
            self.image = self.image or data.get("content", "")
        if tag == "script" and "ld+json" in data.get("type", "").lower():
            self._start("ld", tag)
        elif tag == "title" and not self.title:
            self._start("title", tag)
        elif prop in ("recipeingredient", "ingredients"):
            if data.get("content"):
                self.micro.append(data["content"])
            else:
                self._start("micro", tag)
        elif prop == "recipeyield" and not self.micro_yield:
            if data.get("content"):
                self.micro_yield = data["content"]
            else:
                self._start("yield", tag)

    def _start(self, target: str, tag: str) -> None:
        self._target, self._tag, self._depth, self._buffer = target, tag, 1, []

    def handle_data(self, data):
        if self._target:
            self._buffer.append(data)

    def handle_endtag(self, tag):
        if not self._target or tag != self._tag:
            return
        self._depth -= 1
        if self._depth:
            return
        text = "".join(self._buffer)
        if self._target == "ld":
            self.blocks.append(text)
        else:
            text = re.sub(r"\s+", " ", text).strip()
            if self._target == "title":
                self.title = text
            elif self._target == "micro" and text:
                self.micro.append(text)
            elif self._target == "yield":
                self.micro_yield = text
        self._target = None


def _find_recipe(node: Any, depth: int = 0) -> dict | None:
    if depth > 12:
        return None
    if isinstance(node, list):
        for child in node:
            if found := _find_recipe(child, depth + 1):
                return found
    elif isinstance(node, dict):
        kind = node.get("@type", "")
        kinds = kind if isinstance(kind, list) else [kind]
        if any(str(k).lower().endswith("recipe") for k in kinds) and (
            node.get("recipeIngredient") or node.get("ingredients")
        ):
            return node
        for child in node.values():
            if isinstance(child, (dict, list)) and (
                found := _find_recipe(child, depth + 1)
            ):
                return found
    return None


def _text(value: Any) -> str:
    if isinstance(value, dict):
        value = value.get("name") or value.get("@value") or value.get("text") or ""
    text = re.sub(r"<[^>]+>", " ", unescape(unescape(str(value or ""))))
    return re.sub(r"\s+", " ", text).strip()


def parse_yield(value: Any) -> tuple[float | None, str]:
    """Liefert Anzahl und Art: 'portion' oder 'stück' (Kuchen, Kekse ...)."""
    values = [_text(v) for v in (value if isinstance(value, list) else [value])]
    values = [v for v in values if v]
    joined = " ".join(values).lower()
    match = next((m for v in values if (m := re.search(r"\d+(?:[.,]\d+)?", v))), None)
    if not match:
        return None, "portion"
    number = float(match[0].replace(",", "."))
    if not 0 < number <= 200:
        return None, "portion"
    pieces = re.search(
        r"stück|blech|form|kuchen|torte|keks|muffin|glas|gläser|laib|brot", joined
    )
    persons = re.search(r"portion|person|serving|pers\b", joined)
    return number, "stück" if pieces and not persons else "portion"


def _image(value: Any) -> str:
    """Erste brauchbare Bildadresse; nur https, sonst blockt der Browser."""
    if isinstance(value, list):
        return next((url for v in value if (url := _image(v))), "")
    if isinstance(value, dict):
        value = value.get("url") or value.get("contentUrl")
    url = str(value or "").strip()
    return url if re.match(r"https://[^\s\"']+$", url) and len(url) <= 1000 else ""


def parse_html(html: str, url: str = "") -> dict:
    """Rezept aus einer Webseite lesen."""
    collector = _Collector()
    collector.feed(html)
    recipe = None
    for block in collector.blocks:
        block = re.sub(r"^\s*(?:<!--|//<!\[CDATA\[)|(?:-->|//\]\]>)\s*$", "", block)
        try:
            recipe = _find_recipe(json.loads(block, strict=False))
        except ValueError:
            continue
        if recipe:
            break
    if recipe:
        raw = recipe.get("recipeIngredient") or recipe.get("ingredients")
        if isinstance(raw, str):
            raw = re.split(r"\n|<br\s*/?>", raw)
        lines = [_text(x) for x in raw]
        servings, kind = parse_yield(recipe.get("recipeYield") or recipe.get("yield"))
        title = _text(recipe.get("name")) or collector.title
    else:
        lines = collector.micro
        servings, kind = parse_yield(collector.micro_yield)
        title = collector.title
    lines = [line for line in lines if line][:100]
    if not lines:
        raise RecipeError(
            "Auf dieser Seite stehen keine maschinenlesbaren Zutaten. "
            "Kopiere die Zutaten und füge sie als Text ein."
        )
    return {
        "title": title[:150] or "Rezept",
        "url": url,
        "source": "link",
        "image": _image((recipe or {}).get("image")) or _image(collector.image),
        "ingredients": lines,
        "servings": servings,
        "yield_kind": kind,
    }


# Zwischenueberschriften wie "Für den Teig".
SECTION = re.compile(r"^für (?:den|die|das) [\w-]+$", re.I)


def parse_text(text: str, title: str = "") -> dict:
    """Rezept aus eingefuegtem oder erkanntem Text lesen."""
    lines: list[str] = []
    servings: float | None = None
    kind = "portion"
    for raw in text.splitlines():
        line = re.sub(r"\s+", " ", raw).strip()
        if not re.search(r"[^\W\d_]{2}", line):
            continue  # Leer, nur Zeichen oder nur eine Zahl.
        if re.match(
            r"^(?:zubereitung|anleitung|so geht'?s|arbeitsschritte)\b", line, re.I
        ):
            break
        header = re.search(r"(\d+)\s*(portion|person|stück\b)", line, re.I)
        if header and (
            re.match(r"^(?:zutaten|für|fuer|ergibt|reicht|portionen)\b", line, re.I)
            or re.fullmatch(r"\d+\s*(?:portion|person)(?:en)?\W*", line, re.I)
        ):
            servings, kind = parse_yield(line)
            continue
        if re.match(r"^zutaten\b\W*$", line, re.I) or line.endswith(":") or SECTION.match(line):
            continue
        lines.append(line)
    if not lines:
        raise RecipeError("Im Text wurden keine Zutaten gefunden.")
    return {
        "title": title.strip()[:150] or "Eigenes Rezept",
        "url": "",
        "source": "text",
        "image": "",
        "ingredients": lines[:100],
        "servings": servings,
        "yield_kind": kind,
    }
