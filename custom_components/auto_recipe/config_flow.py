"""Einrichtung ueber die Oberflaeche."""

from __future__ import annotations

from typing import Any

from homeassistant.config_entries import ConfigFlow, ConfigFlowResult

from .const import DOMAIN, PANEL_TITLE


class AutoRecipeConfigFlow(ConfigFlow, domain=DOMAIN):
    """Es gibt nichts einzugeben, nur zu bestaetigen."""

    VERSION = 1

    async def async_step_user(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        """Einrichtung bestaetigen."""
        if user_input is None:
            return self.async_show_form(step_id="user")
        return self.async_create_entry(title=PANEL_TITLE, data={})
