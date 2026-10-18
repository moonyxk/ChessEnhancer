(() => {
if (window.__chessEnhancerLoaded) return;
window.__chessEnhancerLoaded = true;

const STYLE_ID = "chess-enhancer-style";
const ADDED_FLAIR_CLASS = "ce-added-flair";
const FLAIR_CATALOG_KEY = "flairCatalog";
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
const REGION_NAMES = new Intl.DisplayNames(["de"], { type: "region" });
const PLAYER_ROW_SELECTOR = ".player-row-component";
const USERNAME_SELECTOR = '[data-test-element="user-tagline-username"], .cc-user-username-component';
const RATING_SELECTOR = ".cc-user-rating-white, [class*='cc-user-rating-']";
const STORAGE_KEYS = ["playerOne", "playerTwo", "zen", "tier"];
const DAILY_LIMIT_KEYS = ["dailyGameLimit", "dailyGameLimitEnabled", "dailyGameDate", "dailyGamesToday"];
const DAILY_GAME_LIMIT_DEFAULT = 3;
const DAILY_GAME_BUTTON_SELECTOR = [
  ".new-game-margin-component .ui_v5-button-large.ui_v5-button-full",
  ".new-game-index-content .ui_v5-button-large.ui_v5-button-full",
  ".ui_v5-button-component.ui_v5-button-primary.custom-game-options-play-button",
  ".daily-game-footer-game-over button",
  ".live-game-buttons-game-over button",
  ".custom-game-options-play-button",
  ".game-over-buttons-button"
].join(", ");
const DAILY_GAME_LINK_SELECTOR = ".play-quick-links-play-x-min";
const DAILY_GAME_START_SELECTOR = `${DAILY_GAME_BUTTON_SELECTOR}, ${DAILY_GAME_LINK_SELECTOR}`;
const TIME_CONTROL_ICON_SELECTOR = "span.time-selector-icon, span.tabs-icon";
const TIER_ROOT_CLASS = "ce-tier-on";
// Stufen von „Bronze I“ bis „Legendary IV“, danach die drei Meistertitel
const TIER_LABELS = ["🔔 Bronze", "🥄 Silver", "⚜ Gold", "⚔️ Platinum", "💎 Diamond", "👑 Champion", "🔮 Legendary"]
  .flatMap((name) => ["I", "II", "III", "IV"].map((level) => `${name} ${level}`))
  .concat(["Legendary 🏆 Champion", "Mythical 🏆 Champion"]);
const TIER_TOP_LABEL = "✨ Supreme Champion ✨";
// Obergrenzen (exklusiv) je Stufe in der Reihenfolge von TIER_LABELS.
// Stand Juli 2026: Perzentile aktiver Chess.com-Spieler (Quelle: chessratinghq.com, CC BY 4.0).
// Bronze = unteres Viertel, Silver bis 50 %, Gold bis 75 %, Platinum bis 90 %, Diamond bis 97 %, Champion bis 99 %,
// Legendary bis 99,9 %. Für Daily gibt es keine Daten, dort gilt die Rapid-Tabelle.
const TIER_LIMITS = {
  bullet: [180, 245, 310, 370, 425, 485, 545, 615, 695, 785, 900, 1015, 1090, 1195, 1310, 1445, 1510, 1595, 1710, 1860, 1920, 1985, 2075, 2175, 2275, 2435, 2550, 2730, 2800, 2950],
  blitz: [200, 280, 350, 415, 480, 545, 620, 695, 770, 860, 955, 1070, 1145, 1230, 1340, 1475, 1540, 1630, 1725, 1850, 1900, 1975, 2055, 2185, 2300, 2400, 2575, 2735, 2800, 2950],
  rapid: [220, 305, 380, 440, 510, 570, 640, 715, 785, 865, 950, 1055, 1120, 1200, 1300, 1430, 1495, 1570, 1665, 1810, 1860, 1915, 1995, 2065, 2115, 2190, 2285, 2365, 2500, 2700]
};
// Profilseiten: Wertungen, die ersetzt werden (Zeitmodus steht im Namen bzw. in der Partie-Zeile)
const OVERVIEW_ITEM_SELECTOR = ".overview-stats-item-info";
const OVERVIEW_RATING_SELECTOR = ".overview-stats-item-rating";
const HISTORY_ROW_SELECTOR = ".game-history-games-row";
const HISTORY_RATING_SELECTOR = '[data-test-element="user-tagline-rating"]';
const STATS_HEADER_RATING_SELECTOR = ".type-header-rating";
const STATS_DETAIL_ITEM_SELECTOR = ".stats-details-item-component";
const STATS_DETAIL_LABEL_SELECTOR = ".stats-details-item-label";
const TIER_WATCH_SELECTOR = [OVERVIEW_ITEM_SELECTOR, HISTORY_ROW_SELECTOR, STATS_HEADER_RATING_SELECTOR, STATS_DETAIL_ITEM_SELECTOR].join(", ");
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
let dailyGameState;
let dailyGameWriteQueue = Promise.resolve();

function localDateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

async function loadDailyGameState() {
  const saved = await chrome.storage.local.get(DAILY_LIMIT_KEYS);
  const today = localDateKey();
  const limit = Number.isInteger(saved.dailyGameLimit)
    && saved.dailyGameLimit >= 0
    ? saved.dailyGameLimit
    : DAILY_GAME_LIMIT_DEFAULT;
  const enabled = saved.dailyGameLimitEnabled !== false;
  const storedGamesToday = saved.dailyGameDate === today && Number.isInteger(saved.dailyGamesToday)
    ? Math.max(0, saved.dailyGamesToday)
    : 0;
  // Es gilt der höchste bekannte Stand des Tages: So bleiben eigene, noch nicht geschriebene
  // Starts und Starts aus anderen Tabs erhalten; ein Tageswechsel setzt zurück.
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

async function recordDailyGameStart() {
  const saved = await chrome.storage.local.get(DAILY_LIMIT_KEYS);
  const today = localDateKey();
  const limit = Number.isInteger(saved.dailyGameLimit)
    && saved.dailyGameLimit >= 0
    ? saved.dailyGameLimit
    : DAILY_GAME_LIMIT_DEFAULT;
  const enabled = saved.dailyGameLimitEnabled !== false;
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
    dailyGameDate: today,
    dailyGamesToday: gamesToday
  });
  applyDailyGameLimit();
}

function applyDailyGameLimit() {
  if (!dailyGameState) return;
  const reached = dailyGameState.enabled && dailyGameState.gamesToday >= dailyGameState.limit;
  const buttons = new Set(document.querySelectorAll(DAILY_GAME_BUTTON_SELECTOR));
  for (const button of buttons) {
    if (reached) {
      if (button.dataset.ceDailyLimitOriginalDisabled === undefined) {
        button.dataset.ceDailyLimitOriginalDisabled = String(button.disabled);
      }
      button.disabled = true;
      if (button.dataset.ceDailyLimitOriginalTitle === undefined) {
        button.dataset.ceDailyLimitOriginalTitle = button.title;
      }
      button.title = "Tägliches Spiellimit erreicht. Morgen kannst du wieder spielen.";
    } else {
      if (button.dataset.ceDailyLimitOriginalDisabled !== undefined) {
        button.disabled = button.dataset.ceDailyLimitOriginalDisabled === "true";
        delete button.dataset.ceDailyLimitOriginalDisabled;
      }
      if (button.dataset.ceDailyLimitOriginalTitle !== undefined) {
        button.title = button.dataset.ceDailyLimitOriginalTitle;
        delete button.dataset.ceDailyLimitOriginalTitle;
      }
    }
  }

  for (const link of document.querySelectorAll(DAILY_GAME_LINK_SELECTOR)) {
    if (reached) {
      if (link.dataset.ceDailyLimitOriginalAriaDisabled === undefined) {
        link.dataset.ceDailyLimitOriginalAriaDisabled = link.getAttribute("aria-disabled") || "";
      }
      link.classList.add("ce-daily-limit-hidden");
      link.setAttribute("aria-disabled", "true");
    } else {
      link.classList.remove("ce-daily-limit-hidden");
      if (link.dataset.ceDailyLimitOriginalAriaDisabled !== undefined) {
        if (link.dataset.ceDailyLimitOriginalAriaDisabled) {
          link.setAttribute("aria-disabled", link.dataset.ceDailyLimitOriginalAriaDisabled);
        } else {
          link.removeAttribute("aria-disabled");
        }
        delete link.dataset.ceDailyLimitOriginalAriaDisabled;
      }
    }
  }
}

function blockDailyGameStart(event) {
  if (!(event.target instanceof Element)) return;
  const startElement = event.target.closest(DAILY_GAME_START_SELECTOR);
  if (!startElement) return;

  if (dailyGameState?.enabled && dailyGameState.gamesToday >= dailyGameState.limit) {
    event.preventDefault();
    event.stopImmediatePropagation();
    applyDailyGameLimit();
    return;
  }

  countDailyGameStart();
}

function countDailyGameStart() {
  if (dailyGameState) {
    dailyGameState.gamesToday += 1;
    applyDailyGameLimit();
  }

  dailyGameWriteQueue = dailyGameWriteQueue
    .then(recordDailyGameStart)
    .catch((error) => console.error("ChessEnhancer: Partie konnte nicht gezählt werden.", error))
    .finally(() => {
      loadDailyGameState()
        .then(applyDailyGameLimit)
        .catch((error) => console.error("ChessEnhancer: Spiellimit konnte nicht aktualisiert werden.", error));
    });
}

function addStyles() {
  if (document.getElementById(STYLE_ID)) return;

  const style = document.createElement("style");
  style.id = STYLE_ID;
  style.textContent = `
    .ce-hidden-flair { display: none !important; }
    .ce-added-flair { width: 20px !important; height: 20px !important; object-fit: contain !important; vertical-align: middle !important; margin-inline-start: 4px !important; }
    #${TITLE_TOOLTIP_ID} { position: fixed; z-index: 2147483000; display: none; padding: 6px 10px; border-radius: 6px; color: #fff; background: #262522; box-shadow: 0 2px 8px rgb(0 0 0 / 40%); font: 600 12px/1.3 sans-serif; pointer-events: none; white-space: nowrap; }
    .ce-player-hide-title .cc-user-title-component,
    .ce-player-hide-title [data-test-element="user-tagline-title"] { display: none !important; }
    .ce-zen-no-avatar .cc-avatar-component, .ce-zen-no-avatar .player-row-avatar { visibility: hidden !important; }
    .ce-zen-no-flag .cc-country-flag-component { display: none !important; }
    .ce-zen-no-title .cc-user-title-component, .ce-zen-no-title [data-test-element="user-tagline-title"] { display: none !important; }
    .ce-zen-no-flair [class*="flair" i]:not(.${ADDED_FLAIR_CLASS}), .ce-zen-no-flair [data-test-element*="flair" i], .ce-zen-no-flair .${ADDED_FLAIR_CLASS} { display: none !important; }
    .ce-zen-no-captured .captured-pieces { visibility: hidden !important; }
    .${ZEN_CLOCK_CLASS} .clock-component { visibility: hidden !important; }
    .ce-daily-limit-hidden { display: none !important; }
    .${TIER_ROOT_CLASS} .new-rating-component, .${TIER_ROOT_CLASS} .rating-change-right,
    .${TIER_ROOT_CLASS} .live-game-start-component, .${TIER_ROOT_CLASS} .live-game-over-component,
    .${TIER_ROOT_CLASS} .overview-stats-item-change, .${TIER_ROOT_CLASS} .game-history-user-tagline-rating-diff,
    .${TIER_ROOT_CLASS} .type-header-block .delta-component, .${TIER_ROOT_CLASS} .stats-layout-inner .highcharts-container { display: none !important; }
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
  // Der native Chess.com-Tooltip zeigt sonst den Originaltitel; stattdessen greift der eigene Tooltip.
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
  // Oberer Spieler: Tooltip nach unten, sonst nach oben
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
      delete flag.dataset.ceOriginalClass;
      delete flag.dataset.ceHadTooltip;
      delete flag.dataset.ceOriginalTooltip;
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
  }

  const countryClass = `country-${country}`;
  if (!flag.classList.contains(countryClass)) {
    [...flag.classList].filter((className) => /^country-[a-z]{2}$/i.test(className))
      .forEach((className) => flag.classList.remove(className));
    flag.classList.add(countryClass);
  }
  const countryName = REGION_NAMES.of(country.toUpperCase()) || country.toUpperCase();
  if (flag.getAttribute("v-tooltip") !== countryName) flag.setAttribute("v-tooltip", countryName);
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

// Zeitmodus der Seite bzw. des Partiefensters: "bullet", "blitz", "rapid" oder "daily"
function getTimeControl() {
  const statsMatch = location.pathname.match(/\/stats\/(?:live\/)?(bullet|blitz|rapid|daily)\b/i);
  if (statsMatch) return statsMatch[1].toLowerCase();
  if (/\/daily\b/i.test(location.pathname)) return "daily";
  const icon = document.querySelector(TIME_CONTROL_ICON_SELECTOR);
  if (!icon) return "blitz";
  for (const name of ["bullet", "blitz", "rapid"]) {
    if (icon.classList.contains(name)) return name;
  }
  return "daily";
}

// Zeitmodus aus Texten wie „1 min“, „3 | 2“, „10 min“, „7 days“ oder „Blitz“
function timeControlFromLabel(label) {
  const text = (label || "").trim().toLowerCase();
  if (!text) return "";
  if (/day/.test(text) || text === "daily") return "daily";
  if (/^(bullet|blitz|rapid)$/.test(text)) return text;
  const minutes = parseFloat(text);
  if (Number.isNaN(minutes)) return "";
  const unit = /sec/.test(text) ? 1 / 60 : 1;
  const total = minutes * unit;
  if (total < 3) return "bullet";
  return total < 10 ? "blitz" : "rapid";
}

function calculateTier(ratingNumber, timeControl = getTimeControl()) {
  const limits = TIER_LIMITS[timeControl] || TIER_LIMITS.rapid;
  const index = limits.findIndex((limit) => ratingNumber < limit);
  return index === -1 ? TIER_TOP_LABEL : TIER_LABELS[index];
}

// Vue-Seiten (z. B. animierte Zahlen) behalten ihren Textknoten; ihn zu ersetzen würde spätere Updates verlieren.
function setElementText(element, text) {
  const only = element.childNodes.length === 1 && element.firstChild.nodeType === Node.TEXT_NODE;
  if (only) element.firstChild.nodeValue = text;
  else element.textContent = text;
}

// mask: "zen" ersetzt die Elo durch „?“, "tier" durch die Stufe, "" stellt das Original wieder her.
function setRatingMask(rating, mask, timeControl, preserveDisplayed = false) {
  if (!rating) return;
  if (rating.dataset.chessEnhancer === "rating") {
    if (mask === "zen") {
      const currentRating = rating.textContent;
      const desiredRating = /\d[\d,.]*/.test(currentRating)
        ? currentRating.replace(/\d[\d,.]*/, "?")
        : "(?)";
      if (rating.textContent !== desiredRating) rating.textContent = desiredRating;
      rating.dataset.ceRatingMask = mask;
    } else {
      delete rating.dataset.ceRatingMask;
    }
    return;
  }
  if (!mask && !rating.dataset.ceRatingMask) return;
  if (!mask && preserveDisplayed) {
    delete rating.dataset.ceRatingMask;
    return;
  }

  const originalRating = getOriginalRating(rating);
  let desiredRating = originalRating;
  if (mask === "zen") {
    desiredRating = originalRating.replace(/\d[\d,.]*/, "?");
  } else if (mask === "tier") {
    const ratingNumber = parseInt(originalRating.replace(/\D/g, ""), 10);
    if (ratingNumber > 0) {
      desiredRating = originalRating.replace(/\d[\d,.]*/, calculateTier(ratingNumber, timeControl));
    }
  }

  if (rating.textContent !== desiredRating) setElementText(rating, desiredRating);
  rating.dataset.ceDisplayedRating = desiredRating;
  if (mask) rating.dataset.ceRatingMask = mask;
  else delete rating.dataset.ceRatingMask;
}

function updateRatingMask(row, mask, preserveDisplayed = false) {
  setRatingMask(row.querySelector(RATING_SELECTOR), mask, getTimeControl(), preserveDisplayed);
}

// Profil, Statistik und Spielarchiv: nur außerhalb der Spielerzeilen einer Partie
function applyTierPages(enabled) {
  const mask = enabled ? "tier" : "";

  for (const item of document.querySelectorAll(OVERVIEW_ITEM_SELECTOR)) {
    const timeControl = timeControlFromLabel(item.querySelector(".overview-stats-item-name")?.textContent);
    if (timeControl) setRatingMask(item.querySelector(OVERVIEW_RATING_SELECTOR), mask, timeControl);
  }

  for (const row of document.querySelectorAll(HISTORY_ROW_SELECTOR)) {
    const timeControl = timeControlFromLabel(row.querySelector(".game-icon-label")?.textContent) || getTimeControl();
    row.querySelectorAll(HISTORY_RATING_SELECTOR).forEach((rating) => setRatingMask(rating, mask, timeControl));
  }

  const statsTimeControl = getTimeControl();
  document.querySelectorAll(STATS_HEADER_RATING_SELECTOR).forEach((rating) => setRatingMask(rating, mask, statsTimeControl));
  for (const item of document.querySelectorAll(STATS_DETAIL_ITEM_SELECTOR)) {
    const [label, value] = item.querySelectorAll(STATS_DETAIL_LABEL_SELECTOR);
    if (value && /^(highest rating|lowest rating|best win)$/i.test(label.textContent.trim())) {
      setRatingMask(value, mask, statsTimeControl);
    }
  }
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
  const userBlock = usernameElement.closest(".cc-user-block-component") || row;
  const selectedFlairs = Array.isArray(settingsForPlayer.flairs) ? settingsForPlayer.flairs : null;
  const images = [...userBlock.querySelectorAll('[class*="flair" i] img, img[src*="/chess-flair/"], img[data-cy="cc-flair"]')];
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
    const catalogItem = settings.flairCatalog?.find((item) => item.src === src);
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
  if (customPlayer) updateRating(row, usernameElement, customPlayer);

  let zenName = "";
  if (zenAppliesTo(zen.name, isOwn)) {
    zenName = (isOwn ? zen.nameOwn : zen.nameOpponent)?.trim() || (isOwn ? DEFAULT_OWN_NAME : DEFAULT_OPPONENT_NAME);
  }
  const hideRating = zenAppliesTo(zen.rating, isOwn);
  const hasCustomRating = customPlayer && customPlayer.rating !== "" && customPlayer.rating != null;
  let ratingMask = "";
  if (hideRating) ratingMask = "zen";
  else if (tierEnabled && !hasCustomRating) ratingMask = "tier";

  updateRatingMask(row, ratingMask, Boolean(customPlayer));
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
  applyProfileUsers();
  applyTierPages(tierEnabled);
  applyDailyGameLimit();
}

function applyProfileUsers() {
  for (const usernameElement of document.querySelectorAll(USERNAME_SELECTOR)) {
    if (usernameElement.closest(PLAYER_ROW_SELECTOR)) continue;
    const originalName = getOriginalUsername(usernameElement);
    if (!originalName) continue;

    const customPlayer = findCustomPlayer(originalName);
    if (!customPlayer && usernameElement.dataset.ceDisplayedName === undefined) continue;
    const userBlock = usernameElement.closest(".cc-user-block-component") || usernameElement.parentElement;
    if (customPlayer) {
      userBlock?.classList.toggle("ce-player-hide-title", customPlayer.showTitle === false);
      updateName(usernameElement, customPlayer);
      updateTitle(usernameElement, customPlayer);
      updateCountryFlag(usernameElement, customPlayer);
      updateFlair(userBlock, usernameElement, customPlayer);
    } else {
      userBlock?.classList.remove("ce-player-hide-title");
      updateName(usernameElement, {});
      updateTitle(usernameElement, {});
      updateCountryFlag(usernameElement, {});
      updateFlair(userBlock, usernameElement, {});
    }
  }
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

let flairCatalogTimer;
function scheduleFlairCatalogCapture() {
  if (!/^\/settings\/profile\/?$/i.test(location.pathname)) return;
  clearTimeout(flairCatalogTimer);
  flairCatalogTimer = setTimeout(() => {
    const catalog = new Map();
    const addCatalogItem = (src, label) => {
      if (!/^https:\/\/([a-z0-9-]+\.)*(chess\.com|chesscomfiles\.com)\//i.test(src)) return;
      catalog.set(src, { src, label: (label || "Chess.com-Flair").slice(0, 80) });
    };
    for (const image of document.querySelectorAll("img[src]")) {
      const src = image.currentSrc || image.src;
      const context = image.closest('[class*="flair" i], [class*="badge" i], [data-cy*="flair" i], [data-test-element*="flair" i]');
      if (!/\/chess-flair\//i.test(src) && !context) continue;
      const label = image.alt?.trim()
        || image.title?.trim()
        || context?.getAttribute("aria-label")?.trim()
        || context?.textContent?.trim()
        || "Chess.com-Flair";
      addCatalogItem(src, label);
    }
    for (const element of document.querySelectorAll('[class*="flair" i], [class*="badge" i], [data-cy*="flair" i], [data-test-element*="flair" i]')) {
      const background = getComputedStyle(element).backgroundImage;
      const src = background.match(/^url\(["']?(.*?)["']?\)$/i)?.[1];
      if (src) addCatalogItem(src, element.getAttribute("aria-label") || element.textContent.trim());
    }
    if (!catalog.size) return;

    chrome.storage.local.get(FLAIR_CATALOG_KEY).then((saved) => {
      const merged = new Map((Array.isArray(saved[FLAIR_CATALOG_KEY]) ? saved[FLAIR_CATALOG_KEY] : [])
        .filter((item) => item && typeof item.src === "string")
        .map((item) => [item.src, item]));
      for (const item of catalog.values()) merged.set(item.src, item);
      const flairCatalog = [...merged.values()].sort((left, right) => left.label.localeCompare(right.label));
      if (JSON.stringify(saved[FLAIR_CATALOG_KEY] || []) === JSON.stringify(flairCatalog)) return undefined;
      return chrome.storage.local.set({ [FLAIR_CATALOG_KEY]: flairCatalog });
    }).catch((error) => console.error("ChessEnhancer: Flair-Katalog konnte nicht gespeichert werden.", error));
  }, 500);
}

// Namen stellt applySettings wieder her; hier werden nur die übrigen Felder des alten Spielers zurückgesetzt.
function clearOldPlayer(oldPlayer) {
  const targetUsername = normalizeUsername(oldPlayer?.username);
  if (!targetUsername) return;

  for (const usernameElement of document.querySelectorAll(USERNAME_SELECTOR)) {
    if (!usernameElement || normalizeUsername(getOriginalUsername(usernameElement)) !== targetUsername) continue;

    updateTitle(usernameElement, {});
    usernameElement.closest(".cc-user-block-component")?.classList.remove("ce-player-hide-title");
    updateCountryFlag(usernameElement, {});
    const row = usernameElement.closest(PLAYER_ROW_SELECTOR);
    if (row) {
      row.classList.remove("ce-player-hide-title");
      updateRating(row, usernameElement, {});
      updateFlair(row, usernameElement, {});
    } else {
      updateFlair(usernameElement.closest(".cc-user-block-component") || usernameElement.parentElement, usernameElement, {});
    }
  }
}

function loadSettings() {
  return chrome.storage.local.get([...STORAGE_KEYS, FLAIR_CATALOG_KEY]).then((savedSettings) => {
    // ZEN ist ohne gespeicherte Einstellung aus, damit Menü und Seite denselben Standard zeigen.
    settings = { playerOne: {}, playerTwo: {}, zen: { enabled: false }, tier: {}, flairCatalog: [], ...savedSettings };
  });
}

loadSettings()
  .then(loadDailyGameState)
  .then(applySettings)
  .catch((error) => console.error("ChessEnhancer: Einstellungen konnten nicht geladen werden.", error));

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName !== "local") return;

  if (DAILY_LIMIT_KEYS.some((key) => changes[key])) {
    loadDailyGameState()
      .then(applyDailyGameLimit)
      .catch((error) => console.error("ChessEnhancer: Spiellimit konnte nicht aktualisiert werden.", error));
  }

  for (const key of [...STORAGE_KEYS, FLAIR_CATALOG_KEY]) {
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
  scheduleFlairCatalogCapture();
  const isRelevant = (element) => element instanceof Element
    && (element.closest(PLAYER_ROW_SELECTOR) || element.closest(TIER_WATCH_SELECTOR)
      || element.closest(DAILY_GAME_START_SELECTOR) || element.closest(".cc-user-block-component")
      || element.closest(USERNAME_SELECTOR));
  const hasRelevantChanges = records.some((record) => {
    if (isRelevant(record.target instanceof Element ? record.target : record.target.parentElement)) return true;
    return [...record.addedNodes, ...record.removedNodes].some((node) => (
      node instanceof Element
      && (node.matches(PLAYER_ROW_SELECTOR) || node.querySelector(PLAYER_ROW_SELECTOR)
        || node.matches(TIER_WATCH_SELECTOR) || node.querySelector(TIER_WATCH_SELECTOR)
        || node.matches(DAILY_GAME_START_SELECTOR) || node.querySelector(DAILY_GAME_START_SELECTOR)
        || node.matches(USERNAME_SELECTOR) || node.querySelector(USERNAME_SELECTOR)
        || node.matches(".cc-user-block-component") || node.querySelector(".cc-user-block-component"))
    ));
  });

  if (hasRelevantChanges) scheduleApply();
});
observer.observe(document.documentElement, { childList: true, subtree: true, characterData: true });
scheduleFlairCatalogCapture();
document.addEventListener("click", blockDailyGameStart, true);
// Schmale Schnittstelle für menu.js und extras.js (gleiche isolierte Welt).
// isGameStartElement/countGameStart: Der Session-Modus startet Partien ohne echten Klick;
// damit zählt das Spiellimit sie mit, ohne erkannte Klick-Starts doppelt zu zählen.
window.__chessEnhancerApi = {
  getPageData,
  isGameStartElement: (element) => element instanceof Element && element.matches(DAILY_GAME_START_SELECTOR),
  countGameStart: countDailyGameStart
};
})();
