// Applies coordinate stylesheets, board markings, and sound options.
// Runs at document_start so the styles exist before Chess.com's board initializes.
(() => {
  "use strict";
  if (window.__chessEnhancerLookLoaded) return;
  window.__chessEnhancerLookLoaded = true;

  const RETIRED_LOOK_FIELDS = ["theme", "font", "pieces", "board"];
  const CONNECTION_CSS = `
.connection-component.connection-excellent {
  --signal-on: #3fb950 !important;
  color: #3fb950 !important;
}
.connection-component.connection-ok,
.connection-component.connection-good {
  --signal-on: #d29922 !important;
  color: #d29922 !important;
}
.connection-component.connection-poor,
.connection-component.connection-offline {
  --signal-on: #f85149 !important;
  color: #f85149 !important;
}`;
  const COORDINATE_CSS = { coordsBigger: "coor_bigger", coordsEach: "coor_each", coordsFaded: "coor_each__less" };
  const OWN_STYLE_SELECTOR = 'style[id^="ce-x-look-"], style[id^="ce-x-coords-"]';
  const HEX_COLOR = /^#[0-9a-f]{6}$/i;
  const DEFAULT_ARROW_SELECTOR = [
    'wc-chess-board .arrow[style*="255, 170, 0"]',
    'wc-chess-board .arrow[style*="255,170,0"]',
    'wc-chess-board .arrow[style*="#fa0" i]',
    'wc-chess-board .arrow[style*="#ffaa00" i]',
    'wc-chess-board .arrow[fill*="255, 170, 0"]',
    'wc-chess-board .arrow[fill*="255,170,0"]',
    'wc-chess-board .arrow[fill*="#fa0" i]',
    'wc-chess-board .arrow[fill*="#ffaa00" i]',
    '.board .arrow[style*="255, 170, 0"]',
    '.board .arrow[style*="255,170,0"]',
    '.board .arrow[style*="#fa0" i]',
    '.board .arrow[style*="#ffaa00" i]',
    '.board .arrow[fill*="255, 170, 0"]',
    '.board .arrow[fill*="255,170,0"]',
    '.board .arrow[fill*="#fa0" i]',
    '.board .arrow[fill*="#ffaa00" i]',
    'svg.arrows [data-arrow][style*="255, 170, 0"]',
    'svg.arrows [data-arrow][style*="255,170,0"]',
    'svg.arrows [data-arrow][style*="#fa0" i]',
    'svg.arrows [data-arrow][style*="#ffaa00" i]',
    'svg.arrows [data-arrow][fill*="255, 170, 0"]',
    'svg.arrows [data-arrow][fill*="255,170,0"]',
    'svg.arrows [data-arrow][fill*="#fa0" i]',
    'svg.arrows [data-arrow][fill*="#ffaa00" i]'
  ].join(", ");
  const DEFAULT_HIGHLIGHT_SELECTOR = [
    'wc-chess-board .highlight[data-type="analysis"][style*="235, 97, 80"]',
    'wc-chess-board .highlight[data-type="analysis"][style*="235,97,80"]',
    'wc-chess-board .highlight[data-type="analysis"][style*="#eb6150" i]',
    '.board .highlight[data-type="analysis"][style*="235, 97, 80"]',
    '.board .highlight[data-type="analysis"][style*="235,97,80"]',
    '.board .highlight[data-type="analysis"][style*="#eb6150" i]',
    'wc-chess-board .highlight[style*="235, 97, 80"]',
    'wc-chess-board .highlight[style*="235,97,80"]',
    'wc-chess-board .highlight[style*="#eb6150" i]',
    '.board .highlight[style*="235, 97, 80"]',
    '.board .highlight[style*="235,97,80"]',
    '.board .highlight[style*="#eb6150" i]'
  ].join(", ");

  const cssCache = new Map();
  const wanted = new Map();
  let look = {};
  let extras = {};
  let zen = {};
  let reorderQueued = false;
  const ZEN_AVATAR_URLS = {
    opponent: chrome.runtime.getURL("assets/zen-enemy-avatar.png"),
    own: chrome.runtime.getURL("assets/zen-me-avatar.png")
  };
  const TOP_ROW_SELECTOR = ".board-layout-top .player-row-component, .board-layout-top .player-component, #board-layout-player-top .player-row-component, #board-layout-player-top .player-component, #board-layout-player-top";
  const BOTTOM_ROW_SELECTOR = ".board-layout-bottom .player-row-component, .board-layout-bottom .player-component, #board-layout-player-bottom .player-row-component, #board-layout-player-bottom .player-component, #board-layout-player-bottom";
  const MATCHUP_CARDS_SELECTOR = ".live-game-start-component, .game-start-message-component, .matchup-card-component, .vs-component, .board-modal-matchup-component, .board-modal-container-container:not(:has(.game-over-modal-content, .game-over-header-component, .game-over-stat-card-rating, .daily-game-footer-game-over, .live-game-buttons-game-over, .game-over-buttons-button)) [class*='player'], .board-modal-container-container:not(:has(.game-over-modal-content, .game-over-header-component, .game-over-stat-card-rating, .daily-game-footer-game-over, .live-game-buttons-game-over, .game-over-buttons-button)) [class*='matchup'], .board-modal-container-container:not(:has(.game-over-modal-content, .game-over-header-component, .game-over-stat-card-rating, .daily-game-footer-game-over, .live-game-buttons-game-over, .game-over-buttons-button)) [class*='intro']";
  const MODAL_PLAYER_CARDS_SELECTOR = ".board-modal-container-container [class*='player-card' i], .board-modal-container-container [class*='user-card' i], .board-modal-container-container .player-row-component, .board-modal-container-container .player-component, .board-modal-container-container .user-tagline-component";

  // Modal cards cannot be reliably attributed to one player, so they are hidden only for "both".
  function zenScopeSelector(scope) {
    if (scope === "both") return `${TOP_ROW_SELECTOR}, ${BOTTOM_ROW_SELECTOR}, ${MODAL_PLAYER_CARDS_SELECTOR}`;
    if (scope === "opponent") return TOP_ROW_SELECTOR;
    if (scope === "own") return BOTTOM_ROW_SELECTOR;
    return "";
  }

  function zenAvatarScopes(scope) {
    const scopes = [];
    if (scope === "both" || scope === "opponent") scopes.push([TOP_ROW_SELECTOR, ZEN_AVATAR_URLS.opponent]);
    if (scope === "both" || scope === "own") scopes.push([BOTTOM_ROW_SELECTOR, ZEN_AVATAR_URLS.own]);
    return scopes;
  }

  function applyZenEarly() {
    if (!zen || !zen.enabled) {
      setStyle("look-zen-early", "");
      return;
    }
    const rules = [
      // Hide game-start/matchup intro cards during ZEN mode
      `${MATCHUP_CARDS_SELECTOR} { display: none !important; }`
    ];
    const nameSel = zenScopeSelector(zen.name);
    if (nameSel) {
      rules.push(`${nameSel.split(", ").map((s) => `${s} [data-test-element="user-tagline-username"]:not([data-ce-displayed-name]), ${s} .cc-user-username-component:not([data-ce-displayed-name]), ${s} .user-username-component:not([data-ce-displayed-name])`).join(", ")} { visibility: hidden !important; }`);
    }
    const ratingSel = zenScopeSelector(zen.rating);
    if (ratingSel) {
      rules.push(`${ratingSel.split(", ").map((s) => `${s} .cc-user-rating-white:not([data-ce-rating-mask]), ${s} [class*="cc-user-rating-"]:not([data-ce-rating-mask]), ${s} [data-test-element="user-tagline-rating"]:not([data-ce-rating-mask]), ${s} .rating-score-rating:not([data-ce-rating-mask]), ${s} .user-tagline-rating:not([data-ce-rating-mask])`).join(", ")} { visibility: hidden !important; }`);
    }
    for (const [avatarScope, avatarUrl] of zenAvatarScopes(zen.avatar)) {
      const selectors = avatarScope.split(", ");
      rules.push(`${selectors.map((s) => `${s} .cc-avatar-component:not(img), ${s} .player-row-avatar:not(img), ${s} .user-avatar-component:not(img)`).join(", ")} { background: url("${avatarUrl}") center / cover no-repeat !important; }`);
      rules.push(`${selectors.map((s) => `${s} .cc-avatar-component img, ${s} .player-row-avatar img, ${s} .user-avatar-component img, ${s} img.cc-avatar-component, ${s} img.player-row-avatar, ${s} img.user-avatar-component, ${s} .cc-avatar-img, ${s} img.user-avatar-image`).join(", ")} { content: url("${avatarUrl}") !important; }`);
    }
    const flagSel = zenScopeSelector(zen.flag);
    if (flagSel) {
      rules.push(`${flagSel.split(", ").map((s) => `${s} .cc-country-flag-component, ${s} .country-flags-component`).join(", ")} { display: none !important; }`);
    }
    const titleSel = zenScopeSelector(zen.title);
    if (titleSel) {
      rules.push(`${titleSel.split(", ").map((s) => `${s} .cc-user-title-component, ${s} [data-test-element="user-tagline-title"], ${s} .user-chess-title-component`).join(", ")} { display: none !important; }`);
    }
    const flairSel = zenScopeSelector(zen.flair);
    if (flairSel) {
      rules.push(`${flairSel.split(", ").map((s) => `${s} [class*="flair" i], ${s} [data-test-element*="flair" i]`).join(", ")} { display: none !important; }`);
    }
    const capturedSel = zenScopeSelector(zen.captured);
    if (capturedSel) {
      rules.push(`${capturedSel.split(", ").map((s) => `${s} .captured-pieces`).join(", ")} { visibility: hidden !important; }`);
    }
    if (zen.clock) {
      rules.push(`.clock-component { visibility: hidden !important; }`);
    }
    setStyle("look-zen-early", rules.join("\n"));
  }

  function loadCss(path) {
    if (!cssCache.has(path)) {
      cssCache.set(path, fetch(chrome.runtime.getURL(path))
        .then((response) => {
          if (!response.ok) throw new Error(`HTTP ${response.status}`);
          return response.text();
        })
        .catch((error) => {
          cssCache.delete(path);
          throw error;
        }));
    }
    return cssCache.get(path);
  }

  function setStyle(id, css) {
    const key = `ce-x-${id}`;
    let element = document.getElementById(key);
    if (!css) {
      element?.remove();
      return;
    }
    if (!element) {
      element = document.createElement("style");
      element.id = key;
      (document.head || document.documentElement).append(element);
    }
    if (element.textContent !== css) element.textContent = css;
  }

  setStyle("look-connection", CONNECTION_CSS);

  // Shows the stylesheet at "path" under the style ID, or removes it when path is empty.
  function applyCss(id, path) {
    if (wanted.get(id) === path) return;
    wanted.set(id, path);
    if (!path) {
      setStyle(id, "");
      return;
    }
    loadCss(path)
      .then((css) => { if (wanted.get(id) === path) setStyle(id, css); })
      .catch((error) => console.warn("ChessEnhancer: Could not load stylesheet.", path, error));
  }

  function isAnalysisOrReviewPage() {
    if (/^\/(?:analysis|a|drills|practice)(?:\/|$)/i.test(location.pathname)) return true;
    const params = new URLSearchParams(location.search);
    const tab = params.get("tab") || "";
    if (/^(?:analysis|review)$/i.test(tab)) return true;
    return /^\/(?:game|live)(?:\/|$)/i.test(location.pathname) && /\/(?:analysis|review)(?:\/|$)/i.test(location.pathname);
  }

  function apply() {
    applyZenEarly();
    for (const [key, file] of Object.entries(COORDINATE_CSS)) {
      applyCss(`coords-${key}`, extras[key] ? `assets/graphs/${file}.css` : "");
    }
    const disableCustomMarkings = isAnalysisOrReviewPage();
    const arrowColor = !disableCustomMarkings && HEX_COLOR.test(look.arrowColor || "") ? look.arrowColor : "";
    const highlightColor = !disableCustomMarkings && HEX_COLOR.test(look.highlightColor || "") ? look.highlightColor : "";
    const rawArrowStyle = typeof look.arrowStyle === "string" ? look.arrowStyle : look.markingStyle;
    const rawSquareStyle = typeof look.squareStyle === "string" ? look.squareStyle : look.markingStyle;
    const arrowStyle = !disableCustomMarkings && rawArrowStyle === "lichess" ? "lichess" : "";
    const squareStyle = !disableCustomMarkings && rawSquareStyle === "lichess" ? "lichess" : "";
    const moveHighlightStyle = look.moveHighlightStyle === "lichess" ? "lichess" : "";
    const soundPack = typeof look.soundPack === "string" ? look.soundPack : "";
    const snapMode = look.snapMode === "legal" ? "legal" : "lichess";
    const liveArrows = Boolean(extras.liveArrows);
    const snapArrows = Boolean(extras.snapArrows);
    const arrowNumbers = Boolean(extras.arrowNumbers);
    const extUrl = chrome.runtime.getURL("");
    const root = document.documentElement;
    root.dataset.ceExtUrl = extUrl;
    if (arrowColor) root.dataset.ceArrowColor = arrowColor;
    else delete root.dataset.ceArrowColor;
    if (highlightColor) root.dataset.ceHighlightColor = highlightColor;
    else delete root.dataset.ceHighlightColor;
    if (arrowStyle) root.dataset.ceArrowStyle = arrowStyle;
    else delete root.dataset.ceArrowStyle;
    if (squareStyle) root.dataset.ceSquareStyle = squareStyle;
    else delete root.dataset.ceSquareStyle;
    delete root.dataset.ceMarkingStyle;
    if (moveHighlightStyle) root.dataset.ceMoveHighlightStyle = moveHighlightStyle;
    else delete root.dataset.ceMoveHighlightStyle;
    if (soundPack) root.dataset.ceSoundPack = soundPack;
    else delete root.dataset.ceSoundPack;
    root.dataset.ceSnapMode = snapMode;
    if (liveArrows) root.dataset.ceLiveArrows = "1";
    else delete root.dataset.ceLiveArrows;
    if (snapArrows) root.dataset.ceSnapArrows = "1";
    else delete root.dataset.ceSnapArrows;
    if (arrowNumbers) root.dataset.ceArrowNumbers = "1";
    else delete root.dataset.ceArrowNumbers;
    window.postMessage({
      source: "CHESS_ENHANCER_ISOLATED",
      action: "MARKING_COLORS",
      arrowColor,
      highlightColor,
      arrowStyle,
      squareStyle,
      moveHighlightStyle,
      soundPack,
      snapMode,
      liveArrows,
      snapArrows,
      arrowNumbers,
      extUrl
    }, location.origin);
    const markingsRules = [
      `svg.ce-lichess-markings, svg.ce-live-marking { position: absolute !important; inset: 0 !important; width: 100% !important; height: 100% !important; pointer-events: none !important; z-index: 24 !important; overflow: visible !important; transform: translateZ(0); }`,
      `svg.ce-arrow-numbers { position: absolute !important; inset: 0 !important; width: 100% !important; height: 100% !important; pointer-events: none !important; z-index: 25 !important; overflow: visible !important; transform: translateZ(0); }`,
      `svg.ce-arrow-numbers .ce-arrow-number-bg { fill: rgba(20, 20, 22, 0.88); stroke: rgba(255, 255, 255, 0.92); stroke-width: 0.55; }`,
      `svg.ce-arrow-numbers .ce-arrow-number-text { fill: #ffffff; font: 800 3.2px/1 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; text-anchor: middle; dominant-baseline: central; user-select: none; }`,
      `html[data-ce-arrow-style="lichess"] wc-chess-board svg.arrows, html[data-ce-arrow-style="lichess"] .board svg.arrows, html[data-ce-arrow-style="lichess"] wc-chess-board svg.arrows *, html[data-ce-arrow-style="lichess"] .board svg.arrows *, html[data-ce-arrow-style="lichess"] wc-chess-board .arrow, html[data-ce-arrow-style="lichess"] .board .arrow { opacity: 0 !important; visibility: hidden !important; pointer-events: none !important; }`,
      `html[data-ce-square-style="lichess"] wc-chess-board .highlight[data-test-element="highlight"][data-type="analysis"], html[data-ce-square-style="lichess"] .board .highlight[data-test-element="highlight"][data-type="analysis"], html[data-ce-square-style="lichess"] wc-chess-board .highlight[data-type="analysis"], html[data-ce-square-style="lichess"] .board .highlight[data-type="analysis"], html[data-ce-square-style="lichess"] wc-chess-board .highlight[style*="235, 97, 80"], html[data-ce-square-style="lichess"] .board .highlight[style*="235, 97, 80"], html[data-ce-square-style="lichess"] wc-chess-board .highlight[style*="#eb6150" i], html[data-ce-square-style="lichess"] .board .highlight[style*="#eb6150" i], html[data-ce-square-style="lichess"] wc-chess-board .highlight[style*="rgba(0, 0, 0, 0)"], html[data-ce-square-style="lichess"] .board .highlight[style*="rgba(0, 0, 0, 0)"] { opacity: 0 !important; visibility: hidden !important; background: transparent !important; background-color: transparent !important; display: none !important; pointer-events: none !important; }`,
      `html[data-ce-move-highlight-style="lichess"] wc-chess-board .highlight[data-type="move"], html[data-ce-move-highlight-style="lichess"] .board .highlight[data-type="move"] { background-color: #9bc700 !important; opacity: 0.41 !important; --background-color: #9bc700 !important; --opacity: 0.41 !important; }`,
      `html[data-ce-move-highlight-style="lichess"] wc-chess-board .highlight[data-type="SelectionHiglight"], html[data-ce-move-highlight-style="lichess"] .board .highlight[data-type="SelectionHiglight"] { background-color: #14551e !important; opacity: 0.5 !important; --background-color: #14551e !important; --opacity: 0.5 !important; }`,
      `html[data-ce-move-highlight-style="lichess"] wc-chess-board .highlight[data-type="premove"], html[data-ce-move-highlight-style="lichess"] .board .highlight[data-type="premove"] { background-color: #141e55 !important; opacity: 0.5 !important; --background-color: #141e55 !important; --opacity: 0.5 !important; }`
    ];
    if (arrowStyle !== "lichess" && arrowColor) {
      markingsRules.push(`${DEFAULT_ARROW_SELECTOR} { fill: ${arrowColor} !important; opacity: 0.8 !important; }`);
    }
    if (squareStyle !== "lichess" && highlightColor) {
      markingsRules.push(`${DEFAULT_HIGHLIGHT_SELECTOR} { background-color: ${highlightColor} !important; opacity: 0.8 !important; --background-color: ${highlightColor} !important; }`);
    }
    setStyle("look-markings", markingsRules.join("\n"));
  }

  // Chess.com injects its own theme styles after load; keep ours last so they win on equal specificity.
  function moveStylesLast() {
    reorderQueued = false;
    const head = document.head;
    if (!head) return;
    const own = [...document.querySelectorAll(OWN_STYLE_SELECTOR)];
    if (!own.length) return;
    const tail = [...head.children].slice(-own.length);
    if (own.every((element) => tail.includes(element))) return;
    head.append(...own);
  }

  function queueReorder() {
    if (reorderQueued) return;
    reorderQueued = true;
    requestAnimationFrame(moveStylesLast);
  }

  const observer = new MutationObserver(() => {
    if (document.head && !headObserved) {
      headObserved = true;
      observer.observe(document.head, { childList: true });
    }
    queueReorder();
  });
  let headObserved = false;
  observer.observe(document.documentElement, { childList: true });
  if (document.head) {
    headObserved = true;
    observer.observe(document.head, { childList: true });
  }
  let lastUrl = location.href;
  const checkUrlChange = () => {
    if (location.href !== lastUrl) {
      lastUrl = location.href;
      apply();
    }
  };
  window.addEventListener("popstate", checkUrlChange);
  window.addEventListener("hashchange", checkUrlChange);
  setInterval(checkUrlChange, 750);

  const asObject = (value) => (value && typeof value === "object" ? value : {});

  function removeRetiredLookSettings(value) {
    const settings = { ...asObject(value) };
    let changed = false;
    if (Object.prototype.hasOwnProperty.call(settings, "markingStyle")) {
      const legacy = settings.markingStyle === "lichess" ? "lichess" : "";
      if (typeof settings.arrowStyle !== "string") settings.arrowStyle = legacy;
      if (typeof settings.squareStyle !== "string") settings.squareStyle = legacy;
      delete settings.markingStyle;
      changed = true;
    }
    for (const key of RETIRED_LOOK_FIELDS) {
      if (!Object.prototype.hasOwnProperty.call(settings, key)) continue;
      delete settings[key];
      changed = true;
    }
    return { settings, changed };
  }

  // Re-reads "look" right before writing so concurrent changes are not overwritten.
  // The migration is idempotent: the migrated value has no retired fields, so its onChanged event does not write again.
  let lookMigration = Promise.resolve();
  function migrateStoredLook() {
    lookMigration = lookMigration.then(async () => {
      const saved = await chrome.storage.local.get("look");
      const migrated = removeRetiredLookSettings(saved.look);
      if (migrated.changed) await chrome.storage.local.set({ look: migrated.settings });
    }).catch((error) => console.warn("ChessEnhancer: Could not migrate look settings.", error));
    return lookMigration;
  }

  chrome.storage.local.get(["look", "extras", "zen"]).then((saved) => {
    const migrated = removeRetiredLookSettings(saved.look);
    look = migrated.settings;
    extras = asObject(saved.extras);
    zen = asObject(saved.zen);
    apply();
    if (migrated.changed) migrateStoredLook();
  }).catch((error) => console.warn("ChessEnhancer: Could not load look settings.", error));

  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== "local") return;
    if (changes.extras) extras = asObject(changes.extras.newValue);
    if (changes.look) {
      const migrated = removeRetiredLookSettings(changes.look.newValue);
      look = migrated.settings;
      if (migrated.changed) migrateStoredLook();
    }
    if (changes.zen) zen = asObject(changes.zen.newValue);
    if (changes.look || changes.extras || changes.zen) apply();
  });
})();
