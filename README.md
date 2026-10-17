# ChessEnhancer

Private Chrome-Erweiterung, mit der sich die Anzeige zweier Spieler auf chess.com lokal anpassen lässt. Aktuell lassen sich die Spielernamen ändern, der **ZEN-Modus** nutzen, die Elo durch **Tier**-Stufen ersetzen und ein tägliches **Spiellimit** festlegen, und zwar nur in der eigenen Browseransicht. Bedient wird alles über ein **Menü direkt auf chess.com**: In der linken Sidebar gibt es den Eintrag **Enhancer**, der ein Panel am rechten Rand öffnet (Bereiche **Übersicht**, **Namen**, **ZEN** und **Limit**). In der **Übersicht** lassen sich ZEN, Tier/Rang und Spiellimit direkt ein- und ausschalten. Es werden keine Daten an chess.com zurückgeschrieben.

## Lokal installieren

1. Öffne `chrome://extensions` in Chrome.
2. Aktiviere **Entwicklermodus**.
3. Klicke auf **Entpackte Erweiterung laden** und wähle diesen Projektordner.
4. Öffne chess.com und klicke in der Sidebar auf **Enhancer** (alternativ auf das ChessEnhancer-Symbol der Browser-Toolbar). Ist die Sidebar nicht sichtbar, z. B. bei schmalem Fenster, erscheint stattdessen ein Button am rechten Fensterrand. Mit `Esc` oder dem Schließen-Button wird das Menü wieder geschlossen. Klickst du das Toolbar-Symbol auf einer anderen Seite, öffnet sich chess.com.
5. Beim Öffnen des Menüs werden die Spielernamen der aktuellen Partie automatisch als Benutzernamen eingelesen. Weicht ein Name von den gespeicherten Werten ab, wird der alte Anzeigename verworfen. Mit **Spieler dieser Partie erkennen** kannst du die Erkennung erneut auslösen.
6. Trage im Bereich **Namen** pro Spieler den gewünschten **Anzeigenamen** ein (der Benutzername muss dem Namen auf der Seite entsprechen) und klicke auf **Änderungen speichern**. Die Änderungen werden direkt auf der geöffneten chess.com-Seite angewendet.

Nach einer Änderung an den Erweiterungsdateien muss die Erweiterung auf `chrome://extensions` neu geladen werden. Bereits geöffnete chess.com-Tabs müssen danach ebenfalls neu geladen werden.

## ZEN-Modus

Im Bereich **ZEN** lässt sich die Partie anonymisieren und beruhigen. „Ich“ ist der Spieler unten am Brett, „Gegner“ der oben. Jede Option gilt wahlweise für niemanden (**Aus**), nur den **Gegner**, nur **Ich** oder **Beide**. Änderungen werden sofort gespeichert und angewendet.

- **Namen ersetzen**: z. B. den Gegner durch `Player1` und dich durch `Player2` (frei änderbar). Der ZEN-Name hat Vorrang vor dem Anzeigenamen aus dem Tab **Namen**.
- **Elo als `?`**: ersetzt die Zahl der Wertung, z. B. `(1500)` → `(?)`.
- **Verbergen**: Profilbild, Länderflagge, Titel (GM, IM …), Flair/Abzeichen und geschlagene Figuren.
- **Uhren ausblenden**: blendet die Uhren aus (die Zeit läuft weiter).
- **Alles beim Gegner verbergen**: setzt mit einem Klick alle Optionen für den Gegner.
- Mit dem Schalter **ZEN-Modus aktiv** lässt sich alles gleichzeitig an- und ausschalten.

## Tier-Anzeige

Im Bereich **Übersicht** gibt es für Tier einen Schalter **Tier / Rang** (standardmäßig aus). Ist er an, wird die Elo-Zahl durch eine Stufe ersetzt, z. B. `(1500)` → `(👑 Champion II)`. Das gilt für:

- die Spielerzeilen in Partien (auch gegen Bots),
- Profile (`/member/…`): Wertungen der Modi und die Wertungen im Spielarchiv des Profils,
- Statistik-Seiten (`/stats/…`): aktuelle Wertung, „Highest Rating“ und „Best Win“,
- das Spielarchiv (`/games/archive/…`).

Die Stufen reichen von 🔔 Bronze über 🥄 Silver, ⚜ Gold, ⚔️ Platinum, 💎 Diamond, 👑 Champion und 🔮 Legendary (je I–IV) bis zu Legendary 🏆 Champion, Mythical 🏆 Champion und ✨ Supreme Champion ✨. Die Grenzen sind gegenüber dem Original (ChessTier, ca. 2021) aktualisiert und beruhen auf der Wertungsverteilung aktiver Chess.com-Spieler im Juli 2026 (Perzentile von [chessratinghq.com](https://chessratinghq.com/methodology), CC BY 4.0): Bronze = unteres Viertel, Silver bis 50 %, Gold bis 75 %, Platinum bis 90 %, Diamond bis 97 %, Champion bis 99 %, Legendary bis 99,9 %. Es gibt eigene Tabellen für Bullet, Blitz und Rapid; für Daily gibt es keine Daten, dort gilt die Rapid-Tabelle. Der Zeitmodus kommt von der Seite bzw. aus der Zeile im Spielarchiv (z. B. „1 min“, „10 min“, „3 days“).

Zusätzlich werden Wertungsänderungen (neue Wertung nach der Partie, Plus/Minus im Profil und Archiv), die Wertungszeilen im Chat und die Verlaufsdiagramme auf Statistik-Seiten ausgeblendet. Der **ZEN**-Modus („Elo als `?`“) und eine eigene Wertung haben Vorrang vor der Tier-Anzeige. Die Idee stammt von der Erweiterung ChessTier.

## Tägliches Spiellimit

Im Bereich **Limit** siehst du, wie viele Partien heute bereits gestartet wurden, und kannst ein Limit ab **0** festlegen (Standard: **3**, ohne festgelegte Höchstgrenze). Über **Spiellimit aktiv** kannst du die Begrenzung jederzeit ein- oder ausschalten; ausgeschaltet zählt ChessEnhancer weiter, blockiert aber keine Partien. ChessEnhancer zählt Klicks auf erkannte Startmöglichkeiten für neue Partien, Rematches und Schnellpartien. Nach Erreichen des aktiven Limits werden erkannte Startbuttons deaktiviert und Schnellspiel-Links ausgeblendet; der Zähler wird anhand des lokalen Browserdatums täglich zurückgesetzt. Zähler und Limit bleiben ausschließlich in `chrome.storage.local` auf diesem Browser. Gezählt wird der Klick auf eine Startmöglichkeit, nicht die Bestätigung, dass chess.com die Partie tatsächlich geladen hat.

## Erkennung der Spieleranzeige

Auf chess.com-Partieseiten (auch gegen Bots) ordnet die Erweiterung Spieler über `data-test-element="user-tagline-username"` (mit `.cc-user-username-component` als Fallback) in den `.player-row-component`-Zeilen zu. Der Name wird in der Spielerzeile ersetzt und erneut gesetzt, falls chess.com die Zeile neu rendert. Titel, Rating und Flair sind vorübergehend nicht im Menü verfügbar. Andere Bereiche von chess.com, darunter Profilseiten und die Spielersuche, werden derzeit nicht bearbeitet.

## Berechtigungen und Grenzen

- `storage`: speichert deine Profileinstellungen lokal mit `chrome.storage.local`.
- `scripting` und chess.com-Hostzugriff: erforderlich, damit das Toolbar-Symbol die Skripte bei Bedarf auch in einem bereits geöffneten chess.com-Tab starten kann.

Die Erweiterung sendet keine Einstellungen an einen Server. Falls der chess.com-Tab vor der Erweiterung geöffnet wurde, lädt das Toolbar-Symbol die Skripte automatisch nach (alternativ den Tab neu laden). Die Seitenelemente von chess.com können sich ändern; dadurch kann es sein, dass Namen nicht auf jeder chess.com-Seite erkannt werden. Andere Webseiten, darunter lichess.org und taketaketake, werden derzeit nicht unterstützt.
