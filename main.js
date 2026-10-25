// Runs in the page world (world: MAIN) and gives the content script access to chess.com's board object.
(() => {
  if (window.__chessEnhancerMainLoaded) return;
  window.__chessEnhancerMainLoaded = true;

  const FROM_MAIN = "CHESS_ENHANCER_MAIN";
  const TO_MAIN = "CHESS_ENHANCER_ISOLATED";
  const HEX_COLOR = /^#[0-9a-f]{6}$/i;
  const DEFAULT_ARROW_COLORS = {
    default: "rgba(255, 170, 0, 0.8)",
    ctrl: "rgba(248, 85, 63, 0.8)",
    shift: "rgba(159, 207, 63, 0.8)",
    alt: "rgba(72, 193, 249, 0.8)"
  };
  const DEFAULT_HIGHLIGHT_COLORS = {
    default: "#eb6150",
    ctrl: "#ffaa00",
    shift: "#acce59",
    alt: "#52b0dc"
  };
  const LICHESS_BRUSH_COLORS = {
    none: "#15781b",
    default: "#15781b",
    shift: "#882020",
    ctrl: "#e68f00",
    alt: "#003088"
  };
  const LICHESS_MOVE_HIGHLIGHTS = {
    move: { color: "#9bc700", opacity: 0.41 },
    SelectionHiglight: { color: "#14551e", opacity: 0.5 },
    premove: { color: "#141e55", opacity: 0.5 }
  };
  const SOUND_PACKS = new Set(["standard", "futuristic", "lisp", "nes", "piano", "robot", "sfx", "woodland"]);
  const TRANSPARENT_COLOR = "rgba(0, 0, 0, 0)";
  const SVG_NS = "http://www.w3.org/2000/svg";
  const BOARD_SELECTOR = "wc-chess-board, .board";
  const CE_HIDDEN_ATTR = "data-ce-hidden";
  const appliedColors = new WeakMap();
  const originalHighlightOptions = new WeakMap();
  const syncedGames = new WeakSet();
  const observedBoards = new WeakMap();
  const arrowOrderByBoard = new WeakMap();
  const lichessRenderState = new WeakMap();
  const arrowNumbersRenderState = new WeakMap();
  const liveRenderState = new WeakMap();
  let inMarkingsChange = false;
  const soundRawCache = new Map();
  const soundBufferCache = new Map();
  let lastGameEndSoundAt = 0;
  let audioCtx = null;
  let userInteracted = false;
  let boundGame = null;
  let boundListener = null;
  let lastState = "";

  const markUserInteracted = () => {
    userInteracted = true;
    if (audioCtx && audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
  };
  for (const evt of ["pointerdown", "keydown", "touchstart", "mousedown"]) {
    window.addEventListener(evt, markUserInteracted, { capture: true, passive: true });
  }

  const post = (message) => window.postMessage({ source: FROM_MAIN, ...message }, location.origin);
  const getGame = () => document.querySelector("wc-chess-board")?.game ?? null;

  function hexToRgba(hex, alpha = 0.8) {
    const r = Number.parseInt(hex.slice(1, 3), 16);
    const g = Number.parseInt(hex.slice(3, 5), 16);
    const b = Number.parseInt(hex.slice(5, 7), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  function isAnalysisOrReviewPage() {
    if (/^\/(?:analysis|a|drills|practice)(?:\/|$)/i.test(location.pathname)) return true;
    const params = new URLSearchParams(location.search);
    const tab = params.get("tab") || "";
    if (/^(?:analysis|review)$/i.test(tab)) return true;
    return /^\/(?:game|live)(?:\/|$)/i.test(location.pathname) && /\/(?:analysis|review)(?:\/|$)/i.test(location.pathname);
  }

  function getCustomMarkingColors() {
    const data = document.documentElement?.dataset;
    const disableCustomMarkings = isAnalysisOrReviewPage();
    const arrowColor = !disableCustomMarkings && HEX_COLOR.test(data?.ceArrowColor || "") ? data.ceArrowColor.toLowerCase() : "";
    const highlightColor = !disableCustomMarkings && HEX_COLOR.test(data?.ceHighlightColor || "") ? data.ceHighlightColor.toLowerCase() : "";
    const arrowStyle = !disableCustomMarkings && data?.ceArrowStyle === "lichess" ? "lichess" : "";
    const squareStyle = !disableCustomMarkings && data?.ceSquareStyle === "lichess" ? "lichess" : "";
    const moveHighlightStyle = data?.ceMoveHighlightStyle === "lichess" ? "lichess" : "";
    const soundPack = SOUND_PACKS.has(data?.ceSoundPack || "") ? data.ceSoundPack : "";
    const snapMode = data?.ceSnapMode === "legal" ? "legal" : "lichess";
    const liveArrows = data?.ceLiveArrows === "1";
    const snapArrows = data?.ceSnapArrows === "1";
    const arrowNumbers = data?.ceArrowNumbers === "1";
    const extUrl = data?.ceExtUrl || "";
    return { arrowColor, highlightColor, arrowStyle, squareStyle, moveHighlightStyle, soundPack, snapMode, liveArrows, snapArrows, arrowNumbers, extUrl, disableCustomMarkings };
  }

  function hasUserActivation() {
    if (userInteracted) return true;
    const ua = navigator.userActivation;
    return Boolean(ua && (ua.hasBeenActive || ua.isActive));
  }

  function getAudioContext() {
    if (!hasUserActivation()) return null;
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) audioCtx = new Ctx();
    }
    if (audioCtx && audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function fetchSoundBytes(pack, file) {
    const { extUrl } = getCustomMarkingColors();
    if (!extUrl || !SOUND_PACKS.has(pack)) return Promise.resolve(null);
    const cacheKey = `${pack}/${file}`;
    if (!soundRawCache.has(cacheKey)) {
      const url = `${extUrl}assets/sounds/${pack}/${file}.mp3`;
      const pending = fetch(url)
        .then((res) => (res.ok ? res.arrayBuffer() : Promise.reject(new Error(`HTTP ${res.status}`))))
        .catch(() => null)
        .then((buf) => {
          if (!buf && soundRawCache.get(cacheKey) === pending) soundRawCache.delete(cacheKey);
          return buf;
        });
      soundRawCache.set(cacheKey, pending);
    }
    return soundRawCache.get(cacheKey);
  }

  function loadLichessSound(pack, file) {
    if (!SOUND_PACKS.has(pack)) return Promise.resolve(null);
    const cacheKey = `${pack}/${file}`;
    if (!soundBufferCache.has(cacheKey)) {
      const ctx = getAudioContext();
      if (!ctx) return Promise.resolve(null);
      const pending = fetchSoundBytes(pack, file)
        .then((buf) => (buf ? ctx.decodeAudioData(buf.slice(0)) : null))
        .catch(() => null)
        .then((decoded) => {
          // Never keep a failed load cached, so a later play can retry.
          if (!decoded && soundBufferCache.get(cacheKey) === pending) soundBufferCache.delete(cacheKey);
          return decoded;
        });
      soundBufferCache.set(cacheKey, pending);
    }
    return soundBufferCache.get(cacheKey);
  }

  function playLichessFile(pack, file, volume = 0.85) {
    if (!SOUND_PACKS.has(pack)) return;
    const ctx = getAudioContext();
    if (!ctx) return;
    loadLichessSound(pack, file).then((buffer) => {
      if (!buffer) return;
      try {
        const source = ctx.createBufferSource();
        const gain = ctx.createGain();
        gain.gain.value = volume;
        source.buffer = buffer;
        source.connect(gain);
        gain.connect(ctx.destination);
        source.start(0);
      } catch {
        // Ignore playback errors when context is locked
      }
    });
  }

  function preloadSoundPack(pack) {
    if (!SOUND_PACKS.has(pack)) return;
    const files = ["Move", "Capture", "Check", "GenericNotify", "LowTime", "Error", "Confirmation", "Victory", "Defeat", "Draw"];
    for (const file of files) {
      fetchSoundBytes(pack, file);
    }
  }

  // Replacement playback is only possible with a configured pack, the extension URL, and an audio context.
  function canPlayReplacementSounds(soundPack) {
    if (!soundPack || !SOUND_PACKS.has(soundPack)) return false;
    if (!getCustomMarkingColors().extUrl) return false;
    return Boolean(getAudioContext());
  }

  function playLichessForChesscomCode(code, game) {
    const { soundPack } = getCustomMarkingColors();
    if (!canPlayReplacementSounds(soundPack)) return false;
    switch (code) {
      case "move-self":
      case "move-opponent":
      case "promote":
        playLichessFile(soundPack, "Move");
        return true;
      case "castle":
        playLichessFile(soundPack, "Move");
        return true;
      case "capture":
        playLichessFile(soundPack, "Capture");
        return true;
      case "move-check": {
        const node = game?.getSelectedNode?.();
        const isCap = Boolean(node && (node.san?.includes("x") || (typeof node.flags === "number" && (node.flags & 1) === 1)));
        playLichessFile(soundPack, isCap ? "Capture" : "Move");
        playLichessFile(soundPack, "Check");
        return true;
      }
      case "premove":
        playLichessFile(soundPack, "Confirmation", 0.65);
        return true;
      case "illegal":
        playLichessFile(soundPack, "Error");
        return true;
      case "tenseconds":
        playLichessFile(soundPack, "LowTime");
        return true;
      case "game-start":
      case "notify":
        playLichessFile(soundPack, "GenericNotify");
        return true;
      case "game-end": {
        const now = Date.now();
        if (now - lastGameEndSoundAt < 1500) return true;
        lastGameEndSoundAt = now;
        const headers = game?.getHeaders?.() ?? {};
        const result = game?.getResult?.() ?? headers.Result ?? "";
        const playingAs = game?.getPlayingAs?.();
        if (result === "1/2-1/2") {
          playLichessFile(soundPack, "Draw");
        } else if ((result === "1-0" && playingAs === 1) || (result === "0-1" && playingAs === 2)) {
          playLichessFile(soundPack, "Victory");
        } else if ((result === "1-0" && playingAs === 2) || (result === "0-1" && playingAs === 1)) {
          playLichessFile(soundPack, "Defeat");
        } else {
          playLichessFile(soundPack, "GenericNotify");
        }
        return true;
      }
      default:
        playLichessFile(soundPack, "GenericNotify");
        return true;
    }
  }

  let liveDrawState = null;

  function eventModifierKey(event) {
    if (event.altKey || event.metaKey) return "alt";
    if (event.ctrlKey) return "ctrl";
    if (event.shiftKey) return "shift";
    return "none";
  }

  function resolveChesscomColor(kind, keyPressed, customArrowColor, customHighlightColor) {
    const key = keyPressed && keyPressed !== "none" ? keyPressed : "default";
    if (kind === "arrow") {
      if (key === "default" && customArrowColor) return hexToRgba(customArrowColor, 0.8);
      return DEFAULT_ARROW_COLORS[key] || DEFAULT_ARROW_COLORS.default;
    }
    if (key === "default" && customHighlightColor) return customHighlightColor;
    return DEFAULT_HIGHLIGHT_COLORS[key] || DEFAULT_HIGHLIGHT_COLORS.default;
  }

  function buildChesscomArrowPolygon(from, to) {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const df = Math.abs(from.file - to.file);
    const dr = Math.abs(from.rank - to.rank);
    const isKnight = (df === 1 && dr === 2) || (df === 2 && dr === 1);
    const halfBody = 2.75 / 2;
    const headHeight = 4.5;
    const headHalf = 6.5 / 2;
    const tailPad = 4.5;
    const polygon = document.createElementNS(SVG_NS, "polygon");

    if (isKnight) {
      const slope = dy / dx;
      const shaftDist = 25;
      const u = tailPad;
      const d = shaftDist;
      const f = d + halfBody;
      const m = 12.5;
      const h = m - headHeight;
      const pts = [
        [-halfBody, u],
        [-halfBody, f],
        [h, f],
        [h, d + headHalf],
        [m, d],
        [h, d - headHalf],
        [h, d - halfBody],
        [halfBody, d - halfBody],
        [halfBody, u]
      ].map(([px, py]) => `${from.x + px} ${from.y + py}`).join(", ");
      let deg = 0;
      if (slope === 2) deg = from.x > to.x ? 180 : 0;
      else if (slope === -2) deg = from.x > to.x ? 0 : 180;
      else if (slope === 0.5 || slope === -0.5) deg = from.x > to.x ? 90 : 270;
      let transform = `rotate(${deg} ${from.x} ${from.y})`;
      if (slope === 0.5 || slope === -2) transform += ` scale(-1, 1) translate(-${2 * from.x}, 0)`;
      polygon.setAttribute("points", pts);
      polygon.setAttribute("transform", transform);
      return polygon;
    }

    const len = Math.hypot(dx, dy);
    const u = len - headHeight;
    const pts = [
      [-halfBody, tailPad],
      [-halfBody, u],
      [-headHalf, u],
      [0, len],
      [headHalf, u],
      [halfBody, u],
      [halfBody, tailPad]
    ].map(([px, py]) => `${from.x + px} ${from.y + py}`).join(", ");
    const deg = (Math.atan2(dy, dx) * 180) / Math.PI - 90;
    polygon.setAttribute("points", pts);
    polygon.setAttribute("transform", `rotate(${deg} ${from.x} ${from.y})`);
    return polygon;
  }

  function squareAtClientPoint(board, clientX, clientY) {
    const rect = board?.getBoundingClientRect?.();
    if (!rect || rect.width <= 0 || rect.height <= 0) return null;
    if (clientX < rect.left || clientX > rect.right || clientY < rect.top || clientY > rect.bottom) return null;
    const col = Math.min(7, Math.max(0, Math.floor(((clientX - rect.left) / rect.width) * 8)));
    const row = Math.min(7, Math.max(0, Math.floor(((clientY - rect.top) / rect.height) * 8)));
    const flipped = Boolean(board.game?.getOptions?.()?.flipped) || board.classList.contains("flipped");
    const file = flipped ? 8 - col : col + 1;
    const rank = flipped ? row + 1 : 8 - row;
    return `${String.fromCharCode(96 + file)}${rank}`;
  }

  function squareCenterClientPoint(board, square) {
    const rect = board?.getBoundingClientRect?.();
    if (!rect || rect.width <= 0 || rect.height <= 0) return null;
    const flipped = Boolean(board.game?.getOptions?.()?.flipped) || board.classList.contains("flipped");
    const center = squareCenter(square, flipped);
    if (!center) return null;
    return {
      x: rect.left + (center.x / 100) * rect.width,
      y: rect.top + (center.y / 100) * rect.height
    };
  }

  function getPieceMapOnBoard(game) {
    const map = {};
    if (!game) return map;
    try {
      const rawPieces = typeof game.getPieces === "function" ? game.getPieces() : null;
      const col = typeof rawPieces?.getCollection === "function" ? rawPieces.getCollection() : rawPieces;
      if (col && typeof col === "object") {
        for (const [sq, p] of Object.entries(col)) {
          if (p && typeof p.type === "string" && p.color !== undefined) {
            const c = p.color === 1 || p.color === "w" || p.color === "white" ? "w" : "b";
            map[sq] = { type: p.type.toLowerCase(), color: c };
          }
        }
      }
      if (Object.keys(map).length > 0) return map;
    } catch {
      // Fallback to FEN parsing
    }
    try {
      const fen = typeof game.getFEN === "function" ? game.getFEN() : "";
      const placement = typeof fen === "string" ? fen.split(" ")[0] : "";
      if (placement) {
        const rows = placement.split("/");
        for (let r = 0; r < rows.length && r < 8; r += 1) {
          const rank = 8 - r;
          let file = 1;
          for (const ch of rows[r]) {
            if (ch >= "1" && ch <= "8") {
              file += Number.parseInt(ch, 10);
            } else if (file <= 8) {
              const sq = `${String.fromCharCode(96 + file)}${rank}`;
              map[sq] = { type: ch.toLowerCase(), color: ch === ch.toUpperCase() ? "w" : "b" };
              file += 1;
            }
          }
        }
      }
    } catch {
      // Ignore FEN parse errors
    }
    return map;
  }

  function getPieceTargetsForSquare(game, orig) {
    const targets = new Set([orig]);
    if (!game || typeof orig !== "string" || orig.length !== 2) return targets;
    const pieces = getPieceMapOnBoard(game);
    const piece = pieces[orig];
    if (!piece) return targets;

    try {
      const turn = typeof game.getTurn === "function" ? game.getTurn() : null;
      const turnColor = turn === 1 || turn === "w" || turn === "white" ? "w" : (turn === 2 || turn === "b" || turn === "black" ? "b" : null);
      if (turnColor === piece.color) {
        const legal = typeof game.getLegalMovesForSquare === "function" ? game.getLegalMovesForSquare(orig) : null;
        if (Array.isArray(legal) && legal.length > 0) {
          for (const item of legal) {
            const sq = typeof item === "string" ? item : item?.to;
            if (typeof sq === "string" && sq.length === 2) targets.add(sq);
          }
          if (targets.size > 1) return targets;
        }
      }
    } catch {
      // Fallback to piece-specific move generation
    }

    const origFile = orig.charCodeAt(0) - 96;
    const origRank = Number.parseInt(orig[1], 10);
    if (origFile < 1 || origFile > 8 || origRank < 1 || origRank > 8) return targets;
    const toSq = (f, r) => `${String.fromCharCode(96 + f)}${r}`;
    const inBounds = (f, r) => f >= 1 && f <= 8 && r >= 1 && r <= 8;
    const addRay = (df, dr) => {
      let f = origFile + df;
      let r = origRank + dr;
      while (inBounds(f, r)) {
        const sq = toSq(f, r);
        const occ = pieces[sq];
        if (!occ) {
          targets.add(sq);
        } else {
          if (occ.color !== piece.color) targets.add(sq);
          break;
        }
        f += df;
        r += dr;
      }
    };

    switch (piece.type) {
      case "p": {
        const dir = piece.color === "w" ? 1 : -1;
        const startRank = piece.color === "w" ? 2 : 7;
        const oneRank = origRank + dir;
        if (inBounds(origFile, oneRank)) {
          const oneSq = toSq(origFile, oneRank);
          if (!pieces[oneSq]) {
            targets.add(oneSq);
            const twoRank = origRank + 2 * dir;
            if (origRank === startRank && inBounds(origFile, twoRank)) {
              const twoSq = toSq(origFile, twoRank);
              if (!pieces[twoSq]) targets.add(twoSq);
            }
          }
          for (const df of [-1, 1]) {
            const capFile = origFile + df;
            if (!inBounds(capFile, oneRank)) continue;
            const capSq = toSq(capFile, oneRank);
            const occ = pieces[capSq];
            if (occ && occ.color !== piece.color) {
              targets.add(capSq);
            } else {
              const epRank = piece.color === "w" ? 5 : 4;
              const adjSq = toSq(capFile, origRank);
              const adj = pieces[adjSq];
              if (origRank === epRank && !occ && adj && adj.color !== piece.color && adj.type === "p") {
                targets.add(capSq);
              }
            }
          }
        }
        break;
      }
      case "n": {
        for (const [df, dr] of [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]]) {
          const f = origFile + df;
          const r = origRank + dr;
          if (!inBounds(f, r)) continue;
          const sq = toSq(f, r);
          if (pieces[sq]?.color !== piece.color) targets.add(sq);
        }
        break;
      }
      case "b":
        for (const [df, dr] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) addRay(df, dr);
        break;
      case "r":
        for (const [df, dr] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) addRay(df, dr);
        break;
      case "q":
        for (const [df, dr] of [[-1, -1], [-1, 1], [1, -1], [1, 1], [-1, 0], [1, 0], [0, -1], [0, 1]]) addRay(df, dr);
        break;
      case "k": {
        for (let df = -1; df <= 1; df += 1) {
          for (let dr = -1; dr <= 1; dr += 1) {
            if (df === 0 && dr === 0) continue;
            const f = origFile + df;
            const r = origRank + dr;
            if (!inBounds(f, r)) continue;
            const sq = toSq(f, r);
            if (pieces[sq]?.color !== piece.color) targets.add(sq);
          }
        }
        const homeRank = piece.color === "w" ? 1 : 8;
        if (origFile === 5 && origRank === homeRank) {
          if (!pieces[toSq(6, homeRank)] && !pieces[toSq(7, homeRank)] && pieces[toSq(8, homeRank)]?.type === "r" && pieces[toSq(8, homeRank)]?.color === piece.color) {
            targets.add(toSq(7, homeRank));
          }
          if (!pieces[toSq(4, homeRank)] && !pieces[toSq(3, homeRank)] && !pieces[toSq(2, homeRank)] && pieces[toSq(1, homeRank)]?.type === "r" && pieces[toSq(1, homeRank)]?.color === piece.color) {
            targets.add(toSq(3, homeRank));
          }
        }
        break;
      }
      default:
        break;
    }
    return targets;
  }

  function getSnappedSquareAtClientPoint(board, orig, clientX, clientY, snapMode = "lichess") {
    if (typeof orig !== "string" || orig.length !== 2) return null;
    const origFile = orig.charCodeAt(0) - 96;
    const origRank = Number.parseInt(orig[1], 10);
    if (origFile < 1 || origFile > 8 || origRank < 1 || origRank > 8) return null;

    if (snapMode === "legal") {
      const legalTargets = getPieceTargetsForSquare(board?.game, orig);
      // Without a piece or any other legal target, fall back to geometric (Lichess-style) snapping.
      if (legalTargets.size > 1) {
        let bestSq = orig;
        let bestDist = Infinity;
        for (const sq of legalTargets) {
          const pt = squareCenterClientPoint(board, sq);
          if (!pt) continue;
          const dist = (pt.x - clientX) ** 2 + (pt.y - clientY) ** 2;
          if (dist < bestDist) {
            bestDist = dist;
            bestSq = sq;
          }
        }
        return bestSq;
      }
    }

    let bestSq = orig;
    let bestDist = Infinity;
    for (let file = 1; file <= 8; file += 1) {
      for (let rank = 1; rank <= 8; rank += 1) {
        const df = Math.abs(origFile - file);
        const dr = Math.abs(origRank - rank);
        const isQueenOrSame = df === 0 || dr === 0 || df === dr;
        const isKnight = (df === 1 && dr === 2) || (df === 2 && dr === 1);
        if (!isQueenOrSame && !isKnight) continue;
        const sq = `${String.fromCharCode(96 + file)}${rank}`;
        const pt = squareCenterClientPoint(board, sq);
        if (!pt) continue;
        const dist = (pt.x - clientX) ** 2 + (pt.y - clientY) ** 2;
        if (dist < bestDist) {
          bestDist = dist;
          bestSq = sq;
        }
      }
    }
    return bestSq;
  }

  function ensureSvgDefs(svg) {
    let defs = svg.querySelector(":scope > defs");
    if (!defs) {
      defs = document.createElementNS(SVG_NS, "defs");
      svg.insertBefore(defs, svg.firstChild);
    }
    return defs;
  }

  function ensureArrowMarker(svg, prefix, color) {
    const defs = ensureSvgDefs(svg);
    const id = `${prefix}-${color.replace(/[^a-z0-9]/gi, "")}`;
    let marker = defs.querySelector(`#${id}`);
    if (!marker) {
      marker = document.createElementNS(SVG_NS, "marker");
      marker.setAttribute("id", id);
      marker.setAttribute("orient", "auto");
      marker.setAttribute("overflow", "visible");
      marker.setAttribute("markerWidth", "4");
      marker.setAttribute("markerHeight", "4");
      marker.setAttribute("refX", "2.05");
      marker.setAttribute("refY", "2");
      const path = document.createElementNS(SVG_NS, "path");
      path.setAttribute("d", "M0,0 V4 L3,2 Z");
      path.setAttribute("fill", color);
      marker.appendChild(path);
      defs.appendChild(marker);
    }
    return id;
  }

  function ensureSvgGroup(svg, className) {
    let g = svg.querySelector(`:scope > g.${className}`);
    if (!g) {
      g = document.createElementNS(SVG_NS, "g");
      g.setAttribute("class", className);
      svg.appendChild(g);
    }
    return g;
  }

  function renderLiveMarking() {
    if (!liveDrawState?.board) return;
    const { board, orig, curSq, keyPressed } = liveDrawState;
    const { arrowColor, highlightColor, arrowStyle, squareStyle, liveArrows } = getCustomMarkingColors();
    let svg = board.querySelector?.(":scope > svg.ce-live-marking");
    if (!liveArrows || !orig || !curSq || orig === curSq) {
      if (svg) svg.querySelector(":scope > g.ce-live-content")?.replaceChildren();
      liveRenderState.delete(board);
      return;
    }

    const flipped = Boolean(board.game?.getOptions?.()?.flipped) || board.classList.contains("flipped");
    const from = squareCenter(orig, flipped);
    const to = squareCenter(curSq, flipped);
    if (!from || !to) {
      if (svg) svg.querySelector(":scope > g.ce-live-content")?.replaceChildren();
      liveRenderState.delete(board);
      return;
    }

    const isLichessArrow = arrowStyle === "lichess";
    const isLichessSquare = squareStyle === "lichess";
    const sig = `${orig}:${curSq}:${keyPressed}:${flipped ? 1 : 0}:${isLichessArrow ? 1 : 0}:${isLichessSquare ? 1 : 0}:${arrowColor}:${highlightColor}`;
    if (svg && svg.parentNode === board && liveRenderState.get(board) === sig) {
      return;
    }
    liveRenderState.set(board, sig);

    if (!svg) {
      svg = document.createElementNS(SVG_NS, "svg");
      svg.setAttribute("viewBox", "0 0 100 100");
      svg.setAttribute("class", "ce-live-marking");
      svg.setAttribute("aria-hidden", "true");
      const numbersSvg = board.querySelector(":scope > svg.ce-arrow-numbers");
      if (numbersSvg) board.insertBefore(svg, numbersSvg);
      else board.appendChild(svg);
    }

    const contentGroup = ensureSvgGroup(svg, "ce-live-content");

    if (isLichessArrow) {
      const color = resolveLichessColor({ keyPressed }, arrowColor);
      const markerId = ensureArrowMarker(svg, "ce-lh-live-head", color);
      const margin = (10 / 64) * 12.5;
      const dx = to.x - from.x;
      const dy = to.y - from.y;
      const angle = Math.atan2(dy, dx);
      let line = contentGroup.querySelector(":scope > line");
      if (!line || contentGroup.children.length !== 1) {
        line = document.createElementNS(SVG_NS, "line");
        line.setAttribute("stroke-width", "1.953125");
        line.setAttribute("stroke-linecap", "round");
        line.setAttribute("opacity", "1");
        contentGroup.replaceChildren(line);
      }
      line.setAttribute("stroke", color);
      line.setAttribute("marker-end", `url(#${markerId})`);
      line.setAttribute("x1", String(from.x));
      line.setAttribute("y1", String(from.y));
      line.setAttribute("x2", String(to.x - Math.cos(angle) * margin));
      line.setAttribute("y2", String(to.y - Math.sin(angle) * margin));
    } else {
      const color = resolveChesscomColor("arrow", keyPressed, arrowColor, highlightColor);
      const polygon = buildChesscomArrowPolygon(from, to);
      polygon.setAttribute("fill", color);
      polygon.setAttribute("opacity", "0.8");
      contentGroup.replaceChildren(polygon);
    }
  }

  function clearLiveMarking() {
    if (liveDrawState?.board) {
      const svg = liveDrawState.board.querySelector?.(":scope > svg.ce-live-marking");
      if (svg) svg.querySelector(":scope > g.ce-live-content")?.replaceChildren();
      liveRenderState.delete(liveDrawState.board);
    }
    liveDrawState = null;
  }

  window.addEventListener("pointerdown", (event) => {
    const colors = getCustomMarkingColors();
    if (colors.soundPack) getAudioContext();
    const board = event.target?.closest?.(BOARD_SELECTOR);
    if (board?.game) {
      applyMarkingColorsToGame(board.game, needsMarkingResync(board.game, colors));
    }
    if (event.button === 0 && liveDrawState) {
      clearLiveMarking();
      return;
    }
    if (event.button !== 2) return;
    const { liveArrows, snapArrows } = colors;
    if (!liveArrows && !snapArrows) return;
    if (!board?.game) return;
    const opts = board.game.getOptions?.();
    if (opts && (opts.enabled === false || opts.disableUserMarkings)) return;
    const orig = squareAtClientPoint(board, event.clientX, event.clientY);
    if (!orig) return;
    liveDrawState = {
      board,
      orig,
      curSq: orig,
      canSnap: Boolean(snapArrows),
      keyPressed: eventModifierKey(event)
    };
    renderLiveMarking();
  }, true);

  window.addEventListener("pointermove", (event) => {
    if (!liveDrawState) return;
    if ((event.buttons & 2) === 0) {
      clearLiveMarking();
      return;
    }
    const rawSq = squareAtClientPoint(liveDrawState.board, event.clientX, event.clientY);
    if (!rawSq) liveDrawState.canSnap = false;
    const { snapArrows, snapMode } = getCustomMarkingColors();
    const shouldSnap = Boolean(snapArrows && liveDrawState.canSnap && rawSq);
    const sq = shouldSnap
      ? getSnappedSquareAtClientPoint(liveDrawState.board, liveDrawState.orig, event.clientX, event.clientY, snapMode)
      : rawSq;
    const keyPressed = eventModifierKey(event);
    if (sq === liveDrawState.curSq && keyPressed === liveDrawState.keyPressed) return;
    liveDrawState.curSq = sq;
    liveDrawState.keyPressed = keyPressed;
    renderLiveMarking();
  }, true);

  window.addEventListener("pointerup", (event) => {
    if (!liveDrawState) return;
    const { board, orig, curSq, canSnap } = liveDrawState;
    const { snapArrows, snapMode } = getCustomMarkingColors();
    if (event.button === 2 && snapArrows && canSnap && board && orig) {
      const rawSq = squareAtClientPoint(board, event.clientX, event.clientY);
      if (rawSq) {
        const snappedSq = getSnappedSquareAtClientPoint(board, orig, event.clientX, event.clientY, snapMode);
        const pt = snappedSq ? squareCenterClientPoint(board, snappedSq) : null;
        if (pt) {
          try {
            Object.defineProperty(event, "clientX", { value: Math.round(pt.x), configurable: true });
            Object.defineProperty(event, "clientY", { value: Math.round(pt.y), configurable: true });
          } catch {
            // Ignore if browser disallows property override
          }
        }
      }
    }
    if (!curSq || orig === curSq) {
      clearLiveMarking();
      return;
    }
    requestAnimationFrame(() => {
      if (liveDrawState) clearLiveMarking();
    });
  }, true);

  window.addEventListener("pointercancel", () => {
    if (liveDrawState) clearLiveMarking();
  }, true);

  window.addEventListener("blur", () => {
    if (liveDrawState) clearLiveMarking();
  });

  function squareCenter(square, flipped) {
    if (typeof square !== "string" || square.length !== 2) return null;
    const file = square.charCodeAt(0) - 96;
    const rank = Number.parseInt(square[1], 10);
    if (file < 1 || file > 8 || rank < 1 || rank > 8) return null;
    const col = flipped ? 8 - file : file - 1;
    const row = flipped ? rank - 1 : 8 - rank;
    return { x: (col + 0.5) * 12.5, y: (row + 0.5) * 12.5, file, rank };
  }

  function arrowBadgePoint(fromSq, toSq, flipped, straightKnight = false) {
    const from = squareCenter(fromSq, flipped);
    const to = squareCenter(toSq, flipped);
    if (!from || !to) return null;
    if (!straightKnight) {
      const df = Math.abs(from.file - to.file);
      const dr = Math.abs(from.rank - to.rank);
      if ((df === 1 && dr === 2) || (df === 2 && dr === 1)) {
        if (dr === 2) return { x: from.x, y: to.y };
        return { x: to.x, y: from.y };
      }
    }
    return {
      x: from.x + (to.x - from.x) * 0.52,
      y: from.y + (to.y - from.y) * 0.52
    };
  }

  function resolveLichessColor(data, customColor) {
    const key = data?.keyPressed || "none";
    if ((key === "none" || key === "default") && customColor) return customColor;
    if (LICHESS_BRUSH_COLORS[key]) return LICHESS_BRUSH_COLORS[key];
    if (typeof data?.color === "string" && data.color && data.color !== TRANSPARENT_COLOR) return data.color;
    return customColor || LICHESS_BRUSH_COLORS.default;
  }

  const NATIVE_ARROW_HIDE_STYLES = [["opacity", "0"], ["visibility", "hidden"], ["pointer-events", "none"]];
  const NATIVE_HIGHLIGHT_HIDE_STYLES = [["opacity", "0"], ["visibility", "hidden"], ["background-color", "transparent"], ["display", "none"]];

  function hideNativeEl(el, styles) {
    for (const [prop, value] of styles) {
      if (el.style.getPropertyValue(prop) !== value || el.style.getPropertyPriority(prop) !== "important") {
        el.style.setProperty(prop, value, "important");
      }
    }
    if (!el.hasAttribute(CE_HIDDEN_ATTR)) el.setAttribute(CE_HIDDEN_ATTR, "1");
  }

  function unhideNativeEl(el, styles) {
    if (!el.hasAttribute(CE_HIDDEN_ATTR)) return;
    for (const [prop] of styles) el.style.removeProperty(prop);
    el.removeAttribute(CE_HIDDEN_ATTR);
  }

  function syncBoardNativeDomMarkings(board) {
    if (!board) return;
    const { arrowColor, highlightColor, arrowStyle, squareStyle, moveHighlightStyle, disableCustomMarkings } = getCustomMarkingColors();
    const isLichessArrow = arrowStyle === "lichess";
    const isLichessSquare = squareStyle === "lichess";
    const isLichessMoveHi = moveHighlightStyle === "lichess";

    // Only undo inline styles this extension set itself (marked with CE_HIDDEN_ATTR); never strip Chess.com's own.
    for (const nativeArrowEl of board.querySelectorAll?.("svg.arrows, svg.arrows polygon, svg.arrows [data-arrow], .arrow") || []) {
      if (isLichessArrow) {
        hideNativeEl(nativeArrowEl, NATIVE_ARROW_HIDE_STYLES);
      } else {
        unhideNativeEl(nativeArrowEl, NATIVE_ARROW_HIDE_STYLES);
        if (!disableCustomMarkings && arrowColor && (nativeArrowEl.matches?.("[data-arrow], polygon, .arrow") || nativeArrowEl.tagName?.toLowerCase() === "polygon")) {
          const styleAttr = (nativeArrowEl.getAttribute("style") || "").toLowerCase();
          const fillAttr = (nativeArrowEl.getAttribute("fill") || "").toLowerCase();
          if (
            styleAttr.includes("255, 170, 0") ||
            styleAttr.includes("255,170,0") ||
            styleAttr.includes("#fa0") ||
            styleAttr.includes("#ffaa00") ||
            fillAttr.includes("255, 170, 0") ||
            fillAttr.includes("255,170,0") ||
            fillAttr.includes("#fa0") ||
            fillAttr.includes("#ffaa00")
          ) {
            const customRgba = hexToRgba(arrowColor, 0.8);
            nativeArrowEl.style.fill = customRgba;
            if (nativeArrowEl.hasAttribute("fill")) nativeArrowEl.setAttribute("fill", customRgba);
          }
        }
      }
    }

    if (!disableCustomMarkings) {
      for (const hiEl of board.querySelectorAll?.('.highlight[data-type="analysis"], .highlight[data-test-element="highlight"], .highlight') || []) {
        const type = hiEl.getAttribute("data-type");
        if (type && type !== "analysis") continue;
        const styleAttr = (hiEl.getAttribute("style") || "").toLowerCase();
        const isAnalysisHighlight =
          type === "analysis" ||
          hiEl.hasAttribute(CE_HIDDEN_ATTR) ||
          styleAttr.includes("235, 97, 80") ||
          styleAttr.includes("235,97,80") ||
          styleAttr.includes("#eb6150") ||
          styleAttr.includes("255, 170, 0") ||
          styleAttr.includes("172, 206, 89") ||
          styleAttr.includes("82, 176, 220") ||
          (highlightColor && styleAttr.includes(highlightColor));
        if (!isAnalysisHighlight) continue;
        if (isLichessSquare) {
          hideNativeEl(hiEl, NATIVE_HIGHLIGHT_HIDE_STYLES);
        } else {
          unhideNativeEl(hiEl, NATIVE_HIGHLIGHT_HIDE_STYLES);
          if (highlightColor) {
            if (
              styleAttr.includes("235, 97, 80") ||
              styleAttr.includes("235,97,80") ||
              styleAttr.includes("#eb6150")
            ) {
              hiEl.style.backgroundColor = highlightColor;
              hiEl.style.opacity = "0.8";
            }
          }
        }
      }
    } else {
      for (const hiEl of board.querySelectorAll?.(`.highlight[${CE_HIDDEN_ATTR}]`) || []) {
        unhideNativeEl(hiEl, NATIVE_HIGHLIGHT_HIDE_STYLES);
      }
    }

    if (isLichessMoveHi) {
      for (const [type, ov] of Object.entries(LICHESS_MOVE_HIGHLIGHTS)) {
        for (const el of board.querySelectorAll?.(`.highlight[data-type="${type}"]`) || []) {
          if (el.style.backgroundColor !== ov.color) el.style.backgroundColor = ov.color;
          if (el.style.opacity !== String(ov.opacity)) el.style.opacity = String(ov.opacity);
        }
      }
    }
  }

  // The board DOM observer only backs features that patch native DOM markings or draw overlays.
  function boardObserverNeeded(colors) {
    return Boolean(
      colors.arrowStyle === "lichess" ||
      colors.squareStyle === "lichess" ||
      colors.moveHighlightStyle === "lichess" ||
      colors.arrowNumbers ||
      (!colors.disableCustomMarkings && (colors.arrowColor || colors.highlightColor))
    );
  }

  function unobserveBoardDom(board) {
    const entry = observedBoards.get(board);
    if (!entry) return;
    entry.obs.disconnect();
    if (entry.frame) cancelAnimationFrame(entry.frame);
    observedBoards.delete(board);
  }

  function observeBoardDom(board) {
    if (!board || observedBoards.has(board)) return;
    const entry = { obs: null, frame: 0 };
    const run = () => {
      entry.frame = 0;
      if (!board.isConnected || !boardObserverNeeded(getCustomMarkingColors())) {
        unobserveBoardDom(board);
        return;
      }
      renderLichessMarkingsOnBoard(board);
      renderArrowNumbersOnBoard(board);
      // Drop the records caused by our own DOM updates.
      entry.obs.takeRecords();
    };
    entry.obs = new MutationObserver((mutations) => {
      if (entry.frame) return;
      let relevant = false;
      for (const m of mutations) {
        if (m.target?.closest?.("svg.ce-lichess-markings, svg.ce-arrow-numbers, svg.ce-live-marking")) continue;
        relevant = true;
        break;
      }
      if (!relevant) return;
      entry.frame = requestAnimationFrame(run);
    });
    entry.obs.observe(board, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["class", "style", "fill", "data-type"]
    });
    observedBoards.set(board, entry);
  }

  function renderLichessMarkingsOnBoard(board) {
    if (!board) return;
    if (boardObserverNeeded(getCustomMarkingColors())) observeBoardDom(board);
    else unobserveBoardDom(board);
    syncBoardNativeDomMarkings(board);
    const game = board.game;
    const { arrowColor, highlightColor, arrowStyle, squareStyle } = getCustomMarkingColors();
    const isLichessArrow = arrowStyle === "lichess";
    const isLichessSquare = squareStyle === "lichess";
    let svg = board.querySelector?.(":scope > svg.ce-lichess-markings");
    if (!game || (!isLichessArrow && !isLichessSquare) || typeof game.markings?.getAll !== "function") {
      if (svg) {
        svg.querySelector(":scope > g.ce-lh-highlights")?.replaceChildren();
        svg.querySelector(":scope > g.ce-lh-arrows")?.replaceChildren();
      }
      lichessRenderState.delete(board);
      return;
    }
    const allMarkings = game.markings.getAll();
    const highlights = isLichessSquare && Array.isArray(allMarkings)
      ? allMarkings.filter((item) => item?.type === "highlight" && item?.data?.square)
      : [];
    const arrows = isLichessArrow && Array.isArray(allMarkings)
      ? allMarkings.filter((item) => item?.type === "arrow" && item?.data?.from && item?.data?.to && !item?.data?.pointerFinger)
      : [];
    if (!highlights.length && !arrows.length) {
      if (svg) {
        svg.querySelector(":scope > g.ce-lh-highlights")?.replaceChildren();
        svg.querySelector(":scope > g.ce-lh-arrows")?.replaceChildren();
      }
      lichessRenderState.delete(board);
      return;
    }

    const flipped = Boolean(game.getOptions?.()?.flipped) || board.classList.contains("flipped");
    const sigParts = [`f:${flipped ? 1 : 0}`, `ac:${arrowColor}`, `hc:${highlightColor}`, `as:${isLichessArrow ? 1 : 0}`, `ss:${isLichessSquare ? 1 : 0}`];
    for (const h of highlights) {
      sigParts.push(`h:${h.data.square}:${h.data.keyPressed || ""}:${h.data.color || ""}`);
    }
    for (const a of arrows) {
      sigParts.push(`a:${a.data.from}${a.data.to}:${a.data.keyPressed || ""}:${a.data.color || ""}`);
    }
    const sig = sigParts.join("|");
    if (svg && svg.parentNode === board && lichessRenderState.get(board) === sig) {
      return;
    }
    lichessRenderState.set(board, sig);

    const destCounts = new Map();
    for (const arrow of arrows) {
      const dest = arrow.data.to;
      destCounts.set(dest, (destCounts.get(dest) || 0) + 1);
    }

    if (!svg) {
      svg = document.createElementNS(SVG_NS, "svg");
      svg.setAttribute("viewBox", "0 0 100 100");
      svg.setAttribute("class", "ce-lichess-markings");
      svg.setAttribute("aria-hidden", "true");
      const numbersSvg = board.querySelector(":scope > svg.ce-arrow-numbers");
      if (numbersSvg) board.insertBefore(svg, numbersSvg);
      else board.appendChild(svg);
    }

    ensureSvgDefs(svg);
    const hiGroup = ensureSvgGroup(svg, "ce-lh-highlights");
    const arrowGroup = ensureSvgGroup(svg, "ce-lh-arrows");

    const existingHi = new Map();
    for (const el of hiGroup.children) {
      const k = el.getAttribute("data-ce-key");
      if (k) existingHi.set(k, el);
    }
    const activeHiKeys = new Set();

    for (const item of highlights) {
      const sq = item.data.square;
      const center = squareCenter(sq, flipped);
      if (!center) continue;
      const color = resolveLichessColor(item.data, highlightColor);
      const key = `sq:${sq}`;
      activeHiKeys.add(key);
      let circle = existingHi.get(key);
      if (!circle) {
        circle = document.createElementNS(SVG_NS, "circle");
        circle.setAttribute("data-ce-key", key);
        circle.setAttribute("stroke-width", "0.78125");
        circle.setAttribute("fill", "none");
        circle.setAttribute("opacity", "1");
        circle.setAttribute("r", "5.859375");
        hiGroup.appendChild(circle);
      }
      if (circle.getAttribute("stroke") !== color) circle.setAttribute("stroke", color);
      if (circle.getAttribute("cx") !== String(center.x)) circle.setAttribute("cx", String(center.x));
      if (circle.getAttribute("cy") !== String(center.y)) circle.setAttribute("cy", String(center.y));
    }

    for (const [k, el] of existingHi) {
      if (!activeHiKeys.has(k)) el.remove();
    }

    const existingArrows = new Map();
    for (const el of arrowGroup.children) {
      const k = el.getAttribute("data-ce-key");
      if (k) existingArrows.set(k, el);
    }
    const activeArrowKeys = new Set();

    for (const item of arrows) {
      const fromSq = item.data.from;
      const toSq = item.data.to;
      const from = squareCenter(fromSq, flipped);
      const to = squareCenter(toSq, flipped);
      if (!from || !to) continue;
      const color = resolveLichessColor(item.data, arrowColor);
      const markerId = ensureArrowMarker(svg, "ce-lh-head", color);
      const shorten = (destCounts.get(toSq) || 0) > 1;
      const margin = shorten ? (20 / 64) * 12.5 : (10 / 64) * 12.5;
      const dx = to.x - from.x;
      const dy = to.y - from.y;
      const angle = Math.atan2(dy, dx);
      const x1 = String(from.x);
      const y1 = String(from.y);
      const x2 = String(to.x - Math.cos(angle) * margin);
      const y2 = String(to.y - Math.sin(angle) * margin);
      const markerUrl = `url(#${markerId})`;
      const key = `ar:${fromSq}${toSq}`;
      activeArrowKeys.add(key);

      let line = existingArrows.get(key);
      if (!line) {
        line = document.createElementNS(SVG_NS, "line");
        line.setAttribute("data-ce-key", key);
        line.setAttribute("stroke-width", "1.953125");
        line.setAttribute("stroke-linecap", "round");
        line.setAttribute("opacity", "1");
        arrowGroup.appendChild(line);
      }
      if (line.getAttribute("stroke") !== color) line.setAttribute("stroke", color);
      if (line.getAttribute("marker-end") !== markerUrl) line.setAttribute("marker-end", markerUrl);
      if (line.getAttribute("x1") !== x1) line.setAttribute("x1", x1);
      if (line.getAttribute("y1") !== y1) line.setAttribute("y1", y1);
      if (line.getAttribute("x2") !== x2) line.setAttribute("x2", x2);
      if (line.getAttribute("y2") !== y2) line.setAttribute("y2", y2);
    }

    for (const [k, el] of existingArrows) {
      if (!activeArrowKeys.has(k)) el.remove();
    }
  }

  function renderArrowNumbersOnBoard(board) {
    if (!board) return;
    const game = board.game;
    const { arrowNumbers } = getCustomMarkingColors();
    let svg = board.querySelector?.(":scope > svg.ce-arrow-numbers");
    if (!game || !arrowNumbers || typeof game.markings?.getAll !== "function") {
      if (svg) svg.replaceChildren();
      arrowNumbersRenderState.delete(board);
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
      if (svg) svg.replaceChildren();
      arrowNumbersRenderState.delete(board);
      return;
    }

    const flipped = Boolean(game.getOptions?.()?.flipped) || board.classList.contains("flipped");
    const { arrowStyle } = getCustomMarkingColors();
    const straightKnight = arrowStyle === "lichess";
    const sig = `${flipped ? 1 : 0}:${straightKnight ? 1 : 0}:${nextOrder.join(",")}`;
    if (svg && svg.parentNode === board && arrowNumbersRenderState.get(board) === sig) {
      return;
    }
    arrowNumbersRenderState.set(board, sig);

    const arrowByKey = new Map(arrows.map((arrow) => [arrow.key || `${arrow.data.from}${arrow.data.to}`, arrow]));
    const posGroups = new Map();
    nextOrder.forEach((key, index) => {
      const arrow = arrowByKey.get(key);
      if (!arrow) return;
      const pt = arrowBadgePoint(arrow.data.from, arrow.data.to, flipped, straightKnight);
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

    const existingBadges = new Map();
    for (const el of svg.children) {
      const k = el.getAttribute("data-ce-pos");
      if (k) existingBadges.set(k, el);
    }
    const activeBadgeKeys = new Set();

    for (const [posKey, { x, y, nums }] of posGroups.entries()) {
      const label = nums.join(",");
      const badgeKey = `${posKey}:${label.length <= 2 ? "c" : "r"}`;
      activeBadgeKeys.add(badgeKey);
      let g = existingBadges.get(badgeKey);
      if (!g) {
        g = document.createElementNS(SVG_NS, "g");
        g.setAttribute("data-ce-pos", badgeKey);
        if (label.length <= 2) {
          const circle = document.createElementNS(SVG_NS, "circle");
          circle.setAttribute("class", "ce-arrow-number-bg");
          g.appendChild(circle);
        } else {
          const rect = document.createElementNS(SVG_NS, "rect");
          rect.setAttribute("class", "ce-arrow-number-bg");
          rect.setAttribute("height", "4.8");
          rect.setAttribute("rx", "2.4");
          g.appendChild(rect);
        }
        const text = document.createElementNS(SVG_NS, "text");
        text.setAttribute("class", "ce-arrow-number-text");
        g.appendChild(text);
        svg.appendChild(g);
      }
      const shape = g.firstElementChild;
      const text = g.lastElementChild;
      if (label.length <= 2 && shape) {
        shape.setAttribute("cx", String(x));
        shape.setAttribute("cy", String(y));
        shape.setAttribute("r", label.length === 1 ? "2.4" : "2.8");
      } else if (shape) {
        const width = Math.max(5.6, label.length * 1.9 + 2.2);
        shape.setAttribute("x", String(x - width / 2));
        shape.setAttribute("y", String(y - 2.4));
        shape.setAttribute("width", String(width));
      }
      if (text) {
        text.setAttribute("x", String(x));
        text.setAttribute("y", String(y));
        if (text.textContent !== label) text.textContent = label;
      }
    }

    for (const [k, el] of existingBadges) {
      if (!activeBadgeKeys.has(k)) el.remove();
    }
  }

  function renderAllBoards() {
    for (const board of document.querySelectorAll(BOARD_SELECTOR)) {
      if (board.game) {
        renderLichessMarkingsOnBoard(board);
        renderArrowNumbersOnBoard(board);
      }
    }
  }

  function wrapGameInstance(game) {
    if (!game) return;
    const soundsInstance = game.getSoundsInstance?.();
    if (soundsInstance && typeof soundsInstance.play === "function" && !soundsInstance.__ceWrapped) {
      const origPlay = soundsInstance.play.bind(soundsInstance);
      soundsInstance.__ceWrapped = true;
      soundsInstance.play = (code, ...rest) => {
        if (playLichessForChesscomCode(code, game)) return true;
        return origPlay(code, ...rest);
      };
    }

    const markings = game.markings;
    if (markings && !markings.__ceWrapped) {
      markings.__ceWrapped = true;
      const patchMarkingItem = (item) => {
        if (!item?.data || typeof item.data !== "object") return item;
        const { arrowStyle, squareStyle, arrowColor, highlightColor, disableCustomMarkings } = getCustomMarkingColors();
        if (item.type === "arrow" && !disableCustomMarkings) {
          if (arrowStyle === "lichess") {
            hideMarkingData(item.data);
          } else if (arrowColor && isUserArrow(game, item.data) && (!item.data.keyPressed || item.data.keyPressed === "none" || item.data.keyPressed === "default")) {
            item.data.color = hexToRgba(arrowColor, 0.8);
          }
        } else if (item.type === "highlight" && !disableCustomMarkings) {
          if (squareStyle === "lichess") {
            item.data.opacity = 0;
            item.data.color = TRANSPARENT_COLOR;
          } else {
            item.data.opacity = 0.8;
            if (highlightColor && (!item.data.keyPressed || item.data.keyPressed === "none" || item.data.keyPressed === "default")) {
              item.data.color = highlightColor;
            }
          }
        }
        return item;
      };
      if (typeof markings.addOne === "function") {
        const origAddOne = markings.addOne.bind(markings);
        markings.addOne = (item, ...rest) => {
          const wasInChange = inMarkingsChange;
          inMarkingsChange = true;
          try {
            const res = origAddOne(patchMarkingItem(item), ...rest);
            if (!wasInChange) {
              clearLiveMarking();
              renderAllBoards();
            }
            return res;
          } finally {
            inMarkingsChange = wasInChange;
          }
        };
      }
      if (typeof markings.addMany === "function") {
        const origAddMany = markings.addMany.bind(markings);
        markings.addMany = (items, ...rest) => {
          const wasInChange = inMarkingsChange;
          inMarkingsChange = true;
          try {
            const res = origAddMany(Array.isArray(items) ? items.map(patchMarkingItem) : items, ...rest);
            if (!wasInChange) {
              clearLiveMarking();
              renderAllBoards();
            }
            return res;
          } finally {
            inMarkingsChange = wasInChange;
          }
        };
      }
      if (typeof markings.toggleOne === "function") {
        const origToggleOne = markings.toggleOne.bind(markings);
        markings.toggleOne = (item, ...rest) => {
          const wasInChange = inMarkingsChange;
          inMarkingsChange = true;
          try {
            const res = origToggleOne(patchMarkingItem(item), ...rest);
            if (!wasInChange) {
              clearLiveMarking();
              renderAllBoards();
            }
            return res;
          } finally {
            inMarkingsChange = wasInChange;
          }
        };
      }
      if (typeof markings.removeOne === "function") {
        const origRemoveOne = markings.removeOne.bind(markings);
        markings.removeOne = (...args) => {
          const wasInChange = inMarkingsChange;
          inMarkingsChange = true;
          try {
            const res = origRemoveOne(...args);
            if (!wasInChange) renderAllBoards();
            return res;
          } finally {
            inMarkingsChange = wasInChange;
          }
        };
      }
      if (typeof markings.removeMany === "function") {
        const origRemoveMany = markings.removeMany.bind(markings);
        markings.removeMany = (...args) => {
          const wasInChange = inMarkingsChange;
          inMarkingsChange = true;
          try {
            const res = origRemoveMany(...args);
            if (!wasInChange) renderAllBoards();
            return res;
          } finally {
            inMarkingsChange = wasInChange;
          }
        };
      }
      if (typeof markings.removeAll === "function") {
        const origRemoveAll = markings.removeAll.bind(markings);
        markings.removeAll = (...args) => {
          const wasInChange = inMarkingsChange;
          inMarkingsChange = true;
          try {
            const res = origRemoveAll(...args);
            if (!wasInChange) renderAllBoards();
            return res;
          } finally {
            inMarkingsChange = wasInChange;
          }
        };
      }
      if (typeof markings.update === "function") {
        const origUpdateMarkings = markings.update.bind(markings);
        markings.update = (...args) => {
          const wasInChange = inMarkingsChange;
          inMarkingsChange = true;
          try {
            const res = origUpdateMarkings(...args);
            if (Array.isArray(res?.toAdd)) res.toAdd.forEach(patchMarkingItem);
            if (typeof markings.getAll === "function") {
              const all = markings.getAll();
              if (Array.isArray(all)) all.forEach(patchMarkingItem);
            }
            if (!wasInChange) {
              clearLiveMarking();
              renderAllBoards();
            }
            return res;
          } finally {
            inMarkingsChange = wasInChange;
          }
        };
      }
    }

    const highlights = game.highlights;
    if (highlights && !highlights.__ceWrapped) {
      highlights.__ceWrapped = true;
      const patchMoveHighlightItem = (item) => {
        if (!item?.data || typeof item.data !== "object") return item;
        if (getCustomMarkingColors().moveHighlightStyle === "lichess") {
          const ov = LICHESS_MOVE_HIGHLIGHTS[item.data.type];
          if (ov) {
            item.data.color = ov.color;
            item.data.opacity = ov.opacity;
          }
        }
        return item;
      };
      if (typeof highlights.addOne === "function") {
        const origAddOneHi = highlights.addOne.bind(highlights);
        highlights.addOne = (item, ...rest) => origAddOneHi(patchMoveHighlightItem(item), ...rest);
      }
      if (typeof highlights.addMany === "function") {
        const origAddManyHi = highlights.addMany.bind(highlights);
        highlights.addMany = (items, ...rest) => origAddManyHi(Array.isArray(items) ? items.map(patchMoveHighlightItem) : items, ...rest);
      }
      if (typeof highlights.update === "function") {
        const origUpdate = highlights.update.bind(highlights);
        highlights.update = (...args) => {
          const res = origUpdate(...args);
          if (getCustomMarkingColors().moveHighlightStyle === "lichess") {
            const all = typeof highlights.getAll === "function" ? highlights.getAll() : [];
            for (const item of [...all, ...(res?.toAdd || [])]) {
              patchMoveHighlightItem(item);
            }
          }
          return res;
        };
      }
    }
  }

  // Remember a marking's own color before hiding it for the Lichess overlay, so it can be restored later.
  function hideMarkingData(data) {
    if (data.color === TRANSPARENT_COLOR && data.opacity === 0) return;
    if (!Object.prototype.hasOwnProperty.call(data, "ceOriginalColor")) {
      data.ceOriginalColor = data.color;
      data.ceOriginalOpacity = data.opacity;
    }
    data.opacity = 0;
    data.color = TRANSPARENT_COLOR;
  }

  function normalizeColor(color) {
    return typeof color === "string" ? color.replace(/\s+/g, "").toLowerCase() : "";
  }

  // User-drawn arrows carry the modifier key used to draw them; Chess.com's own arrows (best move, hints)
  // do not. Arrows without keyPressed only count as user arrows when they use a known arrow-palette color.
  function isUserArrow(game, data) {
    if (!data || typeof data !== "object" || data.pointerFinger) return false;
    if (typeof data.keyPressed === "string" && data.keyPressed) return true;
    const color = normalizeColor(Object.prototype.hasOwnProperty.call(data, "ceOriginalColor") ? data.ceOriginalColor : data.color);
    if (!color || color === normalizeColor(TRANSPARENT_COLOR)) return false;
    const palettes = [DEFAULT_ARROW_COLORS, originalHighlightOptions.get(game)?.arrowColors, game?.getOptions?.()?.arrowColors];
    for (const palette of palettes) {
      if (!palette || typeof palette !== "object") continue;
      for (const value of Object.values(palette)) {
        if (normalizeColor(value) === color) return true;
      }
    }
    const { arrowColor } = getCustomMarkingColors();
    return Boolean(arrowColor && color === normalizeColor(hexToRgba(arrowColor, 0.8)));
  }

  function resolveUserArrowColor(game, keyPressed, customArrowColor) {
    const key = keyPressed && keyPressed !== "none" ? keyPressed : "default";
    if (key === "default" && customArrowColor) return hexToRgba(customArrowColor, 0.8);
    const palette = originalHighlightOptions.get(game)?.arrowColors;
    return palette?.[key] || DEFAULT_ARROW_COLORS[key] || palette?.default || DEFAULT_ARROW_COLORS.default;
  }

  function getWantedArrowDefault(game, colors) {
    const originalDefault = originalHighlightOptions.get(game)?.arrowColors?.default;
    if (colors.disableCustomMarkings) return originalDefault;
    if (colors.arrowStyle === "lichess") return TRANSPARENT_COLOR;
    if (colors.arrowColor) return hexToRgba(colors.arrowColor, 0.8);
    return originalDefault;
  }

  function needsMarkingResync(game, colors) {
    if (!game) return false;
    const prev = appliedColors.get(game);
    if (!prev || prev.disableCustomMarkings !== colors.disableCustomMarkings) return true;
    const opts = game.getOptions?.();
    const wantedArrow = getWantedArrowDefault(game, colors);
    if (wantedArrow !== undefined && opts?.arrowColors?.default !== wantedArrow) return true;
    const wantedHighlight = colors.squareStyle === "lichess" ? TRANSPARENT_COLOR : (colors.highlightColor || DEFAULT_HIGHLIGHT_COLORS.default);
    if (!colors.disableCustomMarkings && opts?.analysisHighlightColors?.default !== wantedHighlight) return true;
    return colors.moveHighlightStyle === "lichess" && opts?.premoveHighlightColor !== LICHESS_MOVE_HIGHLIGHTS.premove.color;
  }

  function applyMarkingColorsToGame(game, force = false) {
    if (!game || typeof game.getOptions !== "function" || typeof game.setOptions !== "function") return;
    wrapGameInstance(game);
    const { arrowColor, highlightColor, arrowStyle, squareStyle, moveHighlightStyle, soundPack, disableCustomMarkings } = getCustomMarkingColors();
    if (soundPack) preloadSoundPack(soundPack);
    const prev = appliedColors.get(game);
    if (
      !force &&
      prev &&
      prev.arrowColor === arrowColor &&
      prev.highlightColor === highlightColor &&
      prev.arrowStyle === arrowStyle &&
      prev.squareStyle === squareStyle &&
      prev.disableCustomMarkings === disableCustomMarkings &&
      prev.moveHighlightStyle === moveHighlightStyle
    ) {
      return;
    }
    appliedColors.set(game, { arrowColor, highlightColor, arrowStyle, squareStyle, disableCustomMarkings, moveHighlightStyle });

    const options = game.getOptions() || {};
    if (!originalHighlightOptions.has(game)) {
      originalHighlightOptions.set(game, {
        arrowColors: options.arrowColors && { ...options.arrowColors },
        highlightColor: options.highlightColor,
        highlightOpacity: options.highlightOpacity,
        premoveHighlightColor: options.premoveHighlightColor,
        premoveHighlightOpacity: options.premoveHighlightOpacity,
        analysisHighlightColors: options.analysisHighlightColors && { ...options.analysisHighlightColors },
        analysisHighlightOpacity: options.analysisHighlightOpacity
      });
    }
    const origHi = originalHighlightOptions.get(game);
    const isLichessArrow = arrowStyle === "lichess";
    const isLichessSquare = squareStyle === "lichess";
    const isLichessMoveHi = moveHighlightStyle === "lichess";
    // Restore the board's own arrow palette whenever no custom arrow setting applies (e.g. analysis/review).
    const arrowColors = disableCustomMarkings
      ? origHi.arrowColors
      : isLichessArrow
        ? {
            ...(origHi.arrowColors || {}),
            default: TRANSPARENT_COLOR,
            ctrl: TRANSPARENT_COLOR,
            shift: TRANSPARENT_COLOR,
            alt: TRANSPARENT_COLOR
          }
        : arrowColor
          ? { ...(origHi.arrowColors || DEFAULT_ARROW_COLORS), default: hexToRgba(arrowColor, 0.8) }
          : origHi.arrowColors;
    const analysisHighlightColors = disableCustomMarkings
      ? origHi.analysisHighlightColors
      : isLichessSquare
        ? {
            ...(options.analysisHighlightColors || {}),
            default: TRANSPARENT_COLOR,
            ctrl: TRANSPARENT_COLOR,
            shift: TRANSPARENT_COLOR,
            alt: TRANSPARENT_COLOR
          }
        : {
            ...(options.analysisHighlightColors || {}),
            default: highlightColor || DEFAULT_HIGHLIGHT_COLORS.default,
            ctrl: DEFAULT_HIGHLIGHT_COLORS.ctrl,
            shift: DEFAULT_HIGHLIGHT_COLORS.shift,
            alt: DEFAULT_HIGHLIGHT_COLORS.alt
          };
    const analysisHighlightOpacity = disableCustomMarkings
      ? origHi.analysisHighlightOpacity
      : isLichessSquare ? 0 : 0.8;
    const nextOptions = {
      analysisHighlightColors,
      analysisHighlightOpacity,
      highlightColor: isLichessMoveHi ? LICHESS_MOVE_HIGHLIGHTS.move.color : origHi.highlightColor,
      highlightOpacity: isLichessMoveHi ? LICHESS_MOVE_HIGHLIGHTS.move.opacity : origHi.highlightOpacity,
      premoveHighlightColor: isLichessMoveHi ? LICHESS_MOVE_HIGHLIGHTS.premove.color : origHi.premoveHighlightColor,
      premoveHighlightOpacity: isLichessMoveHi ? LICHESS_MOVE_HIGHLIGHTS.premove.opacity : origHi.premoveHighlightOpacity
    };
    if (arrowColors) nextOptions.arrowColors = { ...arrowColors };
    game.setOptions(nextOptions);

    if (prev && prev.moveHighlightStyle !== moveHighlightStyle) {
      try {
        game.run?.({ type: "DummyHighlightInitEventName", data: {} });
      } catch {
        // Ignore if game.run is unavailable
      }
    }

    const markings = game.markings;
    if (markings && typeof markings.getAll === "function") {
      const current = markings.getAll();
      if (Array.isArray(current) && current.length > 0) {
        let changed = false;
        const snapshots = current.map((item) => {
          const nextData = item?.data ? { ...item.data } : item?.data;
          if (nextData && typeof nextData === "object") {
            if (item?.type === "arrow") {
              const hasStash = Object.prototype.hasOwnProperty.call(item.data, "ceOriginalColor");
              if (isLichessArrow && !disableCustomMarkings) {
                if (nextData.opacity !== 0 || nextData.color !== TRANSPARENT_COLOR) {
                  hideMarkingData(item.data);
                  Object.assign(nextData, item.data);
                  changed = true;
                }
              } else {
                let targetOpacity;
                let targetColor;
                if (!disableCustomMarkings && isUserArrow(game, nextData)) {
                  targetOpacity = 0.8;
                  targetColor = resolveUserArrowColor(game, nextData.keyPressed, arrowColor);
                } else if (hasStash) {
                  // Chess.com's own arrows (and every arrow on analysis/review pages) are only restored, never recolored.
                  targetOpacity = item.data.ceOriginalOpacity;
                  targetColor = item.data.ceOriginalColor;
                }
                if (targetColor !== undefined && (nextData.opacity !== targetOpacity || nextData.color !== targetColor)) {
                  for (const data of [nextData, item.data]) {
                    if (targetOpacity === undefined) delete data.opacity;
                    else data.opacity = targetOpacity;
                    data.color = targetColor;
                  }
                  changed = true;
                }
                if (hasStash) {
                  delete item.data.ceOriginalColor;
                  delete item.data.ceOriginalOpacity;
                  delete nextData.ceOriginalColor;
                  delete nextData.ceOriginalOpacity;
                  changed = true;
                }
              }
            } else if (item?.type === "highlight" && !disableCustomMarkings) {
              const targetOpacity = analysisHighlightOpacity;
              const targetColor = isLichessSquare
                ? TRANSPARENT_COLOR
                : resolveChesscomColor("highlight", nextData.keyPressed, arrowColor, highlightColor);
              if (nextData.opacity !== targetOpacity || nextData.color !== targetColor) {
                nextData.opacity = targetOpacity;
                nextData.color = targetColor;
                item.data.opacity = targetOpacity;
                item.data.color = targetColor;
                changed = true;
              }
            }
          }
          return { ...item, data: nextData };
        });
        if (changed && typeof markings.removeMany === "function" && typeof markings.addMany === "function") {
          markings.removeMany(snapshots.map((item) => item.key));
          markings.addMany(snapshots);
        }
      }
    }
  }

  function syncAllBoardColors(force = false) {
    const { liveArrows, snapArrows, soundPack } = getCustomMarkingColors();
    if (!liveArrows && !snapArrows && liveDrawState) clearLiveMarking();
    if (soundPack) preloadSoundPack(soundPack);
    for (const board of document.querySelectorAll(BOARD_SELECTOR)) {
      if (board.game) {
        syncedGames.add(board.game);
        applyMarkingColorsToGame(board.game, force);
        renderLichessMarkingsOnBoard(board);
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

  // End sounds only for a not-over -> over transition seen live on the same game instance, never for
  // finished games that are opened, loaded, or browsed (archive, analysis, review).
  function isLiveGameEndTransition(prev, state) {
    if (!prev?.hasGame || prev.isGameOver || !state.isGameOver || state.moveCount <= 0) return false;
    if (isAnalysisOrReviewPage()) return false;
    if (prev.white !== state.white || prev.black !== state.black) return false;
    const delta = state.moveCount - prev.moveCount;
    return delta >= 0 && delta <= 1;
  }

  function postState(force = false) {
    const state = readState(boundGame);
    const serialized = JSON.stringify(state);
    if (!force && serialized === lastState) return;
    const prev = lastState ? JSON.parse(lastState) : null;
    lastState = serialized;
    if (getCustomMarkingColors().soundPack && isLiveGameEndTransition(prev, state)) {
      playLichessForChesscomCode("game-end", boundGame);
    }
    post({ type: "GAME_STATE", state });
  }

  let lastBindHref = "";

  function bind() {
    if (document.hidden) return;
    const game = getGame();
    let hasUnsyncedBoard = false;
    for (const board of document.querySelectorAll(BOARD_SELECTOR)) {
      if (board.game && !syncedGames.has(board.game)) {
        hasUnsyncedBoard = true;
        break;
      }
    }
    // Cheap path: nothing changed since the last tick (same game, no new boards, same URL).
    if (game === boundGame && !hasUnsyncedBoard && location.href === lastBindHref) return;
    lastBindHref = location.href;
    syncAllBoardColors();
    if (game === boundGame) return;
    if (boundGame && boundListener) {
      if (typeof boundGame.offAll === "function") boundGame.offAll(boundListener);
      else if (typeof boundGame.off === "function") boundGame.off(boundListener);
    }
    boundGame = game;
    boundListener = null;
    lastState = "";
    if (game && typeof game.onAll === "function") {
      wrapGameInstance(game);
      const listener = (event) => {
        if (game !== boundGame || listener !== boundListener) return;
        wrapGameInstance(game);
        if (event?.type === "CreateGame") {
          lastState = "";
          if (getCustomMarkingColors().soundPack) playLichessForChesscomCode("game-start", game);
        }
        if (event?.type === "RendererSet" || event?.type === "Update") {
          const colors = getCustomMarkingColors();
          if (needsMarkingResync(game, colors)) {
            applyMarkingColorsToGame(game, true);
          }
          if (event?.type === "RendererSet" && colors.moveHighlightStyle === "lichess") {
            try {
              game.run?.({ type: "DummyHighlightInitEventName", data: {} });
            } catch {
              // Ignore
            }
          }
        }
        renderAllBoards();
        postState();
      };
      boundListener = listener;
      game.onAll(listener);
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

  // Any page script can post to this bridge. Keep it limited to harmless, read-only state/PGN replies and
  // local re-rendering; never add privileged actions (storage writes, network requests, etc.) here.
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
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) bind();
  });
})();
