"""Macht die Fachlogik ohne Home Assistant importierbar."""

from pathlib import Path
import sys

sys.path.insert(
    0, str(Path(__file__).parent.parent / "custom_components" / "auto_recipe")
)
