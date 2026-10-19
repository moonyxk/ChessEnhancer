(() => {
const status = document.querySelector("#preview-status");
const previewStyle = document.createElement("style");
previewStyle.textContent = window.__chessEnhancerRankIcons.cssRules();
document.head.append(previewStyle);

const gallery = document.querySelector("#rank-gallery");
for (const label of window.__chessEnhancerRankIcons.labels) {
  const tile = document.createElement("div");
  tile.className = "rank-tile";
  tile.append(window.__chessEnhancerRankIcons.element(label));
  const name = document.createElement("span");
  name.textContent = label;
  tile.append(name);
  gallery.append(tile);
}

function setRating(rating, rank) {
  rating.textContent = rank;
  rating.dataset.ceRankIcon = rank;
}

document.querySelector("#show-minor").addEventListener("click", () => {
  status.textContent = "Showing the compact rank-up effect in the game-over modal.";
  const rating = document.querySelector("#minor-rating");
  setRating(rating, "Diamond III");
  window.__chessEnhancerRankUp.show({
    kind: "minor",
    oldRank: "Diamond II",
    newRank: "Diamond III",
    anchor: rating,
    container: document.querySelector("#mock-game-over")
  });
});

document.querySelector("#show-derank").addEventListener("click", () => {
  status.textContent = "Showing the subtle rank-drop effect in the game-over modal.";
  const rating = document.querySelector("#minor-rating");
  setRating(rating, "Diamond I");
  window.__chessEnhancerRankUp.show({
    kind: "derank",
    oldRank: "Diamond II",
    newRank: "Diamond I",
    anchor: rating,
    container: document.querySelector("#mock-game-over")
  });
});

document.querySelector("#show-major").addEventListener("click", () => {
  status.textContent = "Showing the full-screen rank-up animation. Press Escape to close it.";
  window.__chessEnhancerRankUp.show({
    kind: "major",
    oldRank: "Bronze IV",
    newRank: "Silver I"
  });
});
})();
