// Runs in the page world (world: MAIN) and gives the content script access to chess.com's board object.
(() => {
  if (window.__chessEnhancerMainLoaded) return;
  window.__chessEnhancerMainLoaded = true;

  const FROM_MAIN = "CHESS_ENHANCER_MAIN";
  const TO_MAIN = "CHESS_ENHANCER_ISOLATED";
  const HEX_COLOR = /^#[0-9a-f]{6}$/i;
  const DEFAULT_ARROW_COLOR = "rgba(255, 170, 0, 0.8)";
  const DEFAULT_HIGHLIGHT_COLOR = "#eb6150";
  const SVG_NS = "http://www.w3.org/2000/svg";
  const appliedColors = new WeakMap();
  const arrowOrderByBoard = new WeakMap();
  let boundGame = null;
  let boundListener = null;
  let lastState = "";

  const post = (message) => window.postMessage({ source: FROM_MAIN, ...message }, location.origin);
  const getGame = () => document.querySelector("wc-chess-board")?.game ?? null;

  function hexToRgba(hex, alpha = 0.8) {
    const r = Number.parseInt(hex.slice(1, 3), 16);
    const g = Number.parseInt(hex.slice(3, 5), 16);
    const b = Number.parseInt(hex.slice(5, 7), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  function getCustomMarkingColors() {
    const data = document.documentElement?.dataset;
    const arrowColor = HEX_COLOR.test(data?.ceArrowColor || "") ? data.ceArrowColor.toLowerCase() : "";
    const highlightColor = HEX_COLOR.test(data?.ceHighlightColor || "") ? data.ceHighlightColor.toLowerCase() : "";
    const arrowNumbers = data?.ceArrowNumbers === "1";
    return { arrowColor, highlightColor, arrowNumbers };
  }

  function squareCenter(square, flipped) {
    if (typeof square !== "string" || square.length !== 2) return null;
    const file = square.charCodeAt(0) - 96;
    const rank = Number.parseInt(square[1], 10);
    if (file < 1 || file > 8 || rank < 1 || rank > 8) return null;
    const col = flipped ? 8 - file : file - 1;
    const row = flipped ? rank - 1 : 8 - rank;
    return { x: (col + 0.5) * 12.5, y: (row + 0.5) * 12.5, file, rank };
  }

  function arrowBadgePoint(fromSq, toSq, flipped) {
    const from = squareCenter(fromSq, flipped);
    const to = squareCenter(toSq, flipped);
    if (!from || !to) return null;
    const df = Math.abs(from.file - to.file);
    const dr = Math.abs(from.rank - to.rank);
    if ((df === 1 && dr === 2) || (df === 2 && dr === 1)) {
      if (dr === 2) return { x: from.x, y: to.y };
      return { x: to.x, y: from.y };
    }
    return {
      x: from.x + (to.x - from.x) * 0.52,
      y: from.y + (to.y - from.y) * 0.52
    };
  }

  function renderArrowNumbersOnBoard(board) {
    const game = board?.game;
    const { arrowNumbers } = getCustomMarkingColors();
    let svg = board?.querySelector?.(":scope > svg.ce-arrow-numbers");
    if (!game || !arrowNumbers || typeof game.markings?.getAll !== "function") {
      svg?.remove();
      return;
    }
    const allMarkings = game.markings.getAll();
    const arrows = Array.isArray(allMarkings)
      ? allMarkings.filter((item) => item?.type === "arrow" && item?.data?.from && item?.data?.to && !item?.data?.pointerFinger)
      : [];

    let order = arrowOrderByBoard.get(board);
    if (!order) {
      order = [];
      arrowOrderByBoard.set(board, order);
    }
    const activeKeys = new Set(arrows.map((arrow) => arrow.key || `${arrow.data.from}${arrow.data.to}`));
    const nextOrder = order.filter((key) => activeKeys.has(key));
    for (const key of activeKeys) {
      if (!nextOrder.includes(key)) nextOrder.push(key);
    }
    arrowOrderByBoard.set(board, nextOrder);

    if (!arrows.length) {
      svg?.remove();
      return;
    }

    const flipped = Boolean(game.getOptions?.()?.flipped) || board.classList.contains("flipped");
    const arrowByKey = new Map(arrows.map((arrow) => [arrow.key || `${arrow.data.from}${arrow.data.to}`, arrow]));
    const posGroups = new Map();
    nextOrder.forEach((key, index) => {
      const arrow = arrowByKey.get(key);
      if (!arrow) return;
      const pt = arrowBadgePoint(arrow.data.from, arrow.data.to, flipped);
      if (!pt) return;
      const posKey = `${Math.round(pt.x * 10)},${Math.round(pt.y * 10)}`;
      const entry = posGroups.get(posKey) || { x: pt.x, y: pt.y, nums: [] };
      entry.nums.push(index + 1);
      posGroups.set(posKey, entry);
    });

    if (!svg) {
      svg = document.createElementNS(SVG_NS, "svg");
      svg.setAttribute("viewBox", "0 0 100 100");
      svg.setAttribute("class", "ce-arrow-numbers");
      svg.setAttribute("aria-hidden", "true");
      board.appendChild(svg);
    }

    svg.textContent = "";
    for (const { x, y, nums } of posGroups.values()) {
      const label = nums.join(",");
      const g = document.createElementNS(SVG_NS, "g");
      if (label.length <= 2) {
        const circle = document.createElementNS(SVG_NS, "circle");
        circle.setAttribute("class", "ce-arrow-number-bg");
        circle.setAttribute("cx", String(x));
        circle.setAttribute("cy", String(y));
        circle.setAttribute("r", label.length === 1 ? "2.4" : "2.8");
        g.appendChild(circle);
      } else {
        const width = Math.max(5.6, label.length * 1.9 + 2.2);
        const rect = document.createElementNS(SVG_NS, "rect");
        rect.setAttribute("class", "ce-arrow-number-bg");
        rect.setAttribute("x", String(x - width / 2));
        rect.setAttribute("y", String(y - 2.4));
        rect.setAttribute("width", String(width));
        rect.setAttribute("height", "4.8");
        rect.setAttribute("rx", "2.4");
        g.appendChild(rect);
      }
      const text = document.createElementNS(SVG_NS, "text");
      text.setAttribute("class", "ce-arrow-number-text");
      text.setAttribute("x", String(x));
      text.setAttribute("y", String(y));
      text.textContent = label;
      g.appendChild(text);
      svg.appendChild(g);
    }
  }

  function applyMarkingColorsToGame(game, force = false) {
    if (!game || typeof game.getOptions !== "function" || typeof game.setOptions !== "function") return;
    const { arrowColor, highlightColor } = getCustomMarkingColors();
    const prev = appliedColors.get(game);
    if (!force && prev && prev.arrowColor === arrowColor && prev.highlightColor === highlightColor) return;
    appliedColors.set(game, { arrowColor, highlightColor });

    const options = game.getOptions() || {};
    const arrowColors = {
      ...(options.arrowColors || {}),
      default: arrowColor ? hexToRgba(arrowColor, 0.8) : DEFAULT_ARROW_COLOR
    };
    const analysisHighlightColors = {
      ...(options.analysisHighlightColors || {}),
      default: highlightColor || DEFAULT_HIGHLIGHT_COLOR
    };
    game.setOptions({ arrowColors, analysisHighlightColors });

    const markings = game.markings;
    if (markings && typeof markings.getAll === "function") {
      const current = markings.getAll();
      if (Array.isArray(current) && current.length > 0 && typeof markings.removeMany === "function" && typeof markings.addMany === "function") {
        const snapshots = current.map((item) => ({
          ...item,
          data: item?.data ? { ...item.data } : item?.data
        }));
        markings.removeMany(snapshots.map((item) => item.key));
        markings.addMany(snapshots);
      }
    }
  }

  function syncAllBoardColors(force = false) {
    for (const board of document.querySelectorAll("wc-chess-board, .board")) {
      if (board.game) {
        applyMarkingColorsToGame(board.game, force);
        renderArrowNumbersOnBoard(board);
      }
    }
  }

  function readState(game) {
    if (!game) return { hasGame: false, isGameOver: false, result: "*", moveCount: 0, white: "", black: "" };
    const headers = game.getHeaders?.() ?? {};
    const result = game.getResult?.() ?? headers.Result;
    const moves = game.getHistorySANs?.() ?? [];
    return {
      hasGame: true,
      isGameOver: Boolean(game.isGameOver?.()),
      result: typeof result === "string" && result ? result : "*",
      moveCount: Array.isArray(moves) ? moves.length : 0,
      white: typeof headers.White === "string" ? headers.White : "",
      black: typeof headers.Black === "string" ? headers.Black : ""
    };
  }

  function postState(force = false) {
    const state = readState(boundGame);
    const serialized = JSON.stringify(state);
    if (!force && serialized === lastState) return;
    lastState = serialized;
    post({ type: "GAME_STATE", state });
  }

  function bind() {
    syncAllBoardColors();
    const game = getGame();
    if (game === boundGame) return;
    if (boundGame && boundListener && typeof boundGame.offAll === "function") boundGame.offAll(boundListener);
    boundGame = game;
    boundListener = null;
    if (game && typeof game.onAll === "function") {
      boundListener = (event) => {
        if (event?.type === "RendererSet" || event?.type === "Update") {
          const opts = game.getOptions?.();
          const { arrowColor, highlightColor } = getCustomMarkingColors();
          const wantedArrow = arrowColor ? hexToRgba(arrowColor, 0.8) : DEFAULT_ARROW_COLOR;
          const wantedHighlight = highlightColor || DEFAULT_HIGHLIGHT_COLOR;
          if (opts?.arrowColors?.default !== wantedArrow || opts?.analysisHighlightColors?.default !== wantedHighlight) {
            applyMarkingColorsToGame(game, true);
          }
        }
        for (const board of document.querySelectorAll("wc-chess-board, .board")) {
          if (board.game) renderArrowNumbersOnBoard(board);
        }
        postState();
      };
      game.onAll(boundListener);
    }
    postState(true);
  }

  function currentPgn() {
    const pgn = getGame()?.getPGN?.();
    if (typeof pgn !== "string") return "";
    return pgn
      .replace(/\r\n?/g, "\n")
      .replace(/\{[^}]*\}/g, "")
      .replace(/[ \t]+\n/g, "\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
  }

  window.addEventListener("message", (event) => {
    if (event.source !== window || event.origin !== location.origin || event.data?.source !== TO_MAIN) return;
    const { action } = event.data;
    if (action === "STATE_REQUEST") postState(true);
    else if (action === "MARKING_COLORS") syncAllBoardColors(true);
    else if (action === "PGN_REQUEST" && Number.isSafeInteger(event.data.id)) {
      post({ type: "PGN", pgn: currentPgn(), id: event.data.id });
    }
  });

  bind();
  setInterval(bind, 750);
})();
