// Extra features for games and pages (Lifetime score, Lichess review, Session mode, etc.).
// All feature switches are stored under "extras" in chrome.storage.local and controlled by the menu.
(() => {
  "use strict";
  if (window.__chessEnhancerExtrasLoaded) return;
  window.__chessEnhancerExtrasLoaded = true;

  const FROM_MAIN = "CHESS_ENHANCER_MAIN";
  const TO_MAIN = "CHESS_ENHANCER_ISOLATED";

  const EXTRAS_DEFAULTS = {
    lifetimeScore: false,
    lichessReview: false,
    resignConfirm: true,
    hideStreams: false,
    hideAboutMe: false,
    hideChat: false,
    hideChatWarning: false,
    defaultCursor: false,
    reloadButton: false,
    autoReload: false,
    coordsBigger: false,
    coordsEach: false,
    coordsFaded: false,
    fullHeightBoard: false,
    friendsScore: false,
    riskFactor: false,
    sessionMode: false,
    rankUpSound: false,
    liveArrows: false,
    snapArrows: false,
    arrowNumbers: false
  };
  const BOT_SCORE_STORAGE_PREFIX = "botLifetimeScore";
  const COACH_SCORE_OPPONENT = "chess.com-coach";
  const SESSION_DEFAULT = { goal: 3, unit: "games" };
  const SESSION_UNITS = ["games", "minutes", "losses", "wins"];
  const SESSION_PRESETS = [
    ["1 loss", 1, "losses"],
    ["3 games", 3, "games"],
    ["3 wins", 3, "wins"],
    ["10 minutes", 10, "minutes"]
  ];

  const USERNAME_SELECTOR = '[data-test-element="user-tagline-username"], .cc-user-username-component';
  const PLAYER_PROFILE_LINK_SELECTOR = 'a[href*="/member/"]';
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
  const FRIENDS_STATS_KEYS = {
    blitz: ["lightning", "blitz", "chess_blitz"],
    daily: ["chess", "daily", "chess_daily"],
    "daily chess": ["chess", "daily", "chess_daily"],
    bullet: ["bullet", "chess_bullet"],
    rapid: ["rapid", "chess_rapid"],
    puzzles: ["tactics", "tactics_challenge", "puzzle", "puzzles"]
  };

  const RESIGN_BUTTON_SELECTOR = '.resign-button-component, [data-cy="resign-button"], [aria-label="Resign" i]';
  const RESIGN_POPOVER_SELECTOR = '[data-cy="popover-resign-confirmation"]';
  const RESIGN_CONFIRM_MS = 4000;
  let resignArmed = null;
  let resignTimer = 0;

  let settings = { ...EXTRAS_DEFAULTS };
  let sessionConfig = { ...SESSION_DEFAULT };

  /* ---------- Helpers ---------- */

  const isGamePath = () => /^\/(game|play)(\/|$)/.test(location.pathname);
  // Bot games are played on /play/computer and reopened on /game/computer/<id>; both show the bot as the top player.
  const isBotGamePath = () => /^\/(?:play|game)\/computer(?:\/|$)/i.test(location.pathname);
  const isCoachGamePath = () => /^\/(?:play|game)\/coach(?:\/|$)/i.test(location.pathname);
  const isLocalScorePath = () => isBotGamePath() || isCoachGamePath();
  const isFriendsPath = () => /^\/friends\/?$/.test(location.pathname) || /^\/member\/[^/]+\/friends\/?$/.test(location.pathname);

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
    let element = document.getElementById("ce-x-toast-box");
    if (!element) {
      element = document.createElement("div");
      element.id = "ce-x-toast-box";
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

  function normalizeLifetimeScore(score) {
    const count = (value) => Number.isSafeInteger(value) && value >= 0 ? value : 0;
    return { win: count(score?.win), draw: count(score?.draw), lose: count(score?.lose) };
  }

  function botScoreStorageKey(context, opponent) {
    const account = String(context.userId ?? context.username.toLowerCase());
    return `${BOT_SCORE_STORAGE_PREFIX}:${encodeURIComponent(account)}:${encodeURIComponent(opponent.trim().toLowerCase())}`;
  }

  let botScoreStorageQueue = Promise.resolve();
  function withBotScoreStorage(operation) {
    const result = botScoreStorageQueue.then(operation);
    botScoreStorageQueue = result.catch(() => {});
    return result;
  }

  function loadBotScore(key) {
    return withBotScoreStorage(async () => {
      const saved = await chrome.storage.local.get(key);
      return normalizeLifetimeScore(saved[key]);
    });
  }

  function incrementBotScore(key, result) {
    return withBotScoreStorage(async () => {
      const saved = await chrome.storage.local.get(key);
      const score = normalizeLifetimeScore(saved[key]);
      score[result] += 1;
      await chrome.storage.local.set({ [key]: score });
      return score;
    });
  }

  let context = null;
  let contextMissUrl = "";
  function readContext() {
    if (context) return context;
    // The context script is part of the initial HTML, so a failed scan is not repeated for the same URL.
    if (contextMissUrl === location.href) return null;
    for (const script of document.querySelectorAll("script:not([src])")) {
      const match = script.textContent.match(/context\s*=\s*(\{[\s\S]*?\});/);
      if (!match) continue;
      try {
        const parsed = JSON.parse(match[1]);
        if (typeof parsed?.user?.username === "string" && parsed.user.username) {
          const userId = Number(parsed.user.id);
          context = {
            username: parsed.user.username,
            userId: Number.isSafeInteger(userId) && userId > 0 ? userId : undefined,
            csrf: parsed.csrf?.token ?? ""
          };
          return context;
        }
      } catch (error) {
        // Invalid context object; check the next script.
      }
    }
    contextMissUrl = location.href;
    return null;
  }

  function readFriendsUsername() {
    const profileLink = document.querySelector('img[alt="User Avatar"]')?.closest('a[href*="/member/"]')
      || document.querySelector('nav a[href*="/member/"]');
    const username = profileLink?.getAttribute("href")?.match(/\/member\/([^/?#]+)/i)?.[1];
    return username ? decodeURIComponent(username) : readContext()?.username || "";
  }

  // Original name from the page; content.js saves it before replacing it.
  function playerContainer(side) {
    const player = document.querySelector(`#board-layout-player-${side}`);
    if (player?.querySelector(USERNAME_SELECTOR)) return player;
    return document.querySelector(`.board-layout-${side} .player-row-component`)
      || document.querySelector(`.board-layout-${side} .player-component`)
      || player
      || document.querySelector(`.board-layout-${side}`);
  }

  function playerName(side) {
    const element = playerContainer(side)?.querySelector(USERNAME_SELECTOR);
    return element ? (element.dataset.ceOriginalName || element.textContent || "").trim() : "";
  }

  function playerUsername(side) {
    const player = playerContainer(side);
    const usernameElement = player?.querySelector(USERNAME_SELECTOR);
    const profileLink = usernameElement?.closest(PLAYER_PROFILE_LINK_SELECTOR)
      || player?.querySelector(PLAYER_PROFILE_LINK_SELECTOR);
    const encodedUsername = profileLink?.getAttribute("href")?.match(/\/member\/([^/?#]+)/i)?.[1];
    if (encodedUsername) {
      try {
        return decodeURIComponent(encodedUsername);
      } catch {
        return encodedUsername;
      }
    }
    return playerName(side);
  }

  function bottomRating() {
    const element = document.querySelector(
      '#board-layout-player-bottom [data-test-element="user-tagline-rating"], #board-layout-player-bottom [class*="cc-user-rating-"]'
    );
    const raw = element?.dataset?.ceOriginalRating || element?.textContent || "";
    const match = raw.replace(/,/g, "").match(/\d+/);
    return match ? Number(match[0]) : null;
  }

  /* ---------- Bridge to the page world (main.js) ---------- */

  const NO_GAME = { hasGame: false, isGameOver: false, result: "*", moveCount: 0, white: "", black: "" };
  let gameState = NO_GAME;
  const pendingPgn = new Map();
  let pgnCounter = 0;

  const postToMain = (message) => window.postMessage({ source: TO_MAIN, ...message }, location.origin);
  const GAME_RESULTS = new Set(["1-0", "0-1", "1/2-1/2", "*"]);

  function myColor(state) {
    const names = [readContext()?.username, playerUsername("bottom")]
      .filter(Boolean)
      .map((name) => name.toLowerCase());
    if (names.includes(state.white.toLowerCase())) return "white";
    if (names.includes(state.black.toLowerCase())) return "black";
    return null;
  }

  function isMyLiveView(state) {
    const me = readContext()?.username.toLowerCase();
    const bottom = playerUsername("bottom").toLowerCase();
    if (!bottom) return false;
    // The local player is always at the bottom; a matching context username confirms this is their game.
    // This also works when the game headers do not contain names.
    if (me) return bottom === me;
    // Without the context script, the game is mine if the bottom player's name is in the headers.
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
      white: typeof next.white === "string" ? next.white.slice(0, 100) : "",
      black: typeof next.black === "string" ? next.black.slice(0, 100) : ""
    };
    const previous = gameState;
    gameState = next;
    const ended = previous.hasGame && next.hasGame && !previous.isGameOver && next.isGameOver
      && previous.white === next.white && previous.black === next.black;
    if (ended && isMyLiveView(next)) onGameEnded(next);
    if (!previous.hasGame || previous.isGameOver !== next.isGameOver || previous.white !== next.white || previous.black !== next.black) onGameStarted(next);
    tick();
  }

  // Accepted risk: page scripts share this window and can post spoofed GAME_STATE/PGN messages
  // (a nonce would not help because the page can read it too). Every value is therefore type-checked
  // and normalized in handleGameState, and PGN text is only forwarded on an explicit user click.
  window.addEventListener("message", (event) => {
    if (event.source !== window || event.origin !== location.origin || event.data?.source !== FROM_MAIN) return;
    const { type } = event.data;
    if (type === "GAME_STATE") handleGameState(event.data.state ?? NO_GAME);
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
    const result = state.result !== "*" ? myResult(state) : null;
    if (result && (state.moveCount > 0 || isLocalScorePath())) {
      lifetimeAddResult(result, state).catch((error) => {
        console.error("ChessEnhancer: Could not save lifetime score.", error);
      });
    }
    sessionGameEnded(counted ? result : null);
  }

  function onGameStarted(state) {
    if (state.hasGame && !state.isGameOver && isMyLiveView(state)) sessionGameStarted();
  }

  /* ---------- Lifetime score ---------- */

  const lifetime = {
    opponent: "",
    isLocalRecord: false,
    storageKey: "",
    score: null,
    token: 0,
    failedAt: 0,
    failedKey: "",
    element: null
  };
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
      const player = playerContainer("top");
      const anchor = player?.querySelector(".player-tagline")
        || player?.querySelector(USERNAME_SELECTOR)?.parentElement
        || player;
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
    const key = `${score.win}/${score.draw}/${score.lose}|${lifetime.isLocalRecord ? lifetime.storageKey : href}`;
    if (link.dataset.key === key) return;
    link.dataset.key = key;
    if (lifetime.isLocalRecord) {
      link.removeAttribute("href");
      link.removeAttribute("target");
      link.title = "Record stored locally in this browser (wins / draws / losses)";
    } else {
      link.href = href;
      link.target = "_blank";
      link.title = "Overall record against this opponent (wins / draws / losses) — click to open the archive";
    }
    link.replaceChildren();
    const caption = document.createElement("small");
    caption.textContent = "Your score";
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
      lifetime.isLocalRecord = false;
      lifetime.storageKey = "";
      lifetime.score = null;
      lifetime.token += 1;
      return;
    }
    const context = readContext();
    const me = playerUsername("bottom");
    const isCoachGame = isCoachGamePath();
    const isLocalRecord = isLocalScorePath();
    const opponent = isCoachGame ? COACH_SCORE_OPPONENT : playerUsername("top");
    if (!context || !me || me.toLowerCase() !== context.username.toLowerCase()
      || (!isCoachGame && (!opponent || opponent === "Opponent" || opponent.toLowerCase() === me.toLowerCase()))) {
      removeLifetime();
      lifetime.opponent = "";
      lifetime.isLocalRecord = false;
      lifetime.storageKey = "";
      lifetime.score = null;
      lifetime.token += 1;
      return;
    }
    const storageKey = isLocalRecord ? botScoreStorageKey(context, opponent) : "";
    if (opponent !== lifetime.opponent || isLocalRecord !== lifetime.isLocalRecord || storageKey !== lifetime.storageKey) {
      const failedKey = isLocalRecord ? storageKey : `chesscom:${opponent.toLowerCase()}`;
      if (lifetime.failedKey === failedKey && Date.now() - lifetime.failedAt < 30000) {
        removeLifetime();
        lifetime.opponent = "";
        lifetime.isLocalRecord = false;
        lifetime.storageKey = "";
        lifetime.score = null;
        lifetime.token += 1;
        return;
      }
      lifetime.opponent = opponent;
      lifetime.isLocalRecord = isLocalRecord;
      lifetime.storageKey = storageKey;
      lifetime.score = null;
      removeLifetime();
      const token = ++lifetime.token;
      try {
        let score;
        if (isLocalRecord) {
          score = await loadBotScore(storageKey);
        } else {
          if (!Number.isSafeInteger(context.userId) || context.userId < 1) {
            throw new Error("Logged-in account did not provide a valid user ID.");
          }
          const info = await fetchJson(`/callback/user/popup/${encodeURIComponent(opponent)}`);
          if (!Number.isSafeInteger(info?.userId) || info.userId < 1) {
            throw new Error("Opponent profile did not return a valid user ID.");
          }
          score = await fetchJson(`/callback/user/lifetime-score/${context.userId}/${info.userId}`, {
            method: "POST",
            body: JSON.stringify({ _token: context.csrf })
          });
        }
        if (token !== lifetime.token) return;
        lifetime.score = isLocalRecord
          ? score
          : { win: score.win ?? 0, draw: score.draw ?? 0, lose: score.lose ?? 0 };
        lifetime.failedAt = 0;
        lifetime.failedKey = "";
      } catch (error) {
        if (token !== lifetime.token) return;
        lifetime.failedAt = Date.now();
        lifetime.failedKey = failedKey;
        lifetime.opponent = "";
        lifetime.storageKey = "";
        lifetime.score = null;
        console.warn("ChessEnhancer: Could not load lifetime score.", error);
        return;
      }
    }
    renderLifetime();
  }

  async function lifetimeAddResult(result, state) {
    if (!settings.lifetimeScore || !result) return;
    if (isLocalScorePath()) {
      const context = readContext();
      const isCoachGame = isCoachGamePath();
      const opponent = isCoachGame ? COACH_SCORE_OPPONENT : playerUsername("top");
      if (!context || !opponent || (!isCoachGame
        && (opponent.toLowerCase() === "opponent" || opponent.toLowerCase() === context.username.toLowerCase()))) return;
      const key = botScoreStorageKey(context, opponent);
      const score = await incrementBotScore(key, result);
      const stillSameGame = isCoachGame
        ? isCoachGamePath()
        : isBotGamePath() && playerUsername("top")?.toLowerCase() === opponent.toLowerCase();
      if (settings.lifetimeScore && stillSameGame) {
        lifetime.token += 1;
        lifetime.opponent = opponent;
        lifetime.isLocalRecord = true;
        lifetime.storageKey = key;
        lifetime.score = score;
        lifetime.failedAt = 0;
        lifetime.failedKey = "";
        renderLifetime();
      }
      return;
    }
    if (!lifetime.score || lifetime.isLocalRecord) return;
    // Only count the result if the finished game was against the opponent whose score is shown.
    const color = state ? myColor(state) : null;
    const finishedOpponent = color === "white" ? state.black : color === "black" ? state.white : "";
    if (!finishedOpponent || finishedOpponent.toLowerCase() !== lifetime.opponent.toLowerCase()) return;
    lifetime.score = { ...lifetime.score, [result]: lifetime.score[result] + 1 };
    renderLifetime();
  }

  /* ---------- Lichess review ---------- */

  const LICHESS_CSS = `
.ce-lichess { display: flex; box-sizing: border-box; width: auto; max-width: 100%; align-self: stretch; margin: 8px 0 0; padding-top: 6px; padding-bottom: 6px; height: auto; flex-direction: column; align-items: center; justify-content: center; gap: 0; cursor: pointer; }
.ce-lichess small { font-size: 0.8em; font-weight: 500; opacity: 0.8; }`;

  async function openInLichess(button) {
    const originalDisabled = button.disabled;
    button.disabled = true;
    try {
      const pgn = await requestPgn();
      if (!pgn) {
        toast("Could not read the game's PGN.");
        return;
      }
      const reply = await chrome.runtime.sendMessage({ type: "IMPORT_LICHESS", pgn });
      if (!reply?.ok) toast("Could not import the game to Lichess.");
    } catch (error) {
      console.error("ChessEnhancer: Could not start Lichess review.", error);
      toast("Could not import the game to Lichess.");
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

  /* ---------- Friends page ---------- */

  let friendsStats = null;
  let friendsLoading = false;
  let friendsFailedAt = 0;
  const friendsMissingRatingWarnings = new Set();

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
      const label = (header.querySelector(FRIENDS_HEADER_NAME_SELECTOR) || header).textContent.trim().toLowerCase().replace(/\s+/g, " ");
      const rating = (FRIENDS_STATS_KEYS[label] || [])
        .map((key) => Number(String(ratings[key] ?? "").replace(/,/g, "")))
        .find((value) => Number.isFinite(value) && value > 0);
      const list = header.nextElementSibling;
      if (rating === undefined) {
        const warningKey = `${label}:${Object.keys(ratings).sort().join(",")}`;
        if (!friendsMissingRatingWarnings.has(warningKey)) {
          console.warn(`ChessEnhancer: No ${label} rating found for the Friends leaderboard. Available stats: ${Object.keys(ratings).join(", ")}.`);
          friendsMissingRatingWarnings.add(warningKey);
        }
        continue;
      }
      if (!list?.matches(FRIENDS_LIST_SELECTOR) || list.querySelector(".ce-my-score-row")) continue;
      const items = [...list.querySelectorAll(FRIENDS_ITEM_SELECTOR)];
      const template = items[0] || document.querySelector(FRIENDS_ITEM_SELECTOR);
      if (!template) continue;
      const row = template.cloneNode(true);
      row.classList.add("ce-my-score-row");
      const profileUrl = `/member/${encodeURIComponent(username.toLowerCase())}`;
      row.setAttribute("href", profileUrl);
      const avatar = row.querySelector(".cc-avatar-img");
      if (avatar && profileAvatar) {
        avatar.src = profileAvatar.src;
        avatar.srcset = profileAvatar.srcset || "";
        avatar.alt = `Avatar of ${username}`;
      }
      const name = row.querySelector(USERNAME_SELECTOR);
      if (name) {
        name.textContent = username;
        name.removeAttribute("data-ce-original-name");
        name.removeAttribute("data-ce-displayed-name");
      }
      const profileLink = name?.closest("a") || row.querySelector('a[href*="/member/"]');
      profileLink?.setAttribute("href", profileUrl);
      const score = row.querySelector(FRIENDS_SCORE_SELECTOR);
      if (score) {
        score.textContent = String(rating);
        score.removeAttribute("data-ce-original-rating");
        score.removeAttribute("data-ce-displayed-rating");
        score.removeAttribute("data-ce-rating-mask");
        score.removeAttribute("data-ce-rank-icon");
      }
      const before = items.find((item) => {
        const el = item.querySelector(FRIENDS_SCORE_SELECTOR);
        const raw = (el?.dataset?.ceOriginalRating || el?.textContent || "").replace(/,/g, "");
        const match = raw.match(/\d+/);
        return match ? rating >= Number(match[0]) : false;
      });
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
    const username = readFriendsUsername();
    if (!username) return;
    if (!friendsStats) {
      // Wait 30 seconds after an error to avoid retrying on every tick.
      if (friendsLoading || Date.now() - friendsFailedAt < 30000) return;
      friendsLoading = true;
      try {
        const data = await fetchJson(`/callback/member/stats/${encodeURIComponent(username.toLowerCase())}`);
        friendsStats = {};
        const entries = Array.isArray(data.stats)
          ? data.stats
          : Object.entries(data.stats || {}).map(([key, stats]) => ({ key, stats }));
        for (const entry of entries) {
          const key = String(entry.key || "").toLowerCase();
          const rating = Number(entry.stats?.rating ?? entry.rating);
          if (key && Number.isFinite(rating) && rating > 0) friendsStats[key] = rating;
        }
        if (!Object.keys(friendsStats).length) {
          friendsStats = null;
          friendsFailedAt = Date.now();
          console.warn("ChessEnhancer: Chess.com returned no usable Friends leaderboard ratings.");
          return;
        }
        friendsFailedAt = 0;
      } catch (error) {
        friendsStats = null;
        friendsFailedAt = Date.now();
        console.warn("ChessEnhancer: Could not load Friends leaderboard ratings.", error);
        return;
      } finally {
        friendsLoading = false;
      }
    }
    insertFriendsRows(friendsStats, username);
  }

  /* ---------- Session mode ---------- */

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
  const session = { phase: "off", stats: emptyStats(), startedAt: 0, ratingStart: null, countdown: 0, paused: false, searchingSince: 0, hasStartedFirst: false, resultPending: false };
  let sessionTimer = null;
  let sessionResultTimer = 0;

  const sessionFinished = () => session.stats.win + session.stats.draw + session.stats.lose;

  // afterGame: check only after a game ends so a time goal does not interrupt a game in progress.
  function sessionGoalReached(afterGame = false) {
    if (sessionConfig.unit === "losses") return session.stats.lose >= sessionConfig.goal;
    if (sessionConfig.unit === "wins") return session.stats.win >= sessionConfig.goal;
    if (sessionConfig.unit === "minutes") return afterGame && Date.now() - session.startedAt >= sessionConfig.goal * 60000;
    return sessionFinished() >= sessionConfig.goal;
  }

  function sessionTitle() {
    if (session.phase === "setup") return "New session";
    if (sessionConfig.unit === "losses") return `Losses ${session.stats.lose} / ${sessionConfig.goal}`;
    if (sessionConfig.unit === "wins") return `Wins ${session.stats.win} / ${sessionConfig.goal}`;
    if (sessionConfig.unit === "minutes") {
      const left = Math.max(0, Math.ceil((sessionConfig.goal * 60000 - (Date.now() - session.startedAt)) / 60000));
      return `${left} minute${left === 1 ? "" : "s"} left`;
    }
    return `Game ${Math.min(sessionFinished() + (session.phase === "playing" ? 1 : 0), sessionConfig.goal)} / ${sessionConfig.goal}`;
  }

  function saveSessionConfig() {
    return chrome.storage.local.set({ sessionConfig }).catch((error) => {
      console.error("ChessEnhancer: Could not save session settings.", error);
      toast("Could not save session settings.");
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
      body = `<div class="ce-row"><span>Goal</span><input type="number" min="1" data-field="goal" value="${sessionConfig.goal}">
        <select data-field="unit"><option value="games">Games</option><option value="minutes">Minutes</option><option value="losses">Losses</option><option value="wins">Wins</option></select></div>
        <div class="ce-row">${SESSION_PRESETS.map(([label, goal, unit]) => `<button type="button" data-preset="${goal}:${unit}">${label}</button>`).join("")}</div>
        <div class="ce-row"><button type="button" data-primary data-action="start">Start</button><button type="button" data-action="close">Close</button></div>`;
    } else {
      const status = session.resultPending ? "Session complete" : session.phase === "searching" ? "Finding a game …" : session.phase === "between" ? `Next game in ${session.countdown}` : "Game in progress";
      body = `<div>${status}</div>
        ${session.phase === "between" && !session.resultPending ? `<div class="ce-bar" style="width:${Math.max(0, session.countdown) * 33.3}%"></div>` : ""}
        <div class="ce-row">${session.resultPending ? "" : `<button type="button" data-action="pause">${session.paused ? "Resume" : "Pause"}</button>`}<button type="button" data-action="end">End</button></div>`;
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
        console.error("ChessEnhancer: Could not turn off Session mode.", error);
        toast("Could not turn off Session mode.");
      }
    } else if (action === "pause") {
      if (session.resultPending) return;
      session.paused = !session.paused;
      renderSession();
    } else if (action === "end") {
      clearTimeout(sessionResultTimer);
      sessionResultTimer = 0;
      if (sessionFinished() > 0) sessionShowResult();
      else sessionReset("setup");
    }
  }

  function sessionReset(phase) {
    clearTimeout(sessionResultTimer);
    sessionResultTimer = 0;
    session.resultPending = false;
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

  function dailyLimitReached() {
    try {
      return window.__chessEnhancerApi?.isDailyLimitReached?.() === true;
    } catch {
      return false;
    }
  }

  function sessionStopForLimit() {
    toast("Daily game limit reached. Session ended.");
    if (sessionFinished() > 0) sessionShowResult();
    else sessionReset("setup");
  }

  // Starts a game with a click. content.js counts clicks on elements it recognizes as game starts
  // (including programmatic clicks); only other elements are counted here, so nothing is counted twice.
  // Returns "limit" without clicking when the daily game limit has been reached.
  function clickGameStart(selector) {
    if (dailyLimitReached()) return "limit";
    const element = document.querySelector(selector);
    if (!element) return false;
    const api = window.__chessEnhancerApi;
    const countedByContent = Boolean(api?.isGameStartElement?.(element));
    element.click();
    if (api?.countGameStart && !countedByContent) api.countGameStart();
    return true;
  }

  function sessionLaunchGame() {
    if (dailyLimitReached()) {
      sessionStopForLimit();
      return;
    }
    session.phase = "searching";
    session.searchingSince = Date.now();
    if (!session.hasStartedFirst) {
      document.querySelector(NEW_GAME_TAB_SELECTOR)?.click();
      setTimeout(() => {
        if (session.phase !== "searching") return;
        const started = clickGameStart(START_GAME_BUTTON_SELECTOR);
        if (started === "limit") sessionStopForLimit();
        else if (started) session.hasStartedFirst = true;
        else sessionAbortSearch();
      }, 150);
    } else {
      const started = clickGameStart(NEXT_GAME_BUTTON_SELECTOR);
      if (started === "limit") {
        sessionStopForLimit();
        return;
      }
      if (!started) {
        sessionAbortSearch();
        return;
      }
    }
    renderSession();
  }

  function sessionAbortSearch() {
    toast("Could not start a new game.");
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
      clearTimeout(sessionResultTimer);
      sessionResultTimer = setTimeout(() => {
        sessionResultTimer = 0;
        sessionShowResult();
      }, 1500);
      session.phase = "between";
      session.paused = true;
      session.resultPending = true;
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
    clearTimeout(sessionResultTimer);
    sessionResultTimer = 0;
    session.resultPending = false;
    session.phase = "finished";
    const { stats } = session;
    const ratingEnd = bottomRating();
    const change = Number.isFinite(session.ratingStart) && Number.isFinite(ratingEnd) ? ratingEnd - session.ratingStart : null;
    document.getElementById("ce-x-session")?.remove();
    const overlay = document.createElement("div");
    overlay.id = "ce-x-session-result";
    overlay.innerHTML = `<div class="ce-card"><h2>Session complete</h2><div class="ce-body">
      <div class="ce-big"><div class="ce-win">${stats.win}<small>Wins</small></div><div class="ce-lose">${stats.lose}<small>Losses</small></div><div>${stats.draw}<small>Draws</small></div></div>
      <div class="ce-stats"><span>Duration:</span><span>${formatDuration(Date.now() - session.startedAt)}</span><span>Games:</span><span>${sessionFinished()}</span>
      ${change === null ? "" : `<span>Rating:</span><span>${change > 0 ? "+" : ""}${change}</span>`}<span>Longest win streak:</span><span>${stats.best}</span></div>
      <div class="ce-row"><button type="button" data-primary data-action="again">New session</button><button type="button" data-action="done">Close</button></div></div></div>`;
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
    if (session.resultPending || session.phase === "finished") return;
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

  /* ---------- Settings ---------- */

  async function setExtra(key, value) {
    const saved = await chrome.storage.local.get("extras");
    await chrome.storage.local.set({ extras: { ...EXTRAS_DEFAULTS, ...saved.extras, [key]: value } });
  }

  // Two-step resign: the first click turns the button red and shows "Really?"; the second click goes through.
  function disarmResign() {
    clearTimeout(resignTimer);
    resignArmed?.removeAttribute("data-ce-resign-armed");
    resignArmed = null;
  }

  function findResignButton(target) {
    if (!(target instanceof Element)) return null;
    const button = target.closest(`button, ${RESIGN_BUTTON_SELECTOR}`);
    if (!button) return null;
    if (button.matches(RESIGN_BUTTON_SELECTOR)) return button;
    return /^resign$/i.test(button.textContent.trim()) && button.closest(".board-layout-sidebar, .game-controls-controls-component, .live-game-buttons-component, .game-controls") ? button : null;
  }

  // The native popup is hidden by RESIGN_CSS; once it opens after the second click, confirm it automatically.
  // If the confirm button cannot be found, reveal the native popup so the user can still confirm or cancel.
  let resignRevealTimer = 0;
  function revealNativeResign() {
    const root = document.documentElement;
    root.dataset.ceResignNative = "true";
    clearInterval(resignRevealTimer);
    resignRevealTimer = setInterval(() => {
      if (document.querySelector(RESIGN_POPOVER_SELECTOR)) return;
      clearInterval(resignRevealTimer);
      resignRevealTimer = 0;
      delete root.dataset.ceResignNative;
    }, 500);
  }

  function confirmNativeResign() {
    let tries = 0;
    const timer = setInterval(() => {
      const confirm = document.querySelector(`${RESIGN_POPOVER_SELECTOR} .cc-button-danger`);
      if (confirm) {
        clearInterval(timer);
        confirm.click();
      } else if (++tries > 20) {
        clearInterval(timer);
        revealNativeResign();
      }
    }, 50);
  }

  document.addEventListener("click", (event) => {
    if (!settings.resignConfirm || !event.isTrusted) return;
    const button = findResignButton(event.target);
    if (!button) {
      if (resignArmed) disarmResign();
      return;
    }
    if (resignArmed === button) {
      disarmResign();
      confirmNativeResign();
      return;
    }
    event.preventDefault();
    event.stopImmediatePropagation();
    disarmResign();
    resignArmed = button;
    button.setAttribute("data-ce-resign-armed", "true");
    resignTimer = setTimeout(disarmResign, RESIGN_CONFIRM_MS);
  }, true);

  /* ---------- Look (themes, fonts, pieces, boards) and coordinates ---------- */

  const BOARD_SELECTOR = "#board-single, #board, wc-chess-board";

  function createCoordinates(flipped) {
    const NS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("class", `coordinates_inj ${flipped ? "coordinates_inj__flipped" : "coordinates_inj__normal"}`);
    svg.setAttribute("viewBox", "0 0 100 100");
    for (let file = 0; file < 8; file++) {
      const group = document.createElementNS(NS, "g");
      // The empty first child on odd files keeps the alternating light/dark :nth-child colors.
      if (file % 2) group.append(document.createElementNS(NS, "text"));
      for (let row = 7; row >= 0; row--) {
        const text = document.createElementNS(NS, "text");
        text.setAttribute("transform", `matrix(1 0 0 1 ${8.1 + file * 12.4} ${11.5 + row * 12.4})`);
        text.setAttribute("font-size", "3.4px");
        text.textContent = flipped ? String.fromCharCode(104 - file) + (row + 1) : String.fromCharCode(97 + file) + (8 - row);
        group.append(text);
      }
      svg.append(group);
    }
    return svg;
  }

  function coordinatesTick() {
    const board = document.querySelector(BOARD_SELECTOR);
    if (!board) return;
    const injected = board.querySelector(":scope > .coordinates_inj");
    if (settings.coordsEach && isGamePath()) {
      if (!injected) board.append(createCoordinates(false), createCoordinates(true));
    } else if (injected) {
      board.querySelectorAll(":scope > .coordinates_inj").forEach((element) => element.remove());
    }
  }

  /* ---------- Home streams and reconnect ---------- */

  const STREAMS_CSS = `.tv-player-component, .layout-column-two .v5-section:has(a.v5-header-name[href*="/member"]), .layout-column-two .v5-section:has(a.v5-header-name[href*="/tv"]) { display: none !important; }`;
  const RELOAD_ALERT_SELECTOR = ".alerts-alert";
  const AUTO_RELOAD_KEY = "ceAutoReloadAt";
  const AUTO_RELOAD_COOLDOWN_MS = 30000;
  const isHomePath = () => /^\/home\/?$/.test(location.pathname) || location.pathname === "/";
  let navCollapsed = false;
  let fullHeightKey = "";

  function streamsTick() {
    setStyle("streams", settings.hideStreams && isHomePath() ? STREAMS_CSS : "");
    // chess.com sizes the board in JS, so it needs a resize event to pick up the new layout.
    const key = `${settings.fullHeightBoard}|${innerHeight}`;
    if (key !== fullHeightKey) {
      fullHeightKey = key;
      setTimeout(() => window.dispatchEvent(new Event("resize")), 150);
    }
    if (!settings.fullHeightBoard) {
      if (navCollapsed) {
        // Only undo classes this code added, so a sidebar the user collapsed stays collapsed.
        document.querySelectorAll('.nav-component[data-ce-collapsed="true"]').forEach((nav) => {
          nav.classList.remove("collapsed");
          delete nav.dataset.ceCollapsed;
        });
        if (document.body.dataset.ceNavCollapsed === "true") {
          document.body.classList.remove("nav-collapsed");
          delete document.body.dataset.ceNavCollapsed;
        }
      }
      navCollapsed = false;
    } else if (!navCollapsed) {
      const nav = document.querySelector(".nav-component");
      if (nav) {
        if (!nav.classList.contains("collapsed")) {
          nav.classList.add("collapsed");
          nav.dataset.ceCollapsed = "true";
        }
        if (!document.body.classList.contains("nav-collapsed")) {
          document.body.classList.add("nav-collapsed");
          document.body.dataset.ceNavCollapsed = "true";
        }
        navCollapsed = true;
      }
    }
  }

  function reloadTick() {
    const wanted = settings.reloadButton || settings.autoReload;
    if (!wanted) {
      document.querySelectorAll(".ce-x-reload").forEach((element) => element.remove());
      return;
    }
    for (const alert of document.querySelectorAll(RELOAD_ALERT_SELECTOR)) {
      if (!/refresh the page/i.test(alert.textContent)) continue;
      if (settings.autoReload) {
        const last = Number(sessionStorage.getItem(AUTO_RELOAD_KEY)) || 0;
        // The cooldown prevents a reload loop if the connection stays down.
        if (Date.now() - last > AUTO_RELOAD_COOLDOWN_MS) {
          sessionStorage.setItem(AUTO_RELOAD_KEY, String(Date.now()));
          location.reload();
          return;
        }
      }
      if (settings.reloadButton && !alert.querySelector(".ce-x-reload")) {
        const button = document.createElement("button");
        button.className = "ce-x-reload";
        button.type = "button";
        button.textContent = "Click to Reload";
        button.style.cssText = "margin: 0 8px; padding: 4px 10px; cursor: pointer;";
        button.addEventListener("click", () => location.reload());
        alert.append(button);
      }
    }
  }

  /* ---------- Risk factor ---------- */

  const RISK_CACHE_KEY = "riskCache";
  const RISK_CACHE_TTL = 2 * 60 * 60 * 1000;
  const RISK_CACHE_MAX = 40;
  const RISK_RETRY_MS = 60000;
  const RISK_MIN_GAMES = 5;
  const RISK_BADGE_CLASS = "ce-risk";
  const USER_BLOCK_SELECTOR = ".cc-user-block-component";
  const RISK_CSS = `.${RISK_BADGE_CLASS} { display: inline-flex; align-items: center; margin-inline-start: 6px; padding: 1px 7px; border-radius: 10px; font: 700 11px/16px system-ui, sans-serif; white-space: nowrap; cursor: help; color: var(--ce-risk, #9b9893); background: color-mix(in srgb, var(--ce-risk, #9b9893) 18%, transparent); border: 1px solid color-mix(in srgb, var(--ce-risk, #9b9893) 45%, transparent); } .${RISK_BADGE_CLASS}[data-level="low"] { --ce-risk: #81b64c; } .${RISK_BADGE_CLASS}[data-level="medium"] { --ce-risk: #f5c242; } .${RISK_BADGE_CLASS}[data-level="high"] { --ce-risk: #e5524f; }`;

  const riskResults = new Map();


  const riskLevel = (risk) => risk <= 15 ? "low" : risk <= 70 ? "medium" : "high";
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

  // Move times of one side, taken from the "%clk" comments of the PGN.
  function moveTimes(pgn, isWhite, timeControl) {
    const clocks = [...pgn.matchAll(/\[%clk (\d+):(\d+):(\d+(?:\.\d+)?)\]/g)]
      .map((match) => Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3]));
    const increment = Number(String(timeControl || "").split("+")[1]) || 0;
    const times = [];
    for (let index = isWhite ? 0 : 1; index < clocks.length; index += 2) {
      if (index < 2) continue;
      const time = clocks[index - 2] - clocks[index] + increment;
      if (time >= 0) times.push(time);
    }
    return times;
  }

  // Number of full moves in a PGN; headers (dates) and {comments} (clock decimals) are ignored.
  function countMoves(pgn) {
    const moveText = String(pgn || "")
      .replace(/^\s*\[[^\]\n]*\]\s*$/gm, " ")
      .replace(/\{[^}]*\}/g, " ");
    return (moveText.match(/(?:^|\s)\d+\.(?!\.)/g) || []).length;
  }

  function analyzeRisk(username, data) {
    const name = username.toLowerCase();
    if (/^closed:fair_play/i.test(data.status || "")) {
      return { risk: 100, games: data.games.length, reasons: ["Account closed for fair play violations"] };
    }
    const games = data.games.filter((game) => [game.white?.username, game.black?.username].some((value) => String(value).toLowerCase() === name));
    if (games.length < RISK_MIN_GAMES) return { risk: null, games: games.length, reasons: [] };

    let wins = 0;
    let scoreSum = 0;
    const counts = { accuracy: 0, uniform: 0, upset: 0 };
    const ratings = new Map();
    for (const game of games) {
      const isWhite = String(game.white?.username).toLowerCase() === name;
      const me = isWhite ? game.white : game.black;
      const opponent = isWhite ? game.black : game.white;
      const won = me.result === "win";
      if (won) wins += 1;
      const moves = countMoves(game.pgn);
      let score = 0;

      const accuracy = Number(game.accuracies?.[isWhite ? "white" : "black"]);
      if (Number.isFinite(accuracy) && moves >= 25) {
        const points = accuracy >= 98 ? 1 : accuracy >= 95 ? 0.75 : accuracy >= 92 ? 0.45 : accuracy >= 90 ? 0.25 : 0;
        if (points) counts.accuracy += 1;
        score += points;
      }

      if (game.timeClass && !["bullet", "daily"].includes(game.timeClass) && game.timeControl !== undefined) {
        const times = moveTimes(game.pgn, isWhite, game.timeControl).slice(4);
        if (times.length >= 25) {
          const mean = times.reduce((sum, value) => sum + value, 0) / times.length;
          const deviation = Math.sqrt(times.reduce((sum, value) => sum + (value - mean) ** 2, 0) / times.length);
          const variation = mean > 0 ? deviation / mean : Infinity;
          if (mean >= 1.5 && variation < 0.6) {
            counts.uniform += 1;
            score += (variation < 0.45 ? 0.5 : 0.25) * (won ? 1 : 0.5);
          }
        }
      }

      const gap = Number(opponent.rating) - Number(me.rating);
      if (won && gap >= 150) {
        counts.upset += 1;
        score += gap >= 250 ? 0.35 : 0.15;
      }

      scoreSum += Math.min(1, score);
      if (game.timeClass && Number.isFinite(Number(me.rating))) {
        const history = ratings.get(game.timeClass) || [];
        history.push(Number(me.rating));
        ratings.set(game.timeClass, history);
      }
    }

    let risk = (scoreSum / games.length) * 100 * 1.5;
    const reasons = [];
    if (counts.accuracy) reasons.push(`${counts.accuracy} game${counts.accuracy > 1 ? "s" : ""} with very high accuracy`);
    if (counts.uniform) reasons.push(`${counts.uniform} game${counts.uniform > 1 ? "s" : ""} with unusually even move times`);
    if (counts.upset) reasons.push(`${counts.upset} win${counts.upset > 1 ? "s" : ""} against much higher-rated players`);

    const winRate = wins / games.length;
    if (games.length >= 10 && winRate >= 0.8) {
      risk += winRate >= 0.9 ? 15 : 8;
      reasons.push(`${Math.round(winRate * 100)}% win rate`);
    }
    // Games are newest first, so the rating gain is newest minus oldest.
    const gain = Math.max(0, ...[...ratings.values()].filter((history) => history.length >= 5).map((history) => history[0] - history[history.length - 1]));
    if (gain >= 150) {
      risk += gain >= 250 ? 15 : 8;
      reasons.push(`+${gain} rating in ${games.length} games`);
    }
    return { risk: clamp(Math.round(risk), 0, 100), games: games.length, reasons };
  }

  function normalizeRiskEntry(entry) {
    if (!entry || typeof entry !== "object" || !Number.isFinite(entry.at)) return null;
    const risk = entry.risk === null ? null : Number.isFinite(entry.risk) ? clamp(Math.round(entry.risk), 0, 100) : undefined;
    if (risk === undefined) return null;
    return {
      risk,
      games: Number.isSafeInteger(entry.games) && entry.games >= 0 ? entry.games : 0,
      reasons: Array.isArray(entry.reasons) ? entry.reasons.filter((reason) => typeof reason === "string") : [],
      at: entry.at
    };
  }

  async function readRiskStorage() {
    const saved = (await chrome.storage.local.get(RISK_CACHE_KEY))[RISK_CACHE_KEY];
    const entries = new Map();
    if (!saved || typeof saved !== "object") return entries;
    for (const [name, value] of Object.entries(saved)) {
      const entry = normalizeRiskEntry(value);
      if (entry && Date.now() - entry.at < RISK_CACHE_TTL) entries.set(name, entry);
    }
    return entries;
  }

  // Loads the shared cache once; requestRisk waits for it so cached players are not fetched again.
  let riskStoragePromise = null;
  function loadRiskStorage() {
    if (!riskStoragePromise) {
      riskStoragePromise = readRiskStorage().then((saved) => {
        for (const [name, entry] of saved) {
          const existing = riskResults.get(name);
          if (!existing || existing.state === "loading" || (existing.state === "done" && existing.at < entry.at)) {
            riskResults.set(name, { state: "done", ...entry });
          }
        }
      }).catch((error) => {
        console.warn("ChessEnhancer: Could not read risk cache.", error);
      });
    }
    return riskStoragePromise;
  }

  // Merges this tab's results into the stored cache (newest entry per player wins) so tabs do not overwrite each other.
  let riskSaveQueue = Promise.resolve();
  function saveRiskStorage() {
    const result = riskSaveQueue.then(async () => {
      const merged = await readRiskStorage();
      for (const [name, entry] of riskResults) {
        if (entry.state !== "done") continue;
        const normalized = normalizeRiskEntry(entry);
        if (!normalized || Date.now() - normalized.at >= RISK_CACHE_TTL) continue;
        const stored = merged.get(name);
        if (!stored || stored.at < normalized.at) merged.set(name, normalized);
      }
      const entries = [...merged.entries()]
        .sort((left, right) => right[1].at - left[1].at)
        .slice(0, RISK_CACHE_MAX);
      await chrome.storage.local.set({ [RISK_CACHE_KEY]: Object.fromEntries(entries) });
    });
    riskSaveQueue = result.catch(() => {});
    return result;
  }

  async function requestRisk(username) {
    const name = username.toLowerCase();
    await loadRiskStorage();
    const existing = riskResults.get(name);
    if (existing?.state === "loading") return;
    if (existing?.state === "done" && Date.now() - existing.at < RISK_CACHE_TTL) return;
    if (existing?.state === "failed" && Date.now() - existing.at < RISK_RETRY_MS) return;
    riskResults.set(name, { state: "loading", at: Date.now() });
    try {
      const response = await chrome.runtime.sendMessage({ type: "FETCH_RISK_GAMES", username: name });
      if (!response?.ok) throw new Error("Could not load games");
      const result = response.notFound ? { risk: null, games: 0, reasons: [] } : analyzeRisk(name, response);
      riskResults.set(name, { state: "done", ...result, at: Date.now() });
      scheduleTick();
      saveRiskStorage().catch((error) => console.warn("ChessEnhancer: Could not save risk cache.", error));
    } catch (error) {
      riskResults.set(name, { state: "failed", at: Date.now() });
      scheduleTick();
      console.warn("ChessEnhancer: Could not calculate risk factor.", error);
    }
  }

  function removeRiskBadges() {
    document.querySelectorAll(`.${RISK_BADGE_CLASS}`).forEach((element) => element.remove());
  }

  function riskBadgeContent(entry) {
    if (!entry || entry.state === "loading") return { text: "Risk …", level: "", title: "Checking the last 15 games…" };
    if (entry.state === "failed") return { text: "Risk ?", level: "", title: "Could not load the game history." };
    if (entry.risk === null) return { text: "Risk ?", level: "", title: "Not enough recent games to estimate a risk factor." };
    const detail = entry.reasons.length ? entry.reasons.join("; ") : "No suspicious patterns found";
    return {
      text: `Risk ${entry.risk}%`,
      level: riskLevel(entry.risk),
      title: `Estimated from the last ${entry.games} games (heuristic, not proof): ${detail}.`
    };
  }

  function riskTick() {
    if (!settings.riskFactor || !isGamePath() || isLocalScorePath()) {
      removeRiskBadges();
      return;
    }
    loadRiskStorage();
    const own = (readContext()?.username || readFriendsUsername() || "").toLowerCase();
    for (const side of ["top", "bottom"]) {
      const usernameElement = playerContainer(side)?.querySelector(USERNAME_SELECTOR);
      const username = playerUsername(side);
      const block = usernameElement && (usernameElement.closest(USER_BLOCK_SELECTOR) || usernameElement.parentElement);
      if (!block || !username || !own || username.toLowerCase() === own) {
        block?.querySelector(`:scope > .${RISK_BADGE_CLASS}`)?.remove();
        continue;
      }
      requestRisk(username).catch(() => {});

      let badge = block.querySelector(`:scope > .${RISK_BADGE_CLASS}`);
      if (!badge) {
        badge = document.createElement("span");
        badge.className = RISK_BADGE_CLASS;
      }
      const { text, level, title } = riskBadgeContent(riskResults.get(username.toLowerCase()));
      if (badge.textContent !== text) badge.textContent = text;
      if (badge.dataset.level !== level) badge.dataset.level = level;
      if (badge.title !== title) badge.title = title;
      if (badge.parentElement !== block || block.lastElementChild !== badge) block.append(badge);
    }
  }

  const RESIGN_CSS = `html:not([data-ce-resign-native="true"]) ${RESIGN_POPOVER_SELECTOR} { opacity: 0 !important; pointer-events: none !important; } [data-ce-resign-armed="true"] { position: relative !important; background: #d93a3a !important; border-color: #d93a3a !important; color: transparent !important; } [data-ce-resign-armed="true"] > * { visibility: hidden !important; } [data-ce-resign-armed="true"]::after { content: "Really?"; position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; color: #fff; font-weight: 700; }`;

  const FEATURE_STYLES = {
    hideAboutMe: ["aboutme", `#user-popover, .floating-modal-component { display: none !important; } [data-test-element="user-tagline-username"] { pointer-events: none !important; user-select: none !important; }`],
    hideChat: ["chat", `.resizable-chat-area-content, .chat-scroll-area-component { opacity: 0 !important; user-select: none !important; pointer-events: none !important; }`],
    hideChatWarning: ["chatwarning", ".console-message-gold { display: none !important; }"],
    fullHeightBoard: ["fullheight", `body { --gutter: 5px !important; --modifiedBoardWidth: 99999px !important; --boardControlsHeight: 20px !important; --boardControlsWidth: 25px !important; height: 100vh; box-sizing: border-box; grid-template-rows: [top] calc(100vh - 10px) [bottom] auto; overscroll-behavior: none !important; } .resize::before { display: none; }`],
    defaultCursor: ["cursor", "wc-chess-board, wc-chess-board *, chess-board, chess-board *, .board, .board *, .piece, .hint, .capture-hint, .highlight { cursor: default !important; }"],
    resignConfirm: ["resign", RESIGN_CSS],
    lifetimeScore: ["lifetime", LIFETIME_CSS],
    lichessReview: ["lichess", LICHESS_CSS],
    sessionMode: ["sessionstyle", SESSION_CSS],
    friendsScore: ["friends", ".ce-my-score-row { border-left: 3px solid #81b64c !important; background-color: rgb(129 182 76 / 15%) !important; }"],
    riskFactor: ["risk", RISK_CSS]
  };
  const TOAST_CSS = `#ce-x-toast-box { position: fixed; bottom: 24px; left: 50%; z-index: 10002; padding: 10px 16px; border-radius: 8px; color: #fff; background: #262421; box-shadow: 0 6px 20px rgb(0 0 0 / 40%); font: 14px system-ui, sans-serif; opacity: 0; pointer-events: none; transform: translateX(-50%); transition: opacity 0.2s; } #ce-x-toast-box[data-show="true"] { opacity: 1; }`;

  function applySettings() {
    setStyle("toast", TOAST_CSS);
    for (const [key, [id, css]] of Object.entries(FEATURE_STYLES)) setStyle(id, settings[key] ? css : "");
    if (!settings.resignConfirm) disarmResign();
    tick();
  }

  let ticking = false;
  function tick() {
    if (ticking) return;
    ticking = true;
    try {
      for (const step of [lichessTick, sessionTick, streamsTick, reloadTick, coordinatesTick, riskTick]) {
        try { step(); } catch (error) { console.warn("ChessEnhancer-Extras:", error); }
      }
      lifetimeTick().catch((error) => console.warn("ChessEnhancer: Could not update lifetime score.", error));
      friendsTick().catch((error) => console.warn("ChessEnhancer: Could not update friends rating.", error));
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
    console.error("ChessEnhancer: Could not load extra settings.", error);
  });
  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== "local") return;
    if (changes.sessionConfig) {
      const config = changes.sessionConfig.newValue;
      sessionConfig = {
        goal: Number.isSafeInteger(config?.goal) && config.goal > 0 ? config.goal : SESSION_DEFAULT.goal,
        unit: SESSION_UNITS.includes(config?.unit) ? config.unit : SESSION_DEFAULT.unit
      };
      renderSession();
    }
    if (lifetime.isLocalRecord && lifetime.storageKey && changes[lifetime.storageKey]) {
      lifetime.token += 1;
      lifetime.score = normalizeLifetimeScore(changes[lifetime.storageKey].newValue);
      lifetime.failedAt = 0;
      lifetime.failedKey = "";
      renderLifetime();
    }
    if (changes.extras) {
      settings = { ...EXTRAS_DEFAULTS, ...changes.extras.newValue };
      applySettings();
    }
  });

  postToMain({ action: "STATE_REQUEST" });
  if (window.__chessEnhancerApi) window.__chessEnhancerApi.toast = toast;
  chrome.runtime.onMessage.addListener((message) => {
    if (message?.type === "SHOW_TOAST" && typeof message.text === "string") toast(message.text.slice(0, 120));
  });

  // Ticks follow DOM changes (throttled) with a slower fallback timer and pause while the tab is hidden.
  // The Session countdown and search timeout use their own 1-second timer and are not affected.
  const TICK_THROTTLE_MS = 500;
  const TICK_FALLBACK_MS = 2000;
  let tickQueued = 0;
  let lastTickAt = 0;
  let domSubscribed = false;
  function scheduleTick() {
    if (document.hidden || tickQueued) return;
    tickQueued = setTimeout(() => {
      tickQueued = 0;
      if (document.hidden) return;
      lastTickAt = Date.now();
      tick();
    }, Math.max(0, lastTickAt + TICK_THROTTLE_MS - Date.now()));
  }
  let fallbackObserver = null;
  function subscribeDomChanges() {
    if (domSubscribed || typeof window.__chessEnhancerApi?.onDomChange !== "function") return;
    // Pure text updates (e.g. running clocks) are left to the fallback timer.
    window.__chessEnhancerApi.onDomChange((records) => {
      if (Array.isArray(records) && records.length && records.every((record) => record.type === "characterData")) return;
      scheduleTick();
    });
    domSubscribed = true;
    fallbackObserver?.disconnect();
    fallbackObserver = null;
  }
  subscribeDomChanges();
  if (!domSubscribed) {
    // content.js is normally loaded first; observe the DOM directly until its shared observer exists.
    fallbackObserver = new MutationObserver(() => {
      subscribeDomChanges();
      scheduleTick();
    });
    fallbackObserver.observe(document.documentElement, { childList: true, subtree: true });
  }
  document.addEventListener("visibilitychange", scheduleTick);
  window.addEventListener("resize", scheduleTick);
  setInterval(() => {
    subscribeDomChanges();
    scheduleTick();
  }, TICK_FALLBACK_MS);
})();
