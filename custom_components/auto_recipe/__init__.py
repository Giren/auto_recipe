"""Rezepte lesen und den Picnic-Warenkorb fuellen."""

from __future__ import annotations

from pathlib import Path
import shutil

from homeassistant.components import frontend, panel_custom
from homeassistant.components.http import StaticPathConfig
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers.storage import Store
from homeassistant.helpers.typing import ConfigType
from homeassistant.loader import async_get_integration

from . import websocket
from .const import (
    DOMAIN,
    EVENT_SHARE,
    PANEL_ELEMENT,
    PANEL_ICON,
    PANEL_TITLE,
    PANEL_URL,
    PHOTO_DIR,
    STATIC_URL,
)
from .manager import RecipeManager

CONFIG_SCHEMA = cv.config_entry_only_config_schema(DOMAIN)


async def async_setup(hass: HomeAssistant, config: ConfigType) -> bool:
    """Dateien der Seite und Befehle einmalig anmelden."""
    await hass.http.async_register_static_paths(
        [StaticPathConfig(STATIC_URL, str(Path(__file__).parent / "frontend"), True)]
    )
    websocket.async_register(hass)
    return True


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Seite in die Seitenleiste haengen."""
    manager = RecipeManager(hass)
    await manager.async_load()
    hass.data[DOMAIN] = manager
    integration = await async_get_integration(hass, DOMAIN)
    await panel_custom.async_register_panel(
        hass,
        frontend_url_path=PANEL_URL,
        webcomponent_name=PANEL_ELEMENT,
        sidebar_title=PANEL_TITLE,
        sidebar_icon=PANEL_ICON,
        module_url=f"{STATIC_URL}/auto-recipe-panel.js?v={integration.version}",
    )
    entry.async_on_unload(hass.bus.async_listen(EVENT_SHARE, manager.handle_share))
    return True


async def async_unload_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Seite entfernen."""
    frontend.async_remove_panel(hass, PANEL_URL)
    hass.data.pop(DOMAIN, None)
    return True


async def async_remove_entry(hass: HomeAssistant, entry: ConfigEntry) -> None:
    """Gespeicherte Daten loeschen."""
    await Store(hass, 1, DOMAIN).async_remove()
    await hass.async_add_executor_job(
        lambda: shutil.rmtree(hass.config.path(PHOTO_DIR), ignore_errors=True)
    )
