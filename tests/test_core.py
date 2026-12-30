"""Tests der Fachlogik."""

import pytest

from core.ingredients import aggregate, parse_line
from core.matching import name_score, packs_needed, parse_pack, rank
from core.recipe import RecipeError, parse_html, parse_text


@pytest.mark.parametrize(
    ("line", "name", "amounts"),
    [
        ("250 g Mehl", "Mehl", {"g": 250}),
        ("200ml Sahne", "Sahne", {"ml": 200}),
        ("1,5 kg Kartoffeln, festkochend", "Kartoffeln", {"g": 1500}),
        ("1/2 TL Zimt", "Zimt", {"ml": 2.5}),
        ("1 ½ EL Olivenöl", "Olivenöl", {"ml": 22.5}),
        ("2-3 große Möhren", "Möhren", {"piece": 3}),
        ("1 große Zwiebel(n), gewürfelt", "Zwiebel", {"piece": 1}),
        ("2 Dosen gehackte Tomaten (à 400 g)", "gehackte Tomaten", {"g": 800}),
        ("1 Dose/n Kidneybohnen", "Kidneybohnen", None),
        ("1 Bund Petersilie, gehackt", "Petersilie", {"pack": 1}),
        ("2 Zehen Knoblauch", "Knoblauch", {"small": 2}),
        ("3 Knoblauchzehe(n)", "Knoblauch", {"small": 3}),
        ("2 Ei(er)", "Eier", {"piece": 2}),
        ("etwas Butter", "Butter", {"small": 0}),
        ("Öl zum Braten", "Öl", {"small": 0}),
        ("eine Prise Zucker", "Zucker", {"small": 1}),
        ("500 g Hackfleisch, gemischt", "Hackfleisch", {"g": 500}),
        ("1 Pck. Vanillezucker", "Vanillezucker", {"pack": 1}),
        ("4 Stange(n) Lauch", "Lauch", {"piece": 4}),
    ],
)
def test_parse_line(line, name, amounts):
    (item,) = parse_line(line)
    assert item.name == name
    if amounts is not None:
        assert item.amounts == pytest.approx(amounts)


def test_split_and_noise():
    assert [i.name for i in parse_line("Salz und Pfeffer")] == ["Salz", "Pfeffer"]
    assert parse_line("---") == []
    assert parse_line("12") == []


def test_aggregate_adds_before_rounding():
    items = aggregate(
        [(["200 g Sahne", "1 Zwiebel"], 1), (["200 g Sahne", "2 Zwiebeln"], 1)]
    )
    assert [(i.key, i.amounts) for i in items] == [
        ("sahn", {"g": 400}),
        ("zwiebel", {"piece": 3}),
    ]
    assert packs_needed("sahn", items[0].amounts, "400 g")[0] == 1


@pytest.mark.parametrize(
    ("text", "sizes"),
    [
        ("500 g", {"g": 500}), ("500g", {"g": 500}), ("1L", {"ml": 1000}),
        ("6 x 1.5L", {"ml": 9000}), ("2 x 250 g", {"g": 500}),
        ("6 Stück", {"piece": 6}), ("4 Stück | 330 g", {"piece": 4, "g": 330}),
        ("1 Bund", {"pack": 1}), (None, {}),
    ],
)  # fmt: skip
def test_parse_pack(text, sizes):
    assert parse_pack(text) == sizes


@pytest.mark.parametrize(
    ("key", "amounts", "pack", "count", "certain"),
    [
        ("mehl", {"g": 250}, "500 g", 1, True),
        ("mehl", {"g": 520}, "500 g", 2, True),
        ("mehl", {"g": 500}, "500 g", 1, True),
        ("zwiebel", {"piece": 3}, "1 kg", 1, True),
        ("eier", {"piece": 12}, "10 Stück", 2, True),
        ("tomat", {"pack": 2}, "400 g", 2, True),
        ("salz", {"small": 3}, "500 g", 1, True),
        ("artischock", {"piece": 3}, "300 g", 1, False),
        ("sahn", {"ml": 400}, "200 g", 2, True),
        ("lauch", {"piece": 2}, None, 2, True),
    ],
)
def test_packs(key, amounts, pack, count, certain):
    assert packs_needed(key, amounts, pack) == (count, certain)


def test_ranking_prefers_name_then_pack_then_price():
    def product(pid, name, unit, price, available=True):
        return dict(
            id=pid, name=name, unit_quantity=unit, price=price, available=available
        )

    ranked = rank(
        "Mehl",
        "mehl",
        {"g": 500},
        [
            product("mark", "Mehlspeisen Mix", "500 g", 50),
            product("teuer", "Weizenmehl Type 405", "1 kg", 199),
            product("gut", "Weizenmehl Type 550", "1 kg", 89),
            product("weg", "Mehl", "1 kg", 10, available=False),
        ],
    )
    assert [p["id"] for p in ranked] == ["gut", "teuer", "mark", "weg"]
    assert name_score("Tomaten", "Rispentomaten") > name_score("Tomaten", "Tomatenmark")
    assert name_score("Paprika", "Paprika rot") > name_score("Paprika", "Paprika Chips")


HTML = """<html><head><title>x</title><script type="application/ld+json">
{"@context":"https://schema.org","@graph":[{"@type":"WebPage"},{"@type":["Recipe"],
"name":"K&auml;se-Lasagne","recipeYield":["4","4 Portionen"],
"recipeIngredient":["500 g Hackfleisch","1 Dose Tomaten"]}]}
</script></head></html>"""


def test_html_json_ld():
    recipe = parse_html(HTML, "https://example.com")
    assert recipe["title"] == "Käse-Lasagne"
    assert recipe["servings"] == 4 and recipe["yield_kind"] == "portion"
    assert recipe["ingredients"] == ["500 g Hackfleisch", "1 Dose Tomaten"]


def test_html_microdata_and_missing():
    html = '<ul><li itemprop="recipeIngredient"><b>2</b> Eier</li></ul><span itemprop="recipeYield">12 Stück</span>'
    recipe = parse_html(html)
    assert recipe["ingredients"] == ["2 Eier"]
    assert (recipe["servings"], recipe["yield_kind"]) == (12, "stück")
    with pytest.raises(RecipeError):
        parse_html("<p>Nichts</p>")


def test_text():
    recipe = parse_text(
        "Zutaten für 2 Personen:\n250 g Nudeln\n\n1 Zwiebel\nZubereitung\nAlles kochen"
    )
    assert recipe["servings"] == 2
    assert recipe["ingredients"] == ["250 g Nudeln", "1 Zwiebel"]
    assert parse_text("250 g Nudeln")["servings"] is None
