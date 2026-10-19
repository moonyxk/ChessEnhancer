const CHESS_URL = /^https:\/\/(www\.)?chess\.com\//;

// The toolbar button opens the menu in the current chess.com tab.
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
      // The tab was opened before the extension: inject the scripts.
      await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ["rank-up.js", "content.js", "extras.js", "menu.js"] });
      await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ["main.js"], world: "MAIN" });
      await chrome.tabs.sendMessage(tab.id, message);
    }
  } catch (error) {
    console.error("ChessEnhancer: Could not open the menu.", error);
  }
});

// Rank-up rendering, Lichess import, and Picture-in-Picture tab muting.
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type === "LOAD_RANK_UP_PIXI") {
    if (!sender.tab?.id || !CHESS_URL.test(sender.url || "")) {
      sendResponse({ ok: false });
      return false;
    }

    const target = { tabId: sender.tab.id };
    if (Number.isInteger(sender.frameId)) target.frameIds = [sender.frameId];
    chrome.scripting.executeScript({ target, files: ["pixi.min.js", "pixi.unsafe-eval.min.js"] })
      .then(() => sendResponse({ ok: true }))
      .catch((error) => {
        console.error("ChessEnhancer: Could not load PixiJS rank-up effects.", error);
        sendResponse({ ok: false });
      });
    return true;
  }
  if (message?.type === "OPEN_RANK_UP_PREVIEW") {
    chrome.tabs.create({ url: chrome.runtime.getURL("rank-up-preview.html") })
      .then(() => sendResponse({ ok: true }))
      .catch((error) => {
        console.error("ChessEnhancer: Could not open rank-up preview.", error);
        sendResponse({ ok: false });
      });
    return true;
  }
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
  if (!response.ok) throw new Error(`Lichess import failed (${response.status})`);
  const data = await response.json();
  if (typeof data.url !== "string" || !data.url.startsWith("https://lichess.org/")) throw new Error("No Lichess URL received");
  await chrome.tabs.create({ url: data.url });
  return data.url;
}
