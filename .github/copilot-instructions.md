# ChessEnhancer – Copilot-Anweisungen

Private Chrome-Erweiterung (Manifest V3, reines JavaScript, kein Build-Schritt, keine Dependencies), die Spielernamen auf chess.com **nur lokal in der eigenen Ansicht** ändert. UI-Texte, Kommentare und README sind auf Deutsch – neue Texte ebenfalls auf Deutsch schreiben.

## Build, Test, Lint

Es gibt weder Build noch Tests noch Linter. Nützlich sind:
- Syntaxprüfung: `node --check content.js`, `node --check menu.js` und `node --check background.js`
- Manuell testen: Erweiterung über `chrome://extensions` (Entwicklermodus → „Entpackte Erweiterung laden“) laden. Nach jeder Dateiänderung die Erweiterung **neu laden** und danach den chess.com-Tab per `F5` neu laden.
- Logik von `content.js` lässt sich ohne Browser mit `jsdom` prüfen (temporär außerhalb des Repos installieren; `chrome.storage`/`chrome.runtime` mocken, `content.js` per `window.eval` ausführen). `menu.js` lässt sich ebenfalls so prüfen: Test-HTML mit Sidebar-Attrappe (`nav#sidebar-main-menu > #favorited-tabs`), gemocktem `chrome.storage` und `window.__chessEnhancerApi` außerhalb des Repos, Screenshot z. B. mit `puppeteer-core` und installiertem Chrome. `node_modules`/`package.json` nicht ins Repo legen.

## Architektur

Vier Teile, die über `chrome.storage.local` und Nachrichten zusammenspielen:

- `menu.js`: Menü direkt auf chess.com (Shadow DOM, Host `#chess-enhancer-menu`, Styles als String in der Datei). Auslöser ist ein nativer Eintrag **Enhancer** in der Chess.com-Sidebar (`#favorited-tabs`, Selektor `SIDEBAR_MOUNT_SELECTOR`); ist die Sidebar nicht sichtbar, erscheint ein schwebender Button (`#fab`). Das Panel hat die Bereiche **Übersicht**, **Namen**, **ZEN** und **Limit**. **Übersicht** schaltet ZEN, Tier/Rang und Spiellimit direkt ein oder aus; die Schalter spiegeln die Einstellungen in den Detail-Bereichen. **Namen** schreibt `{ playerOne, playerTwo }` (je `{ username, name }`), **ZEN** speichert automatisch `zen` (`enabled`, Bereiche `off|opponent|own|both` für `name`, `rating`, `avatar`, `flag`, `title`, `flair`, `captured`, dazu `nameOpponent`, `nameOwn`, `clock`), Tier speichert `tier` (`{ enabled }`; nur Schalter in der Übersicht) und **Limit** speichert `dailyGameLimit`, `dailyGameLimitEnabled`, `dailyGameDate` und `dailyGamesToday` nach `chrome.storage.local`. Das Spiellimit ist standardmäßig aktiviert, kann ausgeschaltet werden und hat keine festgelegte Höchstgrenze. Tier ersetzt die Elo durch eine Stufe in Spielerzeilen, Profilen, Statistik-Seiten und Spielarchiv (`TIER_LIMITS` in `content.js`, Perzentil-Daten von chessratinghq.com, Stand Juli 2026 – bei Aktualisierung die Quelle in README und Kommentar mit ändern); Vorrang haben ZEN-Elo-`?` und eine eigene Wertung (`setRatingMask`/`applyTierPages`). Neue Wertungsstellen als Selektor-Konstanten und in `TIER_WATCH_SELECTOR` ergänzen.
- `content.js`: Wird auf `chess.com` per Manifest injiziert (`document_idle`). Liest die Einstellungen, ersetzt Texte in den Spielerzeilen und wendet sie über `MutationObserver` + `storage.onChanged` erneut an, wenn chess.com neu rendert oder sich die Einstellungen ändern. Das tägliche Spiellimit zählt Klicks auf erkannte Startmöglichkeiten und deaktiviert bzw. blendet sie nach Erreichen des Limits aus. Stellt `window.__chessEnhancerApi.getPageData` für `menu.js` bereit (gleiche isolierte Welt).
- `background.js`: Service Worker. Das Toolbar-Symbol sendet `TOGGLE_MENU` an den Tab; fehlen die Skripte („Receiving end does not exist“), injiziert er `content.js` und `menu.js` per `chrome.scripting.executeScript` nach. Auf Nicht-chess.com-Tabs öffnet er chess.com.
- Kommunikation: Menü und Content-Script teilen sich `chrome.storage.local` und `storage.onChanged`; es gibt kein Popup mehr.

## Konventionen

- **Zuordnung über Benutzernamen:** `content.js` ersetzt nur Zeilen, deren *Originalname* auf der Seite dem gespeicherten `username` entspricht (Vergleich über `normalizeUsername`). Das Feld „Benutzername“ ist also der Name, der auf der Seite steht; „Anzeigename“ (`name`) ist der Ersatz. Das Menü übernimmt beim Öffnen die Namen der Seite und verwirft den alten Anzeigenamen, wenn sich der Benutzername ändert.
- **Originalwerte merken:** Originaltexte stehen in `data-ce-*`-Attributen (`ceOriginalName`, `ceDisplayedName`). `getOriginalUsername` muss genutzt werden, statt `textContent` direkt zu lesen, sonst wird der bereits ersetzte Name als Original erkannt.
- **Selektoren:** Spielerzeilen sind `.player-row-component`, Benutzername `[data-test-element="user-tagline-username"]` bzw. `.cc-user-username-component` (gilt auch für Bot-Partien unter `/play/computer`). Neue Selektoren zentral als Konstanten am Anfang von `content.js` pflegen.
- **Idempotenz:** `applySettings` läuft häufig (Observer, debounced mit 100 ms) und muss DOM nur ändern, wenn sich der Wert unterscheidet, sonst entstehen Observer-Schleifen.
- `content.js` ist in eine IIFE mit Guard `window.__chessEnhancerLoaded` gekapselt, weil es mehrfach injiziert werden kann.
- Neue Menü-Bereiche: Tab-Button mit `data-tab="x"` in `.tabs` und Panel mit `data-panel="x"` im Template von `menu.js` ergänzen; `selectTab` schaltet um. Neue Styles gehören in den `STYLES`-String (Shadow DOM, Farben als CSS-Variablen in `.root`).
- `content.js` enthält noch (derzeit im Menü nicht erreichbare) Logik für Titel, Rating und Flair. Beim Entfernen oder Reaktivieren dieser Funktionen README und Menü mit anpassen.
- Berechtigungen minimal halten (`storage`, `scripting`, Host nur `chess.com`); Daten nie an einen Server senden.
- **Versionierung:** Die `version` in `manifest.json` hat immer das Format `major.semi-major.small` (Chrome-konform: nur Zahlen und Punkte). Bei jeder Änderung an der Erweiterung wird sie passend zur Art der Änderung erhöht, in derselben Änderung wie die Funktion: neue Funktion/neuer Tab/größere Erweiterung → `semi-major` +1 (`small` auf 0); Fehlerbehebung/kleine Anpassung → `small` +1. Die `major`-Nummer nur nach ausdrücklicher Bestätigung des Nutzers ändern, nie selbstständig (auch nicht bei inkompatiblem Speicherformat – dann nachfragen).
