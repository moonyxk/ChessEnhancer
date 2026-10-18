// Zusatzfunktionen für Partien und Seite (Lifetime Score, Pfeile, Zeitwarnung, Lichess-Review, Session-Modus u. a.).
// Alle Schalter stehen in chrome.storage.local unter "extras" und werden im Menü (Bereiche Partie, Komfort, ZEN, Limit) gesetzt.
(() => {
  "use strict";
  if (window.__chessEnhancerExtrasLoaded) return;
  window.__chessEnhancerExtrasLoaded = true;

  const FROM_MAIN = "CHESS_ENHANCER_MAIN";
  const TO_MAIN = "CHESS_ENHANCER_ISOLATED";
  const TOGGLE_MENU_EVENT = "chess-enhancer-toggle-menu";

  const EXTRAS_DEFAULTS = {
    lifetimeScore: false,
    arrows: false,
    timeWarning: false,
    timeWarningFullGame: false,
    timeWarningBeep: false,
    lichessReview: false,
    hideClutter: false,
    friendsScore: false,
    quickButtons: false,
    sessionMode: false
  };
  const SESSION_DEFAULT = { goal: 3, unit: "games" };
  const SESSION_UNITS = ["games", "minutes", "losses"];
  const SESSION_PRESETS = [
    ["1 Niederlage", 1, "losses"],
    ["3 Partien", 3, "games"],
    ["10 Minuten", 10, "minutes"]
  ];

  const USERNAME_SELECTOR = '[data-test-element="user-tagline-username"], .cc-user-username-component';
  const BOARD_SELECTOR = "#board-single";
  // Je nach Seite heißt das Brett anders (z. B. #board-play-computer, #board-analysis-board).
  const boardElement = () => document.querySelector(BOARD_SELECTOR) || document.querySelector("wc-chess-board");
  const CLOCK_SELECTOR = ".clock-component";
  const REVIEW_BUTTON_SELECTOR = [
    '[data-cy="sidebar-game-review-button"]',
    '[data-cy="game-over-modal-game-review-button"]',
    '.game-review-buttons-component > a[href*="/analysis/game/"][href*="tab=review"]',
    '.game-over-modal-shell-buttons > a[href*="/analysis/game/"][href*="tab=review"]'
  ].join(", ");
  const NEW_GAME_TAB_SELECTOR = '[data-tab="newGame"]';
  const START_GAME_BUTTON_SELECTOR = ".new-game-primary > button";
  const NEXT_GAME_BUTTON_SELECTOR = ".new-game-buttons-buttons button";
  const FRIENDS_HEADER_SELECTOR = "a.top-friends-header, a.top-user-header";
  const FRIENDS_HEADER_NAME_SELECTOR = ".top-friends-header-name, .top-user-header-title";
  const FRIENDS_LIST_SELECTOR = ".top-friends-details, .top-user-details";
  const FRIENDS_ITEM_SELECTOR = ".top-friends-item, .top-user-item";
  const FRIENDS_SCORE_SELECTOR = ".top-friends-score, .top-user-score";
  const FRIENDS_RANK_SELECTOR = ".top-friends-rank, .top-user-rank";
  const FRIENDS_STATS_KEYS = { Blitz: "lightning", "Daily Chess": "chess", Bullet: "bullet", Rapid: "rapid", Puzzles: "tactics" };

  let settings = { ...EXTRAS_DEFAULTS };
  let sessionConfig = { ...SESSION_DEFAULT };

  /* ---------- Hilfsfunktionen ---------- */

  const isGamePath = () => /^\/(game|play)(\/|$)/.test(location.pathname);
  const isFriendsPath = () => location.pathname === "/friends" || /^\/member\/[^/]+\/friends/.test(location.pathname);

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
      document.head.append(element);
    }
    if (element.textContent !== css) element.textContent = css;
  }

  let toastTimer;
  function toast(message) {
    let element = document.getElementById("ce-x-toast");
    if (!element) {
      element = document.createElement("div");
      element.id = "ce-x-toast";
      document.body.append(element);
    }
    element.textContent = message;
    element.dataset.show = "true";
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { element.dataset.show = "false"; }, 3500);
  }

  async function fetchJson(url, options) {
    const response = await fetch(url, { credentials: "include", ...options });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return response.json();
  }

  let context = null;
  function readContext() {
    if (context) return context;
    for (const script of document.querySelectorAll("script:not([src])")) {
      const match = script.textContent.match(/context\s*=\s*(\{[\s\S]*?\});/);
      if (!match) continue;
      try {
        const parsed = JSON.parse(match[1]);
        if (parsed?.user?.username) {
          context = { username: parsed.user.username, userId: parsed.user.id, csrf: parsed.csrf?.token ?? "" };
          return context;
        }
      } catch (error) {
        // Kein gültiges Kontext-Objekt, nächstes Skript prüfen
      }
    }
    return null;
  }

  // Originalname aus dem Seitentext; content.js merkt ihn sich, bevor er ersetzt wird
  function playerName(side) {
    const element = document.querySelector(`#board-layout-player-${side} ${USERNAME_SELECTOR}`);
    return element ? (element.dataset.ceOriginalName || element.textContent || "").trim() : "";
  }

  function bottomRating() {
    const element = document.querySelector(
      '#board-layout-player-bottom [data-test-element="user-tagline-rating"], #board-layout-player-bottom [class*="cc-user-rating-"]'
    );
    const match = element?.textContent.match(/\d{3,4}/);
    return match ? Number(match[0]) : null;
  }

  function clockSeconds(side) {
    const text = document.querySelector(`#board-layout-player-${side} ${CLOCK_SELECTOR}`)?.textContent?.trim();
    if (!text) return null;
    const parts = text.split(":").map(Number);
    if (parts.length < 2 || parts.some(Number.isNaN)) return null;
    return parts.length === 3 ? parts[0] * 3600 + parts[1] * 60 + parts[2] : parts[0] * 60 + parts[1];
  }

  /* ---------- Brücke zur Seitenwelt (main.js) ---------- */

  const NO_GAME = { hasGame: false, isGameOver: false, result: "*", moveCount: 0, white: "", black: "" };
  let gameState = NO_GAME;
  const pendingPgn = new Map();
  let pgnCounter = 0;

  const postToMain = (message) => window.postMessage({ source: TO_MAIN, ...message }, location.origin);
  const GAME_RESULTS = new Set(["1-0", "0-1", "1/2-1/2", "*"]);

  function myColor(state) {
    // Kontext-Skript (eingeloggte Nutzer) hat Vorrang; sonst gilt: unten sitzt immer man selbst.
    // So funktionieren die Zeitfunktionen auch, wenn das Kontext-Skript keinen Nutzer mehr liefert.
    const me = readContext()?.username.toLowerCase() || playerName("bottom").toLowerCase();
    if (!me) return null;
    if (state.white.toLowerCase() === me) return "white";
    if (state.black.toLowerCase() === me) return "black";
    return null;
  }

  function isMyLiveView(state) {
    const me = readContext()?.username.toLowerCase();
    const bottom = playerName("bottom").toLowerCase();
    if (!bottom) return false;
    // Unten sitzt immer man selbst; stimmt der Name mit dem Kontext überein, ist es meine Partie.
    // (Funktioniert auch, wenn die Partie-Header keine Namen enthalten.)
    if (me) return bottom === me;
    // Ohne Kontext-Skript: Partie gehört mir, wenn der untere Spieler in den Headern steht.
    return Boolean(myColor(state));
  }

  function myResult(state) {
    const color = myColor(state);
    if (state.result === "1/2-1/2") return "draw";
    if (!color) return null;
    if (state.result === "1-0") return color === "white" ? "win" : "lose";
    if (state.result === "0-1") return color === "black" ? "win" : "lose";
    return null;
  }

  function handleGameState(next) {
    if (!next || typeof next !== "object" || Array.isArray(next)) return;
    next = {
      hasGame: next.hasGame === true,
      isGameOver: next.isGameOver === true,
      result: GAME_RESULTS.has(next.result) ? next.result : "*",
      moveCount: Number.isSafeInteger(next.moveCount) && next.moveCount >= 0 ? next.moveCount : 0,
      white: typeof next.white === "string" ? next.white : "",
      black: typeof next.black === "string" ? next.black : ""
    };
    const previous = gameState;
    gameState = next;
    const ended = previous.hasGame && next.hasGame && !previous.isGameOver && next.isGameOver
      && previous.white === next.white && previous.black === next.black;
    if (ended && isMyLiveView(next)) onGameEnded(next);
    if (previous.isGameOver !== next.isGameOver || previous.hasGame !== next.hasGame) syncLowTimeReplacement();
    if (!previous.hasGame || previous.isGameOver !== next.isGameOver || previous.white !== next.white) onGameStarted(next);
    tick();
  }

  window.addEventListener("message", (event) => {
    if (event.source !== window || event.origin !== location.origin || event.data?.source !== FROM_MAIN) return;
    const { type } = event.data;
    if (type === "GAME_STATE") handleGameState(event.data.state ?? NO_GAME);
    else if (type === "LOW_TIME") onLowTime();
    else if (type === "PGN" && Number.isSafeInteger(event.data.id) && typeof event.data.pgn === "string") {
      pendingPgn.get(event.data.id)?.(event.data.pgn);
      pendingPgn.delete(event.data.id);
    }
  });

  function requestPgn() {
    return new Promise((resolve) => {
      const id = ++pgnCounter;
      pendingPgn.set(id, resolve);
      postToMain({ action: "PGN_REQUEST", id });
      setTimeout(() => {
        if (pendingPgn.delete(id)) resolve("");
      }, 3000);
    });
  }

  function onGameEnded(state) {
    const counted = state.moveCount > 0 && state.result !== "*";
    if (counted) lifetimeAddResult(myResult(state));
    sessionGameEnded(counted ? myResult(state) : null);
  }

  function onGameStarted(state) {
    if (state.hasGame && !state.isGameOver && isMyLiveView(state)) sessionGameStarted();
  }

  /* ---------- Lifetime Score ---------- */

  const lifetime = { opponent: "", score: null, token: 0, failedAt: 0, element: null };
  const LIFETIME_CSS = `
.ce-lifetime { display: inline-flex; flex-direction: column; align-items: center; margin: 0 1rem; padding: 2px 10px; border-radius: 3px; color: var(--color-text-bolder, #fff); line-height: 1.1; text-decoration: none; }
.ce-lifetime:hover { background: var(--color-bg-subtle, rgb(255 255 255 / 8%)); }
.ce-lifetime small { color: var(--color-text-subtle, #a7a6a2); font-size: 1.1rem; }
.ce-lifetime b { font-size: 1.4rem; font-weight: 600; }
.ce-lifetime .ce-win { color: var(--color-text-win, #81b64c); }
.ce-lifetime .ce-lose { color: var(--color-text-loss, #fa412d); }
.ce-lifetime .ce-sep { color: var(--color-text-subtle, #a7a6a2); }`;

  function removeLifetime() {
    lifetime.element?.remove();
    lifetime.element = null;
  }

  function renderLifetime() {
    const context = readContext();
    const { score } = lifetime;
    if (!context || !score) return;
    if (!lifetime.element || !lifetime.element.isConnected) {
      const anchor = document.querySelector("#board-layout-player-top .player-tagline") || document.querySelector("#board-layout-player-top");
      if (!anchor) return;
      const link = document.createElement("a");
      link.className = "ce-lifetime";
      link.target = "_blank";
      link.rel = "noopener";
      anchor.after(link);
      lifetime.element = link;
    }
    const link = lifetime.element;
    const href = `/games/archive/${encodeURIComponent(context.username)}?opponent=${encodeURIComponent(lifetime.opponent)}`;
    const key = `${score.win}/${score.draw}/${score.lose}|${href}`;
    if (link.dataset.key === key) return;
    link.dataset.key = key;
    link.href = href;
    link.title = "Gesamtbilanz gegen diesen Gegner (Siege / Remis / Niederlagen) – Klick öffnet das Archiv";
    link.replaceChildren();
    const caption = document.createElement("small");
    caption.textContent = "Dein Score";
    const values = document.createElement("b");
    [["ce-win", score.win], ["ce-sep", "/"], ["ce-draw", score.draw], ["ce-sep", "/"], ["ce-lose", score.lose]].forEach(([className, value]) => {
      const span = document.createElement("span");
      span.className = className;
      span.textContent = String(value);
      values.append(span);
    });
    link.append(caption, values);
  }

  async function lifetimeTick() {
    if (!settings.lifetimeScore || !isGamePath()) {
      removeLifetime();
      lifetime.opponent = "";
      return;
    }
    const context = readContext();
    const me = playerName("bottom");
    const opponent = playerName("top");
    if (!context || !me || me.toLowerCase() !== context.username.toLowerCase() || !opponent || opponent === "Opponent" || opponent.toLowerCase() === me.toLowerCase()) {
      removeLifetime();
      lifetime.opponent = "";
      lifetime.score = null;
      return;
    }
    if (opponent !== lifetime.opponent) {
      if (Date.now() - lifetime.failedAt < 30000) return;
      lifetime.opponent = opponent;
      lifetime.score = null;
      removeLifetime();
      const token = ++lifetime.token;
      try {
        const info = await fetchJson(`/callback/user/popup/${encodeURIComponent(opponent)}`);
        const score = await fetchJson(`/callback/user/lifetime-score/${context.userId}/${info.userId}`, {
          method: "POST",
          body: JSON.stringify({ _token: context.csrf })
        });
        if (token !== lifetime.token) return;
        lifetime.score = { win: score.win ?? 0, draw: score.draw ?? 0, lose: score.lose ?? 0 };
      } catch (error) {
        lifetime.failedAt = Date.now();
        lifetime.opponent = "";
        return;
      }
    }
    renderLifetime();
  }

  function lifetimeAddResult(result) {
    if (!settings.lifetimeScore || !lifetime.score || !result) return;
    lifetime.score = { ...lifetime.score, [result]: lifetime.score[result] + 1 };
    renderLifetime();
  }

  /* ---------- Pfeile ---------- */

  const ARROW_COLORS = ["#a2d060", "#40c9c6", "#d46aff", "#f5a623", "#7c3aed"];
  // Farben: .arrows/.arrow liegt je nach Brett-Variante im Dokument oder im Shadow-Root von
  // wc-chess-board; Styles aus dem Dokument wirken nicht in Shadow-Roots (und umgekehrt).
  // Daher: Farben sowohl ins Dokument (hier) als auch per syncArrowShadowStyles in Shadow-Roots.
  const ARROWS_COLORS_CSS = ARROW_COLORS
    .map((color, index) => `.arrows .arrow:nth-child(10n + ${index * 2 + 1}), .arrows .arrow:nth-child(10n + ${index * 2 + 2}) { fill: ${color} !important; stroke: ${color} !important; }`)
    .join("\n");
  const ARROWS_CSS = `
${ARROWS_COLORS_CSS}
.ce-arrow-label { position: absolute; z-index: 2; transform: translate(-50%, -50%); padding: 1px 5px; border-radius: 9999px; color: #0e283d; background: #fff; font-size: 1.3rem; font-weight: 700; line-height: 1.2; pointer-events: none; }`;
  let arrowsContainer = null;
  let arrowsObserver = null;
  let arrowsBoard = null;
  let arrowsAnchor = null;
  let arrowAnchorPosition = null;

  // .arrows sitzt im Shadow-Root des Bretts; ohne Shadow-DOM (Fallback) im Dokument.
  function findArrowsContainer(board) {
    return board?.shadowRoot?.querySelector(".arrows")
      || document.querySelector("wc-chess-board")?.shadowRoot?.querySelector(".arrows")
      || document.querySelector(".arrows");
  }

  function syncArrowShadowStyles() {
    const wanted = settings.arrows && isGamePath();
    for (const board of document.querySelectorAll("wc-chess-board")) {
      const root = board.shadowRoot;
      if (!root) continue;
      let style = root.getElementById("ce-x-arrows-shadow");
      if (!wanted) {
        style?.remove();
        continue;
      }
      if (!style) {
        style = document.createElement("style");
        style.id = "ce-x-arrows-shadow";
        root.append(style);
      }
      if (style.textContent !== ARROWS_COLORS_CSS) style.textContent = ARROWS_COLORS_CSS;
    }
  }

  function clearArrowLabels() {
    document.querySelectorAll(".ce-arrow-label").forEach((label) => label.remove());
  }

  function restoreArrowAnchorPosition() {
    if (!arrowAnchorPosition) return;
    const { element, value, priority } = arrowAnchorPosition;
    if (element.style.position === "relative") {
      if (value) element.style.setProperty("position", value, priority);
      else element.style.removeProperty("position");
    }
    arrowAnchorPosition = null;
  }

  function labelArrows() {
    clearArrowLabels();
    restoreArrowAnchorPosition();
    arrowsAnchor = null;
    const board = boardElement();
    if (!board || !arrowsContainer) return;
    // Kinder von wc-chess-board ohne <slot> würden nicht gerendert:
    // Bei Shadow-DOM werden die Labels im Licht-DOM daneben (im Elternelement) positioniert.
    const anchor = board.shadowRoot ? board.parentElement : board;
    if (!anchor) return;
    if (getComputedStyle(anchor).position === "static") {
      arrowAnchorPosition = {
        element: anchor,
        value: anchor.style.getPropertyValue("position"),
        priority: anchor.style.getPropertyPriority("position")
      };
      anchor.style.setProperty("position", "relative", arrowAnchorPosition.priority);
    }
    arrowsAnchor = anchor;
    const anchorRect = anchor.getBoundingClientRect();
    [...arrowsContainer.children].forEach((arrow, index) => {
      const rect = arrow.getBoundingClientRect();
      if (!rect.width && !rect.height) return;
      const label = document.createElement("div");
      label.className = "ce-arrow-label";
      label.textContent = String(index + 1);
      label.style.left = `${rect.left - anchorRect.left + rect.width / 2}px`;
      label.style.top = `${rect.top - anchorRect.top + rect.height / 2}px`;
      anchor.append(label);
    });
  }

  function arrowsTick() {
    syncArrowShadowStyles();
    const active = settings.arrows && isGamePath();
    const board = active ? boardElement() : null;
    const container = board ? findArrowsContainer(board) : null;
    if (container === arrowsContainer && board === arrowsBoard) {
      if (container && arrowsAnchor && !arrowsAnchor.isConnected) labelArrows();
      return;
    }
    arrowsObserver?.disconnect();
    clearArrowLabels();
    restoreArrowAnchorPosition();
    arrowsAnchor = null;
    arrowsContainer = container;
    arrowsBoard = board;
    if (!container) return;
    arrowsObserver ||= new MutationObserver(labelArrows);
    arrowsObserver.observe(container, { childList: true, subtree: true, attributes: true });
    labelArrows();
  }

  window.addEventListener("resize", labelArrows);

  /* ---------- Zeitwarnung ---------- */

  const TIME_WARNING_CSS = `
@keyframes ce-blink { 0%, 100% { outline-color: transparent; } 50% { outline-color: hsl(6 100% 50%); } }
.ce-tw { --ce-tw-color: transparent; border-radius: 3px; outline: 5px solid var(--ce-tw-color); transition: outline-color 0.2s; }
.ce-tw-blink { animation: ce-blink 0.25s infinite; }`;

  function clearTimeWarning() {
    const board = boardElement();
    if (!board) return;
    board.classList.remove("ce-tw", "ce-tw-blink");
    board.style.removeProperty("--ce-tw-color");
  }

  function timeWarningTick() {
    const board = boardElement();
    const live = settings.timeWarning && isGamePath() && board && gameState.hasGame && !gameState.isGameOver && isMyLiveView(gameState);
    if (!live) {
      clearTimeWarning();
      return;
    }
    const own = clockSeconds("bottom");
    const opponent = clockSeconds("top");
    if (own === null || opponent === null) return;
    const behind = own <= opponent;
    let color = "transparent";
    let blink = false;
    if (settings.timeWarningFullGame) {
      const critical = Math.max(own, opponent) / Math.max(Math.min(own, opponent), 0.1) > 1.4;
      color = behind ? `hsl(6 100% ${critical ? 50 : 70}%)` : `hsl(90 100% ${critical ? 53 : 73}%)`;
    } else if (own > 0 && own < 10) {
      const diff = Math.abs(own - opponent);
      blink = true;
      color = behind ? `hsl(6 100% ${diff <= 2 && own > 3 ? 70 : 50}%)` : `hsl(90 100% ${diff > 3 && own > 3 ? 53 : 73}%)`;
    }
    board.classList.toggle("ce-tw", color !== "transparent");
    board.classList.toggle("ce-tw-blink", blink);
    if (board.style.getPropertyValue("--ce-tw-color") !== color) board.style.setProperty("--ce-tw-color", color);
  }

  /* ---------- Lauter Low-Time-Alarm ---------- */

  let audioContext = null;
  let lowTimeSynced = null;

  function lowTimeActive() {
    return settings.timeWarningBeep && isGamePath() && gameState.hasGame && !gameState.isGameOver && isMyLiveView(gameState);
  }

  function syncLowTimeReplacement() {
    const enabled = lowTimeActive();
    if (enabled === lowTimeSynced) return;
    lowTimeSynced = enabled;
    postToMain({ action: "LOW_TIME_REPLACEMENT", enabled });
  }

  function onLowTime() {
    if (!lowTimeActive()) return;
    try {
      audioContext ||= new AudioContext();
      audioContext.resume?.();
      const start = audioContext.currentTime;
      for (let index = 0; index < 3; index += 1) {
        const at = start + index * 0.22;
        const oscillator = audioContext.createOscillator();
        const gain = audioContext.createGain();
        oscillator.type = "square";
        oscillator.frequency.value = 988;
        gain.gain.setValueAtTime(0.0001, at);
        gain.gain.exponentialRampToValueAtTime(0.6, at + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.16);
        oscillator.connect(gain).connect(audioContext.destination);
        oscillator.start(at);
        oscillator.stop(at + 0.18);
      }
    } catch (error) {
      // Audio nicht verfügbar, die Seite bleibt ohne Alarm
    }
  }

  /* ---------- Lichess-Review ---------- */

  const LICHESS_CSS = `
.ce-lichess { display: flex; width: 100%; margin-top: 8px; flex-direction: column; align-items: center; justify-content: center; gap: 0; cursor: pointer; }
.ce-lichess small { font-size: 0.8em; font-weight: 500; opacity: 0.8; }`;

  async function openInLichess(button) {
    const originalDisabled = button.disabled;
    button.disabled = true;
    try {
      const pgn = await requestPgn();
      if (!pgn) {
        toast("PGN der Partie konnte nicht gelesen werden.");
        return;
      }
      const reply = await chrome.runtime.sendMessage({ type: "IMPORT_LICHESS", pgn });
      if (!reply?.ok) toast("Import zu Lichess fehlgeschlagen.");
    } catch (error) {
      console.error("ChessEnhancer: Lichess-Review konnte nicht gestartet werden.", error);
      toast("Import zu Lichess fehlgeschlagen.");
    } finally {
      button.disabled = originalDisabled;
    }
  }

  function lichessTick() {
    if (!settings.lichessReview) {
      document.querySelectorAll("[data-ce-lichess]").forEach((element) => element.remove());
      return;
    }
    for (const target of document.querySelectorAll(REVIEW_BUTTON_SELECTOR)) {
      if (target.nextElementSibling?.dataset.ceLichess) continue;
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.ceLichess = "true";
      button.className = `${target.className} ce-lichess`;
      button.innerHTML = "<span>Game Review</span><small>Lichess</small>";
      button.addEventListener("click", () => openInLichess(button));
      target.after(button);
    }
  }

  /* ---------- Friends-Seite ---------- */

  let friendsStats = null;
  let friendsLoading = false;
  let friendsFailedAt = 0;

  function removeFriendsRows() {
    document.querySelectorAll(".ce-my-score-row").forEach((row) => {
      const list = row.parentElement;
      row.remove();
      list?.querySelectorAll(FRIENDS_ITEM_SELECTOR).forEach((item) => {
        const rank = item.querySelector(FRIENDS_RANK_SELECTOR);
        if (rank?.dataset.ceOriginalRank === undefined) return;
        rank.textContent = rank.dataset.ceOriginalRank;
        delete rank.dataset.ceOriginalRank;
      });
    });
  }

  function insertFriendsRows(ratings, username) {
    const profileAvatar = document.querySelector('img[alt="User Avatar"]') || document.querySelector("nav a[href*='/member/'] img.cc-avatar-img");
    for (const header of document.querySelectorAll(FRIENDS_HEADER_SELECTOR)) {
      const label = (header.querySelector(FRIENDS_HEADER_NAME_SELECTOR) || header).textContent.trim();
      const rating = ratings[FRIENDS_STATS_KEYS[label]];
      const list = header.nextElementSibling;
      if (!rating || !list?.matches(FRIENDS_LIST_SELECTOR) || list.querySelector(".ce-my-score-row")) continue;
      const items = [...list.querySelectorAll(FRIENDS_ITEM_SELECTOR)];
      if (!items.length) continue;
      const row = items[0].cloneNode(true);
      row.classList.add("ce-my-score-row");
      row.setAttribute("href", `/member/${username.toLowerCase()}`);
      const avatar = row.querySelector(".cc-avatar-img");
      if (avatar && profileAvatar) {
        avatar.src = profileAvatar.src;
        avatar.srcset = profileAvatar.srcset || "";
        avatar.alt = `Avatar of ${username}`;
      }
      const name = row.querySelector('[data-test-element="user-tagline-username"]');
      if (name) {
        name.textContent = username;
        name.removeAttribute("data-ce-original-name");
        name.removeAttribute("data-ce-displayed-name");
        if (name.href) name.href = `/member/${username.toLowerCase()}`;
      }
      const score = row.querySelector(FRIENDS_SCORE_SELECTOR);
      if (score) score.textContent = String(rating);
      const before = items.find((item) => rating >= parseInt(item.querySelector(FRIENDS_SCORE_SELECTOR)?.textContent, 10));
      if (before) list.insertBefore(row, before);
      else list.append(row);
      list.querySelectorAll(FRIENDS_ITEM_SELECTOR).forEach((item, index) => {
        const rank = item.querySelector(FRIENDS_RANK_SELECTOR);
        if (rank) {
          if (!item.classList.contains("ce-my-score-row") && rank.dataset.ceOriginalRank === undefined) {
            rank.dataset.ceOriginalRank = rank.textContent;
          }
          rank.textContent = `#${index + 1}`;
        }
      });
    }
  }

  async function friendsTick() {
    if (!settings.friendsScore || !isFriendsPath()) {
      removeFriendsRows();
      return;
    }
    const context = readContext();
    if (!context || !document.querySelector(FRIENDS_ITEM_SELECTOR)) return;
    if (!friendsStats) {
      // Nach einem Fehler 30 s warten, sonst würde der Tick alle 500 ms erneut anfragen.
      if (friendsLoading || Date.now() - friendsFailedAt < 30000) return;
      friendsLoading = true;
      try {
        const data = await fetchJson(`/callback/member/stats/${encodeURIComponent(context.username.toLowerCase())}`);
        friendsStats = {};
        for (const entry of data.stats || []) if (entry.stats?.rating) friendsStats[entry.key] = entry.stats.rating;
        friendsFailedAt = 0;
      } catch (error) {
        friendsStats = null;
        friendsFailedAt = Date.now();
        return;
      } finally {
        friendsLoading = false;
      }
    }
    insertFriendsRows(friendsStats, context.username);
  }

  /* ---------- Quick-Buttons und Picture-in-Picture ---------- */

  const QUICK_CSS = `
#ce-x-quick { position: fixed; top: 0; right: 0; z-index: 10000; display: flex; flex-direction: column; gap: 10px; margin: 1.2rem; }
#ce-x-quick button { display: flex; width: 44px; height: 44px; align-items: center; justify-content: center; border: 0; border-radius: 50%; color: #fff; background: hsl(0 0% 100% / 20%); font-size: 20px; opacity: 0.15; cursor: pointer; transition: opacity 0.2s; }
#ce-x-quick button[hidden] { display: none; }
#ce-x-quick button:hover, #ce-x-quick button:focus-visible { opacity: 1; outline: 2px solid #a2d060; outline-offset: 2px; }`;
  const PIP_CSS = `
body { overflow-x: clip !important; padding-bottom: 0 !important; }
.board-layout-nav, #board-layout-ad, .game-over-ad-container-component { display: none !important; }`;
  let pipWindow = null;

  async function togglePip() {
    if (pipWindow && !pipWindow.closed) {
      pipWindow.close();
      return;
    }
    const api = window.documentPictureInPicture;
    if (!api?.requestWindow) {
      toast("Picture-in-Picture wird von diesem Browser nicht unterstützt.");
      return;
    }
    try {
      pipWindow = await api.requestWindow({ width: 650, height: 940 });
    } catch (error) {
      toast("Picture-in-Picture konnte nicht gestartet werden.");
      return;
    }
    chrome.runtime.sendMessage({ type: "PIP_STATE", open: true }).catch(() => {});
    const style = pipWindow.document.createElement("style");
    style.textContent = "html, body { margin: 0; height: 100%; overflow: hidden; background: #262421; } iframe { width: 100%; height: 100%; border: 0; }";
    pipWindow.document.head.append(style);
    const frame = pipWindow.document.createElement("iframe");
    frame.allow = "autoplay; clipboard-read; clipboard-write";
    frame.src = location.href;
    frame.addEventListener("load", () => {
      const pipStyle = document.createElement("style");
      pipStyle.textContent = PIP_CSS;
      frame.contentDocument?.head.append(pipStyle);
    });
    pipWindow.document.body.append(frame);
    pipWindow.addEventListener("pagehide", () => {
      pipWindow = null;
      chrome.runtime.sendMessage({ type: "PIP_STATE", open: false }).catch(() => {});
      // Die Partie lief doppelt (Fenster und Iframe); ein Neuladen synchronisiert die Seite wieder
      location.reload();
    });
  }

  function quickButton(id, label, text, handler) {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.quick = id;
    button.title = label;
    button.setAttribute("aria-label", label);
    button.textContent = text;
    button.addEventListener("click", handler);
    return button;
  }

  function quickTick() {
    let container = document.getElementById("ce-x-quick");
    if (!settings.quickButtons) {
      container?.remove();
      return;
    }
    if (container && !container.querySelector('[data-quick="pip"]')) {
      container.remove();
      container = null;
    }
    if (!container) {
      container = document.createElement("div");
      container.id = "ce-x-quick";
      container.append(
        quickButton("menu", "ChessEnhancer-Menü öffnen", "♞", () => document.dispatchEvent(new CustomEvent(TOGGLE_MENU_EVENT))),
        quickButton("session", "Session-Modus starten", "⚡", startSessionFromButton),
        quickButton("pip", "Picture-in-Picture", "⧉", togglePip)
      );
      document.body.append(container);
    }
    const pip = container.querySelector('[data-quick="pip"]');
    pip.hidden = !isGamePath() || !window.documentPictureInPicture;
  }

  /* ---------- Session-Modus ---------- */

  const SESSION_CSS = `
#ce-x-session, #ce-x-session-result { color: #fff; font: 14px/1.4 system-ui, sans-serif; }
#ce-x-session { position: fixed; right: 24px; bottom: 24px; z-index: 9999; width: 280px; overflow: hidden; border-radius: 10px; background: #262421; box-shadow: 0 8px 28px rgb(0 0 0 / 50%); }
#ce-x-session h2, #ce-x-session-result h2 { margin: 0; padding: 12px 16px; background: rgb(0 0 0 / 25%); font-size: 16px; }
#ce-x-session .ce-body, #ce-x-session-result .ce-body { display: grid; gap: 12px; padding: 14px 16px; text-align: center; }
#ce-x-session input, #ce-x-session select { padding: 6px 8px; border: 0; border-radius: 4px; font-weight: 700; }
#ce-x-session input { width: 64px; text-align: center; }
#ce-x-session .ce-row, #ce-x-session-result .ce-row { display: flex; flex-wrap: wrap; justify-content: center; align-items: center; gap: 8px; }
#ce-x-session button, #ce-x-session-result button { padding: 8px 12px; border: 0; border-radius: 6px; color: #fff; background: #4b4845; font-weight: 700; cursor: pointer; }
#ce-x-session button[data-primary], #ce-x-session-result button[data-primary] { color: #1b1b1b; background: #81b64c; }
#ce-x-session button:disabled { opacity: 0.5; cursor: default; }
#ce-x-session .ce-bar { height: 8px; border-radius: 4px; background: linear-gradient(to left, #0e283d, #a2d060); }
#ce-x-session-result { position: fixed; inset: 0; z-index: 10001; display: grid; place-items: center; background: rgb(0 0 0 / 70%); }
#ce-x-session-result .ce-card { width: min(340px, 92vw); overflow: hidden; border-radius: 10px; background: #262421; }
#ce-x-session-result .ce-stats { display: grid; grid-template-columns: auto auto; gap: 4px 16px; justify-content: center; text-align: left; font-weight: 600; opacity: 0.85; }
#ce-x-session-result .ce-big { display: flex; justify-content: center; gap: 28px; font-size: 22px; font-weight: 700; }
#ce-x-session-result .ce-big small { display: block; font-size: 12px; font-weight: 500; opacity: 0.8; }
#ce-x-session-result .ce-win { color: #81b64c; }
#ce-x-session-result .ce-lose { color: #fa412d; }`;

  const emptyStats = () => ({ win: 0, draw: 0, lose: 0, streak: 0, best: 0 });
  const session = { phase: "off", stats: emptyStats(), startedAt: 0, ratingStart: null, countdown: 0, paused: false, searchingSince: 0, hasStartedFirst: false };
  let sessionTimer = null;

  const sessionFinished = () => session.stats.win + session.stats.draw + session.stats.lose;

  // afterGame: erst nach dem Ende einer Partie prüfen, damit ein Minuten-Ziel keine laufende Partie abbricht.
  function sessionGoalReached(afterGame = false) {
    if (sessionConfig.unit === "losses") return session.stats.lose >= sessionConfig.goal;
    if (sessionConfig.unit === "minutes") return afterGame && Date.now() - session.startedAt >= sessionConfig.goal * 60000;
    return sessionFinished() >= sessionConfig.goal;
  }

  function sessionTitle() {
    if (session.phase === "setup") return "Neue Session";
    if (sessionConfig.unit === "losses") return `Niederlagen ${session.stats.lose} / ${sessionConfig.goal}`;
    if (sessionConfig.unit === "minutes") {
      const left = Math.max(0, Math.ceil((sessionConfig.goal * 60000 - (Date.now() - session.startedAt)) / 60000));
      return `Noch ${left} Minute${left === 1 ? "" : "n"}`;
    }
    return `Partie ${Math.min(sessionFinished() + (session.phase === "playing" ? 1 : 0), sessionConfig.goal)} / ${sessionConfig.goal}`;
  }

  function saveSessionConfig() {
    return chrome.storage.local.set({ sessionConfig }).catch((error) => {
      console.error("ChessEnhancer: Session-Einstellungen konnten nicht gespeichert werden.", error);
      toast("Session-Einstellungen konnten nicht gespeichert werden.");
    });
  }

  function sessionPanel() {
    let panel = document.getElementById("ce-x-session");
    if (!panel) {
      panel = document.createElement("div");
      panel.id = "ce-x-session";
      panel.addEventListener("click", onSessionClick);
      panel.addEventListener("change", onSessionChange);
      document.body.append(panel);
    }
    return panel;
  }

  function renderSession() {
    if (session.phase === "off" || session.phase === "finished" || !isGamePath()) {
      document.getElementById("ce-x-session")?.remove();
      return;
    }
    const panel = sessionPanel();
    let body = "";
    if (session.phase === "setup") {
      body = `<div class="ce-row"><span>Spiele</span><input type="number" min="1" data-field="goal" value="${sessionConfig.goal}">
        <select data-field="unit"><option value="games">Partien</option><option value="minutes">Minuten</option><option value="losses">Niederlagen</option></select></div>
        <div class="ce-row">${SESSION_PRESETS.map(([label, goal, unit]) => `<button type="button" data-preset="${goal}:${unit}">${label}</button>`).join("")}</div>
        <div class="ce-row"><button type="button" data-primary data-action="start">Start</button><button type="button" data-action="close">Schließen</button></div>`;
    } else {
      const status = session.phase === "searching" ? "Suche Partie …" : session.phase === "between" ? `Nächste Partie in ${session.countdown}` : "Partie läuft";
      body = `<div>${status}</div>
        ${session.phase === "between" ? `<div class="ce-bar" style="width:${Math.max(0, session.countdown) * 33.3}%"></div>` : ""}
        <div class="ce-row"><button type="button" data-action="pause">${session.paused ? "Fortsetzen" : "Pause"}</button><button type="button" data-action="end">Beenden</button></div>`;
    }
    const markup = `<h2>${sessionTitle()}</h2><div class="ce-body">${body}</div>`;
    if (panel.dataset.markup !== markup) {
      panel.dataset.markup = markup;
      panel.innerHTML = markup;
      const select = panel.querySelector('[data-field="unit"]');
      if (select) select.value = sessionConfig.unit;
    }
  }

  function onSessionChange(event) {
    const field = event.target.dataset.field;
    if (field === "goal") {
      const goal = Number(event.target.value);
      sessionConfig.goal = Number.isSafeInteger(goal) && goal > 0 ? goal : SESSION_DEFAULT.goal;
    } else if (field === "unit" && SESSION_UNITS.includes(event.target.value)) sessionConfig.unit = event.target.value;
    else return;
    saveSessionConfig();
  }

  async function onSessionClick(event) {
    const button = event.target.closest("button");
    if (!button) return;
    if (button.dataset.preset) {
      const [goal, unit] = button.dataset.preset.split(":");
      sessionConfig = { goal: Number(goal), unit };
      await saveSessionConfig();
      const panel = document.getElementById("ce-x-session");
      delete panel.dataset.markup;
      renderSession();
      return;
    }
    const action = button.dataset.action;
    if (action === "start") sessionStart();
    else if (action === "close") {
      try {
        await setExtra("sessionMode", false);
      } catch (error) {
        console.error("ChessEnhancer: Session-Modus konnte nicht ausgeschaltet werden.", error);
        toast("Session-Modus konnte nicht ausgeschaltet werden.");
      }
    } else if (action === "pause") {
      session.paused = !session.paused;
      renderSession();
    } else if (action === "end") {
      if (sessionFinished() > 0) sessionShowResult();
      else sessionReset("setup");
    }
  }

  function sessionReset(phase) {
    session.phase = phase;
    session.stats = emptyStats();
    session.startedAt = 0;
    session.ratingStart = null;
    session.countdown = 0;
    session.paused = false;
    session.hasStartedFirst = false;
    document.getElementById("ce-x-session-result")?.remove();
    const panel = document.getElementById("ce-x-session");
    if (panel) delete panel.dataset.markup;
    renderSession();
  }

  // Startet eine Partie per Klick. Erkennt content.js den Button nicht als Startmöglichkeit,
  // wird die Partie über dessen Schnittstelle trotzdem fürs tägliche Spiellimit gezählt.
  function clickGameStart(selector) {
    const element = document.querySelector(selector);
    if (!element) return false;
    element.click();
    const api = window.__chessEnhancerApi;
    if (api?.countGameStart && !api.isGameStartElement?.(element)) api.countGameStart();
    return true;
  }

  function sessionLaunchGame() {
    session.phase = "searching";
    session.searchingSince = Date.now();
    if (!session.hasStartedFirst) {
      document.querySelector(NEW_GAME_TAB_SELECTOR)?.click();
      setTimeout(() => {
        if (session.phase !== "searching") return;
        if (clickGameStart(START_GAME_BUTTON_SELECTOR)) session.hasStartedFirst = true;
        else sessionAbortSearch();
      }, 150);
    } else if (!clickGameStart(NEXT_GAME_BUTTON_SELECTOR)) {
      sessionAbortSearch();
    }
    renderSession();
  }

  function sessionAbortSearch() {
    toast("Es konnte keine neue Partie gestartet werden.");
    if (sessionFinished() > 0) sessionShowResult();
    else sessionReset("setup");
  }

  function sessionStart() {
    session.stats = emptyStats();
    session.startedAt = Date.now();
    session.ratingStart = null;
    session.paused = false;
    session.hasStartedFirst = false;
    saveSessionConfig();
    sessionLaunchGame();
  }

  function sessionGameStarted() {
    if (session.phase !== "searching") return;
    session.phase = "playing";
    if (session.ratingStart === null) session.ratingStart = bottomRating();
    renderSession();
  }

  function sessionGameEnded(result) {
    if (session.phase !== "playing") return;
    if (result) {
      const { stats } = session;
      stats[result] += 1;
      stats.streak = result === "win" ? stats.streak + 1 : 0;
      stats.best = Math.max(stats.best, stats.streak);
    }
    if (sessionGoalReached(true) && sessionFinished() > 0) {
      setTimeout(sessionShowResult, 1500);
      session.phase = "between";
      session.paused = true;
      renderSession();
      return;
    }
    session.phase = "between";
    session.countdown = 3;
    renderSession();
  }

  function formatDuration(ms) {
    const total = Math.floor(ms / 1000);
    const hours = Math.floor(total / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const seconds = total % 60;
    return [hours ? `${hours} h` : "", minutes ? `${minutes} min` : "", `${seconds} s`].filter(Boolean).join(" ");
  }

  function sessionShowResult() {
    if (session.phase === "off" || session.phase === "finished") return;
    session.phase = "finished";
    const { stats } = session;
    const ratingEnd = bottomRating();
    const change = Number.isFinite(session.ratingStart) && Number.isFinite(ratingEnd) ? ratingEnd - session.ratingStart : null;
    document.getElementById("ce-x-session")?.remove();
    const overlay = document.createElement("div");
    overlay.id = "ce-x-session-result";
    overlay.innerHTML = `<div class="ce-card"><h2>Session beendet</h2><div class="ce-body">
      <div class="ce-big"><div class="ce-win">${stats.win}<small>Siege</small></div><div class="ce-lose">${stats.lose}<small>Niederlagen</small></div><div>${stats.draw}<small>Remis</small></div></div>
      <div class="ce-stats"><span>Dauer:</span><span>${formatDuration(Date.now() - session.startedAt)}</span><span>Partien:</span><span>${sessionFinished()}</span>
      ${change === null ? "" : `<span>Wertung:</span><span>${change > 0 ? "+" : ""}${change}</span>`}<span>Längste Siegesserie:</span><span>${stats.best}</span></div>
      <div class="ce-row"><button type="button" data-primary data-action="again">Neue Session</button><button type="button" data-action="done">Schließen</button></div></div></div>`;
    overlay.addEventListener("click", (event) => {
      const action = event.target.closest("button")?.dataset.action;
      if (!action) return;
      overlay.remove();
      sessionReset("setup");
      if (action === "again") sessionStart();
    });
    document.body.append(overlay);
  }

  function sessionStep() {
    if (session.phase === "searching" && !session.paused && Date.now() - session.searchingSince > 30000) {
      sessionAbortSearch();
      return;
    }
    if (session.phase === "between" && !session.paused) {
      session.countdown -= 1;
      if (session.countdown <= 0) {
        sessionLaunchGame();
        return;
      }
    }
    if (session.phase === "searching" || session.phase === "playing" || session.phase === "between") renderSession();
  }

  function sessionTick() {
    if (!settings.sessionMode) {
      if (session.phase !== "off") {
        clearInterval(sessionTimer);
        sessionTimer = null;
        sessionReset("off");
      }
      return;
    }
    if (session.phase === "off") {
      session.phase = "setup";
      sessionTimer = setInterval(sessionStep, 1000);
    }
    renderSession();
  }

  async function startSessionFromButton() {
    if (!settings.sessionMode) {
      try {
        await setExtra("sessionMode", true);
      } catch (error) {
        console.error("ChessEnhancer: Session-Modus konnte nicht aktiviert werden.", error);
        toast("Session-Modus konnte nicht aktiviert werden.");
      }
    } else if (session.phase === "setup" || session.phase === "finished") sessionReset("setup");
    else toast("Es läuft bereits eine Session.");
  }

  /* ---------- Einstellungen ---------- */

  async function setExtra(key, value) {
    const saved = await chrome.storage.local.get("extras");
    await chrome.storage.local.set({ extras: { ...EXTRAS_DEFAULTS, ...saved.extras, [key]: value } });
  }

  const FEATURE_STYLES = {
    lifetimeScore: ["lifetime", LIFETIME_CSS],
    arrows: ["arrows", ARROWS_CSS],
    timeWarning: ["timewarning", TIME_WARNING_CSS],
    lichessReview: ["lichess", LICHESS_CSS],
    quickButtons: ["quickstyle", QUICK_CSS],
    sessionMode: ["sessionstyle", SESSION_CSS],
    friendsScore: ["friends", ".ce-my-score-row { border-left: 3px solid #81b64c !important; background-color: rgb(129 182 76 / 15%) !important; }"],
    hideClutter: ["clutter", `.game-over-coach-speech-component, .game-over-ad-container-component, .game-over-ad-sidecar-component, .evaluation-upgrade, [data-cy="game-over-ad-container"], #board-layout-ad { display: none !important; }`]
  };
  const TOAST_CSS = `#ce-x-toast { position: fixed; bottom: 24px; left: 50%; z-index: 10002; padding: 10px 16px; border-radius: 8px; color: #fff; background: #262421; box-shadow: 0 6px 20px rgb(0 0 0 / 40%); font: 14px system-ui, sans-serif; opacity: 0; pointer-events: none; transform: translateX(-50%); transition: opacity 0.2s; } #ce-x-toast[data-show="true"] { opacity: 1; }`;

  function applySettings() {
    setStyle("toast", TOAST_CSS);
    for (const [key, [id, css]] of Object.entries(FEATURE_STYLES)) setStyle(id, settings[key] ? css : "");
    syncLowTimeReplacement();
    tick();
  }

  let ticking = false;
  function tick() {
    if (ticking) return;
    ticking = true;
    try {
      for (const step of [arrowsTick, timeWarningTick, lichessTick, quickTick, sessionTick, syncLowTimeReplacement]) {
        try { step(); } catch (error) { console.warn("ChessEnhancer-Extras:", error); }
      }
      lifetimeTick().catch((error) => console.warn("ChessEnhancer: Lifetime-Score konnte nicht aktualisiert werden.", error));
      friendsTick().catch((error) => console.warn("ChessEnhancer: Freundeswertung konnte nicht aktualisiert werden.", error));
    } finally {
      ticking = false;
    }
  }

  function loadSettings(saved) {
    settings = { ...EXTRAS_DEFAULTS, ...saved.extras };
    const config = saved.sessionConfig;
    sessionConfig = {
      goal: Number.isSafeInteger(config?.goal) && config.goal > 0 ? config.goal : SESSION_DEFAULT.goal,
      unit: SESSION_UNITS.includes(config?.unit) ? config.unit : SESSION_DEFAULT.unit
    };
    applySettings();
  }

  chrome.storage.local.get(["extras", "sessionConfig"]).then(loadSettings).catch((error) => {
    console.error("ChessEnhancer: Zusatz-Einstellungen konnten nicht geladen werden.", error);
  });
  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== "local" || !changes.extras) return;
    settings = { ...EXTRAS_DEFAULTS, ...changes.extras.newValue };
    applySettings();
  });

  postToMain({ action: "STATE_REQUEST" });
  setInterval(tick, 500);
})();
