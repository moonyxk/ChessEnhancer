(() => {
if (window.__chessEnhancerLoaded) return;
window.__chessEnhancerLoaded = true;

const STYLE_ID = "chess-enhancer-style";
const ADDED_FLAIR_CLASS = "ce-added-flair";
const PLAYER_ROW_SELECTOR = ".player-row-component";
const USERNAME_SELECTOR = '[data-test-element="user-tagline-username"], .cc-user-username-component';
const RATING_SELECTOR = ".cc-user-rating-white, [class*='cc-user-rating-']";
const STORAGE_KEYS = ["playerOne", "playerTwo", "zen", "tier"];
const TIME_CONTROL_ICON_SELECTOR = "span.time-selector-icon, span.tabs-icon";
const TIER_ROOT_CLASS = "ce-tier-on";
// Stufen von „Bronze I“ bis „Legendary IV“, danach die drei Meistertitel
const TIER_LABELS = ["🔔 Bronze", "🥄 Silver", "⚜ Gold", "⚔️ Platinum", "💎 Diamond", "👑 Champion", "🔮 Legendary"]
  .flatMap((name) => ["I", "II", "III", "IV"].map((level) => `${name} ${level}`))
  .concat(["Legendary 🏆 Champion", "Mythical 🏆 Champion"]);
const TIER_TOP_LABEL = "✨ Supreme Champion ✨";
// Obergrenzen (exklusiv) je Stufe in der Reihenfolge von TIER_LABELS
const TIER_LIMITS = {
  blitz: [200, 300, 400, 500, 550, 600, 650, 700, 775, 850, 925, 1000, 1075, 1150, 1225, 1300, 1400, 1500, 1600, 1700, 1800, 1900, 2000, 2100, 2225, 2350, 2475, 2600, 2850, 3000],
  rapid: [200, 300, 400, 500, 550, 600, 650, 700, 775, 850, 925, 1000, 1050, 1100, 1150, 1200, 1275, 1350, 1425, 1500, 1600, 1700, 1800, 1900, 2025, 2150, 2275, 2400, 2600, 2800],
  daily: [200, 400, 600, 800, 850, 900, 950, 1000, 1050, 1100, 1150, 1200, 1250, 1300, 1350, 1400, 1450, 1500, 1550, 1600, 1700, 1800, 1900, 2000, 2125, 2250, 2375, 2500, 2700, 2900]
};
// Schlüssel der ZEN-Einstellung -> CSS-Klasse an der Spielerzeile
const ZEN_ROW_CLASSES = {
  avatar: "ce-zen-no-avatar",
  flag: "ce-zen-no-flag",
  title: "ce-zen-no-title",
  flair: "ce-zen-no-flair",
  captured: "ce-zen-no-captured"
};
const ZEN_CLOCK_CLASS = "ce-zen-no-clock";
const DEFAULT_OPPONENT_NAME = "Player1";
const DEFAULT_OWN_NAME = "Player2";

let settings = { playerOne: {}, playerTwo: {}, zen: {}, tier: {} };
let applyTimer;

function addStyles() {
  if (document.getElementById(STYLE_ID)) return;

  const style = document.createElement("style");
  style.id = STYLE_ID;
  style.textContent = `
    .ce-hidden-flair { display: none !important; }
    .ce-added-flair { width: 20px !important; height: 20px !important; object-fit: contain !important; vertical-align: middle !important; margin-inline-start: 4px !important; }
    .ce-player-title { margin-inline-end: 4px; font-weight: 700; }
    .ce-zen-no-avatar .cc-avatar-component, .ce-zen-no-avatar .player-row-avatar { visibility: hidden !important; }
    .ce-zen-no-flag .cc-country-flag-component { display: none !important; }
    .ce-zen-no-title .cc-user-title-component, .ce-zen-no-title [data-test-element="user-tagline-title"] { display: none !important; }
    .ce-zen-no-flair [class*="flair" i]:not(.${ADDED_FLAIR_CLASS}), .ce-zen-no-flair [data-test-element*="flair" i] { display: none !important; }
    .ce-zen-no-captured .captured-pieces { visibility: hidden !important; }
    .${ZEN_CLOCK_CLASS} .clock-component { visibility: hidden !important; }
    .${TIER_ROOT_CLASS} .new-rating-component, .${TIER_ROOT_CLASS} .rating-change-right,
    .${TIER_ROOT_CLASS} .live-game-start-component, .${TIER_ROOT_CLASS} .live-game-over-component { display: none !important; }
  `;
  (document.head || document.documentElement).append(style);
}

function normalizeUsername(username) {
  return (username || "").trim().replace(/^@/, "").toLocaleLowerCase();
}

function playerRows() {
  return [...document.querySelectorAll(PLAYER_ROW_SELECTOR)];
}

function getRowUsernameElement(row) {
  return row.querySelector(USERNAME_SELECTOR);
}

function getOriginalUsername(element) {
  const current = element.textContent.trim();
  const isOurText = current === element.dataset.ceOriginalName || current === element.dataset.ceDisplayedName;
  // chess.com kann das Element bei einer neuen Partie wiederverwenden
  // Ein leeres Element (Name noch nicht geladen) ist kein Original und darf nicht überschrieben werden.
  if (current && (element.dataset.ceOriginalName === undefined || !isOurText)) {
    element.dataset.ceOriginalName = current;
    delete element.dataset.ceDisplayedName;
  }
  return element.dataset.ceOriginalName || "";
}

function getVisiblePlayers() {
  return playerRows()
    .map((row) => {
      const usernameElement = getRowUsernameElement(row);
      return usernameElement ? getOriginalUsername(usernameElement) : "";
    })
    .filter(Boolean)
    .filter((username, index, usernames) => usernames.indexOf(username) === index)
    .slice(0, 2);
}

function getOriginalRating(element) {
  const current = element.textContent;
  const isOurText = current === element.dataset.ceOriginalRating || current === element.dataset.ceDisplayedRating;
  // chess.com rendert die Wertung bei einer neuen Partie neu
  if (element.dataset.ceOriginalRating === undefined || (current && !isOurText)) {
    element.dataset.ceOriginalRating = current;
    delete element.dataset.ceDisplayedRating;
  }
  return element.dataset.ceOriginalRating;
}

function updateName(usernameElement, settingsForPlayer, zenName = "") {
  const originalName = getOriginalUsername(usernameElement);
  const desiredName = zenName || settingsForPlayer.name?.trim() || originalName;
  if (usernameElement.textContent.trim() !== desiredName) {
    usernameElement.textContent = desiredName;
  }
  usernameElement.dataset.ceDisplayedName = desiredName;
}

function updateTitle(usernameElement, settingsForPlayer) {
  const userBlock = usernameElement.closest(".cc-user-block-component");
  if (!userBlock) return;

  let title = userBlock.querySelector(":scope > .ce-player-title");
  const desiredTitle = settingsForPlayer.title?.trim() || "";

  if (!desiredTitle) {
    title?.remove();
    return;
  }

  if (!title) {
    title = document.createElement("span");
    title.className = "ce-player-title";
    title.dataset.chessEnhancer = "title";
    usernameElement.insertAdjacentElement("beforebegin", title);
  }

  if (title.textContent !== desiredTitle) title.textContent = desiredTitle;
}

function updateRating(row, usernameElement, settingsForPlayer) {
  const hasCustomRating = settingsForPlayer.rating !== ""
    && settingsForPlayer.rating !== undefined
    && settingsForPlayer.rating !== null;
  let rating = row.querySelector(RATING_SELECTOR);

  if (!rating && hasCustomRating) {
    rating = document.createElement("div");
    rating.className = "cc-text-medium cc-user-rating-white ce-player-rating";
    rating.dataset.chessEnhancer = "rating";
    usernameElement.insertAdjacentElement("afterend", rating);
  }

  if (!rating) return;

  if (rating.dataset.chessEnhancer === "rating") {
    if (!hasCustomRating) {
      rating.remove();
    } else {
      const desiredRating = `(${settingsForPlayer.rating})`;
      if (rating.textContent !== desiredRating) rating.textContent = desiredRating;
    }
    return;
  }

  const originalRating = getOriginalRating(rating);
  const desiredRating = hasCustomRating
    ? /\d[\d,]*/.test(originalRating)
      ? originalRating.replace(/\d[\d,]*/, String(settingsForPlayer.rating))
      : `(${settingsForPlayer.rating})`
    : originalRating;

  if (rating.textContent !== desiredRating) rating.textContent = desiredRating;
  rating.dataset.ceDisplayedRating = desiredRating;
}

function getTimeControl() {
  if (/\/daily\b/i.test(location.pathname)) return "daily";
  const icon = document.querySelector(TIME_CONTROL_ICON_SELECTOR);
  if (!icon) return "blitz";
  if (icon.classList.contains("bullet") || icon.classList.contains("blitz")) return "blitz";
  return icon.classList.contains("rapid") ? "rapid" : "daily";
}

function calculateTier(ratingNumber) {
  const limits = TIER_LIMITS[getTimeControl()];
  const index = limits.findIndex((limit) => ratingNumber < limit);
  return index === -1 ? TIER_TOP_LABEL : TIER_LABELS[index];
}

// mask: "zen" ersetzt die Elo durch „?“, "tier" durch die Stufe, "" stellt das Original wieder her.
function updateRatingMask(row, mask) {
  const rating = row.querySelector(RATING_SELECTOR);
  if (!rating || rating.dataset.chessEnhancer === "rating") return;
  if (!mask && !rating.dataset.ceRatingMask) return;

  const originalRating = getOriginalRating(rating);
  let desiredRating = originalRating;
  if (mask === "zen") {
    desiredRating = originalRating.replace(/\d[\d,.]*/, "?");
  } else if (mask === "tier") {
    const ratingNumber = parseInt(originalRating.replace(/\D/g, ""), 10);
    if (!Number.isNaN(ratingNumber)) desiredRating = originalRating.replace(/\d[\d,.]*/, calculateTier(ratingNumber));
  }

  if (rating.textContent !== desiredRating) rating.textContent = desiredRating;
  rating.dataset.ceDisplayedRating = desiredRating;
  if (mask) rating.dataset.ceRatingMask = mask;
  else delete rating.dataset.ceRatingMask;
}

function zenAppliesTo(scope, isOwn) {
  return scope === "both" || (scope === "own" && isOwn) || (scope === "opponent" && !isOwn);
}

// Unten (.board-layout-bottom) sitzt immer der eigene Spieler, auch bei gedrehtem Brett.
function isOwnRow(row, rows) {
  if (row.closest(".board-layout-bottom")) return true;
  if (row.closest(".board-layout-top")) return false;
  return rows.length > 1 && rows.indexOf(row) === rows.length - 1;
}

function updateZenClasses(row, zen, isOwn) {
  for (const [key, className] of Object.entries(ZEN_ROW_CLASSES)) {
    const shouldHide = zenAppliesTo(zen[key], isOwn);
    if (row.classList.contains(className) !== shouldHide) row.classList.toggle(className, shouldHide);
  }
}

function updateFlair(row, usernameElement, settingsForPlayer) {
  row.querySelectorAll(".ce-hidden-flair").forEach((element) => {
    element.classList.remove("ce-hidden-flair");
  });

  const flairElements = row.querySelectorAll(
    '[class*="flair" i], [class*="badge" i], [data-test-element*="flair" i]'
  );

  if (settingsForPlayer.hideFlair) {
    flairElements.forEach((element) => {
      if (!element.classList.contains(ADDED_FLAIR_CLASS)) {
        element.classList.add("ce-hidden-flair");
      }
    });
  }

  const addedFlair = row.querySelector(`.${ADDED_FLAIR_CLASS}`);
  const flair = settingsForPlayer.flair || "";
  if (!flair) {
    addedFlair?.remove();
    return;
  }

  if (addedFlair?.getAttribute("src") === flair) return;
  addedFlair?.remove();

  const image = document.createElement("img");
  image.className = ADDED_FLAIR_CLASS;
  image.dataset.chessEnhancer = "flair";
  image.src = flair;
  image.alt = "Chess.com-Flair";
  image.title = "Chess.com-Flair";
  usernameElement.insertAdjacentElement("afterend", image);
}

function findCustomPlayer(originalName) {
  const normalized = normalizeUsername(originalName);
  if (!normalized) return null;
  return [settings.playerOne, settings.playerTwo].find((player) => normalizeUsername(player?.username) === normalized) || null;
}

function applyRow(row, rows, zen, tierEnabled) {
  const usernameElement = getRowUsernameElement(row);
  if (!usernameElement) return;

  const originalName = getOriginalUsername(usernameElement);
  // Name noch nicht geladen: Element unverändert lassen, sonst geht der echte Name verloren.
  if (!originalName) return;

  const customPlayer = findCustomPlayer(originalName);
  const isOwn = isOwnRow(row, rows);

  let zenName = "";
  if (zenAppliesTo(zen.name, isOwn)) {
    zenName = (isOwn ? zen.nameOwn : zen.nameOpponent)?.trim() || (isOwn ? DEFAULT_OWN_NAME : DEFAULT_OPPONENT_NAME);
  }
  const hideRating = zenAppliesTo(zen.rating, isOwn);
  const hasCustomRating = customPlayer && customPlayer.rating !== "" && customPlayer.rating != null;
  let ratingMask = "";
  if (hideRating) ratingMask = "zen";
  else if (tierEnabled && !hasCustomRating) ratingMask = "tier";

  updateRatingMask(row, ratingMask);
  if (customPlayer || zenName || usernameElement.dataset.ceDisplayedName !== undefined) {
    updateName(usernameElement, customPlayer || {}, zenName);
  }
  if (customPlayer) {
    updateTitle(usernameElement, customPlayer);
    if (!ratingMask) updateRating(row, usernameElement, customPlayer);
    updateFlair(row, usernameElement, customPlayer);
  }

  updateZenClasses(row, zen, isOwn);
}

function applySettings() {
  addStyles();
  const zen = settings.zen?.enabled ? settings.zen : {};
  const tierEnabled = Boolean(settings.tier?.enabled);
  const hideClocks = Boolean(zen.clock);
  if (document.documentElement.classList.contains(ZEN_CLOCK_CLASS) !== hideClocks) {
    document.documentElement.classList.toggle(ZEN_CLOCK_CLASS, hideClocks);
  }
  if (document.documentElement.classList.contains(TIER_ROOT_CLASS) !== tierEnabled) {
    document.documentElement.classList.toggle(TIER_ROOT_CLASS, tierEnabled);
  }

  const rows = playerRows();
  rows.forEach((row) => applyRow(row, rows, zen, tierEnabled));
}

function scheduleApply() {
  clearTimeout(applyTimer);
  applyTimer = setTimeout(applySettings, 100);
}

function rowFlairs(row) {
  const uniqueFlairs = new Map();
  const selector = [
    '[class*="flair" i] img',
    '[class*="badge" i] img',
    'img[alt]',
    'img[title]'
  ].join(", ");

  const images = new Set(row.querySelectorAll(selector));
  const userBlock = row.querySelector(".cc-user-block-component");
  if (userBlock) {
    userBlock.querySelectorAll("img").forEach((image) => images.add(image));
  }

  for (const image of images) {
    if (image.closest(".cc-avatar-component, .player-row-avatar, .cc-country-flag-component, .captured-pieces")) continue;
    if (image.classList.contains(ADDED_FLAIR_CLASS)) continue;

    const src = image.currentSrc || image.src;
    if (!src || !/^https:\/\/([a-z0-9-]+\.)*(chess\.com|chesscomfiles\.com)\//i.test(src)) continue;

    const label = image.alt?.trim() || image.title?.trim() || "Chess.com-Flair";
    uniqueFlairs.set(src, { src, label: label.slice(0, 50) });
  }

  return [...uniqueFlairs.values()];
}

function getPageData() {
  return playerRows()
    .map((row) => {
      const usernameElement = getRowUsernameElement(row);
      if (!usernameElement) return null;

      const username = getOriginalUsername(usernameElement);
      return { username, flairs: rowFlairs(row) };
    })
    .filter((player) => player?.username)
    .slice(0, 2);
}

// Namen stellt applySettings wieder her; hier werden nur die übrigen Felder des alten Spielers zurückgesetzt.
function clearOldPlayer(oldPlayer) {
  const targetUsername = normalizeUsername(oldPlayer?.username);
  if (!targetUsername) return;

  for (const row of playerRows()) {
    const usernameElement = getRowUsernameElement(row);
    if (!usernameElement || normalizeUsername(getOriginalUsername(usernameElement)) !== targetUsername) continue;

    updateTitle(usernameElement, {});
    updateRating(row, usernameElement, {});
    updateFlair(row, usernameElement, {});
  }
}

function loadSettings() {
  return chrome.storage.local.get(STORAGE_KEYS).then((savedSettings) => {
    settings = { playerOne: {}, playerTwo: {}, zen: {}, tier: {}, ...savedSettings };
  });
}

loadSettings()
  .then(applySettings)
  .catch((error) => console.error("ChessEnhancer: Einstellungen konnten nicht geladen werden.", error));

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName !== "local") return;

  for (const key of STORAGE_KEYS) {
    if (!changes[key]) continue;

    const previous = settings[key] || {};
    const next = changes[key].newValue || {};
    if (key === "playerOne" || key === "playerTwo") {
      if (normalizeUsername(previous.username) !== normalizeUsername(next.username)) clearOldPlayer(previous);
    }
    settings[key] = next;
  }

  scheduleApply();
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.type === "GET_PAGE_DATA") {
    const startedAt = Date.now();
    const respondWhenReady = () => {
      const players = getPageData();
      if (players.length || Date.now() - startedAt >= 3000) {
        sendResponse({ players });
        return;
      }
      setTimeout(respondWhenReady, 150);
    };
    respondWhenReady();
    return true;
  } else if (message.type === "GET_VISIBLE_PLAYERS") {
    sendResponse({ players: getVisiblePlayers() });
  } else if (message.type === "APPLY_SETTINGS") {
    loadSettings()
      .then(() => {
        applySettings();
        sendResponse({ applied: true });
      })
      .catch((error) => {
        console.error("ChessEnhancer: Änderungen konnten nicht angewendet werden.", error);
        sendResponse({ applied: false });
      });
    return true;
  }
});

const observer = new MutationObserver((records) => {
  const hasPlayerRowChanges = records.some((record) => {
    if (record.target instanceof Element && record.target.closest(PLAYER_ROW_SELECTOR)) return true;
    return [...record.addedNodes, ...record.removedNodes].some((node) => (
      node instanceof Element
      && (node.matches(PLAYER_ROW_SELECTOR) || node.querySelector(PLAYER_ROW_SELECTOR))
    ));
  });

  if (hasPlayerRowChanges) scheduleApply();
});
observer.observe(document.documentElement, { childList: true, subtree: true });
})();
