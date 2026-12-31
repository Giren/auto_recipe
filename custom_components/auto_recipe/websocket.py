"""Befehle der Oberflaeche. Alle angemeldeten Benutzer duerfen sie nutzen."""

from __future__ import annotations

from collections.abc import Awaitable, Callable
from typing import Any

import probatio as vol

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback

from .const import DOMAIN
from .core.recipe import RecipeError
from .manager import RecipeManager
from .picnic import PicnicError

SHORT = vol.All(str, vol.Length(min=1, max=200))
NUMBER = vol.All(vol.Coerce(float), vol.Range(min=0.5, max=200))
AMOUNTS = vol.Schema({vol.In(["g", "ml", "piece", "pack", "small"]): vol.Coerce(float)})
PRODUCT = vol.Schema(
    {vol.Required("id"): SHORT, vol.Required("name"): str}, extra=vol.ALLOW_EXTRA
)

type Action = Callable[[RecipeManager, dict[str, Any]], Awaitable[Any]]


def _command(name: str, schema: dict, action: Action):
    """Einen Befehl bauen, der Fehler als lesbare Meldung zurueckgibt."""

    @websocket_api.websocket_command(
        {vol.Required("type"): f"{DOMAIN}/{name}", **schema}
    )
    @websocket_api.async_response
    async def handler(
        hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict
    ) -> None:
        manager = hass.data.get(DOMAIN)
        if manager is None:
            connection.send_error(
                msg["id"], "not_ready", "Die Integration ist nicht geladen."
            )
            return
        try:
            result = await action(manager, msg)
        except (RecipeError, PicnicError) as err:
            connection.send_error(msg["id"], "failed", str(err))
        else:
            connection.send_result(msg["id"], result)

    return handler


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/subscribe"})
@callback
def subscribe(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict
) -> None:
    """Stand senden und bei Aenderungen aktualisieren."""
    manager = hass.data.get(DOMAIN)
    if manager is None:
        connection.send_error(
            msg["id"], "not_ready", "Die Integration ist nicht geladen."
        )
        return

    @callback
    def push() -> None:
        connection.send_message(websocket_api.event_message(msg["id"], manager.state()))

    connection.subscriptions[msg["id"]] = manager.subscribe(push)
    connection.send_result(msg["id"])
    push()


COMMANDS = [
    _command("import_url", {vol.Required("url"): vol.All(str, vol.Length(min=4, max=2000))},
             lambda m, d: m.import_url(d["url"])),
    _command("import_text", {vol.Required("text"): vol.All(str, vol.Length(min=1, max=20000)),
                             vol.Optional("title", default=""): vol.All(str, vol.Length(max=200)),
                             vol.Optional("photo", default=""): vol.All(str, vol.Length(max=3_000_000))},
             lambda m, d: m.import_text(d["text"], d["title"], d["photo"])),
    _command("source", {vol.Required("recipe_id"): SHORT}, lambda m, d: m.source(d["recipe_id"])),
    _command("delete_saved", {vol.Required("recipe_id"): SHORT},
             lambda m, d: m.delete_saved(d["recipe_id"])),
    _command("update_recipe", {vol.Required("recipe_id"): SHORT,
                               vol.Optional("target"): NUMBER,
                               vol.Optional("servings"): NUMBER,
                               vol.Optional("ingredients"): vol.All([SHORT], vol.Length(max=100))},
             lambda m, d: m.update_recipe(d["recipe_id"], {
                 k: d[k] for k in ("target", "servings", "ingredients") if k in d})),
    _command("remove_recipe", {vol.Required("recipe_id"): SHORT},
             lambda m, d: m.remove_recipe(d["recipe_id"])),
    _command("reuse", {vol.Required("recipe_id"): SHORT},
             lambda m, d: m.reuse(d["recipe_id"])),
    _command("plan", {}, lambda m, d: m.plan()),
    _command("search", {vol.Required("key"): SHORT, vol.Required("term"): SHORT,
                        vol.Required("amounts"): AMOUNTS},
             lambda m, d: m.search(d["key"], d["term"], d["amounts"])),
    _command("add_to_cart", {
        vol.Required("items"): vol.All([vol.Schema({
            vol.Required("key"): SHORT,
            vol.Required("name"): SHORT,
            vol.Required("product"): PRODUCT,
            vol.Required("count"): vol.All(int, vol.Range(min=1, max=50)),
            vol.Required("remember"): bool,
        })], vol.Length(min=1, max=150)),
        vol.Required("recipe_ids"): [SHORT],
        vol.Optional("retry", default=False): bool,
    }, lambda m, d: m.add_to_cart(d["items"], d["recipe_ids"], d["retry"])),
    _command("set_pantry", {vol.Required("names"): vol.All([str], vol.Length(max=200))},
             lambda m, d: m.set_pantry(d["names"])),
    _command("forget", {vol.Required("key"): SHORT}, lambda m, d: m.forget(d["key"])),
]  # fmt: skip


@callback
def async_register(hass: HomeAssistant) -> None:
    """Alle Befehle anmelden."""
    for handler in (subscribe, *COMMANDS):
        websocket_api.async_register_command(hass, handler)
