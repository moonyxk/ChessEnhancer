// Läuft in der Seitenwelt (world: MAIN) und gibt dem Content-Script Zugriff auf das Brett-Objekt von chess.com.
(() => {
  if (window.__chessEnhancerMainLoaded) return;
  window.__chessEnhancerMainLoaded = true;

  const FROM_MAIN = "CHESS_ENHANCER_MAIN";
  const TO_MAIN = "CHESS_ENHANCER_ISOLATED";
  const LOW_TIME_SOUND = "tenseconds";

  let lowTimeReplacement = false;
  let boundGame = null;
  let boundListener = null;
  let lastState = "";
  const patchedSounds = new WeakSet();

  const post = (message) => window.postMessage({ source: FROM_MAIN, ...message }, location.origin);
  const getGame = () => document.querySelector("wc-chess-board")?.game ?? null;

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

  function patchSounds(game) {
    const sounds = game?.sounds?.getSoundsInstance?.();
    if (!sounds || patchedSounds.has(sounds)) return;
    const originalPlay = sounds.play;
    if (typeof originalPlay !== "function") return;
    sounds.play = function (sound, ...rest) {
      if (lowTimeReplacement && sound === LOW_TIME_SOUND) {
        post({ type: "LOW_TIME" });
        return undefined;
      }
      return originalPlay.call(this, sound, ...rest);
    };
    patchedSounds.add(sounds);
  }

  function bind() {
    const game = getGame();
    patchSounds(game);
    if (game === boundGame) return;
    if (boundGame && boundListener && typeof boundGame.offAll === "function") boundGame.offAll(boundListener);
    boundGame = game;
    boundListener = null;
    if (game && typeof game.onAll === "function") {
      boundListener = () => postState();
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
    else if (action === "PGN_REQUEST" && Number.isSafeInteger(event.data.id)) {
      post({ type: "PGN", pgn: currentPgn(), id: event.data.id });
    } else if (action === "LOW_TIME_REPLACEMENT" && typeof event.data.enabled === "boolean") {
      lowTimeReplacement = event.data.enabled;
    }
  });

  setInterval(bind, 750);
})();
