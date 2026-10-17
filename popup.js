const form = document.querySelector("#player-form");
const status = document.querySelector("#status");
const fieldNames = ["username", "name", "title", "rating", "hide-flair", "flair"];

function setStatus(message, isError = false) {
  status.textContent = message;
  status.classList.toggle("error", isError);
}

function readPlayer(prefix) {
  const values = Object.fromEntries(fieldNames.map((name) => {
    const field = form.elements.namedItem(`${prefix}-${name}`);
    return [name, name === "hide-flair" ? field.checked : field.value.trim()];
  }));

  return {
    username: values.username,
    name: values.name,
    title: values.title,
    rating: values.rating === "" ? "" : Number(values.rating),
    hideFlair: values["hide-flair"],
    flair: values.flair
  };
}

function populatePlayer(prefix, player = {}) {
  form.elements.namedItem(`${prefix}-username`).value = player.username ?? "";
  form.elements.namedItem(`${prefix}-name`).value = player.name ?? "";
  form.elements.namedItem(`${prefix}-title`).value = player.title ?? "";
  form.elements.namedItem(`${prefix}-rating`).value = player.rating ?? "";
  form.elements.namedItem(`${prefix}-hide-flair`).checked = player.hideFlair ?? false;
  form.elements.namedItem(`${prefix}-flair`).value = player.flair ?? "";
}

function populateFlairOptions(flairs, savedPlayers) {
  for (const prefix of ["one", "two"]) {
    const select = form.elements.namedItem(`${prefix}-flair`);
    const selected = savedPlayers[prefix === "one" ? "playerOne" : "playerTwo"]?.flair ?? "";
    select.replaceChildren(new Option("Kein zusätzliches Flair", ""));

    for (const flair of flairs) {
      const option = document.createElement("option");
      option.value = flair.src;
      option.textContent = flair.label;
      select.append(option);
    }

    if (selected && !flairs.some((flair) => flair.src === selected)) {
      const option = document.createElement("option");
      option.value = selected;
      option.textContent = "Gespeichertes Flair";
      select.append(option);
    }
    select.value = selected;
  }
}

async function loadSettings() {
  const { playerOne = {}, playerTwo = {} } = await chrome.storage.local.get(["playerOne", "playerTwo"]);
  populatePlayer("one", playerOne);
  populatePlayer("two", playerTwo);
  populateFlairOptions([], { playerOne, playerTwo });
}

async function loadAvailableFlairs() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id || !tab.url) return;
  const hostname = new URL(tab.url).hostname;
  if (hostname !== "chess.com" && hostname !== "www.chess.com") return;

  try {
    const response = await chrome.tabs.sendMessage(tab.id, { type: "GET_AVAILABLE_FLAIRS" });
    if (!response?.flairs) return;
    const saved = await chrome.storage.local.get(["playerOne", "playerTwo"]);
    populateFlairOptions(response.flairs, saved);
  } catch (error) {
    setStatus("Flair-Auswahl auf dieser chess.com-Seite nicht verfügbar.");
  }
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const playerOne = readPlayer("one");
  const playerTwo = readPlayer("two");

  try {
    await chrome.storage.local.set({ playerOne, playerTwo });
    setStatus("Gespeichert – Änderungen sind jetzt lokal aktiv.");
  } catch (error) {
    setStatus("Speichern fehlgeschlagen. Bitte erneut versuchen.", true);
  }
});

loadSettings()
  .then(loadAvailableFlairs)
  .catch(() => setStatus("Einstellungen konnten nicht geladen werden.", true));
