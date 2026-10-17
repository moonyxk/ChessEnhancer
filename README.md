# ChessEnhancer

Private Chrome-Erweiterung, mit der sich die Anzeige zweier Spieler auf chess.com lokal anpassen lässt. Namen, Titel, Ratings und sichtbare Flair-Elemente werden nur in der eigenen Browseransicht verändert. Es werden keine Daten an chess.com zurückgeschrieben.

## Lokal installieren

1. Öffne `chrome://extensions` in Chrome.
2. Aktiviere **Entwicklermodus**.
3. Klicke auf **Entpackte Erweiterung laden** und wähle diesen Projektordner.
4. Öffne eine chess.com-Partie und klicke auf das ChessEnhancer-Symbol.
5. Beim Öffnen des Popups werden Spielernamen und Flair-Grafiken der aktuellen Partie automatisch eingelesen. Leere Namensfelder werden automatisch befüllt; mit **Spieler dieser Partie erkennen** kannst du die Erkennung aktualisieren. Alternativ kannst du die Benutzernamen selbst eingeben.
6. Ergänze für beide Spieler die gewünschten Anzeigeänderungen und klicke auf **Änderungen speichern**. Auf einer bereits geöffneten chess.com-Seite werden die Änderungen direkt angewendet.

Nach einer Änderung an den Erweiterungsdateien muss die Erweiterung auf `chrome://extensions` neu geladen werden. Bereits geöffnete chess.com-Tabs müssen danach ebenfalls neu geladen werden.

## Flair

Die Flair-Auswahl wird automatisch aus den erkannten Spielerzeilen aufgebaut. Erkannte Flair-Grafiken stehen danach für beide Spieler zur lokalen Anzeige bereit. **Flair ausblenden** blendet die erkannten Flair-/Badge-Elemente für den zugeordneten Spieler aus. Ein ausgewähltes Flair wird als lokale Bildkopie in der Spieleranzeige ergänzt. Sind auf der Seite keine Flair-Grafiken in den Spielerzeilen vorhanden, bleibt die Auswahl leer.

## Erkennung der Spieleranzeige

Auf chess.com-Partieseiten ordnet die Erweiterung Spieler über `data-test-element="user-tagline-username"` (mit `.cc-user-username-component` als Fallback) in den `.player-row-component`-Zeilen zu. Namen und Titel werden in der Spielerzeile angepasst, das Rating wird in `.cc-user-rating-white` aktualisiert oder, falls noch keines angezeigt wird, lokal ergänzt. Die Namen für die Partie können direkt im Popup erkannt werden. Andere Bereiche von chess.com, darunter Profilseiten und die Spielersuche, werden derzeit nicht bearbeitet.

## Berechtigungen und Grenzen

- `storage`: speichert deine Profileinstellungen lokal mit `chrome.storage.local`.
- `scripting` und chess.com-Hostzugriff: erforderlich, damit das Popup den Inhalts-Script bei Bedarf auch in einem bereits geöffneten chess.com-Tab starten kann.

Die Erweiterung sendet keine Einstellungen an einen Server. Falls der chess.com-Tab vor der Erweiterung geöffnet wurde, kann das Popup den Inhalts-Script beim Auslesen automatisch nachladen. Die Seitenelemente von chess.com können sich ändern; dadurch kann es sein, dass bestimmte Felder oder Flair-Grafiken nicht auf jeder chess.com-Seite erkannt werden. Andere Webseiten, darunter lichess.org und taketaketake, werden derzeit nicht unterstützt.
