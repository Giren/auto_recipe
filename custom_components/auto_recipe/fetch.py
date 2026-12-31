"""Rezeptseiten laden, ohne das Heimnetz erreichbar zu machen."""

from __future__ import annotations

import ipaddress
import re
import socket
from urllib.parse import urljoin, urlsplit

import aiohttp
from aiohttp.abc import AbstractResolver, ResolveResult
from aiohttp.resolver import ThreadedResolver

from homeassistant.util.ssl import get_default_context

from .core.recipe import RecipeError
from .core.youtube import read_next, read_player

MAX_BYTES = 6 * 1024 * 1024
MAX_REDIRECTS = 5
YOUTUBE_API = "https://youtubei.googleapis.com/youtubei/v1"
HEADERS = {
    "User-Agent": "Mozilla/5.0 (compatible; HomeAssistant auto_recipe)",
    "Accept": "text/html,application/xhtml+xml",
    "Accept-Language": "de-DE,de;q=0.9,en;q=0.5",
}
BLOCKED = "Adressen im Heimnetz werden nicht abgerufen."


class BlockedAddressError(OSError):
    """Die Adresse zeigt nicht ins oeffentliche Internet."""


def is_public(address: str) -> bool:
    """True, wenn die IP-Adresse oeffentlich ist."""
    ip = ipaddress.ip_address(address.split("%")[0])
    if isinstance(ip, ipaddress.IPv6Address) and ip.ipv4_mapped:
        ip = ip.ipv4_mapped
    return ip.is_global and not ip.is_multicast


class PublicResolver(AbstractResolver):
    """Prueft genau die Adressen, mit denen danach verbunden wird."""

    def __init__(self) -> None:
        self._inner = ThreadedResolver()

    async def resolve(
        self, host: str, port: int = 0, family: socket.AddressFamily = socket.AF_INET
    ) -> list[ResolveResult]:
        """Namen aufloesen und private Adressen ablehnen."""
        results = await self._inner.resolve(host, port, family)
        if not results or not all(is_public(r["host"]) for r in results):
            raise BlockedAddressError(BLOCKED)
        return results

    async def close(self) -> None:
        """Nichts zu schliessen."""


def check_url(url: str) -> str:
    """Nur http(s) und keine privaten IP-Adressen zulassen."""
    parts = urlsplit(url)
    if parts.scheme not in ("http", "https") or not parts.hostname:
        raise RecipeError("Das ist kein gültiger Link.")
    try:
        public = is_public(parts.hostname)
    except ValueError:
        return url  # Ein Name: der Resolver prueft ihn.
    if not public:
        raise RecipeError(BLOCKED)
    return url


def _session() -> aiohttp.ClientSession:
    connector = aiohttp.TCPConnector(
        resolver=PublicResolver(), ssl=get_default_context()
    )
    return aiohttp.ClientSession(
        connector=connector, timeout=aiohttp.ClientTimeout(total=25), headers=HEADERS
    )


async def fetch_video(video_id: str) -> tuple[str, str]:
    """Titel und Beschreibung eines YouTube-Videos laden, ohne Konto oder Schluessel."""
    payload = {
        "context": {
            "client": {
                "clientName": "WEB",
                "clientVersion": "2.20261201.00.00",
                "hl": "de",
                "gl": "DE",
            }
        },
        "videoId": video_id,
    }
    try:
        async with _session() as session:
            # Der zweite Dienst springt ein, wenn der erste nichts liefert.
            for name, read in (("next", read_next), ("player", read_player)):
                async with session.post(
                    f"{YOUTUBE_API}/{name}?prettyPrint=false", json=payload
                ) as response:
                    if response.status != 200:
                        continue
                    title, description = read(await response.json(content_type=None))
                if title and description:
                    return title, description
    except (aiohttp.ClientError, TimeoutError, OSError, ValueError) as err:
        raise RecipeError("YouTube ist nicht erreichbar.") from err
    raise RecipeError(
        "YouTube gibt die Beschreibung dieses Videos nicht heraus. "
        "Kopiere die Zutaten und füge sie als Text ein."
    )


async def fetch_html(url: str) -> tuple[str, str]:
    """Seite laden; liefert HTML und die endgueltige Adresse."""
    try:
        async with _session() as session:
            for _ in range(MAX_REDIRECTS + 1):
                check_url(url)
                async with session.get(url, allow_redirects=False) as response:
                    if response.status in (301, 302, 303, 307, 308):
                        url = urljoin(url, response.headers.get("Location", ""))
                        continue
                    if response.status >= 400:
                        raise RecipeError(
                            f"Die Seite lehnt den Abruf ab (Fehler {response.status}). "
                            "Kopiere die Zutaten und füge sie als Text ein."
                        )
                    body = bytearray()
                    async for chunk in response.content.iter_chunked(65536):
                        body += chunk
                        if len(body) > MAX_BYTES:
                            raise RecipeError("Die Seite ist zu groß.")
                    return _decode(bytes(body), response.charset), url
    except BlockedAddressError as err:
        raise RecipeError(BLOCKED) from err
    except (aiohttp.ClientError, TimeoutError, OSError, ValueError) as err:
        if BLOCKED in str(err):
            raise RecipeError(BLOCKED) from err
        raise RecipeError("Die Seite ist nicht erreichbar.") from err
    raise RecipeError("Die Seite leitet zu oft weiter.")


def _decode(body: bytes, charset: str | None) -> str:
    if not charset:
        match = re.search(rb"charset=[\"']?([\w-]+)", body[:4096])
        charset = match[1].decode() if match else "utf-8"
    try:
        return body.decode(charset, errors="replace")
    except LookupError:
        return body.decode("utf-8", errors="replace")
