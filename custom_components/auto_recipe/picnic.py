"""Zugriff auf Picnic ueber die Anmeldung der offiziellen Integration."""

from __future__ import annotations

import asyncio
from collections.abc import Callable
import logging
from typing import Any

from homeassistant.core import HomeAssistant

from .const import PICNIC_DOMAIN

_LOGGER = logging.getLogger(__name__)
TIMEOUT = 25


class PicnicError(Exception):
    """Fehler mit einer Meldung fuer den Benutzer."""


class PicnicTimeout(PicnicError):
    """Keine Antwort; bei Schreibzugriffen ist der Ausgang unklar."""


class PicnicCart:
    """Suchen und Hinzufuegen. Entfernen und Bestellen gibt es bewusst nicht."""

    def __init__(self, hass: HomeAssistant) -> None:
        self._hass = hass
        self._lock = asyncio.Lock()

    @property
    def ready(self) -> bool:
        """Ist die Picnic-Integration geladen?"""
        return bool(self._hass.config_entries.async_loaded_entries(PICNIC_DOMAIN))

    def _entry(self):
        entries = self._hass.config_entries.async_loaded_entries(PICNIC_DOMAIN)
        if not entries:
            raise PicnicError(
                "Die Picnic-Integration ist nicht verbunden. "
                "Prüfe sie unter Einstellungen > Geräte & Dienste."
            )
        return entries[0]

    async def _call(self, func: Callable[[Any], Any]) -> Any:
        """Einen Aufruf ausfuehren; nie mehrere gleichzeitig."""
        entry = self._entry()
        client = getattr(entry.runtime_data, "picnic_api_client", None)
        if client is None:
            raise PicnicError(
                "Diese Home-Assistant-Version passt nicht zu dieser Integration."
            )
        async with self._lock:
            try:
                async with asyncio.timeout(TIMEOUT):
                    return await self._hass.async_add_executor_job(func, client)
            except TimeoutError as err:
                raise PicnicTimeout("Picnic antwortet nicht.") from err
            except Exception as err:
                if type(err).__name__ == "PicnicAuthError":
                    entry.async_start_reauth(self._hass)
                    raise PicnicError(
                        "Die Picnic-Anmeldung ist abgelaufen. "
                        "Melde dich unter Geräte & Dienste neu an."
                    ) from err
                _LOGGER.warning("Picnic-Aufruf fehlgeschlagen: %s", type(err).__name__)
                _LOGGER.debug("Details", exc_info=True)
                raise PicnicError("Picnic hat mit einem Fehler geantwortet.") from err

    async def search(self, term: str) -> list[dict]:
        """Produkte suchen."""
        result = await self._call(lambda client: client.search(term))
        products, seen = [], set()
        for item in result.items:
            if not item.name or item.id in seen:
                continue
            seen.add(item.id)
            products.append(
                {
                    "id": item.id,
                    "name": item.name,
                    "unit_quantity": item.unit_quantity,
                    "price": item.display_price,
                    "image_id": item.image_id,
                    "available": not any(
                        isinstance(d, dict) and d.get("type") == "UNAVAILABLE"
                        for d in item.decorators
                    ),
                }
            )
        return products[:30]

    async def cart(self) -> dict[str, int]:
        """Produkt-ID -> Anzahl im Warenkorb."""
        return cart_counts(await self._call(lambda client: client.get_cart()))

    async def add(self, product_id: str, count: int) -> None:
        """Hinzufuegen und am zurueckgegebenen Warenkorb pruefen."""
        before = await self._call(lambda client: client.get_cart())
        after = await self._call(lambda client: client.add_product(product_id, count))
        error = (after.raw or {}).get("error")
        if error:
            message = error.get("message") if isinstance(error, dict) else None
            raise PicnicError(message or "Picnic hat das Produkt abgelehnt.")
        gained = max(
            cart_counts(after).get(product_id, 0)
            - cart_counts(before).get(product_id, 0),
            (after.total_count or 0) - (before.total_count or 0),
        )
        if gained <= 0:
            raise PicnicError("Picnic hat das Produkt nicht übernommen.")
        if gained < count:
            raise PicnicError(f"Picnic hat nur {gained} von {count} übernommen.")

    async def refresh(self) -> None:
        """Sensoren und Liste der Picnic-Integration aktualisieren."""
        if self.ready:
            await self._entry().runtime_data.async_request_refresh()


def cart_counts(cart: Any) -> dict[str, int]:
    """Mengen aus den Warenkorbzeilen lesen."""
    counts: dict[str, int] = {}
    for line in cart.items:
        for article in line.items:
            if not article.id:
                continue
            quantity = next(
                (d.quantity for d in article.decorators if d.type == "QUANTITY"), None
            )
            counts[article.id] = counts.get(article.id, 0) + (quantity or 1)
    return counts
