(() => {
if (window.__chessEnhancerRankUp) return;

const STYLES = `
:host { all: initial; }
*, *::before, *::after { box-sizing: border-box; }
.stage {
  position: fixed;
  inset: 0;
  display: grid;
  place-items: center;
  overflow: hidden;
  color: #f6f3ec;
  font: 500 14px/1.45 ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif;
  -webkit-font-smoothing: antialiased;
  pointer-events: none;
}
.stage[hidden] { display: none; }
.backdrop {
  position: absolute;
  inset: 0;
  z-index: 0;
  background: radial-gradient(ellipse at 50% 46%, rgb(52 46 91 / 90%), rgb(10 12 24 / 97%) 60%, rgb(5 7 15 / 98%));
  opacity: 0;
  animation: ce-veil-in 700ms ease-out forwards, ce-veil-out 800ms ease-in 5.8s forwards;
}
.vignette {
  position: absolute;
  inset: 0;
  z-index: 0;
  background: radial-gradient(ellipse at 50% 46%, transparent 28%, rgb(0 0 0 / 82%) 100%);
  opacity: 0;
  animation: ce-beat 420ms ease-out 150ms 2 both, ce-vignette-out 700ms ease-out 900ms forwards;
}
.flash {
  position: absolute;
  inset: 0;
  z-index: 4;
  background: radial-gradient(circle at 50% 46%, #fff 0, rgb(255 238 190 / 85%) 34%, rgb(255 220 150 / 0%) 78%);
  opacity: 0;
  animation: ce-flash 1000ms ease-out 900ms both;
}
.world {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  animation: ce-shake 650ms linear 900ms both;
}
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
.backdrop::before {
  position: absolute;
  inset: -60%;
  background: repeating-conic-gradient(from 0deg, transparent 0deg 10deg, rgb(174 151 255 / 5%) 10.2deg 10.7deg, transparent 11deg 20deg);
  content: "";
  animation: ce-turn 22s linear infinite;
}
.backdrop::after {
  position: absolute;
  inset: 0;
  background: linear-gradient(90deg, rgb(6 8 15 / 65%), transparent 26% 74%, rgb(6 8 15 / 65%));
  content: "";
}
.ring {
  position: absolute;
  z-index: 1;
  width: min(82vw, 760px);
  aspect-ratio: 1;
  border: 1px solid rgb(202 185 255 / 24%);
  border-radius: 50%;
  box-shadow: 0 0 70px rgb(149 120 255 / 18%), inset 0 0 70px rgb(149 120 255 / 12%);
  opacity: 0;
  animation: ce-ring-in 1100ms cubic-bezier(.16, 1, .3, 1) 900ms forwards, ce-ring-out 800ms ease-in 5.7s forwards;
}
.ring::before, .ring::after {
  position: absolute;
  inset: 9%;
  border: 1px solid rgb(139 223 255 / 22%);
  border-radius: 50%;
  content: "";
}
.ring::after { inset: 19%; border-color: rgb(255 221 151 / 18%); }
.pixi-layer {
  position: absolute;
  inset: 0;
  z-index: 2;
  overflow: hidden;
  pointer-events: none;
}
.pixi-layer canvas {
  display: block;
  width: 100%;
  height: 100%;
  pointer-events: none;
}
.card {
  position: relative;
  z-index: 3;
  display: flex;
  width: min(760px, calc(100vw - 32px));
  min-height: 430px;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 44px 24px 52px;
  text-align: center;
  animation: ce-card-in 600ms ease-out 100ms both, ce-card-out 600ms ease-in 6s forwards;
}
.kicker {
  display: flex;
  animation: ce-kicker 1100ms cubic-bezier(.16, 1, .3, 1) 250ms both;
  align-items: center;
  gap: 12px;
  color: #e7ce91;
  font-size: 12px;
  font-weight: 800;
  letter-spacing: .32em;
  text-transform: uppercase;
}
.kicker::before, .kicker::after {
  width: 42px;
  height: 1px;
  background: linear-gradient(90deg, transparent, #e7ce91);
  content: "";
}
.kicker::after { transform: rotate(180deg); }
.crest {
  position: relative;
  display: grid;
  width: clamp(84px, 17vw, 132px);
  aspect-ratio: 1;
  place-items: center;
  margin: 26px 0 22px;
  border: 1px solid rgb(237 208 139 / 76%);
  background: linear-gradient(145deg, rgb(255 235 181 / 38%), rgb(110 86 190 / 36%) 48%, rgb(40 189 211 / 24%));
  box-shadow: 0 0 0 8px rgb(237 208 139 / 5%), 0 0 54px rgb(166 139 255 / 36%), inset 0 0 28px rgb(255 232 177 / 18%);
  clip-path: polygon(50% 0, 89% 18%, 100% 53%, 80% 88%, 50% 100%, 20% 88%, 0 53%, 11% 18%);
  animation: ce-crest-slam 800ms cubic-bezier(.2, 1.25, .4, 1) 880ms both, ce-crest-glow 1.8s ease-in-out 1.8s infinite alternate;
}
.crest::after {
  position: absolute;
  inset: 0;
  background: linear-gradient(115deg, transparent 36%, rgb(255 255 255 / 62%) 50%, transparent 64%) 150% 0 / 250% 100% no-repeat;
  clip-path: inherit;
  content: "";
  animation: ce-crest-sheen 2.6s ease-in-out 1.7s infinite;
}
.crest::before {
  position: absolute;
  inset: 9px;
  border: 1px solid rgb(255 255 255 / 36%);
  clip-path: inherit;
  content: "";
}
.crest-icon {
  color: #fff0c4;
  font-family: Georgia, "Times New Roman", serif;
  font-size: clamp(42px, 8vw, 64px);
  line-height: 1;
  text-shadow: 0 3px 18px rgb(255 222 153 / 56%);
}
.crest-svg {
  width: 82%;
  height: 82%;
  filter: drop-shadow(0 3px 10px rgb(0 0 0 / 45%));
}
.has-rank-icon::before {
  display: inline-block;
  width: 1.4em;
  height: 1.4em;
  margin-inline-end: .3em;
  vertical-align: -.35em;
  background: var(--rank-icon) center / contain no-repeat;
  content: "";
}
.old-rank {
  color: rgb(226 224 240 / 70%);
  font-size: clamp(14px, 2.2vw, 18px);
  font-weight: 600;
  animation: ce-old-in 500ms ease-out 350ms both, ce-old-shatter 400ms ease-in 900ms forwards;
}
.rank-arrow {
  margin: 2px 0;
  color: #8edff4;
  font-size: 25px;
  line-height: 1;
  text-shadow: 0 0 20px rgb(91 219 245 / 62%);
  animation: ce-old-in 500ms ease-out 450ms both, ce-old-shatter 400ms ease-in 900ms forwards;
}
.new-rank {
  max-width: 100%;
  font-size: clamp(25px, 5.7vw, 48px);
  font-weight: 850;
  letter-spacing: -.035em;
  line-height: 1.15;
  filter: drop-shadow(0 0 16px rgb(194 169 255 / 55%)) drop-shadow(0 3px 10px rgb(0 0 0 / 45%));
}
.word { display: inline-block; white-space: nowrap; }
.ch {
  display: inline-block;
  white-space: pre;
  background: linear-gradient(180deg, #fffdf0 8%, #f7dc8f 52%, #c99a4b);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  animation: ce-letter 650ms cubic-bezier(.16, 1, .3, 1) calc(1150ms + var(--i) * 45ms) both, ce-letter-shine 900ms ease-in-out calc(2300ms + var(--i) * 60ms) 2;
}
.subtitle {
  margin-top: 13px;
  color: #a9dff0;
  font-size: 11px;
  font-weight: 800;
  letter-spacing: .22em;
  text-transform: uppercase;
  animation: ce-subtitle 800ms cubic-bezier(.16, 1, .3, 1) 2s both;
}
.minor-pos {
  position: fixed;
  z-index: 2;
  transform: translate(-50%, -50%);
}
.pill {
  position: relative;
  display: block;
  padding: 3px 10px;
  border-radius: 10px;
  line-height: 1.3;
  white-space: nowrap;
}
.pill-fill {
  position: absolute;
  inset: 0;
  border-radius: inherit;
  background: #fff;
  opacity: 0;
}
.pill-ring {
  position: absolute;
  inset: 0;
  border: 2px solid #fff;
  border-radius: 12px;
  box-shadow: 0 0 18px rgb(255 255 255 / 70%);
  opacity: 0;
}
.pill-label { position: relative; display: block; }
.sad-top, .sad-bottom {
  position: absolute;
  left: 0;
  right: 0;
  text-align: center;
  pointer-events: none;
}
.sad-top { bottom: 100%; line-height: 1; }
.sad-bottom { top: 100%; height: 0; }
.sad-cloud { display: inline-block; font-size: 15px; opacity: 0; filter: grayscale(.4); }
.sad-drop {
  position: absolute;
  width: 4px;
  height: 7px;
  margin-left: -2px;
  border-radius: 50% 50% 50% 50% / 62% 62% 38% 38%;
  background: #7db8ff;
  opacity: 0;
}
.sad-top .sad-drop { bottom: -3px; height: 6px; }
.sad-bottom .sad-drop { left: 50%; top: 0; width: 5px; height: 8px; margin-left: -2.5px; }
.sad-emoji {
  position: fixed;
  z-index: 2;
  line-height: 1;
  transform: translate(-30%, -75%);
  opacity: 0;
}
@keyframes ce-veil-in { to { opacity: 1; } }
@keyframes ce-veil-out { to { opacity: 0; } }
@keyframes ce-turn { to { transform: rotate(360deg); } }
@keyframes ce-beat { 0% { opacity: 0; } 30% { opacity: .9; } 100% { opacity: .4; } }
@keyframes ce-vignette-out { from { opacity: .4; } to { opacity: 0; } }
@keyframes ce-flash { 0% { opacity: 0; } 8% { opacity: 1; } 100% { opacity: 0; } }
@keyframes ce-shake {
  0%, 100% { transform: none; }
  8% { transform: translate(-13px, 7px) rotate(-.3deg); }
  16% { transform: translate(11px, -8px) rotate(.25deg); }
  26% { transform: translate(-8px, -5px); }
  38% { transform: translate(6px, 5px); }
  52% { transform: translate(-3px, 2px); }
  72% { transform: translate(2px, -1px); }
}
@keyframes ce-ring-in { from { opacity: 0; transform: scale(.34) rotate(-26deg); } to { opacity: .9; transform: scale(1) rotate(0); } }
@keyframes ce-ring-out { to { opacity: 0; transform: scale(1.14); } }
@keyframes ce-card-in { from { opacity: 0; } to { opacity: 1; } }
@keyframes ce-card-out { to { opacity: 0; } }
@keyframes ce-kicker { from { opacity: 0; letter-spacing: 1em; } to { opacity: 1; letter-spacing: .32em; } }
@keyframes ce-old-in { from { opacity: 0; } to { opacity: 1; } }
@keyframes ce-old-shatter { from { opacity: 1; transform: scale(1); filter: blur(0); } to { opacity: 0; transform: scale(1.5); filter: blur(10px); } }
@keyframes ce-crest-slam {
  0% { opacity: 0; transform: scale(3) rotate(-30deg); filter: brightness(3); }
  30% { opacity: 1; }
  100% { opacity: 1; transform: scale(1) rotate(0); filter: brightness(1); }
}
@keyframes ce-crest-sheen { 0% { background-position: 150% 0; } 45%, 100% { background-position: -60% 0; } }
@keyframes ce-crest-glow { to { box-shadow: 0 0 0 13px rgb(237 208 139 / 3%), 0 0 74px rgb(166 139 255 / 58%), inset 0 0 32px rgb(255 232 177 / 30%); } }
@keyframes ce-letter {
  from { opacity: 0; transform: translateY(26px) scale(1.6); filter: blur(10px); }
  to { opacity: 1; transform: none; filter: blur(0); }
}
@keyframes ce-letter-shine {
  0%, 100% { filter: brightness(1); }
  50% { filter: brightness(1.8) drop-shadow(0 0 10px rgb(255 224 150 / 90%)); }
}
@keyframes ce-subtitle { from { opacity: 0; letter-spacing: .6em; } to { opacity: 1; letter-spacing: .22em; } }
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { animation-duration: .01ms !important; animation-iteration-count: 1 !important; scroll-behavior: auto !important; }
}
`;

let currentAnimation;
let pixiRuntimePromise;

function closeCurrentAnimation() {
  const animation = currentAnimation;
  if (!animation) return;
  currentAnimation = undefined;
  clearTimeout(animation.timer);
  clearTimeout(animation.watchTimer);
  animation.timers?.forEach(clearTimeout);
  animation.hideAnimation?.cancel();
  document.removeEventListener("keydown", animation.onKeyDown, true);
  animation.audio?.close?.().catch(() => {});
  if (animation.app) {
    animation.app.stop();
    animation.app.destroy(
      { removeView: true, releaseGlobalResources: true },
      { children: true }
    );
  }
  animation.host.remove();
}

function addText(parent, tagName, className, text) {
  const element = document.createElement(tagName);
  element.className = className;
  element.textContent = text;
  parent.append(element);
  return element;
}

// Shows the rank's SVG icon before the label through a CSS variable (no extra DOM nodes to animate).
function setRankIcon(element, rank) {
  const uri = window.__chessEnhancerRankIcons?.parse(rank) ? window.__chessEnhancerRankIcons.dataUri(rank) : "";
  element.classList.toggle("has-rank-icon", Boolean(uri));
  if (uri) element.style.setProperty("--rank-icon", `url("${uri}")`);
  else element.style.removeProperty("--rank-icon");
}

function setRankLabel(element, rank) {
  element.textContent = rank;
  setRankIcon(element, rank);
}

function makePixiLayer(stage) {
  const layer = document.createElement("div");
  layer.className = "pixi-layer";
  layer.setAttribute("aria-hidden", "true");
  stage.append(layer);
  return layer;
}

function isChessComPage() {
  return /^https:\/\/(www\.)?chess\.com\//.test(window.location.href);
}

function loadPixiRuntime() {
  if (!isChessComPage() && window.PIXI?.Application && window.PIXI?.Graphics) return Promise.resolve(window.PIXI);
  if (pixiRuntimePromise) return pixiRuntimePromise;
  if (typeof chrome === "undefined" || !chrome.runtime?.sendMessage) {
    return Promise.reject(new Error("Chrome runtime messaging is unavailable."));
  }

  pixiRuntimePromise = chrome.runtime.sendMessage({ type: "LOAD_RANK_UP_PIXI" })
    .then((response) => {
      const pixi = window.PIXI;
      if (!response?.ok || !pixi?.Application || !pixi?.Graphics) {
        throw new Error(response?.error || "The PixiJS runtime is unavailable.");
      }
      return pixi;
    })
    .catch((error) => {
      pixiRuntimePromise = undefined;
      throw error;
    });

  return pixiRuntimePromise;
}

function randomBetween(min, max) {
  return min + Math.random() * (max - min);
}

function addParticle(PIXI, app, particles, {
  x,
  y,
  vx,
  vy,
  gravity,
  size,
  color,
  shape,
  delay,
  life,
  rotation,
  spin,
  opacity,
  scale
}) {
  const graphic = new PIXI.Graphics();
  if (shape === 0) {
    graphic.circle(0, 0, size).fill(color);
  } else if (shape === 1) {
    graphic.poly([
      -size * 0.5, 0,
      0, -size * 1.4,
      size * 0.5, 0,
      0, size * 1.4
    ], true).fill(color);
  } else {
    graphic.rect(-size, -size * 0.6, size * 2, size * 1.2).fill(color);
  }
  graphic.circle(0, 0, size * 0.2).fill({ color: 0xffffff, alpha: 0.75 });
  graphic.position.set(x, y);
  graphic.scale.set(scale);
  graphic.alpha = 0;
  graphic.visible = false;
  app.stage.addChild(graphic);
  particles.push({ graphic, x, y, vx, vy, gravity, delay, life, rotation, spin, opacity, scale });
}

function addBurst(PIXI, app, particles, x, y, count, options) {
  const {
    delay = 0,
    minSpeed = 90,
    maxSpeed = 260,
    lift = 30,
    minGravity = 55,
    maxGravity = 115,
    minLife = 1500,
    maxLife = 2500
  } = options;

  for (let index = 0; index < count; index += 1) {
    const angle = randomBetween(0, Math.PI * 2);
    const speed = randomBetween(minSpeed, maxSpeed);
    const size = randomBetween(1.8, 4.2);
    addParticle(PIXI, app, particles, {
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - lift,
      gravity: randomBetween(minGravity, maxGravity),
      size,
      color: [0xffdf8a, 0xfff4d0, 0x88e8ff, 0xbca9ff][index % 4],
      shape: index % 3,
      delay: delay + randomBetween(0, 120),
      life: randomBetween(minLife, maxLife),
      rotation: randomBetween(0, Math.PI * 2),
      spin: randomBetween(-3.2, 3.2),
      opacity: randomBetween(0.62, 0.98),
      scale: randomBetween(0.7, 1.25)
    });
  }
}

function addShockwave(PIXI, app, shockwaves, x, y, radius, color, delay, life) {
  const graphic = new PIXI.Graphics();
  graphic.circle(0, 0, radius).stroke({ width: 1.5, color, alpha: 0.55 });
  graphic.position.set(x, y);
  graphic.scale.set(0.35);
  graphic.alpha = 0;
  app.stage.addChild(graphic);
  shockwaves.push({ graphic, delay, life, opacity: 0.58 });
}

const MAJOR_IMPACT = 900;
const MAJOR_DURATION = 6500;
const MINOR_POP = 1400;
const MINOR_DURATION = 2700;
const DERANK_SINK = 380;
const DERANK_SETTLE = 420;
const DERANK_DURATION = 2100;
const DERANK_MAX_STAY = 120000;
const MAJOR_COLORS = [0xffdf8a, 0xfff4d0, 0x88e8ff, 0xbca9ff];

function clamp01(value) {
  return Math.min(Math.max(value, 0), 1);
}

function easeOutCubic(value) {
  return 1 - (1 - value) ** 3;
}

function makeGlowDot(PIXI, color, size) {
  const graphic = new PIXI.Graphics();
  graphic.circle(0, 0, size * 2.6).fill({ color, alpha: 0.12 });
  graphic.circle(0, 0, size * 1.5).fill({ color, alpha: 0.28 });
  graphic.circle(0, 0, size * 0.6).fill({ color: 0xffffff, alpha: 0.9 });
  graphic.blendMode = "add";
  graphic.visible = false;
  return graphic;
}

// A spark with its tail on the negative x axis; rotate it to the direction of travel.
function makeStreak(PIXI, color, size) {
  const graphic = new PIXI.Graphics();
  graphic.poly([-size * 7, 0, 0, -size * 0.7, size * 1.2, 0, 0, size * 0.7]).fill({ color, alpha: 0.85 });
  graphic.circle(0, 0, size * 1.1).fill({ color: 0xffffff, alpha: 0.9 });
  graphic.blendMode = "add";
  graphic.visible = false;
  return graphic;
}

function makeBlur(PIXI, strength) {
  try {
    return [new PIXI.BlurFilter({ strength, quality: 3 })];
  } catch (error) {
    return null;
  }
}

function makeRays(PIXI, count, length, color) {
  const graphic = new PIXI.Graphics();
  const half = (Math.PI / count) * 0.35;
  for (let index = 0; index < count; index += 1) {
    const angle = (Math.PI * 2 * index) / count;
    // Nested wedges fake a gradient that is brightest near the center.
    for (const [factor, alpha] of [[1, 0.035], [0.72, 0.04], [0.45, 0.05], [0.25, 0.06]]) {
      graphic.poly([
        0, 0,
        Math.cos(angle - half) * length * factor, Math.sin(angle - half) * length * factor,
        Math.cos(angle + half) * length * factor, Math.sin(angle + half) * length * factor
      ]).fill({ color, alpha });
    }
  }
  return graphic;
}

function buildMajorEffects(PIXI, app, { width, height, cx, cy, crestRadius, oldX, oldY, oldWidth }) {
  const world = new PIXI.Container();
  const behind = new PIXI.Container();
  const front = new PIXI.Container();
  world.addChild(behind, front);
  app.stage.addChild(world);
  const updaters = [];
  const state = { impacted: false, slow: 1 };
  const envelope = (t) => clamp01((MAJOR_DURATION - t) / 800);

  // Checkerboard that lights up as a wave from the crest.
  const cell = Math.min(Math.max(width / 16, 56), 96);
  const squares = [];
  const cellsX = Math.ceil(Math.max(cx, width - cx) / cell) + 1;
  const cellsY = Math.ceil(Math.max(cy, height - cy) / cell) + 1;
  for (let i = -cellsX; i <= cellsX; i += 1) {
    for (let j = -cellsY; j <= cellsY; j += 1) {
      if ((i + j) % 2 !== 0) continue;
      const graphic = new PIXI.Graphics();
      graphic.rect(-cell / 2, -cell / 2, cell, cell).fill((i + j) % 4 === 0 ? 0xe7ce91 : 0x9f8bff);
      graphic.position.set(cx + i * cell, cy + j * cell);
      graphic.blendMode = "add";
      graphic.alpha = 0;
      graphic.visible = false;
      behind.addChild(graphic);
      squares.push({ graphic, distance: Math.hypot(i * cell, j * cell) });
    }
  }
  updaters.push((t) => {
    const since = t - MAJOR_IMPACT;
    const radius = since * 0.95;
    const fade = envelope(t);
    for (const square of squares) {
      let alpha = 0;
      if (since >= 0) {
        const offset = (square.distance - radius) / 150;
        alpha = 0.3 * Math.exp(-offset * offset)
          + 0.05 * fade * (0.5 + 0.5 * Math.sin(square.distance * 0.012 - since * 0.0025));
      }
      square.graphic.alpha = alpha;
      square.graphic.visible = alpha > 0.004;
    }
  });

  // God rays.
  const rayLength = Math.hypot(width, height) * 0.75;
  const rays = new PIXI.Container();
  rays.position.set(cx, cy);
  rays.blendMode = "add";
  const raysGold = makeRays(PIXI, 14, rayLength, 0xffdf8a);
  const raysViolet = makeRays(PIXI, 10, rayLength, 0xa58cff);
  rays.addChild(raysGold, raysViolet);
  rays.filters = makeBlur(PIXI, 3);
  rays.visible = false;
  behind.addChild(rays);
  updaters.push((t) => {
    const since = t - MAJOR_IMPACT;
    rays.visible = since >= 0;
    if (since < 0) return;
    rays.alpha = clamp01(since / 400) * (0.55 + 0.45 * Math.exp(-since / 900)) * envelope(t);
    rays.scale.set(0.4 + 0.6 * easeOutCubic(clamp01(since / 800)));
    raysGold.rotation = since * 0.00005;
    raysViolet.rotation = -since * 0.00008;
  });

  // Central glow with a heartbeat before the impact.
  const glow = new PIXI.Container();
  glow.position.set(cx, cy);
  glow.blendMode = "add";
  const glowGraphic = new PIXI.Graphics();
  [300, 220, 160, 110, 70, 40].forEach((radius, index) => {
    glowGraphic.circle(0, 0, radius).fill({ color: index < 3 ? 0x9f8bff : 0xffdf8a, alpha: 0.05 + index * 0.02 });
  });
  glow.addChild(glowGraphic);
  glow.filters = makeBlur(PIXI, 18);
  behind.addChild(glow);
  updaters.push((t) => {
    const since = t - MAJOR_IMPACT;
    if (since < 0) {
      const beat = t >= 150 ? Math.max(0, 1 - ((t - 150) % 420) / 160) : 0;
      glow.scale.set(0.2 + 0.4 * (t / MAJOR_IMPACT) ** 2 + 0.08 * beat);
      glow.alpha = (0.35 + 0.5 * (t / MAJOR_IMPACT)) * (0.8 + 0.2 * beat);
    } else {
      glow.scale.set(1 + 1.6 * Math.exp(-since / 260));
      glow.alpha = (0.4 + 0.15 * Math.sin(since * 0.003) + 0.5 * Math.exp(-since / 400)) * envelope(t);
    }
  });

  // Shockwaves with a chromatic split, plus a lens flare.
  const rings = new PIXI.Graphics();
  rings.position.set(cx, cy);
  rings.blendMode = "add";
  front.addChild(rings);
  const waves = [
    { delay: 0, life: 1300, max: 560, width: 9, color: 0xff6f8f },
    { delay: 0, life: 1300, max: 540, width: 9, color: 0x6dffb0 },
    { delay: 0, life: 1300, max: 520, width: 9, color: 0x6aa8ff },
    { delay: 220, life: 1700, max: 780, width: 6, color: 0xffdf8a },
    { delay: 420, life: 2000, max: 1000, width: 3, color: 0x88e8ff }
  ];
  updaters.push((t) => {
    rings.clear();
    const since = t - MAJOR_IMPACT;
    for (const wave of waves) {
      const age = since - wave.delay;
      if (age < 0 || age >= wave.life) continue;
      const progress = age / wave.life;
      rings.circle(0, 0, wave.max * easeOutCubic(progress)).stroke({
        width: Math.max(1, wave.width * (1 - progress)),
        color: wave.color,
        alpha: 0.9 * (1 - progress)
      });
    }
  });

  const flare = new PIXI.Graphics();
  flare.ellipse(0, 0, 520, 3.5).fill({ color: 0xfff2c8, alpha: 0.85 });
  flare.ellipse(0, 0, 260, 10).fill({ color: 0xffdf8a, alpha: 0.25 });
  flare.position.set(cx, cy);
  flare.blendMode = "add";
  flare.visible = false;
  front.addChild(flare);
  updaters.push((t) => {
    const since = t - MAJOR_IMPACT;
    flare.visible = since >= 0 && since < 1400;
    if (!flare.visible) return;
    flare.scale.set(0.2 + 1.2 * easeOutCubic(clamp01(since / 250)), 1);
    flare.alpha = Math.exp(-since / 320);
  });

  // Rotating ornament ring around the crest.
  const orbit = new PIXI.Container();
  orbit.position.set(cx, cy);
  orbit.visible = false;
  const ticks = new PIXI.Graphics();
  const arcs = new PIXI.Graphics();
  const orbitRadius = crestRadius * 1.3;
  for (let index = 0; index < 72; index += 1) {
    const angle = (Math.PI * 2 * index) / 72;
    const outer = orbitRadius + (index % 6 === 0 ? 14 : 7);
    ticks.moveTo(Math.cos(angle) * orbitRadius, Math.sin(angle) * orbitRadius)
      .lineTo(Math.cos(angle) * outer, Math.sin(angle) * outer);
  }
  ticks.stroke({ width: 1.5, color: 0xe7ce91, alpha: 0.8 });
  const arcRadius = orbitRadius + 26;
  for (let index = 0; index < 4; index += 1) {
    const start = (Math.PI / 2) * index + 0.2;
    arcs.moveTo(Math.cos(start) * arcRadius, Math.sin(start) * arcRadius)
      .arc(0, 0, arcRadius, start, start + 0.9);
  }
  arcs.stroke({ width: 2, color: 0x8edff4, alpha: 0.7 });
  orbit.addChild(ticks, arcs);
  front.addChild(orbit);
  updaters.push((t) => {
    const since = t - MAJOR_IMPACT;
    orbit.visible = since >= 100;
    if (!orbit.visible) return;
    const appear = easeOutCubic(clamp01((since - 100) / 800));
    orbit.scale.set(1.8 - 0.8 * appear);
    orbit.alpha = appear * envelope(t);
    ticks.rotation = since * 0.0002;
    arcs.rotation = -since * 0.00035;
  });

  // Energy flowing into the crest before the impact.
  const inflow = Array.from({ length: 110 }, () => {
    const particle = {
      angle: randomBetween(0, Math.PI * 2),
      radius: randomBetween(220, 640),
      start: randomBetween(0, 650),
      graphic: makeStreak(PIXI, MAJOR_COLORS[Math.floor(Math.random() * 4)], randomBetween(1.6, 3.2))
    };
    front.addChild(particle.graphic);
    return particle;
  });
  updaters.push((t) => {
    for (const particle of inflow) {
      const progress = (t - particle.start) / (MAJOR_IMPACT - particle.start);
      const graphic = particle.graphic;
      graphic.visible = progress >= 0 && progress < 1;
      if (!graphic.visible) continue;
      const distance = particle.radius * (1 - progress * progress);
      graphic.position.set(cx + Math.cos(particle.angle) * distance, cy + Math.sin(particle.angle) * distance);
      graphic.rotation = particle.angle + Math.PI;
      graphic.scale.set(0.6 + progress * progress * 2);
      graphic.alpha = Math.min(progress * 4, 1) * 0.9;
    }
  });

  // Burst sparks and shards move on slowed time right after the impact.
  const burst = Array.from({ length: 150 }, (_, index) => {
    const angle = randomBetween(0, Math.PI * 2);
    const speed = randomBetween(150, 760);
    const particle = {
      x: cx,
      y: cy,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      drag: randomBetween(1.1, 2),
      gravity: randomBetween(40, 120),
      age: 0,
      life: randomBetween(1400, 2600),
      seed: randomBetween(0, 6),
      scale: randomBetween(0.7, 1.3),
      graphic: makeStreak(PIXI, MAJOR_COLORS[index % 4], randomBetween(1.6, 3.6))
    };
    front.addChild(particle.graphic);
    return particle;
  });
  const shards = Array.from({ length: 30 }, () => {
    const angle = randomBetween(-Math.PI, Math.PI);
    const speed = randomBetween(120, 520);
    const size = randomBetween(5, 12);
    const graphic = new PIXI.Graphics();
    graphic.poly([-size, size * 0.7, size * 0.2, -size, size, size * 0.4]).fill({ color: 0xe9e4ff, alpha: 0.9 });
    graphic.visible = false;
    front.addChild(graphic);
    return {
      x: oldX + randomBetween(-oldWidth / 2, oldWidth / 2),
      y: oldY + randomBetween(-14, 14),
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 120,
      spin: randomBetween(-8, 8),
      age: 0,
      life: randomBetween(1300, 2000),
      graphic
    };
  });
  updaters.push((t, dt) => {
    if (t < MAJOR_IMPACT) return;
    state.impacted = true;
    const since = t - MAJOR_IMPACT;
    state.slow = since < 120 ? 0.06 : 0.06 + 0.94 * easeOutCubic(clamp01((since - 120) / 800));
    const scaledMs = dt * state.slow;
    const seconds = scaledMs / 1000;

    for (const particle of burst) {
      particle.age += scaledMs;
      const graphic = particle.graphic;
      graphic.visible = particle.age < particle.life;
      if (!graphic.visible) continue;
      const damping = Math.exp(-particle.drag * seconds);
      particle.x += particle.vx * seconds;
      particle.y += particle.vy * seconds;
      particle.vx *= damping;
      particle.vy = particle.vy * damping + particle.gravity * seconds;
      const speed = Math.hypot(particle.vx, particle.vy);
      graphic.position.set(particle.x, particle.y);
      graphic.rotation = Math.atan2(particle.vy, particle.vx);
      graphic.scale.set(Math.max(0.35, Math.min(speed / 160, 3.2)) * particle.scale);
      graphic.alpha = (1 - particle.age / particle.life) ** 0.8 * (0.8 + 0.2 * Math.sin(particle.age * 0.03 + particle.seed));
    }

    for (const shard of shards) {
      shard.age += scaledMs;
      const graphic = shard.graphic;
      graphic.visible = shard.age < shard.life;
      if (!graphic.visible) continue;
      shard.x += shard.vx * seconds;
      shard.y += shard.vy * seconds;
      shard.vx *= Math.exp(-0.8 * seconds);
      shard.vy = shard.vy * Math.exp(-0.8 * seconds) + 520 * seconds;
      graphic.position.set(shard.x, shard.y);
      graphic.rotation += shard.spin * seconds;
      graphic.alpha = Math.min(1, (shard.life - shard.age) / 500);
    }
  });

  // Rising embers.
  const embers = Array.from({ length: 80 }, () => {
    const graphic = makeGlowDot(PIXI, [0xffb24a, 0xffdf8a, 0xff7a45][Math.floor(Math.random() * 3)], randomBetween(1.4, 2.8));
    front.addChild(graphic);
    return {
      graphic,
      start: randomBetween(1100, 5200),
      life: randomBetween(2800, 4200),
      x: randomBetween(0, width),
      speed: randomBetween(50, 130),
      sway: randomBetween(10, 40),
      frequency: randomBetween(0.0008, 0.002)
    };
  });
  updaters.push((t) => {
    for (const ember of embers) {
      const age = t - ember.start;
      const graphic = ember.graphic;
      graphic.visible = age >= 0 && age < ember.life;
      if (!graphic.visible) continue;
      graphic.position.set(
        ember.x + Math.sin(age * ember.frequency) * ember.sway,
        height + 20 - ember.speed * (age / 1000)
      );
      graphic.alpha = Math.min(age / 400, 1) * Math.min((ember.life - age) / 600, 1) * 0.9;
    }
  });

  // Falling confetti.
  const confettiColors = [0xffdf8a, 0xfff4d0, 0x9f8bff, 0x6fe0ff, 0xff8fb1];
  const confetti = Array.from({ length: 56 }, (_, index) => {
    const graphic = new PIXI.Graphics();
    graphic.rect(-3, -5, randomBetween(5, 9), randomBetween(8, 14)).fill(confettiColors[index % confettiColors.length]);
    graphic.visible = false;
    front.addChild(graphic);
    return {
      graphic,
      start: randomBetween(1000, 2600),
      life: randomBetween(3000, 4200),
      x: randomBetween(0, width),
      vy: randomBetween(90, 190),
      sway: randomBetween(14, 46),
      frequency: randomBetween(0.001, 0.003),
      flip: randomBetween(0.004, 0.01),
      spin: randomBetween(-0.004, 0.004)
    };
  });
  updaters.push((t) => {
    for (const piece of confetti) {
      const age = t - piece.start;
      const graphic = piece.graphic;
      graphic.visible = age >= 0 && age < piece.life;
      if (!graphic.visible) continue;
      graphic.position.set(piece.x + Math.sin(age * piece.frequency) * piece.sway, -20 + piece.vy * (age / 1000));
      graphic.rotation = age * piece.spin;
      graphic.scale.y = Math.cos(age * piece.flip);
      graphic.alpha = Math.min(age / 300, 1) * Math.min((piece.life - age) / 500, 1);
    }
  });

  // Faint chess pieces drifting upward.
  const glyphs = [];
  try {
    ["♞", "♝", "♜", "♛", "♚", "♟", "♞"].forEach((symbol, index) => {
      const text = new PIXI.Text({
        text: symbol,
        style: { fontFamily: "Georgia, 'Times New Roman', serif", fontSize: randomBetween(44, 90), fill: 0xe7ce91 }
      });
      text.anchor.set(0.5);
      text.blendMode = "add";
      text.visible = false;
      front.addChild(text);
      glyphs.push({
        text,
        start: randomBetween(900, 2600),
        life: randomBetween(3200, 4200),
        x: width * (0.08 + (0.84 * index) / 6),
        speed: randomBetween(40, 70),
        phase: randomBetween(0, 6)
      });
    });
  } catch (error) {
    glyphs.length = 0;
  }
  updaters.push((t) => {
    for (const glyph of glyphs) {
      const age = t - glyph.start;
      glyph.text.visible = age >= 0 && age < glyph.life;
      if (!glyph.text.visible) continue;
      glyph.text.position.set(glyph.x, height + 60 - glyph.speed * (age / 1000));
      glyph.text.rotation = Math.sin(age * 0.001 + glyph.phase) * 0.15;
      glyph.text.alpha = 0.14 * Math.min(age / 600, 1) * Math.min((glyph.life - age) / 800, 1);
    }
  });

  return {
    update(t, dt) {
      world.alpha = envelope(t);
      for (const updater of updaters) updater(t, dt);
    }
  };
}

function updatePixiEffects(ticker, elapsed, particles, shockwaves) {
  const time = Math.min(ticker.deltaMS, 64);
  elapsed.value += time;

  for (const particle of particles) {
    const age = elapsed.value - particle.delay;
    if (age < 0 || age >= particle.life) {
      particle.graphic.visible = false;
      continue;
    }
    const seconds = age / 1000;
    const fadeIn = Math.min(age / 110, 1);
    const fadeOut = Math.min((particle.life - age) / 320, 1);
    particle.graphic.visible = true;
    particle.graphic.position.set(
      particle.x + particle.vx * seconds,
      particle.y + particle.vy * seconds + 0.5 * particle.gravity * seconds * seconds
    );
    particle.graphic.rotation = particle.rotation + particle.spin * seconds;
    particle.graphic.scale.set(particle.scale * (1 - Math.min(age / particle.life, 1) * 0.28));
    particle.graphic.alpha = particle.opacity * fadeIn * fadeOut;
  }

  for (const shockwave of shockwaves) {
    const age = elapsed.value - shockwave.delay;
    if (age < 0 || age >= shockwave.life) {
      shockwave.graphic.visible = false;
      continue;
    }
    const progress = age / shockwave.life;
    shockwave.graphic.visible = true;
    shockwave.graphic.scale.set(0.35 + progress * 2.1);
    shockwave.graphic.alpha = shockwave.opacity * (1 - progress);
  }
}

async function mountPixiEffects(stage, kind, anchor, animation) {
  const PIXI = await loadPixiRuntime();
  if (currentAnimation !== animation) return;

  const layer = stage.querySelector(".pixi-layer");
  if (!layer) return;

  const app = new PIXI.Application();
  try {
    await app.init({
      width: window.innerWidth,
      height: window.innerHeight,
      resizeTo: window,
      backgroundAlpha: 0,
      antialias: true,
      autoDensity: true,
      autoStart: false,
      resolution: Math.min(window.devicePixelRatio || 1, 1.5),
      preference: "webgl"
    });
  } catch (error) {
    if (app.renderer) {
      app.destroy(
        { removeView: true, releaseGlobalResources: true },
        { children: true }
      );
    }
    throw error;
  }

  if (currentAnimation !== animation || !stage.isConnected) {
    app.destroy(
      { removeView: true, releaseGlobalResources: true },
      { children: true }
    );
    return;
  }

  animation.app = app;
  app.canvas.setAttribute("aria-hidden", "true");
  app.canvas.tabIndex = -1;
  app.canvas.style.cssText = "display: block; width: 100%; height: 100%; pointer-events: none;";
  layer.append(app.canvas);

  const width = app.screen.width || window.innerWidth;
  const height = app.screen.height || window.innerHeight;
  const anchorRect = kind === "minor" && anchor?.isConnected
    ? anchor.getBoundingClientRect()
    : null;
  const centerX = anchorRect
    ? anchorRect.left + anchorRect.width / 2
    : width / 2;
  const centerY = anchorRect
    ? anchorRect.top + anchorRect.height / 2
    : height * 0.45;
  const particles = [];
  const shockwaves = [];
  let major = null;
  const duration = kind === "major" ? MAJOR_DURATION : MINOR_DURATION;

  if (kind === "major") {
    const crest = stage.querySelector(".crest");
    const oldRank = stage.querySelector(".old-rank");
    const crestRect = crest?.getBoundingClientRect();
    const oldRect = oldRank?.getBoundingClientRect();
    major = buildMajorEffects(PIXI, app, {
      width,
      height,
      cx: crestRect ? crestRect.left + crestRect.width / 2 : centerX,
      cy: crestRect ? crestRect.top + crestRect.height / 2 : centerY,
      crestRadius: crestRect ? crestRect.width / 2 : 60,
      oldX: oldRect ? oldRect.left + oldRect.width / 2 : centerX,
      oldY: oldRect ? oldRect.top + oldRect.height / 2 : centerY - 80,
      oldWidth: oldRect ? Math.max(oldRect.width, 120) : 160
    });
  } else {
    const halfWidth = (anchorRect?.width || 60) / 2;
    for (let index = 0; index < 14; index += 1) {
      addParticle(PIXI, app, particles, {
        x: centerX + randomBetween(-halfWidth, halfWidth),
        y: centerY + randomBetween(-4, 4),
        vx: randomBetween(-15, 15),
        vy: randomBetween(-90, -40),
        gravity: -20,
        size: randomBetween(1.4, 2.4),
        color: index % 2 ? 0xffffff : 0xfff4d0,
        shape: 0,
        delay: randomBetween(200, MINOR_POP - 100),
        life: randomBetween(500, 800),
        rotation: 0,
        spin: 0,
        opacity: 0.9,
        scale: 1
      });
    }
    addShockwave(PIXI, app, shockwaves, centerX, centerY, 40, 0xffffff, MINOR_POP, 800);
    addBurst(PIXI, app, particles, centerX, centerY, 26, {
      delay: MINOR_POP, minSpeed: 60, maxSpeed: 190, lift: 26, minGravity: 40, maxGravity: 90,
      minLife: 900, maxLife: 1300
    });
    const confettiColors = [0xffdf8a, 0xfff4d0, 0x9f8bff, 0x6fe0ff, 0xff8fb1];
    for (let index = 0; index < 42; index += 1) {
      addParticle(PIXI, app, particles, {
        x: centerX + randomBetween(-halfWidth * 0.6, halfWidth * 0.6),
        y: centerY,
        vx: randomBetween(-170, 170),
        vy: randomBetween(-430, -180),
        gravity: randomBetween(520, 760),
        size: randomBetween(2.2, 3.8),
        color: confettiColors[index % confettiColors.length],
        shape: 3,
        delay: MINOR_POP + randomBetween(0, 100),
        life: randomBetween(1300, 1900),
        rotation: randomBetween(0, Math.PI * 2),
        spin: randomBetween(-9, 9),
        opacity: 0.95,
        scale: randomBetween(0.8, 1.2)
      });
    }
    // Every particle must finish its fade-out before the ticker stops at MINOR_DURATION.
    for (const particle of particles) {
      particle.life = Math.max(0, Math.min(particle.life, MINOR_DURATION - 100 - particle.delay));
    }
  }

  const elapsed = { value: Math.max(0, performance.now() - (animation.startedAt || performance.now())) };
  app.ticker.add((ticker) => {
    if (major) {
      const dt = Math.min(ticker.deltaMS, 64);
      elapsed.value += dt;
      major.update(elapsed.value, dt);
    } else {
      updatePixiEffects(ticker, elapsed, particles, shockwaves);
    }
    if (elapsed.value >= duration) app.stop();
  });
  app.start();
}

function startPixiEffects(stage, kind, anchor, animation) {
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
  const pixiIsPreloaded = window.PIXI?.Application && window.PIXI?.Graphics;
  if (!pixiIsPreloaded && !isChessComPage()) return;

  mountPixiEffects(stage, kind, anchor, animation).catch((error) => {
    if (currentAnimation === animation) {
      console.error("ChessEnhancer: Could not start PixiJS rank-up effects; the CSS animation will continue.", error);
    }
  });
}

function makeMajorStage(root, oldRank, newRank) {
  const stage = document.createElement("div");
  stage.className = "stage stage-major";
  stage.setAttribute("role", "status");
  stage.setAttribute("aria-live", "assertive");
  stage.setAttribute("aria-atomic", "true");
  root.append(stage);

  const backdrop = document.createElement("div");
  backdrop.className = "backdrop";
  backdrop.setAttribute("aria-hidden", "true");
  stage.append(backdrop);

  for (const className of ["vignette", "flash"]) {
    const layer = document.createElement("div");
    layer.className = className;
    layer.setAttribute("aria-hidden", "true");
    stage.append(layer);
  }

  const world = document.createElement("div");
  world.className = "world";
  stage.append(world);

  const ring = document.createElement("div");
  ring.className = "ring";
  ring.setAttribute("aria-hidden", "true");
  world.append(ring);

  makePixiLayer(world);

  const card = document.createElement("section");
  card.className = "card";
  world.append(card);
  addText(card, "div", "kicker", "Rank up");

  const crest = document.createElement("div");
  crest.className = "crest";
  crest.setAttribute("aria-hidden", "true");
  const crestIcon = window.__chessEnhancerRankIcons?.element(newRank);
  if (crestIcon) {
    crestIcon.setAttribute("class", "crest-icon crest-svg");
    crestIcon.setAttribute("aria-hidden", "true");
    crest.append(crestIcon);
  } else {
    addText(crest, "span", "crest-icon", "♛");
  }
  card.append(crest);

  setRankLabel(addText(card, "div", "old-rank", ""), oldRank);
  addText(card, "div", "rank-arrow", "↑");
  const newRankElement = addText(card, "div", "new-rank", "");
  setRankIcon(newRankElement, newRank);
  addLetters(newRankElement, newRank);
  addText(card, "div", "subtitle", "New rank unlocked");

  return stage;
}

function addLetters(parent, text) {
  addText(parent, "span", "sr-only", text);
  const visual = document.createElement("span");
  visual.setAttribute("aria-hidden", "true");
  parent.append(visual);
  let index = 0;
  text.split(" ").filter(Boolean).forEach((word, wordIndex) => {
    if (wordIndex) {
      visual.append(" ");
      index += 1;
    }
    const wordElement = document.createElement("span");
    wordElement.className = "word";
    for (const character of Array.from(word)) {
      const letter = addText(wordElement, "span", "ch", character);
      letter.style.setProperty("--i", String(index));
      index += 1;
    }
    visual.append(wordElement);
  });
}

function playRankUpSound(animation) {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return;
  // Align the impact with MAJOR_IMPACT on the animation clock; the storage read may have delayed us.
  const elapsedMs = Math.max(0, performance.now() - (animation.startedAt || performance.now()));
  if (elapsedMs > MAJOR_IMPACT + 250) return;
  try {
    const context = new AudioContextClass();
    animation.audio = context;
    context.resume?.();
    const master = context.createGain();
    master.gain.value = 0.22;
    master.connect(context.destination);
    const now = context.currentTime + 0.02;
    const impact = now + Math.max(0, MAJOR_IMPACT - elapsedMs) / 1000;
    const start = impact - MAJOR_IMPACT / 1000;

    const envelope = (gain, time, peak, duration) => {
      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.exponentialRampToValueAtTime(peak, time + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);
    };
    const tone = (type, frequency, time, duration, peak, endFrequency) => {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(frequency, time);
      if (endFrequency) oscillator.frequency.exponentialRampToValueAtTime(endFrequency, time + duration);
      envelope(gain, time, peak, duration);
      oscillator.connect(gain).connect(master);
      oscillator.start(time);
      oscillator.stop(time + duration + 0.05);
    };

    const riserStart = Math.max(start, now);
    if (impact - riserStart > 0.15) {
      const riser = context.createOscillator();
      const riserFilter = context.createBiquadFilter();
      const riserGain = context.createGain();
      riser.type = "sawtooth";
      riser.frequency.setValueAtTime(110, riserStart);
      riser.frequency.exponentialRampToValueAtTime(440, impact);
      riserFilter.type = "lowpass";
      riserFilter.frequency.setValueAtTime(200, riserStart);
      riserFilter.frequency.exponentialRampToValueAtTime(3200, impact);
      riserGain.gain.setValueAtTime(0.0001, riserStart);
      riserGain.gain.exponentialRampToValueAtTime(0.35, impact - 0.05);
      riserGain.gain.exponentialRampToValueAtTime(0.0001, impact + 0.05);
      riser.connect(riserFilter).connect(riserGain).connect(master);
      riser.start(riserStart);
      riser.stop(impact + 0.1);
    }

    for (const [offset, peak] of [[0.15, 0.7], [0.57, 0.8]]) {
      if (start + offset >= now) tone("sine", 75, start + offset, 0.22, peak, 42);
    }
    tone("sine", 130, impact, 1, 1, 34);

    const noiseBuffer = context.createBuffer(1, context.sampleRate * 0.9, context.sampleRate);
    const samples = noiseBuffer.getChannelData(0);
    for (let index = 0; index < samples.length; index += 1) samples[index] = Math.random() * 2 - 1;
    const noise = context.createBufferSource();
    const noiseFilter = context.createBiquadFilter();
    const noiseGain = context.createGain();
    noise.buffer = noiseBuffer;
    noiseFilter.type = "lowpass";
    noiseFilter.frequency.setValueAtTime(2400, impact);
    noiseFilter.frequency.exponentialRampToValueAtTime(200, impact + 0.8);
    envelope(noiseGain, impact, 0.6, 0.85);
    noise.connect(noiseFilter).connect(noiseGain).connect(master);
    noise.start(impact);

    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((frequency, index) => {
      const time = impact + 0.1 + index * 0.11;
      tone("triangle", frequency, time, 1.5, 0.32);
      tone("sine", frequency * 2, time, 1.1, 0.12);
    });
    tone("sine", 2093, impact + 0.7, 1.6, 0.06);
    tone("sine", 3136, impact + 0.85, 1.6, 0.04);
  } catch (error) {
    console.error("ChessEnhancer: Could not play the rank-up sound.", error);
  }
}

function makeMinorStage(root, oldRank, newRank, anchor, container, withPixi = true) {
  if (!(container instanceof Element) || !container.contains(anchor)) return null;

  const rect = anchor.getBoundingClientRect();
  if (!rect.width && !rect.height) return null;
  const anchorStyle = getComputedStyle(anchor);

  const stage = document.createElement("div");
  stage.className = "stage stage-minor";
  stage.setAttribute("role", "status");
  stage.setAttribute("aria-live", "polite");
  stage.setAttribute("aria-atomic", "true");
  root.append(stage);

  // The pill sits exactly over the rating/rank and copies its text style.
  const position = document.createElement("div");
  position.className = "minor-pos";
  position.style.left = `${rect.left + rect.width / 2}px`;
  position.style.top = `${rect.top + rect.height / 2}px`;
  stage.append(position);

  const pill = document.createElement("span");
  pill.className = "pill";
  pill.style.cssText = `color: ${anchorStyle.color}; font-family: ${anchorStyle.fontFamily}; font-size: ${anchorStyle.fontSize}; font-weight: ${anchorStyle.fontWeight}; letter-spacing: ${anchorStyle.letterSpacing};`;
  position.append(pill);
  for (const className of ["pill-fill", "pill-ring"]) {
    const layer = document.createElement("span");
    layer.className = className;
    layer.setAttribute("aria-hidden", "true");
    pill.append(layer);
  }
  setRankLabel(addText(pill, "span", "pill-label", ""), oldRank);

  if (withPixi) makePixiLayer(stage);
  return stage;
}

// Derank: the old label sinks, the new one settles in while the pill sighs, a small rain cloud and a tear
// appear, and a sad emoji stays at the rating until the game-over modal closes. No particles or sound.
function playDerankSequence(stage, animation, anchor, newRank, container) {
  const pill = stage.querySelector(".pill");
  const label = stage.querySelector(".pill-label");
  const position = stage.querySelector(".minor-pos");
  const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const timers = [];
  animation.timers = timers;

  const emoji = addText(stage, "span", "sad-emoji", "😢");
  emoji.setAttribute("aria-hidden", "true");
  emoji.style.fontSize = getComputedStyle(anchor).fontSize;
  const placeEmoji = () => {
    const rect = anchor.getBoundingClientRect();
    emoji.style.left = `${rect.right}px`;
    emoji.style.top = `${rect.top}px`;
    return rect;
  };

  // The emoji stays until the modal closes (polled here); animation.timer keeps the DERANK_MAX_STAY hard limit.
  const watch = () => {
    if (currentAnimation !== animation) return;
    const rect = placeEmoji();
    if (!anchor.isConnected || !container?.isConnected || (!rect.width && !rect.height)) {
      closeCurrentAnimation();
      return;
    }
    animation.watchTimer = setTimeout(watch, 400);
  };
  const showEmoji = () => {
    placeEmoji();
    emoji.animate([
      { opacity: 0, transform: "translate(-30%, -40%) scale(.6)" },
      { opacity: 1, transform: "translate(-30%, -75%) scale(1)" }
    ], { duration: 450, easing: "cubic-bezier(.22, 1, .36, 1)", fill: "forwards" });
    clearTimeout(animation.watchTimer);
    animation.watchTimer = setTimeout(watch, 400);
  };

  if (reducedMotion) {
    pill.remove();
    emoji.style.opacity = "1";
    clearTimeout(animation.watchTimer);
    animation.watchTimer = setTimeout(watch, 400);
    return;
  }

  const hide = anchor.animate([{ opacity: 0 }, { opacity: 0 }], { duration: 60000, fill: "forwards" });
  animation.hideAnimation = hide;

  const top = document.createElement("span");
  top.className = "sad-top";
  top.setAttribute("aria-hidden", "true");
  const cloud = addText(top, "span", "sad-cloud", "☁️");
  const bottom = document.createElement("span");
  bottom.className = "sad-bottom";
  bottom.setAttribute("aria-hidden", "true");
  position.append(top, bottom);

  label.animate([
    { transform: "translateY(0)", opacity: 1, filter: "none" },
    { transform: "translateY(10px)", opacity: 0, filter: "saturate(.3)" }
  ], { duration: DERANK_SINK, easing: "ease-in", fill: "forwards" });
  timers.push(setTimeout(() => {
    label.getAnimations().forEach((item) => item.cancel());
    setRankLabel(label, newRank);
    label.animate([
      { transform: "translateY(-10px)", opacity: 0 },
      { transform: "translateY(0)", opacity: 1 }
    ], { duration: DERANK_SETTLE, easing: "cubic-bezier(.22, 1, .36, 1)" });
    // Sigh: the pill sags a little and slowly recovers.
    pill.animate([
      { transform: "translateY(0) scale(1)" },
      { transform: "translateY(2px) scale(.96)", offset: 0.4 },
      { transform: "translateY(0) scale(1)" }
    ], { duration: 1200, easing: "ease-in-out" });
  }, DERANK_SINK));

  // Rain cloud: fades in above the pill and drops fall onto it.
  cloud.animate([
    { opacity: 0, transform: "translateY(-4px)" },
    { opacity: 0.9, transform: "translateY(0)", offset: 0.2 },
    { opacity: 0.9, transform: "translateY(0)", offset: 0.8 },
    { opacity: 0, transform: "translateY(-2px)" }
  ], { duration: 1500, delay: 150, easing: "ease-out", fill: "forwards" });
  [-8, 2, 10].forEach((offset, index) => {
    const drop = document.createElement("span");
    drop.className = "sad-drop";
    drop.style.left = `calc(50% + ${offset}px)`;
    top.append(drop);
    drop.animate([
      { opacity: 0, transform: "translateY(0)" },
      { opacity: 0.9, transform: "translateY(3px)", offset: 0.2 },
      { opacity: 0, transform: "translateY(15px)" }
    ], { duration: 550, delay: 400 + index * 170, iterations: 2, easing: "ease-in", fill: "both" });
  });

  // Tear: a single drop slips off below the pill.
  const tear = document.createElement("span");
  tear.className = "sad-drop";
  bottom.append(tear);
  tear.animate([
    { opacity: 0, transform: "translateY(-8px) scale(.6)" },
    { opacity: 0.95, transform: "translateY(-2px) scale(1)", offset: 0.25 },
    { opacity: 0, transform: "translateY(16px) scale(1)" }
  ], { duration: 800, delay: 800, easing: "ease-in", fill: "both" });

  timers.push(setTimeout(() => {
    hide.cancel();
    anchor.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300 });
    pill.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: "forwards" });
    showEmoji();
  }, DERANK_DURATION));
}

function playMinorSequence(stage, animation, anchor, newRank) {
  const pill = stage.querySelector(".pill");
  const fill = stage.querySelector(".pill-fill");
  const ring = stage.querySelector(".pill-ring");
  const label = stage.querySelector(".pill-label");
  const originalColor = getComputedStyle(label).color;
  const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

  const hide = anchor.animate([{ opacity: 0 }, { opacity: 0 }], { duration: 60000, fill: "forwards" });
  animation.hideAnimation = hide;
  if (reducedMotion) {
    setRankLabel(label, newRank);
    return;
  }

  // Charge: the field fills up with white while shaking harder and harder.
  const steps = 36;
  const shake = [];
  for (let index = 0; index <= steps; index += 1) {
    const progress = index / steps;
    const amplitude = 0.4 + 3.2 * progress * progress;
    const x = Math.sin(index * 2.3) * amplitude;
    const y = Math.cos(index * 3.1) * amplitude * 0.7;
    const angle = Math.sin(index * 1.7) * amplitude * 0.35;
    shake.push({
      transform: `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) rotate(${angle.toFixed(2)}deg) scale(${(1 + 0.14 * progress).toFixed(3)})`,
      offset: progress
    });
  }
  pill.animate(shake, { duration: MINOR_POP, easing: "linear", fill: "forwards" });
  label.animate([{ color: originalColor }, { color: "#fff" }], { duration: MINOR_POP, easing: "ease-in", fill: "forwards" });
  fill.animate([
    { opacity: 0, boxShadow: "0 0 0 0 rgb(255 255 255 / 0%)" },
    { opacity: 1, boxShadow: "0 0 26px 8px rgb(255 255 255 / 80%)" }
  ], { duration: MINOR_POP, easing: "ease-in", fill: "forwards" });

  const timers = [];
  animation.timers = timers;
  timers.push(setTimeout(() => {
    // Pop: swap to the new rank, scale overshoot, and a fading white ring.
    for (const element of [pill, fill, label]) element.getAnimations().forEach((item) => item.cancel());
    setRankLabel(label, newRank);
    pill.animate([
      { transform: "scale(1.5)" },
      { transform: "scale(.92)", offset: 0.55 },
      { transform: "scale(1.06)", offset: 0.78 },
      { transform: "scale(1)" }
    ], { duration: 520, easing: "ease-out" });
    label.animate([{ color: "#fff" }, { color: originalColor }], { duration: 450, easing: "ease-out" });
    fill.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 450, easing: "ease-out", fill: "forwards" });
    ring.animate([
      { opacity: 0.9, transform: "scale(1)" },
      { opacity: 0, transform: "scale(1.9, 2.4)" }
    ], { duration: 650, easing: "ease-out", fill: "forwards" });
  }, MINOR_POP));
  timers.push(setTimeout(() => {
    hide.cancel();
    anchor.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 400 });
    pill.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 400, fill: "forwards" });
  }, MINOR_DURATION - 450));
}

function showRankUp({ kind, oldRank, newRank, anchor = null, container = null } = {}) {
  if (kind !== "minor" && kind !== "major" && kind !== "derank") throw new TypeError("Unknown rank-up animation type.");
  if (typeof oldRank !== "string" || typeof newRank !== "string") {
    throw new TypeError("Rank-up animations require old and new rank labels.");
  }
  if (kind !== "major"
    && (!(anchor instanceof Element) || !anchor.isConnected
      || !(container instanceof Element) || !container.isConnected || !container.contains(anchor))) return;

  closeCurrentAnimation();

  const host = document.createElement("div");
  host.style.cssText = "all: initial; position: fixed; inset: 0; z-index: 2147483647; pointer-events: none;";
  const shadow = host.attachShadow({ mode: "open" });
  const style = document.createElement("style");
  style.textContent = STYLES;
  shadow.append(style);

  const stage = kind === "major"
    ? makeMajorStage(shadow, oldRank, newRank)
    : makeMinorStage(shadow, oldRank, newRank, anchor, container, kind === "minor");
  if (!stage) return;

  (document.documentElement || document.body).append(host);
  const onKeyDown = (event) => {
    if (event.key === "Escape") closeCurrentAnimation();
  };
  document.addEventListener("keydown", onKeyDown, true);
  const animation = {
    host,
    onKeyDown,
    app: null,
    audio: null,
    hideAnimation: null,
    timers: [],
    watchTimer: null,
    startedAt: performance.now(),
    timer: setTimeout(closeCurrentAnimation, kind === "major" ? 6800 : kind === "derank" ? DERANK_MAX_STAY : MINOR_DURATION + 100)
  };
  currentAnimation = animation;
  if (kind === "minor") playMinorSequence(stage, animation, anchor, newRank);
  if (kind === "derank") playDerankSequence(stage, animation, anchor, newRank, container);
  if (kind !== "derank") startPixiEffects(stage, kind, anchor, animation);
  if (kind === "major") startRankUpSound(animation);
}

function startRankUpSound(animation) {
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
  if (typeof chrome === "undefined" || !chrome.storage?.local) return;
  chrome.storage.local.get("extras").then((saved) => {
    if (currentAnimation === animation && saved.extras?.rankUpSound === true) playRankUpSound(animation);
  }).catch(() => {});
}

window.__chessEnhancerRankUp = Object.freeze({ show: showRankUp });
})();
