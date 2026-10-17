# ChessEnhancer

Private Chrome-Erweiterung, mit der sich die Anzeige zweier Spieler auf chess.com lokal anpassen lässt. Aktuell lassen sich die Spielernamen ändern, und zwar nur in der eigenen Browseransicht. Das Popup ist in Tabs aufgeteilt (derzeit: **Namen**), damit später weitere Bereiche ergänzt werden können. Es werden keine Daten an chess.com zurückgeschrieben.

## Lokal installieren

1. Öffne `chrome://extensions` in Chrome.
2. Aktiviere **Entwicklermodus**.
3. Klicke auf **Entpackte Erweiterung laden** und wähle diesen Projektordner.
4. Öffne eine chess.com-Partie und klicke auf das ChessEnhancer-Symbol.
5. Beim Öffnen des Popups werden die Spielernamen der aktuellen Partie automatisch als Benutzernamen eingelesen. Weicht ein Name von den gespeicherten Werten ab, wird der alte Anzeigename verworfen. Mit **Spieler dieser Partie erkennen** kannst du die Erkennung erneut auslösen.
6. Trage im Tab **Namen** pro Spieler den gewünschten **Anzeigenamen** ein (der Benutzername muss dem Namen auf der Seite entsprechen) und klicke auf **Änderungen speichern**. Auf einer bereits geöffneten chess.com-Seite werden die Änderungen direkt angewendet.

Nach einer Änderung an den Erweiterungsdateien muss die Erweiterung auf `chrome://extensions` neu geladen werden. Bereits geöffnete chess.com-Tabs müssen danach ebenfalls neu geladen werden.

## Erkennung der Spieleranzeige

Auf chess.com-Partieseiten (auch gegen Bots) ordnet die Erweiterung Spieler über `data-test-element="user-tagline-username"` (mit `.cc-user-username-component` als Fallback) in den `.player-row-component`-Zeilen zu. Der Name wird in der Spielerzeile ersetzt und erneut gesetzt, falls chess.com die Zeile neu rendert. Titel, Rating und Flair sind vorübergehend nicht im Popup verfügbar. Andere Bereiche von chess.com, darunter Profilseiten und die Spielersuche, werden derzeit nicht bearbeitet.

## Berechtigungen und Grenzen

- `storage`: speichert deine Profileinstellungen lokal mit `chrome.storage.local`.
- `scripting` und chess.com-Hostzugriff: erforderlich, damit das Popup den Inhalts-Script bei Bedarf auch in einem bereits geöffneten chess.com-Tab starten kann.

Die Erweiterung sendet keine Einstellungen an einen Server. Falls der chess.com-Tab vor der Erweiterung geöffnet wurde, kann das Popup den Inhalts-Script beim Auslesen automatisch nachladen. Die Seitenelemente von chess.com können sich ändern; dadurch kann es sein, dass Namen nicht auf jeder chess.com-Seite erkannt werden. Andere Webseiten, darunter lichess.org und taketaketake, werden derzeit nicht unterstützt.
