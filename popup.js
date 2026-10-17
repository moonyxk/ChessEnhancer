const form = document.querySelector("#player-form");
const status = document.querySelector("#status");
const detectButton = document.querySelector("#detect-players");
const fieldNames = ["username", "name", "title", "rating", "hide-flair", "flair"];

function setStatus(message, isError = false) {
  status.textContent = message;
  status.classList.toggle("error", isError);
}

async function sendToChessPage(tabId, message) {
  try {
    return await chrome.tabs.sendMessage(tabId, message);
  } catch (error) {
    if (!error.message?.includes("Receiving end does not exist")) throw error;

    await chrome.scripting.executeScript({
      target: { tabId },
      files: ["content.js"]
    });
    return chrome.tabs.sendMessage(tabId, message);
  }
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

function populateFlairOptions(pagePlayers, savedPlayers) {
  const flairs = [...new Map(pagePlayers.flatMap((player) => player.flairs || []).map((flair) => [
    flair.src,
    flair
  ])).values()];

  for (const prefix of ["one", "two"]) {
    const select = form.elements.namedItem(`${prefix}-flair`);
    const playerKey = prefix === "one" ? "playerOne" : "playerTwo";
    const selected = select.value || savedPlayers[playerKey]?.flair || "";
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

async function loadPageData({ overwriteNames = false } = {}) {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id || !tab.url) {
      setStatus("Öffne eine chess.com-Partie, damit Spieler und Flair erkannt werden.");
      return;
    }

    const hostname = new URL(tab.url).hostname;
    if (hostname !== "chess.com" && hostname !== "www.chess.com") {
      setStatus("Öffne eine chess.com-Partie, damit Spieler und Flair erkannt werden.");
      return;
    }

    const response = await sendToChessPage(tab.id, { type: "GET_PAGE_DATA" });
    const pagePlayers = response?.players || [];
    const saved = await chrome.storage.local.get(["playerOne", "playerTwo"]);
    populateFlairOptions(pagePlayers, saved);

    const usernameOne = form.elements.namedItem("one-username");
    const usernameTwo = form.elements.namedItem("two-username");
    if (pagePlayers[0] && (overwriteNames || !usernameOne.value.trim())) {
      usernameOne.value = pagePlayers[0].username;
    }
    if (pagePlayers[1] && (overwriteNames || !usernameTwo.value.trim())) {
      usernameTwo.value = pagePlayers[1].username;
    }

    const flairCount = new Set(pagePlayers.flatMap((player) => player.flairs || []).map((flair) => flair.src)).size;
    if (pagePlayers.length && flairCount) {
      setStatus(`${pagePlayers.length} Spieler und ${flairCount} Flair-Option(en) von chess.com übernommen.`);
    } else if (pagePlayers.length) {
      setStatus(`${pagePlayers.length} Spieler erkannt. Auf dieser Seite wurden keine Flair-Grafiken gefunden.`);
    } else {
      setStatus("Keine Spieler gefunden. Öffne eine laufende oder beendete Partie und lade die Seite neu.");
    }
  } catch (error) {
    setStatus("Seite konnte nicht gelesen werden. Lade chess.com neu und öffne das Popup erneut.", true);
  }
}

detectButton.addEventListener("click", async () => {
  detectButton.disabled = true;
  try {
    setStatus("Lese Spielernamen und Flair von chess.com …");
    await loadPageData({ overwriteNames: true });
  } finally {
    detectButton.disabled = false;
  }
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const playerOne = readPlayer("one");
  const playerTwo = readPlayer("two");
  const saveButton = form.querySelector('button[type="submit"]');

  if (playerOne.username.toLowerCase() === playerTwo.username.toLowerCase()) {
    setStatus("Bitte trage zwei unterschiedliche Benutzernamen ein.", true);
    return;
  }

  saveButton.disabled = true;
  try {
    await chrome.storage.local.set({ playerOne, playerTwo });

    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      const hostname = tab?.url ? new URL(tab.url).hostname : "";
      if (tab?.id && (hostname === "chess.com" || hostname === "www.chess.com")) {
        const response = await sendToChessPage(tab.id, { type: "APPLY_SETTINGS" });
        setStatus(response?.applied
          ? "Gespeichert und auf der aktuellen chess.com-Seite angewendet."
          : "Gespeichert. Lade die chess.com-Seite neu, um die Änderungen anzuwenden.");
      } else {
        setStatus("Gespeichert. Öffne eine chess.com-Partie, damit die Änderungen sichtbar werden.");
      }
    } catch (error) {
      setStatus("Gespeichert. Lade die chess.com-Seite neu, um die Änderungen anzuwenden.");
    }
  } catch (error) {
    setStatus("Speichern fehlgeschlagen. Bitte erneut versuchen.", true);
  } finally {
    saveButton.disabled = false;
  }
});

loadSettings()
  .then(() => loadPageData())
  .catch(() => setStatus("Einstellungen konnten nicht geladen werden.", true));
