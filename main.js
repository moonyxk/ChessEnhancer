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
  const appliedColors = new WeakMap();
  const originalHighlightOptions = new WeakMap();
  const wrappedGames = new WeakSet();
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
      soundRawCache.set(
        cacheKey,
        fetch(url)
          .then((res) => (res.ok ? res.arrayBuffer() : Promise.reject(new Error(`HTTP ${res.status}`))))
          .catch(() => {
            soundRawCache.delete(cacheKey);
            return null;
          })
      );
    }
    return soundRawCache.get(cacheKey);
  }

  function loadLichessSound(pack, file) {
    if (!SOUND_PACKS.has(pack)) return Promise.resolve(null);
    const cacheKey = `${pack}/${file}`;
    if (!soundBufferCache.has(cacheKey)) {
      const ctx = getAudioContext();
      if (!ctx) return Promise.resolve(null);
      soundBufferCache.set(
        cacheKey,
        fetchSoundBytes(pack, file)
          .then((buf) => (buf ? ctx.decodeAudioData(buf.slice(0)) : null))
          .catch(() => {
            soundBufferCache.delete(cacheKey);
            return null;
          })
      );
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
    for (const file of ["Move", "Capture", "Check", "GenericNotify", "LowTime", "Error", "Confirmation", "Victory", "Defeat", "Draw"]) {
      fetchSoundBytes(pack, file);
    }
  }

  function playLichessForChesscomCode(code, game) {
    const { soundPack } = getCustomMarkingColors();
    if (!soundPack) return false;
    switch (code) {
      case "move-self":
      case "move-opponent":
      case "castle":
      case "promote":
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

  function syncHowlerMute() {
    const { soundPack } = getCustomMarkingColors();
    const howler = window.Howler;
    if (!howler || typeof howler.mute !== "function") return;
    if (soundPack) {
      if (!howler.__ceMutedByEnhancer) {
        howler.__ceMutedByEnhancer = true;
        howler.mute(true);
      }
    } else if (howler.__ceMutedByEnhancer) {
      howler.__ceMutedByEnhancer = false;
      howler.mute(false);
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
    if (!liveArrows || !orig || !curSq) {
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

    if (orig === curSq) {
      if (isLichessSquare) {
        const color = resolveLichessColor({ keyPressed }, highlightColor);
        let circle = contentGroup.querySelector(":scope > circle");
        if (!circle || contentGroup.children.length !== 1) {
          circle = document.createElementNS(SVG_NS, "circle");
          circle.setAttribute("stroke-width", String((3 / 64) * 12.5));
          circle.setAttribute("fill", "none");
          circle.setAttribute("opacity", "0.9");
          circle.setAttribute("r", "5.859375");
          contentGroup.replaceChildren(circle);
        }
        circle.setAttribute("stroke", color);
        circle.setAttribute("cx", String(from.x));
        circle.setAttribute("cy", String(from.y));
      } else {
        const color = resolveChesscomColor("highlight", keyPressed, arrowColor, highlightColor);
        let rect = contentGroup.querySelector(":scope > rect");
        if (!rect || contentGroup.children.length !== 1) {
          rect = document.createElementNS(SVG_NS, "rect");
          rect.setAttribute("width", "12.5");
          rect.setAttribute("height", "12.5");
          rect.setAttribute("opacity", "0.55");
          contentGroup.replaceChildren(rect);
        }
        rect.setAttribute("x", String(from.x - 6.25));
        rect.setAttribute("y", String(from.y - 6.25));
        rect.setAttribute("fill", color);
      }
      return;
    }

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
        line.setAttribute("stroke-width", String(((10 * 0.85) / 64) * 12.5));
        line.setAttribute("stroke-linecap", "round");
        line.setAttribute("opacity", "0.9");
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
      polygon.setAttribute("opacity", "0.75");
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
    getAudioContext();
    const board = event.target?.closest?.("wc-chess-board, .board");
    if (board?.game) {
      const opts = board.game.getOptions?.();
      const { arrowColor, highlightColor, arrowStyle, squareStyle, disableCustomMarkings } = getCustomMarkingColors();
      const isLichessArrow = arrowStyle === "lichess";
      const isLichessSquare = squareStyle === "lichess";
      const targetArrowColor = isLichessArrow ? TRANSPARENT_COLOR : (arrowColor ? hexToRgba(arrowColor, 0.8) : DEFAULT_ARROW_COLORS.default);
      const targetHighlightColor = isLichessSquare ? TRANSPARENT_COLOR : (highlightColor || DEFAULT_HIGHLIGHT_COLORS.default);
      const needForce = opts?.arrowColors?.default !== targetArrowColor || (!disableCustomMarkings && opts?.analysisHighlightColors?.default !== targetHighlightColor);
      applyMarkingColorsToGame(board.game, needForce);
    }
    if (event.button === 0 && liveDrawState) {
      clearLiveMarking();
      return;
    }
    if (event.button !== 2) return;
    const { liveArrows, snapArrows } = getCustomMarkingColors();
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
    const { board, orig, canSnap } = liveDrawState;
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
    queueMicrotask(clearLiveMarking);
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

  function syncBoardNativeDomMarkings(board) {
    if (!board) return;
    const { arrowColor, highlightColor, arrowStyle, squareStyle, moveHighlightStyle, disableCustomMarkings } = getCustomMarkingColors();
    const isLichessArrow = arrowStyle === "lichess";
    const isLichessSquare = squareStyle === "lichess";
    const isLichessMoveHi = moveHighlightStyle === "lichess";

    for (const nativeArrowEl of board.querySelectorAll?.("svg.arrows, svg.arrows polygon, svg.arrows [data-arrow], .arrow") || []) {
      if (isLichessArrow) {
        nativeArrowEl.style.setProperty("opacity", "0", "important");
        nativeArrowEl.style.setProperty("visibility", "hidden", "important");
        nativeArrowEl.style.setProperty("pointer-events", "none", "important");
      } else {
        nativeArrowEl.style.removeProperty("opacity");
        nativeArrowEl.style.removeProperty("visibility");
        nativeArrowEl.style.removeProperty("pointer-events");
        nativeArrowEl.style.removeProperty("display");
        if (arrowColor && (nativeArrowEl.matches?.("[data-arrow], polygon, .arrow") || nativeArrowEl.tagName?.toLowerCase() === "polygon")) {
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
      for (const hiEl of board.querySelectorAll?.('.highlight[data-type="analysis"], .highlight[data-test-element="highlight"]') || []) {
        const type = hiEl.getAttribute("data-type");
        if (type && type !== "analysis") continue;
        if (isLichessSquare) {
          hiEl.style.setProperty("opacity", "0", "important");
          hiEl.style.setProperty("visibility", "hidden", "important");
          hiEl.style.setProperty("background-color", "transparent", "important");
        } else {
          if (hiEl.style.getPropertyValue("visibility") === "hidden") {
            hiEl.style.removeProperty("visibility");
          }
          if (highlightColor) {
            const styleAttr = (hiEl.getAttribute("style") || "").toLowerCase();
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

  function observeBoardDom(board) {
    if (!board || observedBoards.has(board)) return;
    let syncing = false;
    const obs = new MutationObserver((mutations) => {
      if (syncing) return;
      let relevant = false;
      for (const m of mutations) {
        if (m.target?.closest?.("svg.ce-lichess-markings, svg.ce-arrow-numbers, svg.ce-live-marking")) continue;
        relevant = true;
        break;
      }
      if (!relevant) return;
      syncing = true;
      try {
        syncBoardNativeDomMarkings(board);
        renderLichessMarkingsOnBoard(board);
        renderArrowNumbersOnBoard(board);
      } finally {
        syncing = false;
      }
    });
    obs.observe(board, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["class", "style", "fill", "data-type"]
    });
    observedBoards.set(board, obs);
  }

  function renderLichessMarkingsOnBoard(board) {
    if (!board) return;
    observeBoardDom(board);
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
    for (const board of document.querySelectorAll("wc-chess-board, .board")) {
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
      soundsInstance.play = (code) => {
        if (playLichessForChesscomCode(code, game)) return true;
        return origPlay(code);
      };
    }

    const markings = game.markings;
    if (markings && !markings.__ceWrapped) {
      markings.__ceWrapped = true;
      const patchMarkingItem = (item) => {
        if (!item?.data || typeof item.data !== "object") return item;
        const { arrowStyle, squareStyle, arrowColor, highlightColor, disableCustomMarkings } = getCustomMarkingColors();
        if (item.type === "arrow") {
          if (arrowStyle === "lichess") {
            item.data.opacity = 0;
            item.data.color = TRANSPARENT_COLOR;
          } else if (arrowColor && (!item.data.keyPressed || item.data.keyPressed === "none" || item.data.keyPressed === "default")) {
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

    wrappedGames.add(game);
  }

  function applyMarkingColorsToGame(game, force = false) {
    if (!game || typeof game.getOptions !== "function" || typeof game.setOptions !== "function") return;
    wrapGameInstance(game);
    const { arrowColor, highlightColor, arrowStyle, squareStyle, moveHighlightStyle, soundPack, disableCustomMarkings } = getCustomMarkingColors();
    if (soundPack) preloadSoundPack(soundPack);
    syncHowlerMute();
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
    const arrowColors = isLichessArrow
      ? {
          ...(options.arrowColors || {}),
          default: TRANSPARENT_COLOR,
          ctrl: TRANSPARENT_COLOR,
          shift: TRANSPARENT_COLOR,
          alt: TRANSPARENT_COLOR
        }
      : {
          ...(options.arrowColors || {}),
          default: arrowColor ? hexToRgba(arrowColor, 0.8) : DEFAULT_ARROW_COLORS.default,
          ctrl: DEFAULT_ARROW_COLORS.ctrl,
          shift: DEFAULT_ARROW_COLORS.shift,
          alt: DEFAULT_ARROW_COLORS.alt
        };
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
      arrowColors,
      analysisHighlightColors,
      analysisHighlightOpacity,
      highlightColor: isLichessMoveHi ? LICHESS_MOVE_HIGHLIGHTS.move.color : origHi.highlightColor,
      highlightOpacity: isLichessMoveHi ? LICHESS_MOVE_HIGHLIGHTS.move.opacity : origHi.highlightOpacity,
      premoveHighlightColor: isLichessMoveHi ? LICHESS_MOVE_HIGHLIGHTS.premove.color : origHi.premoveHighlightColor,
      premoveHighlightOpacity: isLichessMoveHi ? LICHESS_MOVE_HIGHLIGHTS.premove.opacity : origHi.premoveHighlightOpacity
    };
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
              const targetOpacity = isLichessArrow ? 0 : 0.8;
              const targetColor = isLichessArrow
                ? TRANSPARENT_COLOR
                : resolveChesscomColor("arrow", nextData.keyPressed, arrowColor, highlightColor);
              if (nextData.opacity !== targetOpacity || nextData.color !== targetColor) {
                nextData.opacity = targetOpacity;
                nextData.color = targetColor;
                item.data.opacity = targetOpacity;
                item.data.color = targetColor;
                changed = true;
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
    syncHowlerMute();
    for (const board of document.querySelectorAll("wc-chess-board, .board")) {
      if (board.game) {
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

  function postState(force = false) {
    const state = readState(boundGame);
    const serialized = JSON.stringify(state);
    if (!force && serialized === lastState) return;
    const prev = lastState ? JSON.parse(lastState) : null;
    const wasGameOver = Boolean(prev?.isGameOver);
    lastState = serialized;
    if (getCustomMarkingColors().soundPack && !wasGameOver && state.isGameOver && state.moveCount > 0) {
      playLichessForChesscomCode("game-end", boundGame);
    }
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
      wrapGameInstance(game);
      boundListener = (event) => {
        wrapGameInstance(game);
        if (event?.type === "CreateGame" && getCustomMarkingColors().soundPack) {
          playLichessForChesscomCode("game-start", game);
        }
        if (event?.type === "RendererSet" || event?.type === "Update") {
          const opts = game.getOptions?.();
          const { arrowColor, highlightColor, arrowStyle, squareStyle, moveHighlightStyle, disableCustomMarkings } = getCustomMarkingColors();
          const isLichessArrow = arrowStyle === "lichess";
          const isLichessSquare = squareStyle === "lichess";
          const isLichessMoveHi = moveHighlightStyle === "lichess";
          const wantedArrow = isLichessArrow ? TRANSPARENT_COLOR : (arrowColor ? hexToRgba(arrowColor, 0.8) : DEFAULT_ARROW_COLORS.default);
          const wantedHighlight = isLichessSquare ? TRANSPARENT_COLOR : (highlightColor || DEFAULT_HIGHLIGHT_COLORS.default);
          const previousColors = appliedColors.get(game);
          if (
            (previousColors && previousColors.disableCustomMarkings !== disableCustomMarkings) ||
            opts?.arrowColors?.default !== wantedArrow ||
            (!disableCustomMarkings && opts?.analysisHighlightColors?.default !== wantedHighlight) ||
            (isLichessMoveHi && opts?.premoveHighlightColor !== LICHESS_MOVE_HIGHLIGHTS.premove.color)
          ) {
            applyMarkingColorsToGame(game, true);
          }
          if (event?.type === "RendererSet" && isLichessMoveHi) {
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
