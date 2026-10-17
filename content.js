const STYLE_ID = "chess-enhancer-style";
const BADGE_CLASS = "ce-added-flair";
let currentSettings = { playerOne: {}, playerTwo: {} };
let applyTimer;
const originalTextValues = new WeakMap();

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

function memberLinks(username) {
  const escaped = CSS.escape(username.toLowerCase());
  return [...document.querySelectorAll('a[href*="/member/"]')].filter((link) => {
    try {
      const path = new URL(link.href, location.origin).pathname.replace(/\/+$/, "");
      const linkedUsername = decodeURIComponent(path.split("/").pop() || "");
      return CSS.escape(linkedUsername.toLowerCase()) === escaped;
    } catch {
      return false;
    }
  });
}

function playerContainer(link) {
  let node = link;
  for (let depth = 0; node && depth < 7; depth += 1, node = node.parentElement) {
    if (node.matches("body, main")) break;
    const className = typeof node.className === "string" ? node.className : "";
    if (depth > 0 && /(player|user|profile|tagline)/i.test(className)) return node;
  }
  return link.parentElement || link;
}

function replaceVisibleName(link, username, displayName) {
  const walker = document.createTreeWalker(link, NodeFilter.SHOW_TEXT);
  const textNodes = [];
  while (walker.nextNode()) textNodes.push(walker.currentNode);

  for (const textNode of textNodes) {
    const text = textNode.nodeValue || "";
    const originalText = originalTextValues.get(textNode);
    if (originalText !== undefined) {
      const desiredText = displayName
        ? originalText.replace(new RegExp(username.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i"), displayName)
        : originalText;
      if (text !== desiredText) textNode.nodeValue = desiredText;
      continue;
    }
    if (!displayName) continue;
    const trimmed = text.trim();
    if (trimmed.toLowerCase() === username.toLowerCase()) {
      originalTextValues.set(textNode, text);
      textNode.nodeValue = text.replace(trimmed, displayName);
    } else if (trimmed.toLowerCase().includes(username.toLowerCase())) {
      originalTextValues.set(textNode, text);
      textNode.nodeValue = text.replace(new RegExp(username.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i"), displayName);
    }
  }
}

function updateField(container, kind, value) {
  const selectors = kind === "rating"
    ? '[class*="rating" i]'
    : '[class*="title" i], [class*="tagline" i]';
  const elements = [...container.querySelectorAll(selectors)];

  const target = elements.find((element) => {
    const text = element.textContent?.trim() || "";
    return text && text.length < 40 && !element.matches("a");
  });
  if (!target) return;
  if (target.dataset.ceOriginal === undefined) target.dataset.ceOriginal = target.textContent.trim();
  const desiredValue = value || target.dataset.ceOriginal;
  if (target.textContent.trim() !== desiredValue) target.textContent = desiredValue;
}

function updatePlayerRow(usernameElement, settings) {
  const row = usernameElement.closest(".player-row-component, .player-row, [id^='player-']");
  const container = row || usernameElement.closest(".cc-user-block-component") || usernameElement.parentElement;
  if (!container) return;

  if (usernameElement.dataset.ceOriginalName === undefined) {
    usernameElement.dataset.ceOriginalName = usernameElement.textContent.trim();
  }
  const desiredName = settings.name || usernameElement.dataset.ceOriginalName;
  if (usernameElement.textContent.trim() !== desiredName) usernameElement.textContent = desiredName;

  const userBlock = usernameElement.closest(".cc-user-block-component") || usernameElement.parentElement;
  if (userBlock) {
    let title = userBlock.querySelector(":scope > .ce-player-title");
    if (settings.title) {
      if (!title) {
        title = document.createElement("span");
        title.className = "ce-player-title";
        usernameElement.insertAdjacentElement("beforebegin", title);
      }
      if (title.textContent !== settings.title) title.textContent = settings.title;
    } else {
      title?.remove();
    }
  }

  let rating = container.querySelector(".cc-user-rating-white, [class*='user-rating']");
  const hasCustomRating = settings.rating !== "" && settings.rating !== undefined && settings.rating !== null;
  if (!rating && hasCustomRating && userBlock) {
    rating = document.createElement("div");
    rating.className = "cc-text-medium cc-user-rating-white ce-player-rating";
    usernameElement.insertAdjacentElement("afterend", rating);
  }
  if (rating) {
    if (rating.classList.contains("ce-player-rating")) {
      if (!hasCustomRating) rating.remove();
      else rating.textContent = `(${settings.rating})`;
    } else {
      if (rating.dataset.ceOriginal === undefined) rating.dataset.ceOriginal = rating.textContent;
      const originalText = rating.dataset.ceOriginal;
      const desiredRating = hasCustomRating
        ? /\d[\d,]*/.test(originalText)
          ? originalText.replace(/\d[\d,]*/, String(settings.rating))
          : `(${settings.rating})`
        : originalText;
      if (rating.textContent !== desiredRating) rating.textContent = desiredRating;
    }
  }

  updateFlair(container, settings, usernameElement);
}

function updateFlair(container, settings, insertionPoint) {
  container.querySelectorAll(".ce-hidden-flair").forEach((element) => element.classList.remove("ce-hidden-flair"));
  const addedFlairs = [...container.querySelectorAll(`.${BADGE_CLASS}`)];

  if (settings.hideFlair) {
    container.querySelectorAll('[class*="flair" i], [class*="badge" i]').forEach((element) => {
      if (!element.classList.contains(BADGE_CLASS)) element.classList.add("ce-hidden-flair");
    });
  }

  if (!settings.flair) {
    addedFlairs.forEach((element) => element.remove());
    return;
  }
  if (addedFlairs.length === 1 && addedFlairs[0].src === settings.flair) return;
  addedFlairs.forEach((element) => element.remove());

  const badge = document.createElement("img");
  badge.className = BADGE_CLASS;
  badge.src = settings.flair;
  badge.alt = "ChessEnhancer Flair";
  badge.title = "ChessEnhancer Flair";
  if (insertionPoint?.parentElement) insertionPoint.insertAdjacentElement("afterend", badge);
  else container.append(badge);
}

function applyPlayer(settings) {
  const username = settings.username?.trim();
  if (!username) return;
  const normalizedUsername = username.toLowerCase();
  const taggedNames = [...document.querySelectorAll('[data-test-element="user-tagline-username"], .cc-user-username-component')]
    .filter((element) => (element.dataset.ceOriginalName || element.textContent.trim()).toLowerCase() === normalizedUsername);

  for (const usernameElement of taggedNames) {
    updatePlayerRow(usernameElement, settings);
  }

  for (const link of memberLinks(username)) {
    const container = playerContainer(link);
    replaceVisibleName(link, username, settings.name || "");
    updateField(container, "title", settings.title || "");
    updateField(container, "rating", settings.rating === "" || settings.rating === undefined || settings.rating === null ? "" : String(settings.rating));
    updateFlair(container, settings, link);
  }
}

function applySettings() {
  addStyles();
  applyPlayer(currentSettings.playerOne || {});
  applyPlayer(currentSettings.playerTwo || {});
}

function scheduleApply() {
  clearTimeout(applyTimer);
  applyTimer = setTimeout(applySettings, 150);
}

function availableFlairs() {
  const playerRows = [...document.querySelectorAll(".player-row-component, .player-row")];
  const candidates = playerRows.flatMap((row) => [
    ...row.querySelectorAll('[class*="flair" i] img, [class*="badge" i] img, img[alt*="flair" i], img[title*="flair" i]')
  ]);
  const unique = new Map();

  for (const image of candidates) {
    const src = image.currentSrc || image.src;
    if (!src || !/^https:\/\/([a-z0-9-]+\.)*(chess\.com|chesscomfiles\.com)\//i.test(src)) continue;
    const label = image.alt?.trim() || image.title?.trim() || "Chess.com Flair";
    unique.set(src, { src, label: label.slice(0, 50) });
  }

  return [...unique.values()].slice(0, 50);
}

chrome.storage.local.get(["playerOne", "playerTwo"]).then((settings) => {
  currentSettings = settings;
  applySettings();
});

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName !== "local") return;
  if (changes.playerOne) {
    const nextPlayer = changes.playerOne.newValue || {};
    if (currentSettings.playerOne.username && currentSettings.playerOne.username.toLowerCase() !== (nextPlayer.username || "").toLowerCase()) {
      applyPlayer({ ...currentSettings.playerOne, name: "", title: "", rating: "", hideFlair: false, flair: "" });
    }
    currentSettings.playerOne = nextPlayer;
  }
  if (changes.playerTwo) {
    const nextPlayer = changes.playerTwo.newValue || {};
    if (currentSettings.playerTwo.username && currentSettings.playerTwo.username.toLowerCase() !== (nextPlayer.username || "").toLowerCase()) {
      applyPlayer({ ...currentSettings.playerTwo, name: "", title: "", rating: "", hideFlair: false, flair: "" });
    }
    currentSettings.playerTwo = nextPlayer;
  }
  scheduleApply();
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.type === "GET_AVAILABLE_FLAIRS") {
    sendResponse({ flairs: availableFlairs() });
  }
});

const observer = new MutationObserver(scheduleApply);
observer.observe(document.documentElement, { childList: true, subtree: true });
