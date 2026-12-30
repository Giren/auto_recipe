"""Zustand: gesammelte Rezepte, Verlauf, Vorraete, gemerkte Produkte."""

from __future__ import annotations

from collections.abc import Callable
import re
from typing import Any
import uuid

from homeassistant.core import Event, HomeAssistant, callback
from homeassistant.helpers.storage import Store
from homeassistant.util import dt as dt_util

from .const import DEFAULT_PANTRY, DEFAULT_PORTIONS, DOMAIN, HISTORY_LIMIT
from .core.ingredients import aggregate, make_key
from .core.matching import name_score, rank
from .core.recipe import RecipeError, parse_html, parse_text
from .fetch import check_url, fetch_html
from .picnic import PicnicCart, PicnicError, PicnicTimeout

PRODUCT_FIELDS = ("id", "name", "unit_quantity", "price", "image_id")


class RecipeManager:
    """Gemeinsamer Zustand fuer alle Benutzer."""

    def __init__(self, hass: HomeAssistant) -> None:
        self.hass = hass
        self.picnic = PicnicCart(hass)
        self._store: Store[dict[str, Any]] = Store(hass, 1, DOMAIN, private=True)
        self._listeners: set[Callable[[], None]] = set()
        self.data: dict[str, Any] = {}

    async def async_load(self) -> None:
        """Gespeicherten Stand laden."""
        self.data = {
            "collection": [],
            "history": [],
            "pantry": list(DEFAULT_PANTRY),
            "remembered": {},
            **(await self._store.async_load() or {}),
        }

    @callback
    def state(self) -> dict[str, Any]:
        """Stand fuer die Oberflaeche."""
        return {**self.data, "picnic_ready": self.picnic.ready}

    @callback
    def subscribe(self, listener: Callable[[], None]) -> Callable[[], None]:
        """Bei Aenderungen benachrichtigen."""
        self._listeners.add(listener)
        return lambda: self._listeners.discard(listener)

    async def _changed(self) -> None:
        await self._store.async_save(self.data)
        for listener in list(self._listeners):
            listener()

    # --- Rezepte -----------------------------------------------------------

    async def _collect(self, recipe: dict[str, Any]) -> None:
        servings = recipe.get("servings")
        pieces = recipe.get("yield_kind") == "stück"
        self.data["collection"].append(
            {
                **recipe,
                "id": uuid.uuid4().hex,
                # Kuchen und Kekse nicht auf vier Stueck herunterrechnen.
                "target": servings if pieces and servings else DEFAULT_PORTIONS,
            }
        )
        await self._changed()

    def _check_duplicate(self, url: str) -> None:
        if any(r.get("url") == url for r in self.data["collection"]):
            raise RecipeError("Dieses Rezept ist schon in der Sammlung.")

    async def import_url(self, url: str) -> None:
        """Rezept von einer Webseite sammeln."""
        url = url.strip()
        if "://" not in url:
            url = f"https://{url}"
        check_url(url)
        self._check_duplicate(url)
        html, final_url = await fetch_html(url)
        recipe = await self.hass.async_add_executor_job(parse_html, html, final_url)
        self._check_duplicate(final_url)
        await self._collect(recipe)

    async def import_text(self, text: str, title: str) -> None:
        """Rezept aus Text sammeln."""
        await self._collect(parse_text(text, title))

    async def handle_share(self, event: Event) -> None:
        """'Teilen -> Home Assistant' vom Handy."""
        shared = " ".join(
            str(event.data.get(k) or "") for k in ("url", "text", "entered")
        )
        if not (match := re.search(r"https?://[^\s<>\"']+", shared)):
            return
        url = match[0].rstrip(".,;)")
        try:
            await self.import_url(url)
        except RecipeError as err:
            if any(r.get("url") == url for r in self.data["collection"]):
                return
            self.data["collection"].append(
                {
                    "id": uuid.uuid4().hex,
                    "title": str(event.data.get("subject") or url)[:150],
                    "url": url,
                    "ingredients": [],
                    "servings": None,
                    "yield_kind": "portion",
                    "target": DEFAULT_PORTIONS,
                    "error": str(err),
                }
            )
            await self._changed()

    def _recipe(self, recipe_id: str) -> dict[str, Any]:
        for recipe in self.data["collection"]:
            if recipe["id"] == recipe_id:
                return recipe
        raise RecipeError("Das Rezept ist nicht mehr in der Sammlung.")

    async def update_recipe(self, recipe_id: str, changes: dict[str, Any]) -> None:
        """Portionen oder Zutaten aendern."""
        recipe = self._recipe(recipe_id)
        recipe.update(changes)
        if recipe["ingredients"]:
            recipe.pop("error", None)
        await self._changed()

    async def remove_recipe(self, recipe_id: str) -> None:
        """Aus der Sammlung nehmen."""
        self.data["collection"].remove(self._recipe(recipe_id))
        await self._changed()

    async def reuse(self, recipe_id: str) -> None:
        """Rezept aus dem Verlauf erneut sammeln."""
        for recipe in self.data["history"]:
            if recipe["id"] == recipe_id:
                copy = {k: v for k, v in recipe.items() if k != "ordered"}
                self.data["collection"].append({**copy, "id": uuid.uuid4().hex})
                await self._changed()
                return
        raise RecipeError("Das Rezept ist nicht mehr im Verlauf.")

    # --- Einkauf -----------------------------------------------------------

    def _is_pantry(self, key: str) -> bool:
        words = set(key.split())
        return any(set(make_key(p).split()) <= words for p in self.data["pantry"])

    async def plan(self) -> dict[str, Any]:
        """Alle Zutaten der Sammlung, addiert und umgerechnet."""
        recipes = [r for r in self.data["collection"] if r["ingredients"]]
        if not recipes:
            raise RecipeError("Es ist noch kein Rezept gesammelt.")
        for recipe in recipes:
            if not recipe["servings"]:
                raise RecipeError(
                    f"Bei „{recipe['title']}“ fehlt, für wie viele Portionen es gilt."
                )
        items = aggregate(
            [(r["ingredients"], r["target"] / r["servings"]) for r in recipes]
        )
        cart = await self.picnic.cart()
        return {
            "recipe_ids": [r["id"] for r in recipes],
            "cart": cart,
            "items": [{**i.as_dict(), "pantry": self._is_pantry(i.key)} for i in items],
        }

    async def search(
        self, key: str, term: str, amounts: dict[str, float]
    ) -> dict[str, Any]:
        """Produkte zu einer Zutat, das gemerkte zuerst."""
        products = rank(term, key, amounts, await self.picnic.search(term))
        remembered = self.data["remembered"].get(key)
        if remembered:
            wanted = remembered["id"]
            if not any(p["id"] == wanted for p in products):
                extra = await self.picnic.search(remembered["name"])
                products += rank(
                    term, key, amounts, [p for p in extra if p["id"] == wanted]
                )
            products.sort(key=lambda p: p["id"] != wanted)
            for product in products:
                product["remembered"] = product["id"] == wanted
        selected = None
        if products and products[0]["available"]:
            first = products[0]
            if first.get("remembered") or name_score(term, first["name"]) >= 0.3:
                selected = first["id"]
        return {"products": products[:12], "selected": selected}

    async def add_to_cart(
        self, items: list[dict[str, Any]], recipe_ids: list[str], retry: bool
    ) -> list[dict[str, Any]]:
        """Produkte hinzufuegen; danach wandern die Rezepte in den Verlauf."""
        done = [r for r in self.data["collection"] if r["id"] in recipe_ids]
        if not retry:
            if len(done) != len(set(recipe_ids)) or not done:
                raise RecipeError(
                    "Die Sammlung hat sich geändert, vielleicht wurde sie schon "
                    "in den Warenkorb gelegt. Prüfe die Liste noch einmal."
                )
            # Sofort herausnehmen, damit niemand parallel dasselbe bestellt.
            self.data["collection"] = [
                r for r in self.data["collection"] if r["id"] not in recipe_ids
            ]
        results = []
        for item in items:
            product = item["product"]
            result = {"key": item["key"], "ok": True, "unclear": False, "error": None}
            try:
                await self.picnic.add(product["id"], item["count"])
            except PicnicTimeout:
                result.update(
                    ok=False,
                    unclear=True,
                    error="Keine Antwort. Prüfe in der Picnic-App, ob es angekommen ist.",
                )
            except PicnicError as err:
                result.update(ok=False, error=str(err))
            if item["remember"]:
                self.data["remembered"][item["key"]] = {
                    "label": item["name"],
                    **{k: product.get(k) for k in PRODUCT_FIELDS},
                }
            results.append(result)
        if not retry:
            if any(r["ok"] or r["unclear"] for r in results):
                now = dt_util.now().isoformat()
                self.data["history"] = [
                    *({**r, "ordered": now} for r in done),
                    *self.data["history"],
                ][:HISTORY_LIMIT]
            else:
                self.data["collection"] = done + self.data["collection"]
        await self._changed()
        await self.picnic.refresh()
        return results

    # --- Einstellungen -----------------------------------------------------

    async def set_pantry(self, names: list[str]) -> None:
        """Vorratsliste ersetzen."""
        unique = {make_key(n): n.strip() for n in names if n.strip()}
        self.data["pantry"] = list(unique.values())
        await self._changed()

    async def forget(self, key: str) -> None:
        """Gemerktes Produkt loeschen."""
        self.data["remembered"].pop(key, None)
        await self._changed()
