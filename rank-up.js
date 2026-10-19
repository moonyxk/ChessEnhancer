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
  animation: ce-veil-in 450ms ease-out forwards, ce-veil-out 700ms ease-in 4.15s forwards;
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
  animation: ce-ring-in 900ms cubic-bezier(.16, 1, .3, 1) 120ms forwards, ce-ring-out 700ms ease-in 4.05s forwards;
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
  animation: ce-card-in 850ms cubic-bezier(.16, 1, .3, 1) 90ms both, ce-card-out 600ms ease-in 4.35s forwards;
}
.kicker {
  display: flex;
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
  background: linear-gradient(145deg, rgb(255 235 181 / 22%), rgb(110 86 190 / 24%) 48%, rgb(40 189 211 / 15%));
  box-shadow: 0 0 0 8px rgb(237 208 139 / 5%), 0 0 54px rgb(166 139 255 / 36%), inset 0 0 28px rgb(255 232 177 / 18%);
  clip-path: polygon(50% 0, 89% 18%, 100% 53%, 80% 88%, 50% 100%, 20% 88%, 0 53%, 11% 18%);
  animation: ce-crest-in 900ms cubic-bezier(.16, 1, .3, 1) 260ms both, ce-crest-glow 1.8s ease-in-out 1.2s infinite alternate;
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
.old-rank {
  color: rgb(226 224 240 / 70%);
  font-size: clamp(14px, 2.2vw, 18px);
  font-weight: 600;
}
.rank-arrow {
  margin: 2px 0;
  color: #8edff4;
  font-size: 25px;
  line-height: 1;
  text-shadow: 0 0 20px rgb(91 219 245 / 62%);
}
.new-rank {
  max-width: 100%;
  color: #fff7dc;
  font-size: clamp(25px, 5.7vw, 48px);
  font-weight: 850;
  letter-spacing: -.035em;
  line-height: 1.1;
  text-shadow: 0 0 26px rgb(194 169 255 / 50%), 0 3px 16px rgb(0 0 0 / 45%);
}
.subtitle {
  margin-top: 13px;
  color: #a9dff0;
  font-size: 11px;
  font-weight: 800;
  letter-spacing: .22em;
  text-transform: uppercase;
}
.spark {
  position: absolute;
  z-index: 2;
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: #d7c6ff;
  box-shadow: 0 0 12px 3px rgb(171 144 255 / 86%);
  opacity: 0;
  animation: ce-spark 1.9s ease-in-out infinite;
}
.spark-a { top: 24%; left: 21%; animation-delay: 120ms; }
.spark-b { top: 32%; right: 19%; animation-delay: 520ms; }
.spark-c { bottom: 27%; left: 17%; animation-delay: 840ms; }
.spark-d { right: 24%; bottom: 22%; animation-delay: 320ms; }
.spark-e { top: 16%; right: 36%; width: 3px; height: 3px; animation-delay: 1s; }
.minor {
  position: fixed;
  z-index: 3;
  display: flex;
  min-width: 180px;
  max-width: min(300px, calc(100vw - 16px));
  align-items: center;
  gap: 10px;
  padding: 10px 13px;
  border: 1px solid rgb(207 184 255 / 68%);
  border-radius: 12px;
  color: #f8f5ff;
  background: linear-gradient(120deg, rgb(24 23 44 / 97%), rgb(34 47 66 / 97%));
  box-shadow: 0 0 0 3px rgb(153 126 255 / 13%), 0 8px 32px rgb(0 0 0 / 44%), 0 0 28px rgb(153 126 255 / 36%);
  animation: ce-minor-in 320ms cubic-bezier(.16, 1, .3, 1) both, ce-minor-out 350ms ease-in 1.35s forwards;
}
.minor-icon {
  display: grid;
  width: 28px;
  height: 28px;
  flex: none;
  place-items: center;
  border-radius: 9px;
  color: #fff0bb;
  background: linear-gradient(145deg, #9b7fe9, #426c91);
  font-size: 18px;
  font-weight: 900;
  box-shadow: 0 0 18px rgb(139 123 255 / 38%);
}
.minor-copy { display: grid; min-width: 0; gap: 1px; }
.minor-label {
  color: #b4a5f7;
  font-size: 9px;
  font-weight: 850;
  letter-spacing: .17em;
  line-height: 1.2;
}
.minor-transition {
  display: flex;
  align-items: baseline;
  gap: 5px;
  overflow: hidden;
  font-size: 12px;
  line-height: 1.35;
  white-space: nowrap;
}
.minor-old { overflow: hidden; color: rgb(244 239 255 / 65%); text-overflow: ellipsis; }
.minor-arrow { flex: none; color: #92e4fa; }
.minor-new { overflow: hidden; color: #fff1c6; font-weight: 800; text-overflow: ellipsis; }
@keyframes ce-veil-in { to { opacity: 1; } }
@keyframes ce-veil-out { to { opacity: 0; } }
@keyframes ce-turn { to { transform: rotate(360deg); } }
@keyframes ce-ring-in { from { opacity: 0; transform: scale(.34) rotate(-26deg); } to { opacity: .9; transform: scale(1) rotate(0); } }
@keyframes ce-ring-out { to { opacity: 0; transform: scale(1.14); } }
@keyframes ce-card-in { from { opacity: 0; transform: translateY(38px) scale(.92); filter: blur(8px); } to { opacity: 1; transform: none; filter: none; } }
@keyframes ce-card-out { to { opacity: 0; transform: translateY(-16px) scale(1.02); } }
@keyframes ce-crest-in { from { opacity: 0; transform: scale(.55) rotate(-18deg); } to { opacity: 1; transform: scale(1) rotate(0); } }
@keyframes ce-crest-glow { to { box-shadow: 0 0 0 13px rgb(237 208 139 / 3%), 0 0 74px rgb(166 139 255 / 58%), inset 0 0 32px rgb(255 232 177 / 30%); } }
@keyframes ce-spark { 0%, 100% { opacity: 0; transform: translateY(12px) scale(.5); } 45% { opacity: .95; transform: translateY(-6px) scale(1.15); } }
@keyframes ce-minor-in { from { opacity: 0; transform: translateY(10px) scale(.92); } to { opacity: 1; transform: none; } }
@keyframes ce-minor-out { to { opacity: 0; transform: translateY(-7px) scale(.98); } }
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
  document.removeEventListener("keydown", animation.onKeyDown, true);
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
    graphic.star(0, 0, 4, size * 1.35, size * 0.38).fill(color);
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

function addLightRays(PIXI, app, x, y, width, height) {
  const graphic = new PIXI.Graphics();
  const innerRadius = 105;
  const outerRadius = Math.hypot(width, height) * 0.72;
  for (let index = 0; index < 28; index += 1) {
    const angle = (Math.PI * 2 * index) / 28;
    graphic.moveTo(Math.cos(angle) * innerRadius, Math.sin(angle) * innerRadius);
    graphic.lineTo(Math.cos(angle) * outerRadius, Math.sin(angle) * outerRadius);
  }
  graphic.stroke({ width: 1.5, color: 0xffe5ad, alpha: 0.12 });
  graphic.position.set(x, y);
  graphic.alpha = 0;
  app.stage.addChild(graphic);
  return graphic;
}

function updatePixiEffects(ticker, elapsed, particles, shockwaves, rays, duration) {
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

  if (rays) {
    const progress = Math.min(elapsed.value / duration, 1);
    rays.rotation = elapsed.value * 0.000025;
    rays.alpha = 0.22 * (1 - progress);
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
  let rays = null;
  const duration = kind === "major" ? 3600 : 1250;

  if (kind === "major") {
    rays = addLightRays(PIXI, app, centerX, centerY, width, height);
    addShockwave(PIXI, app, shockwaves, centerX, centerY, 78, 0xffdf8a, 0, 1350);
    addShockwave(PIXI, app, shockwaves, centerX, centerY, 118, 0x88e8ff, 260, 1550);
    addBurst(PIXI, app, particles, centerX, centerY, 72, {
      minSpeed: 100, maxSpeed: 330, lift: 42, minLife: 1900, maxLife: 2900
    });
    addBurst(PIXI, app, particles, width * 0.2, height * 0.55, 22, {
      delay: 300, minSpeed: 55, maxSpeed: 190, lift: 22, minLife: 1500, maxLife: 2300
    });
    addBurst(PIXI, app, particles, width * 0.8, height * 0.55, 22, {
      delay: 460, minSpeed: 55, maxSpeed: 190, lift: 22, minLife: 1500, maxLife: 2300
    });
    for (let index = 0; index < 34; index += 1) {
      addParticle(PIXI, app, particles, {
        x: randomBetween(0, width),
        y: randomBetween(-height * 0.16, height * 0.1),
        vx: randomBetween(-28, 28),
        vy: randomBetween(36, 115),
        gravity: randomBetween(12, 36),
        size: randomBetween(1.5, 3.4),
        color: [0xffdf8a, 0xfff4d0, 0x88e8ff, 0xbca9ff][index % 4],
        shape: (index + 1) % 3,
        delay: randomBetween(100, 480),
        life: randomBetween(1900, 2800),
        rotation: randomBetween(0, Math.PI * 2),
        spin: randomBetween(-2.8, 2.8),
        opacity: randomBetween(0.48, 0.82),
        scale: randomBetween(0.65, 1.1)
      });
    }
  } else {
    addShockwave(PIXI, app, shockwaves, centerX, centerY, 22, 0xffdf8a, 0, 850);
    addBurst(PIXI, app, particles, centerX, centerY, 20, {
      minSpeed: 45, maxSpeed: 145, lift: 18, minGravity: 35, maxGravity: 75,
      minLife: 720, maxLife: 1120
    });
  }

  const elapsed = { value: 0 };
  app.ticker.add((ticker) => {
    updatePixiEffects(ticker, elapsed, particles, shockwaves, rays, duration);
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

  const ring = document.createElement("div");
  ring.className = "ring";
  ring.setAttribute("aria-hidden", "true");
  stage.append(ring);

  makePixiLayer(stage);

  for (const className of ["spark-a", "spark-b", "spark-c", "spark-d", "spark-e"]) {
    const spark = document.createElement("span");
    spark.className = `spark ${className}`;
    spark.setAttribute("aria-hidden", "true");
    stage.append(spark);
  }

  const card = document.createElement("section");
  card.className = "card";
  stage.append(card);
  addText(card, "div", "kicker", "Rank up");

  const crest = document.createElement("div");
  crest.className = "crest";
  crest.setAttribute("aria-hidden", "true");
  addText(crest, "span", "crest-icon", "♛");
  card.append(crest);

  addText(card, "div", "old-rank", oldRank);
  addText(card, "div", "rank-arrow", "↑");
  addText(card, "div", "new-rank", newRank);
  addText(card, "div", "subtitle", "New rank unlocked");

  return stage;
}

function makeMinorStage(root, oldRank, newRank, anchor, container) {
  if (!(container instanceof Element) || !container.contains(anchor)) return null;

  const rect = anchor.getBoundingClientRect();
  const containerRect = container.getBoundingClientRect();
  if ((!rect.width && !rect.height) || !containerRect.width || !containerRect.height) return null;

  const stage = document.createElement("div");
  stage.className = "stage stage-minor";
  stage.setAttribute("role", "status");
  stage.setAttribute("aria-live", "polite");
  stage.setAttribute("aria-atomic", "true");
  root.append(stage);
  makePixiLayer(stage);

  const badge = document.createElement("div");
  badge.className = "minor";
  stage.append(badge);
  addText(badge, "span", "minor-icon", "↑");

  const copy = document.createElement("span");
  copy.className = "minor-copy";
  badge.append(copy);
  addText(copy, "span", "minor-label", "Rank up");

  const transition = document.createElement("span");
  transition.className = "minor-transition";
  copy.append(transition);
  addText(transition, "span", "minor-old", oldRank);
  addText(transition, "span", "minor-arrow", "→");
  addText(transition, "strong", "minor-new", newRank);

  const width = Math.min(300, containerRect.width - 16, window.innerWidth - 16);
  if (width < 180) return null;
  const minLeft = containerRect.left + 8;
  const maxLeft = Math.max(minLeft, containerRect.right - width - 8);
  const left = Math.min(
    Math.max(minLeft, rect.left + rect.width / 2 - width / 2),
    maxLeft
  );
  let top = rect.top - 56;
  if (top < containerRect.top + 8) top = rect.bottom + 8;
  top = Math.min(Math.max(containerRect.top + 8, top), Math.max(containerRect.top + 8, containerRect.bottom - 62));
  badge.style.width = `${width}px`;
  badge.style.left = `${left}px`;
  badge.style.top = `${top}px`;
  return stage;
}

function showRankUp({ kind, oldRank, newRank, anchor = null, container = null } = {}) {
  if (kind !== "minor" && kind !== "major") throw new TypeError("Unknown rank-up animation type.");
  if (typeof oldRank !== "string" || typeof newRank !== "string") {
    throw new TypeError("Rank-up animations require old and new rank labels.");
  }
  if (kind === "minor"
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
    : makeMinorStage(shadow, oldRank, newRank, anchor, container);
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
    timer: setTimeout(closeCurrentAnimation, kind === "major" ? 5000 : 1900)
  };
  currentAnimation = animation;
  startPixiEffects(stage, kind, anchor, animation);
}

window.__chessEnhancerRankUp = Object.freeze({ show: showRankUp });
})();
