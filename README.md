# ChessEnhancer

Private Chrome-Erweiterung, mit der sich die Anzeige zweier Spieler auf chess.com lokal anpassen lässt. Namen, Titel, Ratings und sichtbare Flair-Elemente werden nur in der eigenen Browseransicht verändert. Es werden keine Daten an chess.com zurückgeschrieben.

## Lokal installieren

1. Öffne `chrome://extensions` in Chrome.
2. Aktiviere **Entwicklermodus**.
3. Klicke auf **Entpackte Erweiterung laden** und wähle diesen Projektordner.
4. Öffne eine Seite unter `https://www.chess.com/` und klicke auf das ChessEnhancer-Symbol.
5. Trage für beide Spieler den chess.com-Benutzernamen ein, über den die Erweiterung sie erkennt.
6. Ergänze die gewünschten Anzeigeänderungen und klicke auf **Änderungen speichern**.

Nach einer Änderung an den Erweiterungsdateien muss die Erweiterung auf `chrome://extensions` neu geladen werden. Bereits geöffnete chess.com-Tabs müssen danach ebenfalls neu geladen werden.

## Flair

Die Flair-Auswahl wird aus den Flair-/Badge-Grafiken in den erkannten Spielerzeilen der geöffneten Seite aufgebaut. **Flair ausblenden** blendet die erkannten Flair-/Badge-Elemente für den zugeordneten Spieler aus. Ein ausgewähltes Flair wird als lokale Bildkopie in der Spieleranzeige ergänzt. Sind auf der Seite keine Flair-Grafiken in den Spielerzeilen vorhanden, bleibt die Auswahl leer.

## Erkennung der Spieleranzeige

Auf chess.com-Spielseiten ordnet die Erweiterung Spieler über `data-test-element="user-tagline-username"` in den `.player-row-component`-Zeilen zu. Das Rating wird in `.cc-user-rating-white` angepasst oder, falls dort noch kein Rating angezeigt wird, lokal ergänzt. Der eingetragene Benutzername muss dem chess.com-Namen in der Spielerzeile entsprechen.

## Berechtigungen und Grenzen

- `storage`: speichert deine Profileinstellungen lokal mit `chrome.storage.local`.
- chess.com-Inhaltszugriff: erforderlich, um die Anzeige auf `https://www.chess.com/` anzupassen.

Die Erweiterung sendet keine Einstellungen an einen Server. Die Seitenelemente von chess.com können sich ändern; dadurch kann es sein, dass bestimmte Felder oder Flair-Grafiken nicht auf jeder chess.com-Seite erkannt werden. Andere Webseiten, darunter lichess.org und taketaketake, werden derzeit nicht unterstützt.
