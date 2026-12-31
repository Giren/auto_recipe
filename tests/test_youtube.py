"""Tests fuer Videobeschreibungen; Texte sind erfunden, der Aufbau ist echt."""

import pytest

from core.ingredients import parse_line
from core.recipe import RecipeError, parse_html, parse_text
from core.youtube import clean_title, ingredient_lines, parse_video, read_next, video_id

ID = "abcdefghijk"


@pytest.mark.parametrize(
    ("url", "expected"),
    [
        (f"https://www.youtube.com/watch?v={ID}&t=5s", ID),
        (f"https://youtu.be/{ID}?si=xyz", ID),
        (f"https://m.youtube.com/shorts/{ID}", ID),
        (f"https://youtube.com/live/{ID}", ID),
        ("https://www.youtube.com/@kanal", None),
        (f"https://notyoutube.com/watch?v={ID}", None),
    ],
)
def test_video_id(url, expected):
    assert video_id(url) == expected


def test_section_with_noise():
    text = """Mein Kochbuch: https://example.com/buch

🗒️ Unsere Zutaten (für 4 Portionen):
*Für das Curry*
• 500 g Hähnchenbrust
• 2 Dosen
Kokosmilch (800 ml)
Salz, Pfeffer

Außerdem:
1 Tl Kurkuma, 1/2 Tl Kreuzkümmel

⏱️ Kapitelmarken im Video:
00:00 Einleitung
Folgt mir auf Instagram"""
    recipe = parse_video(ID, "Curry 🍛 | cremig | Kanal", text)
    assert recipe["title"] == "Curry"
    assert recipe["servings"] == 4
    assert recipe["url"] == f"https://www.youtube.com/watch?v={ID}"
    assert recipe["ingredients"] == [
        "500 g Hähnchenbrust",
        "2 Dosen Kokosmilch (800 ml)",
        "Salz, Pfeffer",
        "1 Tl Kurkuma",
        "1/2 Tl Kreuzkümmel",
    ]


def test_without_header_and_translation():
    text = """Hallo ihr Lieben, heute backen wir!

Teig:
500 g Mehl
250 ml Wasser
Salz
2 EL Öl

Teig:
500 g flour
250 ml water

Nährwerte: 300 kcal"""
    assert ingredient_lines(text) == ["500 g Mehl", "250 ml Wasser", "Salz", "2 EL Öl"]


def test_inline_list_and_missing():
    assert ingredient_lines("Zutaten: 500 g Mehl, 1,5 l Milch, 2 Eier") == [
        "500 g Mehl",
        "1,5 l Milch",
        "2 Eier",
    ]
    with pytest.raises(RecipeError):
        parse_video(ID, "x", "Das Rezept gibt es hier: https://example.com")


def test_next_response():
    data = {"a": [{"videoPrimaryInfoRenderer": {"title": {"runs": [{"text": "T"}]}}},
                  {"videoSecondaryInfoRenderer": {"attributedDescription": {"content": "D"}}}]}  # fmt: skip
    assert read_next(data) == ("T", "D")
    assert clean_title("🍕🍕") == "🍕🍕"


@pytest.mark.parametrize(
    ("line", "expected"),
    [
        ("3 Möhren (ca. 250 g)", [("Möhren", {"g": 250})]),
        ("2 Dosen Kokosmilch (800 ml)", [("Kokosmilch", {"ml": 800})]),
        ("90 g Lauch / Porree (½ Stange)", [("Lauch", {"g": 90})]),
        ("Paprika (edelsüß)", [("Paprikapulver", {"small": 0})]),
        ("1 gestr. TL Salz", [("Salz", {"ml": 5})]),
        ("Salz, Pfeffer", [("Salz", {"small": 0}), ("Pfeffer", {"small": 0})]),
        ("Butter, weich", [("Butter", {"small": 0})]),
    ],
)
def test_lines(line, expected):
    assert [(i.name, i.amounts) for i in parse_line(line)] == expected


def test_text_skips_blank_and_symbols():
    recipe = parse_text("Zutaten\n \u00a0\n|\n12\nFür den Teig\n250 g Mehl\n--")
    assert recipe["ingredients"] == ["250 g Mehl"]


def test_html_image():
    html = """<script type="application/ld+json">{"@type":"Recipe","name":"A",
    "image":[{"@type":"ImageObject","url":"http://x.de/a.jpg"},"https://x.de/b.jpg"],
    "recipeIngredient":["1 Ei"]}</script>"""
    assert parse_html(html)["image"] == "https://x.de/b.jpg"
