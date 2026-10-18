# ChessEnhancer

Private Chrome-Erweiterung, mit der sich die Anzeige zweier Spieler auf chess.com lokal anpassen lässt. Im Bereich **User** können Anzeigenamen, Titel, Elo, Länderflagge und Flair für beide Spieler geändert werden; außerdem lassen sich der **ZEN-Modus** nutzen, die Elo durch **Tier**-Stufen ersetzen und ein tägliches **Spiellimit** festlegen. Alle Anpassungen gelten nur in der eigenen Browseransicht. Bedient wird alles über ein **Menü direkt auf chess.com**: In der linken Sidebar gibt es den Eintrag **Enhancer**, der ein Panel am rechten Rand öffnet (Bereiche **Übersicht**, **User**, **ZEN**, **Partie**, **Komfort** und **Limit**). In der **Übersicht** lassen sich ZEN, Tier/Rang und Spiellimit direkt ein- und ausschalten. Es werden keine Daten an chess.com zurückgeschrieben.

## Lokal installieren

1. Öffne `chrome://extensions` in Chrome.
2. Aktiviere **Entwicklermodus**.
3. Klicke auf **Entpackte Erweiterung laden** und wähle diesen Projektordner.
4. Öffne chess.com und klicke in der Sidebar auf **Enhancer** (alternativ auf das ChessEnhancer-Symbol der Browser-Toolbar). Ist die Sidebar nicht sichtbar, z. B. bei schmalem Fenster, erscheint stattdessen ein Button am rechten Fensterrand. Mit `Esc` oder dem Schließen-Button wird das Menü wieder geschlossen. Klickst du das Toolbar-Symbol auf einer anderen Seite, öffnet sich chess.com.
5. Beim Öffnen des Menüs werden die User der aktuellen Partie automatisch erkannt. Weicht ein User von den gespeicherten Werten ab, werden seine bisherigen Anzeige-Anpassungen verworfen. Mit **User dieser Partie erkennen** kannst du die Erkennung erneut auslösen.
6. Ändere im Bereich **User** pro Spieler den gewünschten **Anzeigenamen**, Titel, Elo und/oder Länderflagge und klicke auf **Änderungen speichern**. Für Titel gibt es eine Vorauswahl (GM, IM, FM, CM, WGM, WIM, WFM, WCM, NM und WNM) sowie ein Freitextfeld. Beim Hover zeigt ein Tooltip den vollen Titelnamen (z. B. Grandmaster); beim oberen Spieler erscheint er unten. Mit **Zurücksetzen** je Spieler werden alle Anpassungen dieses Users entfernt und sofort gespeichert. Ein leerer Anzeigename oder eine leere Elo lässt den Seitenwert unverändert. Über **Flair-Editor** kannst du einzelne Flairs auswählen; die Auswahl wird lokal für den jeweiligen User gespeichert und auf Partien sowie dessen Profil angezeigt.
7. Der Flair-Katalog wird aus den Bildern eingelesen, die Chess.com im Flair-Picker unter **Einstellungen > Profil** bereitstellt. Öffne diese Seite einmal mit der Erweiterung aktiv, damit der Katalog verfügbar wird. Es wird kein Flair-Katalog von einem Server geladen.

Nach einer Änderung an den Erweiterungsdateien muss die Erweiterung auf `chrome://extensions` neu geladen werden. Bereits geöffnete chess.com-Tabs müssen danach ebenfalls neu geladen werden.

## ZEN-Modus

Im Bereich **ZEN** lässt sich die Partie anonymisieren und beruhigen. „Ich“ ist der Spieler unten am Brett, „Gegner“ der oben. Jede Option gilt wahlweise für niemanden (**Aus**), nur den **Gegner**, nur **Ich** oder **Beide**. Änderungen werden sofort gespeichert und angewendet.

- **Namen ersetzen**: z. B. den Gegner durch `Player1` und dich durch `Player2` (frei änderbar). Der ZEN-Name hat Vorrang vor dem Anzeigenamen aus dem Tab **User**.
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

Im Bereich **Limit** siehst du, wie viele Partien heute bereits gestartet wurden, und kannst ein Limit ab **0** festlegen (Standard: **3**, ohne festgelegte Höchstgrenze). Über **Spiellimit aktiv** kannst du die Begrenzung jederzeit ein- oder ausschalten; ausgeschaltet zählt ChessEnhancer weiter, blockiert aber keine Partien. ChessEnhancer zählt Klicks auf erkannte Startmöglichkeiten für neue Partien, Rematches und Schnellpartien; auch vom **Session-Modus** automatisch gestartete Partien werden mitgezählt. Der Zähler gilt browserweit, also über alle chess.com-Tabs gemeinsam. Nach Erreichen des aktiven Limits werden erkannte Startbuttons deaktiviert und Schnellspiel-Links ausgeblendet; der Zähler wird anhand des lokalen Browserdatums täglich zurückgesetzt. Zähler und Limit bleiben ausschließlich in `chrome.storage.local` auf diesem Browser. Gezählt wird der Klick auf eine Startmöglichkeit, nicht die Bestätigung, dass chess.com die Partie tatsächlich geladen hat.

## Zusatzfunktionen (Bereiche Partie und Komfort)

Alle Schalter sind standardmäßig **aus** und werden in `chrome.storage.local` unter `extras` gespeichert.

- **Partie:** Lifetime-Score gegen den Gegner, farbige und nummerierte Pfeile, Zeitwarnung (Blinken, optional ganze Partie, lauter Alarm per WebAudio).
- **Komfort:** Quick-Buttons (Menü, Session, Picture-in-Picture), Review auf Lichess, Score auf der Freundesseite.
- **ZEN → Ablenkungen:** Störende Elemente ausblenden.
- **Limit → Session-Modus:** Ziel in Partien oder Minuten mit Auswertung.

Hinweis: **Review auf Lichess** sendet das PGN der Partie nur bei Klick auf den Button an `lichess.org` (Host-Berechtigung `https://lichess.org/api/import`). Lifetime-Score und Freundes-Score fragen chess.com-Endpunkte ab. `main.js` läuft in der Seitenwelt und liest nur Spielstand, PGN und den Low-Time-Sound.

## Erkennung der Spieleranzeige

Auf chess.com-Partieseiten (auch gegen Bots) ordnet die Erweiterung Spieler über `data-test-element="user-tagline-username"` (mit `.cc-user-username-component` als Fallback) in den `.player-row-component`-Zeilen zu. Der User wird automatisch erkannt und ist im Menü nicht bearbeitbar. Anzeigename, Titel, Elo, Flagge und Flair werden lokal auf Partien und erkannten Profilen angezeigt. Der Flair-Katalog wird nur aus dem im Konto geöffneten Flair-Picker aufgebaut; nicht dort bereitgestellte Flairs werden nicht ergänzt. Andere Bereiche von chess.com, darunter die Spielersuche, werden derzeit nicht bearbeitet.

## Berechtigungen und Grenzen

- `storage`: speichert deine Profileinstellungen lokal mit `chrome.storage.local`.
- `scripting` und chess.com-Hostzugriff: erforderlich, damit das Toolbar-Symbol die Skripte bei Bedarf auch in einem bereits geöffneten chess.com-Tab starten kann.

Die Erweiterung sendet keine Einstellungen an einen Server. Falls der chess.com-Tab vor der Erweiterung geöffnet wurde, lädt das Toolbar-Symbol die Skripte automatisch nach (alternativ den Tab neu laden). Die Seitenelemente von chess.com können sich ändern; dadurch kann es sein, dass Namen nicht auf jeder chess.com-Seite erkannt werden. Andere Webseiten, darunter lichess.org und taketaketake, werden derzeit nicht unterstützt.
