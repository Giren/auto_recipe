# auto_recipe

Eigene Home-Assistant-Integration: Rezepte per Link, YouTube-Video, Foto oder Text sammeln, passende Picnic-Produkte prüfen und mit einem Tipp in den Picnic-Warenkorb legen. Bestellt wird in der Picnic-App.

Inoffiziell, ohne Verbindung zu Picnic.

## Voraussetzungen

- Home Assistant ab 2026.12
- Die [Picnic-Integration](https://www.home-assistant.io/integrations/picnic/) ist eingerichtet (Land: DE)

## Installation

1. Marketplace (HACS) öffnen, im Menü **Benutzerdefinierte Repositories** wählen.
2. `https://github.com/Giren/auto_recipe` als Typ **Integration** hinzufügen und herunterladen.
3. Home Assistant neu starten.
4. **Einstellungen > Geräte & Dienste > Integration hinzufügen > Rezepte für Picnic**.

Danach steht **Rezepte** in der Seitenleiste.

## Benutzung

1. **Rezept hinzufügen:** Link zu einer Rezeptseite oder einem YouTube-Video einfügen, Foto der Zutatenliste wählen oder Text eingeben. Bei YouTube wird die Videobeschreibung gelesen, die Zutaten müssen also dort stehen. Links lassen sich auch vom Handy über **Teilen > Home Assistant** schicken.
2. **Portionen prüfen.** Mehrere Rezepte lassen sich sammeln, gleiche Zutaten werden addiert.
3. **Produkte suchen**, Auswahl und Mengen prüfen.
4. **In den Warenkorb.** Bestellt wird danach in der Picnic-App.

Jedes hinzugefügte Rezept landet im **Rezeptbuch**, samt Quelle (Link, Video, Foto oder Text). Dort lässt es sich durchsuchen, öffnen und mit **Einkaufen** wieder in den Einkauf übernehmen. Gespeichert werden die 100 zuletzt genutzten Rezepte.

Wählst du ein anderes Produkt oder einen anderen Suchbegriff, wird das für die Zutat gemerkt. Vorräte und gemerkte Produkte stehen unter **Vorräte**.

## Aufbau

| Pfad | Aufgabe |
|---|---|
| `core/ingredients.py` | Zutatenzeilen zerlegen, umrechnen, addieren |
| `core/recipe.py` | Rezept aus Webseite (schema.org) oder Text lesen |
| `core/youtube.py` | Zutaten aus Videobeschreibungen lesen |
| `core/matching.py` | Produkte bewerten, Packungen berechnen |
| `fetch.py` | Rezeptseiten und Videobeschreibungen laden, Heimnetz sperren |
| `picnic.py` | Suche und Warenkorb über die Picnic-Integration |
| `manager.py` | Zustand und Abläufe |
| `websocket.py` | Befehle der Oberfläche |
| `frontend/auto-recipe-panel.js` | Seite |
| `frontend/photo.js` | Ablauf der Fotoerkennung |
| `frontend/photo-image.js` | Foto aufbereiten: Schatten, Spiegelungen, Dark Mode |
| `frontend/photo-layout.js` | Erkannte Wörter zu Zutatenzeilen zusammensetzen |
| `frontend/ocr/` | Lokale Texterkennung |

## Tests

Bei jeder Änderung laufen auf GitHub automatisch Tests mit Beispielrezepten aus `tests/beispiele/`:

| Ordner | Was geprüft wird |
|---|---|
| `links/` | Gespeicherte Rezeptseiten bis zur Einkaufsliste |
| `youtube/` | Videobeschreibungen, erste Zeile ist der Videotitel |
| `fotos/` | Nachgestellte Fotos mit der echten Texterkennung im Browser |

**Neues Beispiel:** Rezept in den passenden Ordner legen und daneben eine gleichnamige `.json` mit dem erwarteten Ergebnis, am besten von einem ähnlichen Beispiel kopiert. Das Repo ist öffentlich, also nur eigene oder erfundene Inhalte verwenden.

Auf dem eigenen Rechner (Python, Node 22 und Google Chrome):

```bash
pip install pytest && pytest
npm install --no-save playwright-core@1 && node --test tests/*.mjs
```

Die Netzabrufe selbst, Picnic und die Oberfläche in Home Assistant prüfen diese Tests nicht.

## Regeln

- Packungen werden nach dem Addieren immer aufgerundet.
- Vorauswahl: Name, dann passende Packung, dann Preis.
- 1 EL = 15 ml, 1 TL = 5 ml. Löffelmaße gelten bei Gewichtsangaben grob als 1 ml = 1 g.
- Stückangaben wie „3 Zwiebeln“ werden über Durchschnittsgewichte umgerechnet. Geht das nicht, steht „Menge bitte prüfen“ dabei.
- Die Seite entfernt nichts aus dem Warenkorb und bestellt nie.

## Datenschutz

- Fotos werden im Browser gelesen. Eine verkleinerte Kopie ohne Metadaten speichert dein Home Assistant als Quelle (`auto_recipe_photos/`), sonst geht sie nirgendwohin. Löschst du das Rezept, verschwindet auch das Foto.
- Rezepte, Vorräte und gemerkte Produkte liegen nur in Home Assistant (`.storage/auto_recipe`).
- Diese Integration liest oder speichert kein Picnic-Passwort. Sie nutzt die Verbindung der Picnic-Integration.
- Nach außen gehen Abrufe der Rezeptseiten und von YouTube, Picnic-Anfragen sowie Rezept- und Produktbilder.

## Grenzen

- Der Zugriff auf Picnic ist inoffiziell und kann nach Änderungen ausfallen.
- Die YouTube-Beschreibung kommt über eine undokumentierte Schnittstelle von YouTube und kann nach Änderungen ausfallen.
- Handschrift wird kaum erkannt. Manche Rezeptseiten sperren automatische Abrufe, dann hilft „Text eingeben“.

## Fremde Bestandteile

[tesseract.js](https://github.com/naptha/tesseract.js), tesseract.js-core und die deutschen Sprachdaten von Tesseract, Apache-Lizenz 2.0 (`frontend/ocr/`).
