const CHESS_URL = /^https:\/\/(www\.)?chess\.com\//;
const LICHESS_PGN_MAX_LENGTH = 200 * 1024;
const DAILY_KEYS = ["dailyGameLimit", "dailyGameLimitEnabled", "dailyGameDate", "dailyGamesToday"];
const ZEN_TOGGLE_DEFAULTS = {
  name: "opponent",
  nameOpponent: "Player1",
  nameOwn: "Player2",
  rating: "opponent",
  avatar: "off",
  flag: "off",
  title: "off",
  flair: "off",
  captured: "off",
  clock: false
};

async function toggleMenu(tab, { openChessWhenElsewhere }) {
  try {
    if (!tab?.id || !CHESS_URL.test(tab.url || "")) {
      if (openChessWhenElsewhere) await chrome.tabs.create({ url: "https://www.chess.com/play" });
      return;
    }

    const message = { type: "TOGGLE_MENU" };
    try {
      await chrome.tabs.sendMessage(tab.id, message);
    } catch (error) {
      // The tab was opened before the extension: inject the scripts.
      await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ["rank-icons.js", "rank-up.js", "content.js", "look.js", "extras.js", "menu.js"] });
      await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ["main.js"], world: "MAIN" });
      await chrome.tabs.sendMessage(tab.id, message);
    }
  } catch (error) {
    console.error("ChessEnhancer: Could not open the menu.", error);
  }
}

// The toolbar button opens the menu in the current chess.com tab.
chrome.action.onClicked.addListener((tab) => toggleMenu(tab, { openChessWhenElsewhere: true }));

async function toggleZen(tab) {
  const saved = await chrome.storage.local.get("zen");
  const enabled = !saved.zen?.enabled;
  await chrome.storage.local.set({ zen: { ...ZEN_TOGGLE_DEFAULTS, ...saved.zen, enabled } });
  if (tab?.id && CHESS_URL.test(tab.url || "")) {
    chrome.tabs.sendMessage(tab.id, { type: "SHOW_TOAST", text: enabled ? "ZEN mode on" : "ZEN mode off" }).catch(() => {});
  }
}

chrome.commands.onCommand.addListener(async (command, tab) => {
  try {
    const activeTab = tab || (await chrome.tabs.query({ active: true, currentWindow: true }))[0];
    if (command === "toggle-menu") await toggleMenu(activeTab, { openChessWhenElsewhere: false });
    else if (command === "toggle-zen") await toggleZen(activeTab);
  } catch (error) {
    console.error("ChessEnhancer: Shortcut failed.", error);
  }
});

// Toolbar badge: games left today (hidden while the limit is disabled).
async function updateBadge() {
  try {
    const saved = await chrome.storage.local.get(DAILY_KEYS);
    const disabledByZero = saved.dailyGameLimit === 0;
    const limit = Number.isInteger(saved.dailyGameLimit) && saved.dailyGameLimit >= 1 ? saved.dailyGameLimit : disabledByZero ? 1 : 3;
    const enabled = !disabledByZero && saved.dailyGameLimitEnabled !== false;
    const played = saved.dailyGameDate === localDateKey() && Number.isInteger(saved.dailyGamesToday) ? Math.max(0, saved.dailyGamesToday) : 0;
    const remaining = Math.max(0, limit - played);
    await chrome.action.setBadgeText({ text: enabled ? String(remaining) : "" });
    await chrome.action.setBadgeBackgroundColor({ color: remaining === 0 ? "#c0392b" : remaining === 1 ? "#d68910" : "#5d8a2e" });
    await chrome.action.setTitle({
      title: enabled ? `ChessEnhancer: ${remaining} ${remaining === 1 ? "game" : "games"} left today` : "Open ChessEnhancer menu"
    });
  } catch (error) {
    console.error("ChessEnhancer: Could not update the badge.", error);
  }
}

// The badge must roll over to a fresh day even when no storage key changes.
const MIDNIGHT_ALARM = "daily-limit-midnight";

function scheduleMidnightAlarm() {
  const next = new Date();
  next.setHours(24, 0, 1, 0);
  Promise.resolve(chrome.alarms.create(MIDNIGHT_ALARM, { when: next.getTime() }))
    .catch((error) => console.error("ChessEnhancer: Could not schedule the midnight badge update.", error));
}

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name !== MIDNIGHT_ALARM) return;
  updateBadge();
  scheduleMidnightAlarm();
});

function refreshBadgeAndSchedule() {
  updateBadge();
  scheduleMidnightAlarm();
}

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName === "local" && DAILY_KEYS.some((key) => changes[key])) updateBadge();
});
chrome.runtime.onStartup.addListener(refreshBadgeAndSchedule);
chrome.runtime.onInstalled.addListener(refreshBadgeAndSchedule);
chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.local.remove(["playerOne", "playerTwo"])
    .catch((error) => console.error("ChessEnhancer: Could not clear legacy player settings.", error));
});
refreshBadgeAndSchedule();

// Rank-up rendering and Lichess import.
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
  if (message?.type === "COUNT_GAME_START") {
    if (!CHESS_URL.test(sender.url || "")) {
      sendResponse({ ok: false, counted: false, reached: false });
      return false;
    }
    dailyCountQueue = dailyCountQueue
      .then(recordDailyGameStart)
      .then((result) => sendResponse({ ok: true, ...result }))
      .catch(() => sendResponse({ ok: false, counted: false, reached: false }));
    return true;
  }
  if (message?.type === "OPEN_RANK_UP_PREVIEW") {
    if (sender.id !== chrome.runtime.id || !sender.tab?.id || !CHESS_URL.test(sender.url || "")) {
      sendResponse({ ok: false });
      return false;
    }
    chrome.tabs.create({ url: chrome.runtime.getURL("rank-up-preview.html") })
      .then(() => sendResponse({ ok: true }))
      .catch((error) => {
        console.error("ChessEnhancer: Could not open rank-up preview.", error);
        sendResponse({ ok: false });
      });
    return true;
  }
  if (message?.type === "FETCH_RISK_GAMES" && typeof message.username === "string") {
    if (!CHESS_URL.test(sender.url || "")) {
      sendResponse({ ok: false });
      return false;
    }
    fetchRiskGames(message.username)
      .then((data) => sendResponse({ ok: true, ...data }))
      .catch(() => sendResponse({ ok: false }));
    return true;
  }
  if (message?.type === "IMPORT_LICHESS" && typeof message.pgn === "string") {
    if (!sender.tab?.id || !CHESS_URL.test(sender.url || "") || !message.pgn.trim() || message.pgn.length > LICHESS_PGN_MAX_LENGTH) {
      sendResponse({ ok: false });
      return false;
    }
    importToLichess(message.pgn)
      .then((url) => sendResponse({ ok: true, url }))
      .catch(() => sendResponse({ ok: false }));
    return true;
  }
  return false;
});

// Daily game counting runs here so starts from several tabs are serialized.
let dailyCountQueue = Promise.resolve();

function localDateKey(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

async function recordDailyGameStart() {
  const saved = await chrome.storage.local.get(["dailyGameLimit", "dailyGameLimitEnabled", "dailyGameDate", "dailyGamesToday"]);
  const today = localDateKey();
  const disabledByZero = saved.dailyGameLimit === 0;
  const limit = Number.isInteger(saved.dailyGameLimit) && saved.dailyGameLimit >= 1 ? saved.dailyGameLimit : disabledByZero ? 1 : 3;
  const enabled = !disabledByZero && saved.dailyGameLimitEnabled !== false;
  const stored = saved.dailyGameDate === today && Number.isInteger(saved.dailyGamesToday) ? Math.max(0, saved.dailyGamesToday) : 0;
  if (enabled && stored >= limit) return { counted: false, reached: true };
  await chrome.storage.local.set({
    dailyGameLimit: limit,
    ...(disabledByZero ? { dailyGameLimitEnabled: false } : {}),
    dailyGameDate: today,
    dailyGamesToday: stored + 1
  });
  return { counted: true, reached: enabled && stored + 1 >= limit };
}

// Risk factor: reads the opponent's public game history (read-only, no cookies, nothing is sent anywhere else).
const RISK_GAME_COUNT = 15;
const RISK_MAX_ARCHIVES = 3;

async function chessApi(path) {
  const response = await fetch(`https://api.chess.com/pub/player/${path}`, { credentials: "omit", headers: { Accept: "application/json" } });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Chess.com API ${response.status}`);
  return response.json();
}

async function fetchRiskGames(rawUsername) {
  const username = rawUsername.trim().toLowerCase();
  if (!/^[a-z0-9_-]{2,40}$/.test(username)) return { notFound: true, status: "", games: [] };
  const profile = await chessApi(encodeURIComponent(username));
  if (!profile) return { notFound: true, status: "", games: [] };
  const status = typeof profile.status === "string" ? profile.status : "";
  const archives = await chessApi(`${encodeURIComponent(username)}/games/archives`);
  const urls = (Array.isArray(archives?.archives) ? archives.archives : [])
    .filter((url) => typeof url === "string" && url.startsWith(`https://api.chess.com/pub/player/${username}/games/`))
    .slice(-RISK_MAX_ARCHIVES)
    .reverse();

  const games = [];
  for (const url of urls) {
    if (games.length >= RISK_GAME_COUNT) break;
    const response = await fetch(url, { credentials: "omit", headers: { Accept: "application/json" } });
    if (!response.ok) throw new Error(`Chess.com API ${response.status}`);
    const month = await response.json();
    const monthGames = (Array.isArray(month.games) ? month.games : []).filter((game) => game?.rules === "chess").reverse();
    for (const game of monthGames) {
      games.push({
        timeClass: game.time_class,
        timeControl: game.time_control,
        rated: Boolean(game.rated),
        white: { username: game.white?.username, rating: game.white?.rating, result: game.white?.result },
        black: { username: game.black?.username, rating: game.black?.rating, result: game.black?.result },
        accuracies: game.accuracies || null,
        pgn: typeof game.pgn === "string" ? game.pgn : ""
      });
      if (games.length >= RISK_GAME_COUNT) break;
    }
  }
  return { notFound: false, status, games };
}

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
