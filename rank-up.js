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
  background: radial-gradient(ellipse at 50% 46%, rgb(52 46 91 / 82%), rgb(10 12 24 / 94%) 60%, rgb(5 7 15 / 96%));
  opacity: 0;
  animation: ce-veil-in 450ms ease-out forwards, ce-veil-out 700ms ease-in 4.15s forwards;
}
.backdrop::before {
  position: absolute;
  inset: -60%;
  background: repeating-conic-gradient(from 0deg, transparent 0deg 10deg, rgb(174 151 255 / 8%) 10.2deg 10.7deg, transparent 11deg 20deg);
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
.card {
  position: relative;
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
.close {
  position: absolute;
  top: 18px;
  right: 18px;
  display: grid;
  width: 36px;
  height: 36px;
  place-items: center;
  border: 1px solid rgb(255 255 255 / 24%);
  border-radius: 50%;
  color: #fff;
  background: rgb(10 12 24 / 38%);
  font: 400 22px/1 ui-sans-serif, system-ui, sans-serif;
  cursor: pointer;
  pointer-events: auto;
}
.close:hover { background: rgb(255 255 255 / 14%); }
.spark {
  position: absolute;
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
  display: flex;
  min-width: 220px;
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

function closeCurrentAnimation() {
  if (!currentAnimation) return;
  clearTimeout(currentAnimation.timer);
  document.removeEventListener("keydown", currentAnimation.onKeyDown, true);
  currentAnimation.host.remove();
  currentAnimation = undefined;
}

function addText(parent, tagName, className, text) {
  const element = document.createElement(tagName);
  element.className = className;
  element.textContent = text;
  parent.append(element);
  return element;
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

  const closeButton = addText(card, "button", "close", "×");
  closeButton.type = "button";
  closeButton.setAttribute("aria-label", "Close rank-up animation");
  closeButton.addEventListener("click", closeCurrentAnimation);
  return stage;
}

function makeMinorStage(root, oldRank, newRank, anchor) {
  const rect = anchor.getBoundingClientRect();
  if (!rect.width && !rect.height) return null;

  const stage = document.createElement("div");
  stage.className = "stage stage-minor";
  stage.setAttribute("role", "status");
  stage.setAttribute("aria-live", "polite");
  stage.setAttribute("aria-atomic", "true");
  root.append(stage);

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

  const width = Math.min(300, Math.max(180, window.innerWidth - 16));
  const left = Math.min(
    Math.max(8, rect.left + rect.width / 2 - width / 2),
    Math.max(8, window.innerWidth - width - 8)
  );
  const top = rect.top >= 64 ? rect.top - 56 : Math.min(rect.bottom + 8, window.innerHeight - 54);
  badge.style.width = `${width}px`;
  badge.style.left = `${left}px`;
  badge.style.top = `${Math.max(8, top)}px`;
  return stage;
}

function showRankUp({ kind, oldRank, newRank, anchor = null } = {}) {
  if (kind !== "minor" && kind !== "major") throw new TypeError("Unknown rank-up animation type.");
  if (typeof oldRank !== "string" || typeof newRank !== "string") {
    throw new TypeError("Rank-up animations require old and new rank labels.");
  }
  if (kind === "minor" && (!(anchor instanceof Element) || !anchor.isConnected)) return;

  closeCurrentAnimation();

  const host = document.createElement("div");
  host.style.cssText = "all: initial; position: fixed; inset: 0; z-index: 2147483647; pointer-events: none;";
  const shadow = host.attachShadow({ mode: "open" });
  const style = document.createElement("style");
  style.textContent = STYLES;
  shadow.append(style);

  const stage = kind === "major"
    ? makeMajorStage(shadow, oldRank, newRank)
    : makeMinorStage(shadow, oldRank, newRank, anchor);
  if (!stage) return;

  (document.documentElement || document.body).append(host);
  const onKeyDown = (event) => {
    if (event.key === "Escape") closeCurrentAnimation();
  };
  document.addEventListener("keydown", onKeyDown, true);
  currentAnimation = {
    host,
    onKeyDown,
    timer: setTimeout(closeCurrentAnimation, kind === "major" ? 5000 : 1900)
  };
}

window.__chessEnhancerRankUp = Object.freeze({ show: showRankUp });
})();
