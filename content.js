(() => {
if (window.__chessEnhancerLoaded) return;
window.__chessEnhancerLoaded = true;

const STYLE_ID = "chess-enhancer-style";
const ZEN_AVATAR_URLS = {
  opponent: chrome.runtime.getURL("assets/zen-enemy-avatar.png"),
  own: chrome.runtime.getURL("assets/zen-me-avatar.png")
};
const ADDED_FLAIR_CLASS = "ce-added-flair";
const FLAIR_CATALOG_KEY = "flairCatalog";
const BRILLIANT_FLAIR_KEY = "brilliantFlairEnabled";
const BRILLIANT_FLAIR_CLASS = "ce-brilliant-flair";
const HIDDEN_BRILLIANT_FLAIR_CLASS = "ce-brilliant-hidden-flair";
const BRILLIANT_FLAIR_URL = chrome.runtime.getURL("assets/brilliant.png");
const FLAIR_IMAGE_SELECTOR = '[class*="flair" i] img, img[src*="/chess-flair/"], img[data-cy="cc-flair"]';
const CURRENT_ACCOUNT_SELECTOR = 'nav a[href*="/member/"]';
const LEGACY_PLAYER_SETTING_KEYS = ["playerOne", "playerTwo"];
const TITLE_TOOLTIP_ID = "ce-title-tooltip";
const TITLE_NAMES = {
  GM: "Grandmaster",
  IM: "International Master",
  FM: "FIDE Master",
  CM: "Candidate Master",
  WGM: "Woman Grandmaster",
  WIM: "Woman International Master",
  WFM: "Woman FIDE Master",
  WCM: "Woman Candidate Master",
  NM: "National Master",
  WNM: "Woman National Master"
};
const REGION_NAMES = new Intl.DisplayNames(["en"], { type: "region" });
const PLAYER_ROW_SELECTOR = ".player-row-component, .player-component";
const GAME_PLAYER_COMPONENT_SELECTOR = ".player-component";
const GAME_BOARD_SELECTOR = "wc-chess-board, #board-single, #board";
const USERNAME_SELECTOR = '[data-test-element="user-tagline-username"], .cc-user-username-component, .user-username-component';
const RATING_SELECTOR = '.cc-user-rating-white, [class*="cc-user-rating-"], [data-test-element="user-tagline-rating"], .rating-score-rating, .user-tagline-rating';
const STORAGE_KEYS = ["zen", "tier", BRILLIANT_FLAIR_KEY];
const DAILY_LIMIT_KEYS = ["dailyGameLimit", "dailyGameLimitEnabled", "dailyGameDate", "dailyGamesToday"];
const DAILY_GAME_LIMIT_DEFAULT = 3;
const DAILY_GAME_BUTTON_SELECTOR = [
  ".new-game-margin-component .ui_v5-button-large.ui_v5-button-full",
  ".new-game-index-content .ui_v5-button-large.ui_v5-button-full",
  ".ui_v5-button-component.ui_v5-button-primary.custom-game-options-play-button",
  ".daily-game-footer-game-over button",
  ".live-game-buttons-game-over button",
  ".custom-game-options-play-button",
  ".game-over-buttons-button",
  // Session mode (extras.js) starts games through these buttons.
  ".new-game-primary > button",
  ".new-game-buttons-buttons button"
].join(", ");
const DAILY_GAME_LINK_SELECTOR = ".play-quick-links-play-x-min";
const DAILY_GAME_START_SELECTOR = `${DAILY_GAME_BUTTON_SELECTOR}, ${DAILY_GAME_LINK_SELECTOR}`;
// Game-over and new-game button groups also contain review/analysis/share buttons; these never start a game.
const DAILY_GAME_NON_START_PATTERN = /review|analy[sz]|share|download|export|\bpgn\b|explorer|report|chat|resign|abort|takeback/i;
const DAILY_GAME_REPEAT_CLICK_MS = 2000;
const DAILY_LIMIT_BLOCKED_CLASS = "ce-daily-limit-blocked";
const DAILY_LIMIT_MESSAGE = "Daily game limit reached. You can play again tomorrow.";
const APPLY_DELAY_MS = 100;
const ZEN_APPLY_DELAY_MS = 20;
// Flair images on Chess.com are served from a /chess-flair/ path.
const FLAIR_URL_PATTERN = /^https:\/\/([a-z0-9-]+\.)*(chess\.com|chesscomfiles\.com)\/(?:[^?#]*\/)?chess-flair\//i;
const FLAIR_PICKER_CANDIDATE_SELECTOR = '[class*="flair" i], [data-cy*="flair" i], [data-test-element*="flair" i]';
const FLAIR_PICKER_OPTION_SELECTOR = 'button, label, input, li, [role="option"], [role="radio"], [role="button"]';
const TIME_CONTROL_ICON_SELECTOR = "span.time-selector-icon, span.tabs-icon";
const TIER_ROOT_CLASS = "ce-tier-on";
// Tiers from "Bronze I" through "Legendary IV", followed by the three champion titles. Icons come from rank-icons.js.
const TIER_LABELS = ["Bronze", "Silver", "Gold", "Platinum", "Diamond", "Champion", "Legendary"]
  .flatMap((name) => ["I", "II", "III", "IV"].map((level) => `${name} ${level}`))
  .concat(["Legendary Champion", "Mythical Champion"]);
const TIER_TOP_LABEL = "Supreme Champion";
// Exclusive rating thresholds for each tier, in the order used by TIER_LABELS.
// July 2026: Percentiles for active Chess.com players (source: chessratinghq.com, CC BY 4.0).
// Bronze = bottom quartile, Silver up to 50%, Gold up to 75%, Platinum up to 90%, Diamond up to 97%, Champion up to 99%,
// Legendary up to 99.9%. Daily data is unavailable, so the Rapid table is used.
const TIER_LIMITS = {
  bullet: [180, 245, 310, 370, 425, 485, 545, 615, 695, 785, 900, 1015, 1090, 1195, 1310, 1445, 1510, 1595, 1710, 1860, 1920, 1985, 2075, 2175, 2275, 2435, 2550, 2730, 2800, 2950],
  blitz: [200, 280, 350, 415, 480, 545, 620, 695, 770, 860, 955, 1070, 1145, 1230, 1340, 1475, 1540, 1630, 1725, 1850, 1900, 1975, 2055, 2185, 2300, 2400, 2575, 2735, 2800, 2950],
  rapid: [220, 305, 380, 440, 510, 570, 640, 715, 785, 865, 950, 1055, 1120, 1200, 1300, 1430, 1495, 1570, 1665, 1810, 1860, 1915, 1995, 2065, 2115, 2190, 2285, 2365, 2500, 2700]
};
// Profile overview ratings; the time control is shown in the name or game row.
const OVERVIEW_ITEM_SELECTOR = ".overview-stats-item-info";
const OVERVIEW_RATING_SELECTOR = ".overview-stats-item-rating";
const HISTORY_ROW_SELECTOR = ".game-history-games-row";
const RANK_UP_RESULT_SELECTOR = ".player-game-over-component";
const GAME_OVER_MODAL_SELECTOR = ".board-modal-container-container";
const GAME_OVER_RATING_SELECTOR = ".game-over-stat-card-rating .game-over-stat-card-value";
const HISTORY_RATING_SELECTOR = '[data-test-element="user-tagline-rating"], [class*="cc-user-rating-"]';
const STATS_HEADER_RATING_SELECTOR = ".type-header-rating";
const STATS_DETAIL_ITEM_SELECTOR = ".stats-details-item-component";
const STATS_DETAIL_LABEL_SELECTOR = ".stats-details-item-label";
const MASTER_RATING_TABLE_SELECTOR = ".master-player-table-component";
const LEADERBOARD_ROW_SELECTOR = ".leaderboard-row-component";
const LEADERBOARD_INDEX_SCORE_SELECTOR = ".leaderboard-index-score";
const MEMBERSHIP_RATING_SELECTOR = ".membership-players-user-rating";
const FRIENDS_HEADER_SELECTOR = "a.top-friends-header, a.top-user-header";
const FRIENDS_HEADER_NAME_SELECTOR = ".top-friends-header-name, .top-user-header-title";
const FRIENDS_LIST_SELECTOR = ".top-friends-details, .top-user-details";
const FRIENDS_ITEM_SELECTOR = ".top-friends-item, .top-user-item";
const FRIENDS_SCORE_SELECTOR = ".top-friends-score, .top-user-score";
const TIER_WATCH_SELECTOR = [
  OVERVIEW_ITEM_SELECTOR,
  HISTORY_ROW_SELECTOR,
  RANK_UP_RESULT_SELECTOR,
  GAME_OVER_MODAL_SELECTOR,
  GAME_OVER_RATING_SELECTOR,
  STATS_HEADER_RATING_SELECTOR,
  STATS_DETAIL_ITEM_SELECTOR,
  MASTER_RATING_TABLE_SELECTOR,
  LEADERBOARD_ROW_SELECTOR,
  LEADERBOARD_INDEX_SCORE_SELECTOR,
  MEMBERSHIP_RATING_SELECTOR,
  FRIENDS_ITEM_SELECTOR
].join(", ");
const ZEN_AVATAR_CLASSES = {
  opponent: "ce-zen-replace-avatar-opponent",
  own: "ce-zen-replace-avatar-own"
};
// ZEN setting key -> CSS class on a player row.
const ZEN_ROW_CLASSES = {
  flag: "ce-zen-no-flag",
  title: "ce-zen-no-title",
  flair: "ce-zen-no-flair",
  captured: "ce-zen-no-captured"
};
const ZEN_CLOCK_CLASS = "ce-zen-no-clock";
const DEFAULT_OPPONENT_NAME = "Player1";
const DEFAULT_OWN_NAME = "Player2";

let settings = { playerOne: {}, playerTwo: {}, zen: {}, tier: {}, brilliantFlairEnabled: false };
const RANK_HISTORY_KEY = "rankHistory";
const RANK_HISTORY_LIMIT = 30;
let applyTimer;
let applyIdleHandle;
let domObserver;
let pendingFullApply = false;
let pendingUrgentApply = false;
const pendingDirtyRows = new Set();
const lastGameStartClicks = new WeakMap();
let dailyGameState;
let dailyReloadQueued = false;
let rankHistoryQueue = Promise.resolve();
let dailyGameWriteQueue = Promise.resolve();
const rankProgress = new Map();
const observedOverviewItems = new Set();
const overviewResizeObserver = typeof ResizeObserver === "function"
  ? new ResizeObserver(() => scheduleApply())
  : null;
let currentRankPlayer;
if (!overviewResizeObserver) window.addEventListener("resize", () => scheduleApply());

function localDateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function normalizeDailyGameLimit(saved) {
  const disabledByZero = saved.dailyGameLimit === 0;
  return {
    limit: Number.isInteger(saved.dailyGameLimit) && saved.dailyGameLimit >= 1
      ? saved.dailyGameLimit
      : disabledByZero ? 1 : DAILY_GAME_LIMIT_DEFAULT,
    enabled: !disabledByZero && saved.dailyGameLimitEnabled !== false
  };
}

async function loadDailyGameState() {
  const saved = await chrome.storage.local.get(DAILY_LIMIT_KEYS);
  const today = localDateKey();
  const { limit, enabled } = normalizeDailyGameLimit(saved);
  const storedGamesToday = saved.dailyGameDate === today && Number.isInteger(saved.dailyGamesToday)
    ? Math.max(0, saved.dailyGamesToday)
    : 0;
  // Keep the highest known count for the day so pending starts and starts from other tabs are retained.
  // A new day resets the count.
  const gamesToday = dailyGameState?.date === today
    ? Math.max(storedGamesToday, dailyGameState.gamesToday)
    : storedGamesToday;

  dailyGameState = { date: today, limit, enabled, gamesToday };
  if (saved.dailyGameLimit !== limit || saved.dailyGameLimitEnabled !== enabled
    || saved.dailyGameDate !== today || saved.dailyGamesToday !== storedGamesToday) {
    await chrome.storage.local.set({
      dailyGameLimit: limit,
      dailyGameLimitEnabled: enabled,
      dailyGameDate: today,
      dailyGamesToday: storedGamesToday
    });
  }
  return dailyGameState;
}

function isDailyLimitReached() {
  return Boolean(dailyGameState?.enabled && dailyGameState.date === localDateKey()
    && dailyGameState.gamesToday >= dailyGameState.limit);
}

async function recordDailyGameStart(countedLocally = false) {
  try {
    const response = await chrome.runtime.sendMessage({ type: "COUNT_GAME_START" });
    // Older service workers reply { ok: true }; newer ones add { counted, reached }.
    if (response?.ok) {
      if (response.counted === false) {
        // Not counted (for example, another tab already reached the limit): drop the optimistic local increment.
        if (countedLocally && dailyGameState?.date === localDateKey()) {
          dailyGameState.gamesToday = Math.max(0, dailyGameState.gamesToday - 1);
        }
        if (response.reached) notifyDailyLimit(DAILY_LIMIT_MESSAGE);
      }
      return;
    }
  } catch (error) {
    // Fall back to counting locally when the service worker is unavailable.
  }
  const saved = await chrome.storage.local.get(DAILY_LIMIT_KEYS);
  const today = localDateKey();
  const { limit, enabled } = normalizeDailyGameLimit(saved);
  const storedGamesToday = saved.dailyGameDate === today && Number.isInteger(saved.dailyGamesToday)
    ? Math.max(0, saved.dailyGamesToday)
    : 0;

  if (enabled && storedGamesToday >= limit) {
    dailyGameState = { date: today, limit, enabled, gamesToday: Math.max(storedGamesToday, dailyGameState?.gamesToday || 0) };
    applyDailyGameLimit();
    return;
  }

  const gamesToday = storedGamesToday + 1;
  dailyGameState = {
    date: today,
    limit,
    enabled,
    gamesToday: Math.max(gamesToday, dailyGameState?.date === today ? dailyGameState.gamesToday : 0)
  };
  await chrome.storage.local.set({
    dailyGameLimit: limit,
    ...(saved.dailyGameLimit === 0 ? { dailyGameLimitEnabled: false } : {}),
    dailyGameDate: today,
    dailyGamesToday: gamesToday
  });
  applyDailyGameLimit();
}

function isNonStartGameElement(element) {
  const attributes = [...element.attributes]
    .filter((attribute) => !attribute.name.startsWith("data-ce-") && attribute.name !== "title")
    .map((attribute) => attribute.value);
  const text = [element.textContent, element.getAttribute("aria-label"), element.dataset.ceDailyLimitOriginalTitle ?? element.title, ...attributes]
    .filter(Boolean)
    .join(" ");
  return DAILY_GAME_NON_START_PATTERN.test(text);
}

// Returns the recognized game-start element for a click target (closest match), or null.
function findGameStartElement(target) {
  if (!(target instanceof Element)) return null;
  const element = target.closest(DAILY_GAME_START_SELECTOR);
  return element && !isNonStartGameElement(element) ? element : null;
}

function gameStartElements() {
  return [...document.querySelectorAll(DAILY_GAME_START_SELECTOR)].filter((element) => !isNonStartGameElement(element));
}

function blockGameStartElement(element) {
  if (element.dataset.ceDailyLimitBlocked !== "true") {
    element.dataset.ceDailyLimitOriginalAriaDisabled = element.getAttribute("aria-disabled") ?? "";
    element.dataset.ceDailyLimitHadAriaDisabled = String(element.hasAttribute("aria-disabled"));
    element.dataset.ceDailyLimitOriginalTitle = element.getAttribute("title") ?? "";
    element.dataset.ceDailyLimitHadTitle = String(element.hasAttribute("title"));
    element.dataset.ceDailyLimitBlocked = "true";
  }
  if (element.getAttribute("aria-disabled") !== "true") element.setAttribute("aria-disabled", "true");
  if (element.getAttribute("title") !== DAILY_LIMIT_MESSAGE) element.setAttribute("title", DAILY_LIMIT_MESSAGE);
  if (!element.classList.contains(DAILY_LIMIT_BLOCKED_CLASS)) element.classList.add(DAILY_LIMIT_BLOCKED_CLASS);
}

function unblockGameStartElement(element) {
  element.classList.remove(DAILY_LIMIT_BLOCKED_CLASS);
  if (element.dataset.ceDailyLimitHadAriaDisabled === "true") {
    element.setAttribute("aria-disabled", element.dataset.ceDailyLimitOriginalAriaDisabled || "");
  } else {
    element.removeAttribute("aria-disabled");
  }
  if (element.dataset.ceDailyLimitHadTitle === "true") {
    element.setAttribute("title", element.dataset.ceDailyLimitOriginalTitle || "");
  } else {
    element.removeAttribute("title");
  }
  delete element.dataset.ceDailyLimitOriginalAriaDisabled;
  delete element.dataset.ceDailyLimitHadAriaDisabled;
  delete element.dataset.ceDailyLimitOriginalTitle;
  delete element.dataset.ceDailyLimitHadTitle;
  delete element.dataset.ceDailyLimitBlocked;
}

// At the limit, start elements stay clickable (so the capture-phase click handler can show a toast)
// but are marked aria-disabled and styled as disabled.
function applyDailyGameLimit() {
  if (!dailyGameState) return;
  const blocked = new Set(isDailyLimitReached() ? gameStartElements() : []);
  for (const element of document.querySelectorAll("[data-ce-daily-limit-blocked]")) {
    if (!blocked.has(element)) unblockGameStartElement(element);
  }
  blocked.forEach(blockGameStartElement);
}

function notifyDailyLimit(message) {
  window.__chessEnhancerApi?.toast?.(message);
}

function blockDailyGameStart(event) {
  const startElement = findGameStartElement(event.target);
  if (!startElement) return;

  // A double click on the same element starts only one game.
  const now = Date.now();
  const lastClick = lastGameStartClicks.get(startElement);
  if (lastClick !== undefined && now - lastClick < DAILY_GAME_REPEAT_CLICK_MS) return;

  if (isDailyLimitReached()) {
    event.preventDefault();
    event.stopImmediatePropagation();
    applyDailyGameLimit();
    notifyDailyLimit(DAILY_LIMIT_MESSAGE);
    return;
  }

  lastGameStartClicks.set(startElement, now);
  countDailyGameStart();
}
function countDailyGameStart() {
  const countedLocally = Boolean(dailyGameState);
  if (dailyGameState) {
    const today = localDateKey();
    if (dailyGameState.date !== today) dailyGameState = { ...dailyGameState, date: today, gamesToday: 0 };
    dailyGameState.gamesToday += 1;
    applyDailyGameLimit();
    if (dailyGameState.enabled) {
      const remaining = dailyGameState.limit - dailyGameState.gamesToday;
      if (remaining === 1) notifyDailyLimit("Heads up: one game left before today's limit.");
      else if (remaining <= 0) notifyDailyLimit("This was your last game for today.");
    }
  }

  dailyGameWriteQueue = dailyGameWriteQueue
    .then(() => recordDailyGameStart(countedLocally))
    .catch((error) => console.error("ChessEnhancer: Could not count game.", error))
    .finally(() => {
      loadDailyGameState()
        .then(applyDailyGameLimit)
        .catch((error) => console.error("ChessEnhancer: Could not update game limit.", error));
    });
}

function addStyles() {
  if (document.getElementById(STYLE_ID)) return;

  const style = document.createElement("style");
  style.id = STYLE_ID;
  style.textContent = `
    .ce-hidden-flair { display: none !important; }
    .${HIDDEN_BRILLIANT_FLAIR_CLASS} { display: none !important; }
    ${window.__chessEnhancerRankIcons?.cssRules() || ""}
    .ce-added-flair { width: 20px !important; height: 20px !important; object-fit: contain !important; vertical-align: middle !important; margin-inline-start: 4px !important; }
    .${BRILLIANT_FLAIR_CLASS} { width: 16px !important; height: 16px !important; object-fit: contain !important; vertical-align: middle !important; margin-inline-start: 4px !important; }
    #${TITLE_TOOLTIP_ID} { position: fixed; z-index: 2147483000; display: none; padding: 6px 10px; border-radius: 6px; color: #fff; background: #262522; box-shadow: 0 2px 8px rgb(0 0 0 / 40%); font: 600 12px/1.3 sans-serif; pointer-events: none; white-space: nowrap; }
    .ce-player-hide-title .cc-user-title-component,
    .ce-player-hide-title [data-test-element="user-tagline-title"] { display: none !important; }
    .${ZEN_AVATAR_CLASSES.opponent} { --ce-zen-avatar-url: url("${ZEN_AVATAR_URLS.opponent}"); }
    .${ZEN_AVATAR_CLASSES.own} { --ce-zen-avatar-url: url("${ZEN_AVATAR_URLS.own}"); }
    :is(.${ZEN_AVATAR_CLASSES.opponent}, .${ZEN_AVATAR_CLASSES.own}) .cc-avatar-component:not(img),
    :is(.${ZEN_AVATAR_CLASSES.opponent}, .${ZEN_AVATAR_CLASSES.own}) .player-row-avatar:not(img) { background: var(--ce-zen-avatar-url) center / cover no-repeat !important; }
    :is(.${ZEN_AVATAR_CLASSES.opponent}, .${ZEN_AVATAR_CLASSES.own}) .cc-avatar-component img,
    :is(.${ZEN_AVATAR_CLASSES.opponent}, .${ZEN_AVATAR_CLASSES.own}) .player-row-avatar img,
    :is(.${ZEN_AVATAR_CLASSES.opponent}, .${ZEN_AVATAR_CLASSES.own}) img.cc-avatar-component,
    :is(.${ZEN_AVATAR_CLASSES.opponent}, .${ZEN_AVATAR_CLASSES.own}) img.player-row-avatar,
    :is(.${ZEN_AVATAR_CLASSES.opponent}, .${ZEN_AVATAR_CLASSES.own}) .cc-avatar-img { content: var(--ce-zen-avatar-url) !important; }
    .ce-zen-no-flag .cc-country-flag-component { display: none !important; }
    .ce-zen-no-title .cc-user-title-component, .ce-zen-no-title [data-test-element="user-tagline-title"] { display: none !important; }
    .ce-zen-no-flair [class*="flair" i]:not(.${ADDED_FLAIR_CLASS}), .ce-zen-no-flair [data-test-element*="flair" i], .ce-zen-no-flair .${ADDED_FLAIR_CLASS} { display: none !important; }
    .ce-zen-no-captured .captured-pieces { visibility: hidden !important; }
    .${ZEN_CLOCK_CLASS} .clock-component { visibility: hidden !important; }
    .${DAILY_LIMIT_BLOCKED_CLASS} { opacity: .45 !important; filter: grayscale(1) !important; cursor: not-allowed !important; }
    .${TIER_ROOT_CLASS} .game-over-stat-card-rating .game-over-stat-card-delta,
    .${TIER_ROOT_CLASS} .new-rating-component, .${TIER_ROOT_CLASS} .rating-change-right,
    .${TIER_ROOT_CLASS} .live-game-start-component, .${TIER_ROOT_CLASS} .live-game-over-component,
    .${TIER_ROOT_CLASS} .player-game-over-component .rating-score-change,
    .${TIER_ROOT_CLASS} .game-history-user-tagline-rating-diff,
    .${TIER_ROOT_CLASS} .type-header-block .delta-component, .${TIER_ROOT_CLASS} .stats-layout-inner .highcharts-container { display: none !important; }
    .${TIER_ROOT_CLASS} .overview-stats-item-info .overview-stats-item-change {
      display: inline-flex !important;
      margin-inline-start: .5em;
    }
    .${TIER_ROOT_CLASS} .overview-stats-item-info .overview-stats-item-change-icon { display: none !important; }
    .${TIER_ROOT_CLASS} .overview-stats-item-info .overview-stats-item-change-value::before { content: "("; }
    .${TIER_ROOT_CLASS} .overview-stats-item-info .overview-stats-item-negative-change .overview-stats-item-change-value::before { content: "(-"; }
    .${TIER_ROOT_CLASS} .overview-stats-item-info .overview-stats-item-change-value::after { content: ")"; }
    .${TIER_ROOT_CLASS} .game-over-stat-card-rating.ce-game-over-tier .game-over-stat-card-iconSlot { display: none !important; }
    .${TIER_ROOT_CLASS} .game-over-stat-card-rating.ce-game-over-tier .game-over-stat-card-text { flex: 1; text-align: center; }
    .${TIER_ROOT_CLASS} .game-over-stat-card-rating.ce-game-over-tier .game-over-stat-card-numbers { justify-content: center; }
    .${TIER_ROOT_CLASS} .game-over-stat-card-rating.ce-game-over-tier .game-over-stat-card-value {
      display: inline-flex;
      max-width: 100%;
      min-width: min(190px, 100%);
      min-height: 46px;
      align-items: center;
      justify-content: center;
      padding: 8px 16px;
      border: 1px solid rgb(231 215 168 / 44%);
      border-radius: 999px;
      color: #fff0c5;
      background: linear-gradient(135deg, rgb(148 121 206 / 26%), rgb(79 121 129 / 20%));
      box-shadow: 0 0 18px rgb(164 137 229 / 15%);
      font-size: clamp(15px, 3.2vw, 20px);
      font-weight: 800;
      line-height: 1.25;
      text-align: center;
      white-space: normal;
    }
    .${TIER_ROOT_CLASS} .game-over-stat-card-rating.ce-game-over-tier .game-over-stat-card-label { display: none !important; }
  `;
  (document.head || document.documentElement).append(style);
}

function normalizeUsername(username) {
  return (username || "").trim().replace(/^@/, "").toLocaleLowerCase();
}

function getUsernameFromProfileLink(profileLink) {
  const encodedUsername = profileLink?.getAttribute("href")?.match(/\/member\/([^/?#]+)/i)?.[1];
  if (!encodedUsername) return "";
  try {
    return decodeURIComponent(encodedUsername);
  } catch {
    return encodedUsername;
  }
}

function getCurrentAccountUsername() {
  const profileLink = document.querySelector('nav img[alt="User Avatar"]')?.closest('a[href*="/member/"]')
    || document.querySelector("nav a[href*='/member/']");
  return getUsernameFromProfileLink(profileLink);
}

function getUsernameFromElement(element, userBlock) {
  const row = element.closest(PLAYER_ROW_SELECTOR);
  const profileLink = element.closest('a[href*="/member/"]')
    || userBlock.querySelector('a[href*="/member/"]')
    || row?.querySelector('a[href*="/member/"]');
  return getUsernameFromProfileLink(profileLink) || getOriginalUsername(element);
}

function isPlayerCustomizationPage() {
  const pathname = location.pathname;
  if (/^\/(?:member|stats|club|clubs|group|groups|settings)(?:\/|$)/i.test(pathname)) return false;
  if (/^\/(?:game|analysis)(?:\/|$)/i.test(pathname)) return true;
  return /^\/play(?:\/|$)/i.test(pathname) && document.querySelector(GAME_BOARD_SELECTOR) !== null;
}

function playerRows() {
  return [...document.querySelectorAll(PLAYER_ROW_SELECTOR)].filter((row) => {
    if (!row.matches(GAME_PLAYER_COMPONENT_SELECTOR)) return true;
    const usernameElement = getRowUsernameElement(row);
    const username = normalizeUsername(usernameElement ? getOriginalUsername(usernameElement) : "");
    return username && username !== "opponent" && username !== "you";
  });
}

function getRowUsernameElement(row) {
  return row.querySelector(USERNAME_SELECTOR);
}

function getOriginalUsername(element) {
  const current = element.textContent.trim();
  const isOurText = current === element.dataset.ceOriginalName || current === element.dataset.ceDisplayedName;
  // chess.com may reuse this element for a new game.
  // An empty element (name not loaded yet) is not an original value and must not be overwritten.
  if (current && (element.dataset.ceOriginalName === undefined || !isOurText)) {
    element.dataset.ceOriginalName = current;
    delete element.dataset.ceDisplayedName;
  }
  return element.dataset.ceOriginalName || "";
}

function getOriginalRating(element) {
  const current = element.textContent;
  const isOurText = current === element.dataset.ceOriginalRating || current === element.dataset.ceDisplayedRating;
  // chess.com re-renders the rating when a new game starts.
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

  let title = userBlock.querySelector(":scope > .cc-user-title-component");
  const desiredTitle = settingsForPlayer.title?.trim() || "";

  if (!desiredTitle) {
    if (title?.dataset.ceTitleCreated === "true") {
      title.remove();
    } else if (title?.dataset.ceOriginalTitle !== undefined) {
      title.textContent = title.dataset.ceOriginalTitle;
      if (title.dataset.ceHadTooltip === "true") {
        title.setAttribute("v-tooltip", title.dataset.ceOriginalTooltip || "");
      } else {
        title.removeAttribute("v-tooltip");
      }
      if (title.dataset.ceOriginalTooltipId !== undefined) {
        title.setAttribute("data-tooltip-id", title.dataset.ceOriginalTooltipId);
      }
      delete title.dataset.ceOriginalTitle;
      delete title.dataset.ceHadTooltip;
      delete title.dataset.ceOriginalTooltip;
      delete title.dataset.ceOriginalTooltipId;
      delete title.dataset.ceCustomTitle;
    }
    return;
  }

  if (!title) {
    title = document.createElement("div");
    const sizeClass = usernameElement.closest(PLAYER_ROW_SELECTOR)
      ? "cc-text-x-small-bold"
      : "cc-text-x-large-bold";
    title.className = `cc-user-title-component ${sizeClass}`;
    title.dataset.ceTitleCreated = "true";
    usernameElement.before(title);
  } else if (title.dataset.ceTitleCreated !== "true" && title.dataset.ceOriginalTitle === undefined) {
    title.dataset.ceOriginalTitle = title.textContent;
    title.dataset.ceHadTooltip = String(title.hasAttribute("v-tooltip"));
    title.dataset.ceOriginalTooltip = title.getAttribute("v-tooltip") || "";
    if (title.hasAttribute("data-tooltip-id")) {
      title.dataset.ceOriginalTooltipId = title.getAttribute("data-tooltip-id");
    }
  }

  if (title.textContent !== desiredTitle) title.textContent = desiredTitle;
  // The native Chess.com tooltip would show the original title, so use the custom tooltip instead.
  title.removeAttribute("v-tooltip");
  title.removeAttribute("data-tooltip-id");
  if (title.dataset.ceCustomTitle !== desiredTitle) title.dataset.ceCustomTitle = desiredTitle;
}

function showTitleTooltip(title) {
  const text = title.dataset.ceCustomTitle;
  if (!text) return;
  let tip = document.getElementById(TITLE_TOOLTIP_ID);
  if (!tip) {
    tip = document.createElement("div");
    tip.id = TITLE_TOOLTIP_ID;
    document.documentElement.append(tip);
  }
  tip.textContent = TITLE_NAMES[text.toUpperCase()] || text;
  tip.style.display = "block";

  const rect = title.getBoundingClientRect();
  const tipRect = tip.getBoundingClientRect();
  // Show the tooltip below the top player's title and above other titles.
  const below = Boolean(title.closest(".board-layout-top")) || rect.top < tipRect.height + 16;
  const top = below ? rect.bottom + 8 : rect.top - tipRect.height - 8;
  const left = Math.min(Math.max(8, rect.left + rect.width / 2 - tipRect.width / 2), window.innerWidth - tipRect.width - 8);
  tip.style.top = `${top}px`;
  tip.style.left = `${left}px`;
}

function hideTitleTooltip() {
  const tip = document.getElementById(TITLE_TOOLTIP_ID);
  if (tip) tip.style.display = "none";
}

document.addEventListener("mouseover", (event) => {
  const title = event.target instanceof Element ? event.target.closest("[data-ce-custom-title]") : null;
  if (title) showTitleTooltip(title);
}, true);
document.addEventListener("mouseout", (event) => {
  if (event.target instanceof Element && event.target.closest("[data-ce-custom-title]")) hideTitleTooltip();
}, true);

function updateCountryFlag(usernameElement, settingsForPlayer) {
  const userBlock = usernameElement.closest(".cc-user-block-component");
  if (!userBlock) return;

  let flag = userBlock.querySelector(":scope > .cc-country-flag-component");
  const country = /^[a-z]{2}$/i.test(settingsForPlayer.country || "")
    ? settingsForPlayer.country.toLowerCase()
    : "";

  if (!country) {
    if (flag?.dataset.ceFlagCreated === "true") {
      flag.remove();
    } else if (flag?.dataset.ceOriginalClass !== undefined) {
      flag.className = flag.dataset.ceOriginalClass;
      if (flag.dataset.ceHadTooltip === "true") {
        flag.setAttribute("v-tooltip", flag.dataset.ceOriginalTooltip || "");
      } else {
        flag.removeAttribute("v-tooltip");
      }
      if (flag.dataset.ceOriginalTooltipId !== undefined) {
        flag.setAttribute("data-tooltip-id", flag.dataset.ceOriginalTooltipId);
      }
      if (flag.dataset.ceHadFlagTitle === "true") {
        flag.setAttribute("title", flag.dataset.ceOriginalFlagTitle || "");
      } else {
        flag.removeAttribute("title");
      }
      delete flag.dataset.ceOriginalClass;
      delete flag.dataset.ceHadTooltip;
      delete flag.dataset.ceOriginalTooltip;
      delete flag.dataset.ceOriginalTooltipId;
      delete flag.dataset.ceHadFlagTitle;
      delete flag.dataset.ceOriginalFlagTitle;
    }
    return;
  }

  if (!flag) {
    flag = document.createElement("div");
    flag.className = "cc-country-flag-component cc-country-flag-large";
    flag.dataset.cy = "country-flag";
    flag.dataset.ceFlagCreated = "true";
    usernameElement.insertAdjacentElement("afterend", flag);
  } else if (flag.dataset.ceFlagCreated !== "true" && flag.dataset.ceOriginalClass === undefined) {
    flag.dataset.ceOriginalClass = flag.className;
    flag.dataset.ceHadTooltip = String(flag.hasAttribute("v-tooltip"));
    flag.dataset.ceOriginalTooltip = flag.getAttribute("v-tooltip") || "";
    if (flag.hasAttribute("data-tooltip-id")) {
      flag.dataset.ceOriginalTooltipId = flag.getAttribute("data-tooltip-id");
    }
    flag.dataset.ceHadFlagTitle = String(flag.hasAttribute("title"));
    flag.dataset.ceOriginalFlagTitle = flag.getAttribute("title") || "";
  }

  const countryClass = `country-${country}`;
  if (!flag.classList.contains(countryClass)) {
    [...flag.classList].filter((className) => /^country-[a-z]{2}$/i.test(className))
      .forEach((className) => flag.classList.remove(className));
    flag.classList.add(countryClass);
  }
  const countryName = REGION_NAMES.of(country.toUpperCase()) || country.toUpperCase();
  if (flag.getAttribute("v-tooltip") !== countryName) flag.setAttribute("v-tooltip", countryName);
  // The native Chess.com tooltip would reveal the original country, so use a plain title instead.
  if (flag.hasAttribute("data-tooltip-id")) flag.removeAttribute("data-tooltip-id");
  if (flag.getAttribute("title") !== countryName) flag.setAttribute("title", countryName);
}

function hasRatingValue(value) {
  return value !== "" && value !== undefined && value !== null;
}

// Computes the final rating text for a player row in one pass: custom rating, ZEN "?" mask, or rank.
// The ZEN mask wins over a custom rating; ranks are not shown for custom ratings.
function updateRowRating(row, usernameElement, customRating, mask) {
  const hasCustomRating = hasRatingValue(customRating);
  let rating = row.querySelector(RATING_SELECTOR);

  if (rating?.dataset.chessEnhancer === "rating" && !hasCustomRating) {
    rating.remove();
    rating = row.querySelector(RATING_SELECTOR);
  }
  if (!rating && hasCustomRating) {
    rating = document.createElement("div");
    rating.className = "cc-text-medium cc-user-rating-white ce-player-rating";
    rating.dataset.chessEnhancer = "rating";
    usernameElement.insertAdjacentElement("afterend", rating);
  }
  if (!rating) return;

  const timeControl = timeControlForRating(rating);
  if (hasCustomRating && rating.dataset.ceCustomRating !== String(customRating)) {
    rating.dataset.ceCustomRating = String(customRating);
  }
  if (rating.dataset.chessEnhancer === "rating") {
    setRatingMask(rating, mask === "zen" ? "zen" : "", timeControl);
    return;
  }

  if (!hasCustomRating) {
    if (rating.dataset.ceCustomRating !== undefined) {
      delete rating.dataset.ceCustomRating;
      if (!mask) {
        const originalRating = getOriginalRating(rating);
        if (rating.textContent !== originalRating) rating.textContent = originalRating;
        rating.dataset.ceDisplayedRating = originalRating;
      }
    }
    setRatingMask(rating, mask, timeControl);
    return;
  }

  if (mask === "zen") {
    setRatingMask(rating, "zen", timeControl);
    return;
  }

  restoreOverviewRankTooltip(rating);
  const originalRating = getOriginalRating(rating);
  const desiredRating = /\d[\d,]*/.test(originalRating)
    ? originalRating.replace(/\d[\d,]*/, String(customRating))
    : `(${customRating})`;
  if (rating.textContent !== desiredRating) rating.textContent = desiredRating;
  rating.dataset.ceDisplayedRating = desiredRating;
  delete rating.dataset.ceRatingMask;
  delete rating.dataset.ceRankIcon;
}
// Time control for the page or game window: "bullet", "blitz", "rapid", or "daily".
function getTimeControl() {
  const statsMatch = location.pathname.match(/\/stats\/(?:live\/)?(bullet|blitz|rapid|daily)\b/i);
  if (statsMatch) return statsMatch[1].toLowerCase();
  const leaderboardMatch = location.pathname.match(/\/leaderboard\/(live|bullet|blitz|rapid|daily)\b/i);
  if (leaderboardMatch) return leaderboardMatch[1].toLowerCase() === "live" ? "blitz" : leaderboardMatch[1].toLowerCase();
  if (/\/daily\b/i.test(location.pathname)) return "daily";
  const icon = document.querySelector(TIME_CONTROL_ICON_SELECTOR);
  // Missing or unrecognized icons fall back to Blitz so board and game-over lookups agree.
  for (const name of ["bullet", "blitz", "rapid", "daily"]) {
    if (icon?.classList.contains(name)) return name;
  }
  return "blitz";
}

// Parse a time control from labels such as "1 min", "3 | 2", "10 min", "7 days", or "Blitz".
// Chess.com estimates the duration as base minutes + 40 moves * increment.
function timeControlFromLabel(label) {
  const text = (label || "").trim().toLowerCase();
  if (!text) return "";
  if (/day|daily/.test(text)) return "daily";
  if (text === "live") return "blitz";
  if (/^(bullet|blitz|rapid|classical)$/.test(text)) return text;
  const match = text.match(/^(\d+(?:\.\d+)?)\s*([a-z]*)\s*(?:[|+]\s*(\d+(?:\.\d+)?))?/);
  if (!match) return "";
  const base = Number(match[1]) * (/^s/.test(match[2]) ? 1 / 60 : 1);
  const increment = match[3] ? Number(match[3]) : 0;
  const total = base + (40 * increment) / 60;
  if (total < 3) return "bullet";
  return total < 10 ? "blitz" : "rapid";
}

function timeControlForRating(rating, fallback = getTimeControl()) {
  const ratingType = rating?.closest("[rating-type]")?.getAttribute("rating-type")?.toLowerCase();
  if (ratingType && /^(bullet|blitz|rapid|daily|classical)$/.test(ratingType)) return ratingType;

  const ratingIcon = rating?.closest(".rating-score-component")?.querySelector(".rating-score-icon");
  const gameOverIcon = rating?.closest(".game-over-stat-card-rating")
    ?.querySelector(".svg-color-icon-bullet, .svg-color-icon-blitz, .svg-color-icon-rapid, .svg-color-icon-daily");
  const iconTimeControl = [ratingIcon, gameOverIcon]
    .flatMap((icon) => [...(icon?.classList || [])])
    .map((className) => className.match(/^svg-color-icon-(bullet|blitz|rapid|daily)$/)?.[1])
    .find(Boolean);
  return iconTimeControl || fallback;
}

function calculateTier(ratingNumber, timeControl = getTimeControl()) {
  const limits = TIER_LIMITS[timeControl] || TIER_LIMITS.rapid;
  const index = limits.findIndex((limit) => ratingNumber < limit);
  return index === -1 ? TIER_TOP_LABEL : TIER_LABELS[index];
}

function rankInfo(ratingNumber, timeControl) {
  const rank = calculateTier(ratingNumber, timeControl);
  return {
    rank,
    index: rank === TIER_TOP_LABEL ? TIER_LABELS.length : TIER_LABELS.indexOf(rank),
    family: rank === TIER_TOP_LABEL ? rank : rank.replace(/ (?:I|II|III|IV)$/, "")
  };
}

function readRatingNumber(rating) {
  const value = getOriginalRating(rating).replace(/,/g, "").match(/\d+(?:\.\d+)?/)?.[0];
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : 0;
}

function recordRankChange(kind, previous, current, timeControl, rating) {
  const entry = { time: Date.now(), kind, from: previous.rank, to: current.rank, timeControl: String(timeControl || ""), rating };
  rankHistoryQueue = rankHistoryQueue
    .then(() => chrome.storage.local.get(RANK_HISTORY_KEY))
    .then((saved) => {
      const history = Array.isArray(saved[RANK_HISTORY_KEY]) ? saved[RANK_HISTORY_KEY] : [];
      return chrome.storage.local.set({ [RANK_HISTORY_KEY]: [entry, ...history].slice(0, RANK_HISTORY_LIMIT) });
    })
    .catch((error) => console.error("ChessEnhancer: Could not save rank history.", error));
}

function trackRankUp(rows, zen) {
  if (!settings.tier?.enabled) {
    // Tiers off: no animations or history, and drop baselines so re-enabling starts fresh.
    rankProgress.clear();
    currentRankPlayer = undefined;
    return;
  }
  const accountUsername = normalizeUsername(getCurrentAccountUsername());
  if (!accountUsername) return;

  const ownRow = rows.find((row) => row.closest(".board-layout-bottom"));
  const usernameElement = ownRow ? getRowUsernameElement(ownRow) : null;
  const ownUsername = normalizeUsername(usernameElement ? getOriginalUsername(usernameElement) : "");
  const boardRating = ownUsername === accountUsername ? ownRow.querySelector(RATING_SELECTOR) : null;

  const gameOverRatingCandidate = document.querySelector(GAME_OVER_RATING_SELECTOR);
  const gameOverModal = gameOverRatingCandidate?.closest(GAME_OVER_MODAL_SELECTOR) || null;
  const gameOverRating = gameOverModal ? gameOverRatingCandidate : null;

  if (!gameOverRating) {
    // Without a game-over modal, the board rating is the baseline for the next result.
    if (!boardRating || boardRating.dataset.chessEnhancer === "rating") return;
    const boardTimeControl = timeControlForRating(boardRating);
    currentRankPlayer = { username: accountUsername, timeControl: boardTimeControl };
    const boardRatingNumber = readRatingNumber(boardRating);
    if (!boardRatingNumber) return;
    const key = `${accountUsername}:${boardTimeControl}`;
    const stored = rankProgress.get(key);
    if (stored?.rating !== boardRatingNumber) {
      rankProgress.set(key, { rating: boardRatingNumber, ...rankInfo(boardRatingNumber, boardTimeControl) });
    }
    return;
  }

  // Compare against the board entry recorded for this game instead of re-deriving the time control.
  if (!currentRankPlayer || currentRankPlayer.username !== accountUsername) return;
  const username = accountUsername;
  const timeControl = currentRankPlayer.timeControl;
  const rating = gameOverRating;
  const key = `${username}:${timeControl}`;

  const ratingNumber = readRatingNumber(rating);
  if (!ratingNumber) return;

  const current = rankInfo(ratingNumber, timeControl);
  const previous = rankProgress.get(key);
  if (!previous) {
    rankProgress.set(key, { rating: ratingNumber, ...current });
    return;
  }

  const customPlayer = findCustomPlayer(username);
  const customRating = customPlayer?.rating !== "" && customPlayer?.rating != null;
  const ownRatingHidden = zenAppliesTo(zen.rating, true);
  if (previous
    && !customRating
    && !ownRatingHidden
    && ratingNumber < previous.rating
    && current.index < previous.index) {
    recordRankChange("derank", previous, current, timeControl, ratingNumber);
    if (typeof window.__chessEnhancerRankUp?.show === "function") {
      window.__chessEnhancerRankUp.show({
        kind: "derank",
        oldRank: previous.rank,
        newRank: current.rank,
        anchor: rating,
        container: gameOverModal
      });
    }
  }
  if (previous
    && ratingNumber > previous.rating
    && current.index > previous.index
    && !customRating
    && !ownRatingHidden) {
    const kind = current.family === previous.family ? "minor" : "major";
    recordRankChange(kind, previous, current, timeControl, ratingNumber);
    if (typeof window.__chessEnhancerRankUp?.show === "function") {
      window.__chessEnhancerRankUp.show({
        kind,
        oldRank: previous.rank,
        newRank: current.rank,
        anchor: rating,
        container: kind === "minor" ? gameOverModal : null
      });
    } else {
      console.error("ChessEnhancer: Rank-up animations are unavailable.");
    }
  }

  rankProgress.set(key, { rating: ratingNumber, ...current });
}

// Vue pages (e.g. animated numbers) retain their text node; replacing it would lose later updates.
function setElementText(element, text) {
  const childNodes = [...element.childNodes];
  const textNodes = childNodes.filter((node) => node.nodeType === Node.TEXT_NODE);
  const onlyTextAndComments = childNodes.length > 0
    && childNodes.every((node) => node.nodeType === Node.TEXT_NODE || node.nodeType === Node.COMMENT_NODE);
  if (onlyTextAndComments && textNodes.length) {
    textNodes[0].nodeValue = text;
    textNodes.slice(1).forEach((node) => {
      node.nodeValue = "";
    });
  } else {
    element.textContent = text;
  }
}

function setOverviewRankTooltip(rating, rank) {
  if (rating.dataset.ceTierTooltip !== "true") {
    rating.dataset.ceTierOriginalTitle = rating.getAttribute("title") || "";
    rating.dataset.ceTierHadOriginalTitle = String(rating.hasAttribute("title"));
    rating.dataset.ceTierTooltip = "true";
  }
  if (rating.getAttribute("title") !== rank) rating.setAttribute("title", rank);
}

function restoreOverviewRankTooltip(rating) {
  if (rating.dataset.ceTierTooltip !== "true") return;
  if (rating.dataset.ceTierHadOriginalTitle === "true") {
    rating.setAttribute("title", rating.dataset.ceTierOriginalTitle);
  } else {
    rating.removeAttribute("title");
  }
  delete rating.dataset.ceTierOriginalTitle;
  delete rating.dataset.ceTierHadOriginalTitle;
  delete rating.dataset.ceTierTooltip;
}

// Measure the emblem and full rank off-screen so the profile overview never truncates the label.
function overviewRankFits(rating, item, rankText, rank) {
  const style = getComputedStyle(rating);
  const itemStyle = getComputedStyle(item);
  const rect = item.getBoundingClientRect();
  if (!rect.width) return true;

  const availableWidth = rect.width - [
    itemStyle.paddingLeft,
    itemStyle.paddingRight,
    itemStyle.borderLeftWidth,
    itemStyle.borderRightWidth,
    style.marginLeft,
    style.marginRight
  ].reduce((total, value) => total + (Number.parseFloat(value) || 0), 0);
  const measurement = rating.cloneNode(false);
  measurement.removeAttribute("id");
  measurement.removeAttribute("style");
  measurement.setAttribute("aria-hidden", "true");
  measurement.textContent = rankText;
  measurement.dataset.ceRankIcon = rank;

  const measurementStyles = {
    position: "fixed",
    left: "-10000px",
    top: "0",
    display: "inline-block",
    width: "max-content",
    minWidth: "0",
    maxWidth: "none",
    boxSizing: "content-box",
    padding: "0",
    border: "0",
    margin: "0",
    whiteSpace: "nowrap",
    visibility: "hidden",
    pointerEvents: "none"
  };
  for (const [property, value] of Object.entries(measurementStyles)) {
    measurement.style.setProperty(property.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`), value, "important");
  }
  for (const property of ["font", "letter-spacing", "word-spacing", "text-transform", "direction", "writing-mode"]) {
    const value = style.getPropertyValue(property);
    if (value) measurement.style.setProperty(property, value, "important");
  }

  const changeValue = item.querySelector(".overview-stats-item-change-value");
  const changeText = changeValue?.textContent.trim();
  if (changeValue && changeText) {
    const changeMeasurement = changeValue.cloneNode(false);
    changeMeasurement.removeAttribute("id");
    changeMeasurement.removeAttribute("style");
    const isNegativeChange = Boolean(changeValue.closest(".overview-stats-item-negative-change"));
    const changeMagnitude = changeText.replace(/^[+-]/, "");
    changeMeasurement.textContent = `(${isNegativeChange ? "-" : ""}${changeMagnitude})`;
    const changeStyle = getComputedStyle(changeValue);
    for (const property of ["font", "letter-spacing", "word-spacing", "text-transform", "direction", "writing-mode"]) {
      const value = changeStyle.getPropertyValue(property);
      if (value) changeMeasurement.style.setProperty(property, value, "important");
    }
    changeMeasurement.style.setProperty("font-size", style.fontSize, "important");
    const changeWrapper = changeValue.closest(".overview-stats-item-change");
    const margin = changeWrapper && getComputedStyle(changeWrapper).marginInlineStart;
    if (margin) changeMeasurement.style.setProperty("margin-inline-start", margin, "important");
    measurement.append(changeMeasurement);
  }

  (document.body || document.documentElement).append(measurement);
  const rankWidth = measurement.getBoundingClientRect().width;
  measurement.remove();
  return rankWidth <= availableWidth;
}

function observeOverviewItems(items) {
  if (!overviewResizeObserver) return;
  const currentItems = new Set(items);
  for (const item of observedOverviewItems) {
    if (currentItems.has(item)) continue;
    overviewResizeObserver.unobserve(item);
    observedOverviewItems.delete(item);
  }
  for (const item of currentItems) {
    if (observedOverviewItems.has(item)) continue;
    overviewResizeObserver.observe(item);
    observedOverviewItems.add(item);
  }
}

function updateOverviewChangeFontSize(rating, enabled) {
  const changeValue = rating.closest(OVERVIEW_ITEM_SELECTOR)?.querySelector(".overview-stats-item-change-value");
  if (!changeValue) return;

  if (enabled) {
    if (changeValue.dataset.ceOriginalFontSize === undefined) {
      changeValue.dataset.ceOriginalFontSize = changeValue.style.getPropertyValue("font-size");
      changeValue.dataset.ceOriginalFontSizePriority = changeValue.style.getPropertyPriority("font-size");
    }
    const fontSize = getComputedStyle(rating).fontSize;
    if (changeValue.style.getPropertyValue("font-size") !== fontSize
      || changeValue.style.getPropertyPriority("font-size") !== "important") {
      changeValue.style.setProperty("font-size", fontSize, "important");
    }
    return;
  }

  if (changeValue.dataset.ceOriginalFontSize === undefined) return;
  if (changeValue.dataset.ceOriginalFontSize) {
    changeValue.style.setProperty(
      "font-size",
      changeValue.dataset.ceOriginalFontSize,
      changeValue.dataset.ceOriginalFontSizePriority
    );
  } else {
    changeValue.style.removeProperty("font-size");
  }
  delete changeValue.dataset.ceOriginalFontSize;
  delete changeValue.dataset.ceOriginalFontSizePriority;
}

// mask: "zen" replaces the rating with "?", "tier" with the rank (or Elo if the profile label does not fit), and "" restores the original.
function setRatingMask(rating, mask, timeControl) {
  if (!rating) return;
  const isOverviewRating = rating.matches(OVERVIEW_RATING_SELECTOR);
  if (mask !== "tier" || !isOverviewRating || rating.dataset.chessEnhancer === "rating") {
    restoreOverviewRankTooltip(rating);
  }
  if (rating.dataset.chessEnhancer === "rating") {
    // Injected custom rating: "?" under ZEN, otherwise the stored custom value.
    delete rating.dataset.ceRankIcon;
    const customRating = rating.dataset.ceCustomRating;
    const desiredRating = mask === "zen"
      ? "(?)"
      : customRating !== undefined ? `(${customRating})` : rating.textContent;
    if (rating.textContent !== desiredRating) rating.textContent = desiredRating;
    if (mask === "zen") rating.dataset.ceRatingMask = mask;
    else delete rating.dataset.ceRatingMask;
    return;
  }
  if (!mask && !rating.dataset.ceRatingMask) return;

  const originalRating = getOriginalRating(rating);
  let desiredRating = originalRating;
  let rankIcon = "";
  if (mask === "zen") {
    desiredRating = originalRating.replace(/\d[\d,.]*/, "?");
  } else if (mask === "tier") {
    const ratingText = originalRating.match(/\d[\d,.]*/)?.[0];
    const ratingNumber = Number(ratingText?.replace(/,/g, ""));
    if (Number.isFinite(ratingNumber) && ratingNumber > 0) {
      const tier = calculateTier(ratingNumber, timeControl);
      if (isOverviewRating) {
        setOverviewRankTooltip(rating, tier);
        const rankText = originalRating.replace(/\d[\d,.]*/, tier);
        const overviewItem = rating.closest(OVERVIEW_ITEM_SELECTOR);
        if (overviewItem && overviewRankFits(rating, overviewItem, rankText, tier)) {
          desiredRating = rankText;
          rankIcon = tier;
        }
      } else {
        const tierLabel = tier === TIER_TOP_LABEL ? `${tier} \u00B7 ${ratingText}` : tier;
        desiredRating = originalRating.replace(/\d[\d,.]*/, tierLabel);
        rankIcon = tier;
      }
    } else if (isOverviewRating) {
      restoreOverviewRankTooltip(rating);
    }
  }

  if (rating.textContent !== desiredRating) setElementText(rating, desiredRating);
  rating.dataset.ceDisplayedRating = desiredRating;
  if (rankIcon) {
    if (rating.dataset.ceRankIcon !== rankIcon) rating.dataset.ceRankIcon = rankIcon;
  } else {
    delete rating.dataset.ceRankIcon;
  }
  if (mask) rating.dataset.ceRatingMask = mask;
  else delete rating.dataset.ceRatingMask;
}

function updateGameOverRankCard(rating, enabled) {
  const card = rating.closest(".game-over-stat-card-rating");
  card?.classList.toggle("ce-game-over-tier", enabled);
}

// Apply tiers to rating surfaces outside the game player rows handled by applyRow.
function applyTierPages(enabled) {
  const mask = enabled ? "tier" : "";
  const overviewItems = [];

  for (const item of document.querySelectorAll(OVERVIEW_ITEM_SELECTOR)) {
    const timeControl = timeControlFromLabel(item.querySelector(".overview-stats-item-name")?.textContent);
    const rating = item.querySelector(OVERVIEW_RATING_SELECTOR);
    if (!rating) continue;
    updateOverviewChangeFontSize(rating, enabled);
    if (!timeControl) continue;
    setRatingMask(rating, mask, timeControl);
    if (enabled) overviewItems.push(item);
  }
  observeOverviewItems(overviewItems);

  for (const row of document.querySelectorAll(HISTORY_ROW_SELECTOR)) {
    const timeControl = timeControlFromLabel(row.querySelector(".game-icon-label")?.textContent) || getTimeControl();
    row.querySelectorAll(HISTORY_RATING_SELECTOR).forEach((rating) => setRatingMask(rating, mask, timeControl));
  }

  document.querySelectorAll(GAME_OVER_RATING_SELECTOR).forEach((rating) => {
    updateGameOverRankCard(rating, enabled);
    setRatingMask(rating, mask, timeControlForRating(rating));
  });

  const statsTimeControl = getTimeControl();
  document.querySelectorAll(STATS_HEADER_RATING_SELECTOR).forEach((rating) => setRatingMask(rating, mask, statsTimeControl));
  for (const item of document.querySelectorAll(STATS_DETAIL_ITEM_SELECTOR)) {
    const [label, value] = item.querySelectorAll(STATS_DETAIL_LABEL_SELECTOR);
    if (value && /^(highest rating|lowest rating|best win)$/i.test(label.textContent.trim())) {
      setRatingMask(value, mask, statsTimeControl);
    }
  }

  for (const table of document.querySelectorAll(MASTER_RATING_TABLE_SELECTOR)) {
    const headers = table.querySelector("thead tr")?.children;
    if (!headers) continue;
    for (const row of table.querySelectorAll("tbody tr")) {
      for (const cell of row.querySelectorAll("td.master-players-rating-rating-col")) {
        const columnIndex = [...row.children].indexOf(cell);
        const header = headers[columnIndex];
        const label = header?.querySelector(".ratings-table-header span")?.textContent
          || header?.querySelector(".master-players-rating-mobile-only")?.textContent
          || header?.textContent;
        const timeControl = timeControlFromLabel(label);
        const rating = cell.querySelector("span");
        if (timeControl && rating) setRatingMask(rating, mask, timeControl);
      }
    }
  }

  for (const score of document.querySelectorAll(LEADERBOARD_INDEX_SCORE_SELECTOR)) {
    const section = score.closest("section[data-id]");
    const timeControl = timeControlFromLabel(section?.getAttribute("data-id")
      || section?.querySelector(".leaderboard-index-title")?.textContent) || getTimeControl();
    setRatingMask(score, mask, timeControl);
  }

  for (const row of document.querySelectorAll(LEADERBOARD_ROW_SELECTOR)) {
    const username = row.querySelector(USERNAME_SELECTOR);
    const ratingCell = username?.closest("td")?.nextElementSibling;
    const rating = ratingCell?.querySelector("a") || ratingCell;
    if (rating) setRatingMask(rating, mask, getTimeControl());
  }

  document.querySelectorAll(MEMBERSHIP_RATING_SELECTOR)
    .forEach((rating) => setRatingMask(rating, mask, getTimeControl()));

  for (const header of document.querySelectorAll(FRIENDS_HEADER_SELECTOR)) {
    const label = (header.querySelector(FRIENDS_HEADER_NAME_SELECTOR) || header).textContent.trim();
    const timeControl = timeControlFromLabel(label);
    const list = header.nextElementSibling;
    if (!timeControl || !list?.matches(FRIENDS_LIST_SELECTOR)) continue;
    for (const item of list.querySelectorAll(FRIENDS_ITEM_SELECTOR)) {
      const rating = item.querySelector(FRIENDS_SCORE_SELECTOR);
      if (rating) setRatingMask(rating, mask, timeControl);
    }
  }

  for (const userBlock of document.querySelectorAll(".cc-user-block-component")) {
    if (userBlock.closest(`${PLAYER_ROW_SELECTOR}, ${HISTORY_ROW_SELECTOR}`)) continue;
    if (!userBlock.querySelector(USERNAME_SELECTOR)) continue;
    const rating = userBlock.querySelector(RATING_SELECTOR);
    if (rating) setRatingMask(rating, mask, timeControlForRating(rating));
  }
}

function zenAppliesTo(scope, isOwn) {
  return scope === "both" || (scope === "own" && isOwn) || (scope === "opponent" && !isOwn);
}

// The bottom player (.board-layout-bottom) is always the local player, even when the board is flipped.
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

  const avatarScope = isOwn ? "own" : "opponent";
  for (const [scope, className] of Object.entries(ZEN_AVATAR_CLASSES)) {
    const shouldReplaceAvatar = scope === avatarScope && zenAppliesTo(zen.avatar, isOwn);
    if (row.classList.contains(className) !== shouldReplaceAvatar) row.classList.toggle(className, shouldReplaceAvatar);
  }
}

function updateFlair(row, usernameElement, settingsForPlayer) {
  const userBlock = usernameElement.closest(".cc-user-block-component") || row;
  const selectedFlairs = Array.isArray(settingsForPlayer.flairs) ? settingsForPlayer.flairs : null;
  const images = [...userBlock.querySelectorAll(FLAIR_IMAGE_SELECTOR)]
    .filter((image) => !image.classList.contains(BRILLIANT_FLAIR_CLASS));
  if (!selectedFlairs) {
    images.forEach((image) => image.classList.remove("ce-hidden-flair"));
    userBlock.querySelectorAll(`.${ADDED_FLAIR_CLASS}`).forEach((image) => image.remove());
    return;
  }

  const visibleSources = new Set();
  for (const image of images) {
    if (image.classList.contains(ADDED_FLAIR_CLASS)) continue;
    const src = image.currentSrc || image.src;
    if (!src) continue;
    if (selectedFlairs.includes(src)) {
      image.classList.remove("ce-hidden-flair");
      visibleSources.add(src);
    } else {
      image.classList.add("ce-hidden-flair");
    }
  }

  userBlock.querySelectorAll(`.${ADDED_FLAIR_CLASS}`).forEach((image) => {
    if (!selectedFlairs.includes(image.getAttribute("src"))) image.remove();
    else visibleSources.add(image.getAttribute("src"));
  });

  for (const src of selectedFlairs) {
    if (visibleSources.has(src)) continue;
    const catalogItem = (Array.isArray(settings.flairCatalog) ? settings.flairCatalog : [])
      .find((item) => item?.src === src);
    if (!catalogItem) continue;
    const image = document.createElement("img");
    image.className = `${ADDED_FLAIR_CLASS} flair-rpc-component flair-rpc-large`;
    image.dataset.chessEnhancer = "flair";
    image.src = src;
    image.alt = catalogItem.label || "Chess.com-Flair";
    image.title = catalogItem.label || "Chess.com-Flair";
    userBlock.append(image);
  }
}

function restoreBrilliantFlair(scope) {
  scope.querySelectorAll(`.${HIDDEN_BRILLIANT_FLAIR_CLASS}`).forEach((image) => {
    image.classList.remove(HIDDEN_BRILLIANT_FLAIR_CLASS);
  });
  scope.querySelectorAll(`img.${BRILLIANT_FLAIR_CLASS}`).forEach((image) => image.remove());
}

function applyBrilliantFlair(scopes = [document]) {
  if (!Array.isArray(scopes)) scopes = [scopes];
  if (settings.brilliantFlairEnabled !== true) {
    scopes.forEach(restoreBrilliantFlair);
    return;
  }

  const ownUserBlocks = new Map();
  const accountUsername = normalizeUsername(getCurrentAccountUsername());
  if (accountUsername) {
    for (const scope of scopes) {
      for (const usernameElement of scope.querySelectorAll(USERNAME_SELECTOR)) {
        const userBlock = usernameElement.closest(".cc-user-block-component")
          || usernameElement.closest(PLAYER_ROW_SELECTOR)
          || usernameElement.parentElement;
        if (!userBlock || normalizeUsername(getUsernameFromElement(usernameElement, userBlock)) !== accountUsername) continue;
        ownUserBlocks.set(userBlock, usernameElement);
      }
    }
  }

  const overriddenBlocks = new Set();
  for (const scope of scopes) {
    for (const image of scope.querySelectorAll(`.${HIDDEN_BRILLIANT_FLAIR_CLASS}, img.${BRILLIANT_FLAIR_CLASS}`)) {
      const userBlock = image.closest(".cc-user-block-component")
        || image.closest(PLAYER_ROW_SELECTOR)
        || image.parentElement;
      if (userBlock) overriddenBlocks.add(userBlock);
    }
  }
  for (const userBlock of overriddenBlocks) {
    if (!ownUserBlocks.has(userBlock)) restoreBrilliantFlair(userBlock);
  }

  for (const [userBlock, usernameElement] of ownUserBlocks) {
    const flairImages = [...new Set([
      ...userBlock.querySelectorAll(FLAIR_IMAGE_SELECTOR),
      ...userBlock.querySelectorAll(`.${ADDED_FLAIR_CLASS}`)
    ])].filter((image) => !image.classList.contains(BRILLIANT_FLAIR_CLASS));
    for (const image of flairImages) image.classList.add(HIDDEN_BRILLIANT_FLAIR_CLASS);

    if (userBlock.querySelector(`img.${BRILLIANT_FLAIR_CLASS}`)) continue;
    const icon = document.createElement("img");
    icon.className = BRILLIANT_FLAIR_CLASS;
    icon.src = BRILLIANT_FLAIR_URL;
    icon.alt = "Brilliant flair";
    icon.title = "Brilliant";
    icon.width = 19;
    icon.height = 19;
    const anchor = flairImages[0] || usernameElement;
    if (anchor.parentElement) anchor.after(icon);
    else userBlock.append(icon);
  }
}

function findCustomPlayer(originalName) {
  if (!isPlayerCustomizationPage()) return null;
  const normalized = normalizeUsername(originalName);
  if (!normalized) return null;
  return [settings.playerOne, settings.playerTwo].find((player) => normalizeUsername(player?.username) === normalized) || null;
}

function clearPlayerSettingsOutsideGame() {
  if (isPlayerCustomizationPage()) return;
  settings.playerOne = {};
  settings.playerTwo = {};
}

function getPlayerSettings() {
  clearPlayerSettingsOutsideGame();
  return {
    playerOne: { ...settings.playerOne, ...(Array.isArray(settings.playerOne.flairs) ? { flairs: [...settings.playerOne.flairs] } : {}) },
    playerTwo: { ...settings.playerTwo, ...(Array.isArray(settings.playerTwo.flairs) ? { flairs: [...settings.playerTwo.flairs] } : {}) }
  };
}

function applyRow(row, rows, zen, tierEnabled) {
  const isOwn = isOwnRow(row, rows);
  updateZenClasses(row, zen, isOwn);

  const usernameElement = getRowUsernameElement(row);
  if (!usernameElement) return;

  const originalName = getOriginalUsername(usernameElement);
  // Name not loaded yet: leave the element unchanged so the real name is not lost.
  if (!originalName) return;

  const customPlayer = findCustomPlayer(originalName);

  let zenName = "";
  if (zenAppliesTo(zen.name, isOwn)) {
    zenName = (isOwn ? zen.nameOwn : zen.nameOpponent)?.trim() || (isOwn ? DEFAULT_OWN_NAME : DEFAULT_OPPONENT_NAME);
  }
  const hideRating = zenAppliesTo(zen.rating, isOwn);
  const customRating = customPlayer && hasRatingValue(customPlayer.rating) ? customPlayer.rating : null;
  let ratingMask = "";
  if (hideRating) ratingMask = "zen";
  else if (tierEnabled && customRating === null) ratingMask = "tier";

  updateRowRating(row, usernameElement, customRating, ratingMask);
  if (customPlayer || zenName || usernameElement.dataset.ceDisplayedName !== undefined) {
    updateName(usernameElement, customPlayer || {}, zenName);
  }
  if (customPlayer) {
    const showTitle = customPlayer.showTitle !== false;
    row.classList.toggle("ce-player-hide-title", !showTitle);
    updateTitle(usernameElement, customPlayer);
    updateCountryFlag(usernameElement, customPlayer);
    updateFlair(row, usernameElement, customPlayer);
  } else {
    row.classList.remove("ce-player-hide-title");
    updateTitle(usernameElement, {});
    updateCountryFlag(usernameElement, {});
    updateFlair(row, usernameElement, {});
  }
}

function applySettings() {
  clearPlayerSettingsOutsideGame();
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
  trackRankUp(rows, zen);
  const allRows = [...document.querySelectorAll(PLAYER_ROW_SELECTOR)];
  for (const row of allRows) {
    if (!rows.includes(row)) updateZenClasses(row, zen, isOwnRow(row, allRows));
  }
  rows.forEach((row) => applyRow(row, rows, zen, tierEnabled));
  restoreProfileUsers();
  applyBrilliantFlair();
  applyTierPages(tierEnabled);
  applyDailyGameLimit();
  // Our own DOM edits are idempotent; drop their records so they do not trigger another pass.
  domObserver?.takeRecords();
}

// Light pass for changes that only touched known player rows (for example a live rating update).
function applyDirtyRows(dirtyRows) {
  clearPlayerSettingsOutsideGame();
  const zen = settings.zen?.enabled ? settings.zen : {};
  const tierEnabled = Boolean(settings.tier?.enabled);
  const rows = playerRows();
  if (dirtyRows.some((row) => !rows.includes(row))) {
    applySettings();
    return;
  }
  trackRankUp(rows, zen);
  for (const row of dirtyRows) applyRow(row, rows, zen, tierEnabled);
  applyBrilliantFlair(dirtyRows);
  domObserver?.takeRecords();
}

function restoreProfileUsers() {
  for (const usernameElement of document.querySelectorAll(USERNAME_SELECTOR)) {
    if (usernameElement.closest(PLAYER_ROW_SELECTOR)) continue;
    if (usernameElement.dataset.ceDisplayedName === undefined) continue;
    const originalName = getOriginalUsername(usernameElement);
    if (!originalName) continue;

    const userBlock = usernameElement.closest(".cc-user-block-component") || usernameElement.parentElement;
    userBlock?.classList.remove("ce-player-hide-title");
    updateName(usernameElement, {});
    updateTitle(usernameElement, {});
    updateCountryFlag(usernameElement, {});
    updateFlair(userBlock, usernameElement, {});
  }
}

function runScheduledApply() {
  applyIdleHandle = undefined;
  const dirtyRows = [...pendingDirtyRows];
  const full = pendingFullApply || !dirtyRows.length;
  pendingFullApply = false;
  pendingUrgentApply = false;
  pendingDirtyRows.clear();
  if (full) applySettings();
  else applyDirtyRows(dirtyRows);
}

// Without a row everything is re-applied; with a row only that row (unless a full pass is also pending).
// Urgent passes (ZEN, so hidden values do not flash) use a short delay and skip requestIdleCallback,
// but are still coalesced and wait while the tab is hidden.
function scheduleApply(dirtyRow, urgent = false) {
  if (dirtyRow) pendingDirtyRows.add(dirtyRow);
  else pendingFullApply = true;
  if (urgent && pendingUrgentApply && applyTimer !== undefined) return;
  if (urgent) pendingUrgentApply = true;
  clearTimeout(applyTimer);
  applyTimer = setTimeout(() => {
    applyTimer = undefined;
    // Hidden tabs wait until they are visible again.
    if (document.hidden) return;
    if (pendingUrgentApply || typeof requestIdleCallback !== "function") {
      if (applyIdleHandle !== undefined) {
        cancelIdleCallback(applyIdleHandle);
        applyIdleHandle = undefined;
      }
      runScheduledApply();
    } else if (applyIdleHandle === undefined) {
      applyIdleHandle = requestIdleCallback(runScheduledApply, { timeout: 400 });
    }
  }, pendingUrgentApply ? ZEN_APPLY_DELAY_MS : APPLY_DELAY_MS);
}

document.addEventListener("visibilitychange", () => {
  if (!document.hidden && (pendingFullApply || pendingDirtyRows.size)) {
    scheduleApply(pendingFullApply ? undefined : [...pendingDirtyRows][0], pendingUrgentApply);
  }
});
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
    if (image.classList.contains(ADDED_FLAIR_CLASS) || image.classList.contains(BRILLIANT_FLAIR_CLASS)) continue;

    const src = image.currentSrc || image.src;
    if (!src || !/^https:\/\/([a-z0-9-]+\.)*(chess\.com|chesscomfiles\.com)\//i.test(src)) continue;

    const label = image.alt?.trim() || image.title?.trim() || "Chess.com flair";
    uniqueFlairs.set(src, { src, label: label.slice(0, 50) });
  }

  return [...uniqueFlairs.values()];
}

function getPageData() {
  if (!isPlayerCustomizationPage()) return [];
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

let flairCatalogTimer;
function scheduleFlairCatalogCapture() {
  if (!/^\/settings\/profile\/?$/i.test(location.pathname)) return;
  clearTimeout(flairCatalogTimer);
  flairCatalogTimer = setTimeout(() => {
    const catalog = new Map();
    const flairSource = (element) => {
      if (element.classList.contains(BRILLIANT_FLAIR_CLASS) || element.classList.contains(ADDED_FLAIR_CLASS)) return "";
      const src = element instanceof HTMLImageElement
        ? element.currentSrc || element.src
        : getComputedStyle(element).backgroundImage.match(/^url\(["']?(.*?)["']?\)$/i)?.[1];
      return src && FLAIR_URL_PATTERN.test(src) ? src : "";
    };
    const flairSources = (container) => [container, ...container.querySelectorAll("*")]
      .map((element) => ({ element, src: flairSource(element) }))
      .filter((item) => item.src);
    // Only the flair picker counts: a flair container (not a user block) with several selectable flair options.
    const pickers = [...document.querySelectorAll(FLAIR_PICKER_CANDIDATE_SELECTOR)].filter((container) => {
      if (container.closest(".cc-user-block-component, nav")) return false;
      if (container.querySelectorAll(FLAIR_PICKER_OPTION_SELECTOR).length < 2) return false;
      return new Set(flairSources(container).map((item) => item.src)).size >= 2;
    });
    for (const picker of pickers) {
      if (pickers.some((other) => other !== picker && other.contains(picker))) continue;
      for (const { element, src } of flairSources(picker)) {
        const option = element.closest(FLAIR_PICKER_OPTION_SELECTOR);
        const label = element.getAttribute("alt")?.trim()
          || element.getAttribute("title")?.trim()
          || element.getAttribute("aria-label")?.trim()
          || (option && picker.contains(option) ? option.getAttribute("aria-label")?.trim() || option.textContent.trim() : "")
          || "Chess.com flair";
        catalog.set(src, { src, label: label.slice(0, 80) });
      }
    }    if (!catalog.size) return;

    chrome.storage.local.get(FLAIR_CATALOG_KEY).then((saved) => {
      const merged = new Map((Array.isArray(saved[FLAIR_CATALOG_KEY]) ? saved[FLAIR_CATALOG_KEY] : [])
        .filter((item) => item && typeof item.src === "string")
        .map((item) => [item.src, item]));
      for (const item of catalog.values()) merged.set(item.src, item);
      const flairCatalog = [...merged.values()].sort((left, right) => left.label.localeCompare(right.label));
      if (JSON.stringify(saved[FLAIR_CATALOG_KEY] || []) === JSON.stringify(flairCatalog)) return undefined;
      return chrome.storage.local.set({ [FLAIR_CATALOG_KEY]: flairCatalog });
    }).catch((error) => console.error("ChessEnhancer: Could not save flair catalog.", error));
  }, 500);
}

function loadSettings() {
  return chrome.storage.local.remove(LEGACY_PLAYER_SETTING_KEYS)
    .then(() => chrome.storage.local.get([...STORAGE_KEYS, FLAIR_CATALOG_KEY]))
    .then((savedSettings) => {
      // ZEN defaults to off when unset so the menu and page use the same default.
      settings = { ...settings, zen: { enabled: false }, tier: {}, flairCatalog: [], ...savedSettings };
      if (!Array.isArray(settings.flairCatalog)) settings.flairCatalog = [];
    });
}

loadSettings()
  .then(loadDailyGameState)
  .then(applySettings)
  .catch((error) => console.error("ChessEnhancer: Could not load settings.", error));

function scheduleDailyReload() {
  if (dailyReloadQueued) return;
  dailyReloadQueued = true;
  setTimeout(() => {
    dailyReloadQueued = false;
    loadDailyGameState()
      .then(applyDailyGameLimit)
      .catch((error) => console.error("ChessEnhancer: Could not update game limit.", error));
  }, 50);
}

// The day rolls over while the page stays open: re-read the counter right after local midnight and when the tab wakes up.
let midnightTimer;
function armMidnightReset() {
  clearTimeout(midnightTimer);
  const now = new Date();
  const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 1);
  midnightTimer = setTimeout(() => {
    scheduleDailyReload();
    armMidnightReset();
  }, Math.min(nextMidnight - now, 2 ** 31 - 1));
}
armMidnightReset();
document.addEventListener("visibilitychange", () => {
  if (document.hidden) return;
  armMidnightReset();
  if (dailyGameState && dailyGameState.date !== localDateKey()) scheduleDailyReload();
});

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName !== "local") return;

  if (DAILY_LIMIT_KEYS.some((key) => changes[key])) scheduleDailyReload();

  let settingsChanged = false;
  for (const key of [...STORAGE_KEYS, FLAIR_CATALOG_KEY]) {
    if (!changes[key]) continue;
    settingsChanged = true;

    const next = changes[key].newValue;
    if (key === BRILLIANT_FLAIR_KEY) settings[key] = next === true;
    else if (key === FLAIR_CATALOG_KEY) settings[key] = Array.isArray(next) ? next : [];
    else settings[key] = next || {};
  }

  if (settingsChanged) scheduleApply();
});

const RELEVANT_SELECTOR = [
  PLAYER_ROW_SELECTOR, TIER_WATCH_SELECTOR, DAILY_GAME_START_SELECTOR, ".cc-user-block-component", USERNAME_SELECTOR, CURRENT_ACCOUNT_SELECTOR
].join(", ");
const FULL_PASS_SELECTOR = `${TIER_WATCH_SELECTOR}, ${DAILY_GAME_START_SELECTOR}, .cc-user-block-component, ${USERNAME_SELECTOR}, ${CURRENT_ACCOUNT_SELECTOR}`;

// Returns "full" when a whole pass is needed, a player row for a row-only change, or null when irrelevant.
function classifyMutationTarget(element) {
  if (!(element instanceof Element)) return null;
  const row = element.closest(PLAYER_ROW_SELECTOR);
  if (row) return element.closest(TIER_WATCH_SELECTOR) || element.closest(DAILY_GAME_START_SELECTOR) ? "full" : row;
  return element.closest(FULL_PASS_SELECTOR) ? "full" : null;
}

function nodeAffectsPage(node) {
  return node instanceof Element && (node.matches(RELEVANT_SELECTOR) || node.querySelector(RELEVANT_SELECTOR) !== null);
}

function handleDomChanges(records) {
  clearPlayerSettingsOutsideGame();
  scheduleFlairCatalogCapture();
  const urgent = Boolean(settings.zen?.enabled);
  const dirtyRows = new Set();
  for (const record of records) {
    const targetEl = record.target instanceof Element ? record.target : record.target.parentElement;
    const hit = classifyMutationTarget(targetEl);
    if (hit === "full") {
      scheduleApply(undefined, urgent);
      return;
    }
    if (hit) dirtyRows.add(hit);
    if (record.type !== "childList") continue;
    for (const list of [record.addedNodes, record.removedNodes]) {
      for (const node of list) {
        if (nodeAffectsPage(node)) {
          scheduleApply(undefined, urgent);
          return;
        }
      }
    }
  }
  for (const row of dirtyRows) scheduleApply(row, urgent);
}
// One shared MutationObserver for all scripts in this isolated world; subscribers get the raw records.
const domSubscribers = new Set();
domObserver = new MutationObserver((records) => {
  for (const subscriber of domSubscribers) {
    try {
      subscriber(records);
    } catch (error) {
      console.error("ChessEnhancer: DOM observer callback failed.", error);
    }
  }
});
domSubscribers.add(handleDomChanges);
domObserver.observe(document.documentElement, { childList: true, subtree: true, characterData: true });
scheduleFlairCatalogCapture();
document.addEventListener("click", blockDailyGameStart, true);
// Small API for menu.js and extras.js (same isolated world).
// isGameStartElement/countGameStart: Session mode starts games without a real click,
// so the game limit can count them without double-counting recognized click starts.
// isDailyLimitReached: Session mode checks it before starting another game.
// onDomChange: subscribe to the shared MutationObserver (returns an unsubscribe function).
window.__chessEnhancerApi = {
  onDomChange: (callback) => {
    domSubscribers.add(callback);
    return () => domSubscribers.delete(callback);
  },
  getPageData,
  isPlayerCustomizationPage,
  getPlayerSettings,
  setPlayerSettings: (players) => {
    if (!isPlayerCustomizationPage()) return false;
    if (!Array.isArray(players) || players.length !== 2
      || players.some((player) => !player || typeof player !== "object")) {
      throw new TypeError("Player settings must contain exactly two player objects.");
    }
    settings.playerOne = { ...players[0] };
    settings.playerTwo = { ...players[1] };
    scheduleApply();
    return true;
  },
  isGameStartElement: (element) => Boolean(findGameStartElement(element)),
  isDailyLimitReached: () => isDailyLimitReached(),
  countGameStart: countDailyGameStart
};
})();
