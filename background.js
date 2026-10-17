const CHESS_URL = /^https:\/\/(www\.)?chess\.com\//;

// Das Toolbar-Symbol öffnet das Menü im aktuellen chess.com-Tab.
chrome.action.onClicked.addListener(async (tab) => {
  if (!tab.id || !CHESS_URL.test(tab.url || "")) {
    await chrome.tabs.create({ url: "https://www.chess.com/play" });
    return;
  }

  const message = { type: "TOGGLE_MENU" };
  try {
    await chrome.tabs.sendMessage(tab.id, message);
  } catch (error) {
    // Tab wurde vor der Erweiterung geöffnet: Skripte nachladen
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ["content.js", "menu.js"] });
    await chrome.tabs.sendMessage(tab.id, message);
  }
});
