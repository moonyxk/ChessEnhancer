const CHESS_URL = /^https:\/\/(www\.)?chess\.com\//;

// Das Toolbar-Symbol öffnet das Menü im aktuellen chess.com-Tab.
chrome.action.onClicked.addListener(async (tab) => {
  try {
    if (!tab.id || !CHESS_URL.test(tab.url || "")) {
      await chrome.tabs.create({ url: "https://www.chess.com/play" });
      return;
    }

    const message = { type: "TOGGLE_MENU" };
    try {
      await chrome.tabs.sendMessage(tab.id, message);
    } catch (error) {
      // Tab wurde vor der Erweiterung geöffnet: Skripte nachladen
      await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ["content.js", "extras.js", "menu.js"] });
      await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ["main.js"], world: "MAIN" });
      await chrome.tabs.sendMessage(tab.id, message);
    }
  } catch (error) {
    console.error("ChessEnhancer: Menü konnte nicht geöffnet werden.", error);
  }
});

// Lichess-Import und Stummschaltung für Picture-in-Picture (Funktionen aus extras.js)
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type === "IMPORT_LICHESS" && typeof message.pgn === "string") {
    importToLichess(message.pgn)
      .then((url) => sendResponse({ ok: true, url }))
      .catch(() => sendResponse({ ok: false }));
    return true;
  }
  if (message?.type === "PIP_STATE" && sender.tab?.id) {
    chrome.tabs.update(sender.tab.id, { muted: Boolean(message.open) }).catch(() => {});
  }
  return false;
});

async function importToLichess(pgn) {
  const body = new FormData();
  body.append("pgn", pgn);
  const response = await fetch("https://lichess.org/api/import", { method: "POST", headers: { Accept: "application/json" }, body });
  if (!response.ok) throw new Error(`Lichess-Import fehlgeschlagen (${response.status})`);
  const data = await response.json();
  if (typeof data.url !== "string" || !data.url.startsWith("https://lichess.org/")) throw new Error("Keine Lichess-URL erhalten");
  await chrome.tabs.create({ url: data.url });
  return data.url;
}
