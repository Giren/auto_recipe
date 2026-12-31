"""Prueft jedes Beispielrezept bis zur Einkaufsliste.

Ein neues Beispiel braucht nur zwei Dateien: das Rezept und eine gleichnamige JSON-Datei
mit dem erwarteten Ergebnis. Die Fotos selbst liest fotos.test.mjs, hier geht es mit dem
erkannten Text weiter.
"""

import json
from pathlib import Path

import pytest

from core.ingredients import aggregate
from core.recipe import RecipeError, parse_html, parse_text
from core.youtube import parse_video

EXAMPLES = Path(__file__).parent / "beispiele"
CASES = sorted(
    p for p in EXAMPLES.glob("*/*") if p.suffix in (".html", ".txt", ".jpg", ".png")
)


def read(path: Path, expected: dict) -> dict:
    """Beispiel mit demselben Code lesen wie die Integration."""
    if path.suffix == ".html":
        return parse_html(path.read_text("utf-8"), "https://beispiel.de/rezept")
    if path.suffix == ".txt":
        title, _, description = path.read_text("utf-8").partition("\n")
        return parse_video("abcdefghijk", title, description)
    return parse_text("\n".join(expected["text"]), expected["titel"])


def summary(recipe: dict) -> dict:
    """Das Ergebnis in der Form der JSON-Dateien."""
    return {
        "titel": recipe["title"],
        "portionen": recipe["servings"],
        "zutaten": recipe["ingredients"],
        "einkauf": {
            item.name: {dim: round(value, 2) for dim, value in item.amounts.items()}
            for item in aggregate([(recipe["ingredients"], 1)])
        },
    }


def test_every_kind_has_examples():
    assert {p.parent.name for p in CASES} == {"links", "youtube", "fotos"}


@pytest.mark.parametrize("path", CASES, ids=lambda p: f"{p.parent.name}/{p.stem}")
def test_example(path):
    expected = json.loads(path.with_suffix(".json").read_text("utf-8"))
    if "fehler" in expected:
        with pytest.raises(RecipeError, match=expected["fehler"]):
            read(path, expected)
        return
    result = summary(read(path, expected))
    assert result == {key: expected[key] for key in result}
