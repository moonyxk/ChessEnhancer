// Runs in the page world (world: MAIN) and gives the content script access to chess.com's board object.
(() => {
  if (window.__chessEnhancerMainLoaded) return;
  window.__chessEnhancerMainLoaded = true;

  const FROM_MAIN = "CHESS_ENHANCER_MAIN";
  const TO_MAIN = "CHESS_ENHANCER_ISOLATED";
  const HEX_COLOR = /^#[0-9a-f]{6}$/i;
  const DEFAULT_ARROW_COLOR = "rgba(255, 170, 0, 0.8)";
  const DEFAULT_HIGHLIGHT_COLOR = "#eb6150";
  const appliedColors = new WeakMap();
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
    return { arrowColor, highlightColor };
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
      if (board.game) applyMarkingColorsToGame(board.game, force);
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
