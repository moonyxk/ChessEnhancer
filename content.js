(() => {
if (window.__chessEnhancerLoaded) return;
window.__chessEnhancerLoaded = true;

const STYLE_ID = "chess-enhancer-style";
const ADDED_FLAIR_CLASS = "ce-added-flair";
const PLAYER_ROW_SELECTOR = ".player-row-component";
const USERNAME_SELECTOR = '[data-test-element="user-tagline-username"], .cc-user-username-component';

let settings = { playerOne: {}, playerTwo: {} };
let applyTimer;

function addStyles() {
  if (document.getElementById(STYLE_ID)) return;

  const style = document.createElement("style");
  style.id = STYLE_ID;
  style.textContent = `
    .ce-hidden-flair { display: none !important; }
    .ce-added-flair { width: 20px !important; height: 20px !important; object-fit: contain !important; vertical-align: middle !important; margin-inline-start: 4px !important; }
    .ce-player-title { margin-inline-end: 4px; font-weight: 700; }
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
  if (element.dataset.ceOriginalName === undefined || (current && !isOurText)) {
    element.dataset.ceOriginalName = current;
    delete element.dataset.ceDisplayedName;
  }
  return element.dataset.ceOriginalName;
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

function updateName(usernameElement, settingsForPlayer) {
  const originalName = getOriginalUsername(usernameElement);
  const desiredName = settingsForPlayer.name?.trim() || originalName;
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
  let rating = row.querySelector(".cc-user-rating-white, [class*='cc-user-rating-']");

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

  if (rating.dataset.ceOriginalRating === undefined) {
    rating.dataset.ceOriginalRating = rating.textContent;
  }
  const originalRating = rating.dataset.ceOriginalRating;
  const desiredRating = hasCustomRating
    ? /\d[\d,]*/.test(originalRating)
      ? originalRating.replace(/\d[\d,]*/, String(settingsForPlayer.rating))
      : `(${settingsForPlayer.rating})`
    : originalRating;

  if (rating.textContent !== desiredRating) rating.textContent = desiredRating;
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

function applyPlayer(settingsForPlayer = {}) {
  const targetUsername = normalizeUsername(settingsForPlayer.username);
  if (!targetUsername) return;

  for (const row of playerRows()) {
    const usernameElement = getRowUsernameElement(row);
    if (!usernameElement || normalizeUsername(getOriginalUsername(usernameElement)) !== targetUsername) continue;

    updateName(usernameElement, settingsForPlayer);
    updateTitle(usernameElement, settingsForPlayer);
    updateRating(row, usernameElement, settingsForPlayer);
    updateFlair(row, usernameElement, settingsForPlayer);
  }
}

function applySettings() {
  addStyles();
  applyPlayer(settings.playerOne);
  applyPlayer(settings.playerTwo);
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

function clearOldPlayer(oldPlayer) {
  if (!oldPlayer?.username) return;
  applyPlayer({ ...oldPlayer, name: "", title: "", rating: "", hideFlair: false, flair: "" });
}

chrome.storage.local.get(["playerOne", "playerTwo"])
  .then((savedSettings) => {
    settings = savedSettings;
    applySettings();
  })
  .catch((error) => console.error("ChessEnhancer: Einstellungen konnten nicht geladen werden.", error));

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName !== "local") return;

  for (const key of ["playerOne", "playerTwo"]) {
    if (!changes[key]) continue;

    const previousPlayer = settings[key] || {};
    const nextPlayer = changes[key].newValue || {};
    if (normalizeUsername(previousPlayer.username) !== normalizeUsername(nextPlayer.username)) {
      clearOldPlayer(previousPlayer);
    }
    settings[key] = nextPlayer;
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
    chrome.storage.local.get(["playerOne", "playerTwo"])
      .then((savedSettings) => {
        settings = savedSettings;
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
