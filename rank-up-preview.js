(() => {
const status = document.querySelector("#preview-status");

document.querySelector("#show-minor").addEventListener("click", () => {
  status.textContent = "Showing the compact rank-up effect in the game-over modal.";
  const rating = document.querySelector("#minor-rating");
  rating.textContent = "💎 Diamond III";
  window.__chessEnhancerRankUp.show({
    kind: "minor",
    oldRank: "💎 Diamond II",
    newRank: "💎 Diamond III",
    anchor: rating,
    container: document.querySelector("#mock-game-over")
  });
});

document.querySelector("#show-derank").addEventListener("click", () => {
  status.textContent = "Showing the subtle rank-drop effect in the game-over modal.";
  const rating = document.querySelector("#minor-rating");
  rating.textContent = "💎 Diamond I";
  window.__chessEnhancerRankUp.show({
    kind: "derank",
    oldRank: "💎 Diamond II",
    newRank: "💎 Diamond I",
    anchor: rating,
    container: document.querySelector("#mock-game-over")
  });
});

document.querySelector("#show-major").addEventListener("click", () => {
  status.textContent = "Showing the full-screen rank-up animation. Press Escape to close it.";
  window.__chessEnhancerRankUp.show({
    kind: "major",
    oldRank: "🔔 Bronze IV",
    newRank: "🥄 Silver I"
  });
});
})();
