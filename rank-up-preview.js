(() => {
const status = document.querySelector("#preview-status");

document.querySelector("#show-minor").addEventListener("click", () => {
  status.textContent = "Showing the low rank-up animation.";
  window.__chessEnhancerRankUp.show({
    kind: "minor",
    oldRank: "💎 Diamond II",
    newRank: "💎 Diamond III",
    anchor: document.querySelector("#minor-rating"),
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
