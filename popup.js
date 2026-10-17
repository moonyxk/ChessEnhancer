const form = document.querySelector("#player-form");
const status = document.querySelector("#status");
const detectButton = document.querySelector("#detect-players");
const DAILY_LIMIT_DEFAULT = 3;
const dailyLimitForm = document.querySelector("#daily-limit-form");
const dailyLimitStatus = document.querySelector("#daily-limit-status");
const dailyGamesCount = document.querySelector("#daily-games-count");
const dailyLimitNote = document.querySelector("#daily-limit-note");
const quickStatus = document.querySelector("#quick-status");
const quickZen = document.querySelector("#quick-zen");
const quickTier = document.querySelector("#quick-tier");
const quickLimit = document.querySelector("#quick-limit");
let dailyGamesToday = 0;
let savedDailyLimit = DAILY_LIMIT_DEFAULT;

function localDateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function setDailyLimitStatus(message, isError = false) {
  dailyLimitStatus.textContent = message;
  dailyLimitStatus.classList.toggle("error", isError);
}

function renderDailyLimit(gamesToday, limit, enabled) {
  dailyGamesToday = gamesToday;
  savedDailyLimit = limit;
  dailyGamesCount.textContent = `${gamesToday} von ${limit} Partien`;
  dailyLimitNote.textContent = !enabled
    ? "Das Spiellimit ist ausgeschaltet."
    : gamesToday >= limit
      ? "Tageslimit erreicht. Morgen kannst du wieder neue Partien starten."
      : `Du kannst heute noch ${limit - gamesToday} ${limit - gamesToday === 1 ? "Partie" : "Partien"} starten.`;
}

async function loadDailyLimit() {
  const keys = ["dailyGameLimit", "dailyGameLimitEnabled", "dailyGameDate", "dailyGamesToday"];
  const saved = await chrome.storage.local.get(keys);
  const today = localDateKey();
  const limit = Number.isInteger(saved.dailyGameLimit)
    && saved.dailyGameLimit >= 0
    ? saved.dailyGameLimit
    : DAILY_LIMIT_DEFAULT;
  const enabled = saved.dailyGameLimitEnabled !== false;
  const gamesToday = saved.dailyGameDate === today && Number.isInteger(saved.dailyGamesToday)
    ? Math.max(0, saved.dailyGamesToday)
    : 0;

  if (saved.dailyGameLimit !== limit || saved.dailyGameLimitEnabled !== enabled
    || saved.dailyGameDate !== today || saved.dailyGamesToday !== gamesToday) {
    await chrome.storage.local.set({
      dailyGameLimit: limit,
      dailyGameLimitEnabled: enabled,
      dailyGameDate: today,
      dailyGamesToday: gamesToday
    });
  }

  dailyLimitForm.elements.namedItem("limit").value = String(limit);
  dailyLimitForm.elements.namedItem("enabled").checked = enabled;
  quickLimit.checked = enabled;
  renderDailyLimit(gamesToday, limit, enabled);
}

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
  return {
    username: form.elements.namedItem(`${prefix}-username`).value.trim(),
    name: form.elements.namedItem(`${prefix}-name`).value.trim()
  };
}

function populatePlayer(prefix, player = {}) {
  form.elements.namedItem(`${prefix}-username`).value = player.username ?? "";
  form.elements.namedItem(`${prefix}-name`).value = player.name ?? "";
}

async function loadSettings() {
  const { playerOne = {}, playerTwo = {} } = await chrome.storage.local.get(["playerOne", "playerTwo"]);
  populatePlayer("one", playerOne);
  populatePlayer("two", playerTwo);
}

// Die Seite ist maßgeblich: ein anderer Benutzername als gespeichert verwirft den alten Anzeigenamen.
function applyDetectedUsername(prefix, detectedUsername) {
  const usernameField = form.elements.namedItem(`${prefix}-username`);
  if (usernameField.value.trim().toLowerCase() === detectedUsername.toLowerCase()) return;
  usernameField.value = detectedUsername;
  form.elements.namedItem(`${prefix}-name`).value = "";
}

async function loadPageData() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id || !tab.url) {
      setStatus("Öffne eine chess.com-Partie, damit Spieler erkannt werden.");
      return;
    }

    const hostname = new URL(tab.url).hostname;
    if (hostname !== "chess.com" && hostname !== "www.chess.com") {
      setStatus("Öffne eine chess.com-Partie, damit Spieler erkannt werden.");
      return;
    }

    const response = await sendToChessPage(tab.id, { type: "GET_PAGE_DATA" });
    const pagePlayers = response?.players || [];
    if (pagePlayers[0]) applyDetectedUsername("one", pagePlayers[0].username);
    if (pagePlayers[1]) applyDetectedUsername("two", pagePlayers[1].username);

    setStatus(pagePlayers.length
      ? `${pagePlayers.length} Spieler erkannt. Trage die Anzeigenamen ein und speichere.`
      : "Keine Spieler gefunden. Öffne eine laufende oder beendete Partie und lade die Seite neu.");
  } catch (error) {
    setStatus("Seite konnte nicht gelesen werden. Lade chess.com neu und öffne das Popup erneut.", true);
  }
}

function selectTab(name) {
  for (const tab of document.querySelectorAll("[data-tab]")) {
    tab.setAttribute("aria-selected", String(tab.dataset.tab === name));
  }
  for (const panel of document.querySelectorAll("[data-panel]")) {
    panel.hidden = panel.dataset.panel !== name;
  }
}

document.querySelector(".tabs").addEventListener("click", (event) => {
  const tab = event.target.closest("[data-tab]");
  if (tab) selectTab(tab.dataset.tab);
});

dailyLimitForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const field = dailyLimitForm.elements.namedItem("limit");
  const limit = Number(field.value);
  if (!field.value.trim() || !Number.isInteger(limit) || limit < 0) {
    setDailyLimitStatus("Gib eine ganze Zahl ab 0 ein.", true);
    return;
  }

  const saveButton = dailyLimitForm.querySelector('button[type="submit"]');
  saveButton.disabled = true;
  try {
    const today = localDateKey();
    const saved = await chrome.storage.local.get(["dailyGameDate", "dailyGamesToday"]);
    const gamesToday = saved.dailyGameDate === today && Number.isInteger(saved.dailyGamesToday)
      ? Math.max(0, saved.dailyGamesToday)
      : 0;
    const enabled = dailyLimitForm.elements.namedItem("enabled").checked;
    await chrome.storage.local.set({
      dailyGameLimit: limit,
      dailyGameLimitEnabled: enabled,
      dailyGameDate: today,
      dailyGamesToday: gamesToday
    });
    renderDailyLimit(gamesToday, limit, enabled);
    quickLimit.checked = enabled;
    setDailyLimitStatus(enabled
      ? "Limit gespeichert und auf chess.com angewendet."
      : "Limit gespeichert und ausgeschaltet.");
  } catch (error) {
    setDailyLimitStatus("Limit konnte nicht gespeichert werden. Bitte erneut versuchen.", true);
  } finally {
    saveButton.disabled = false;
  }
});

detectButton.addEventListener("click", async () => {
  detectButton.disabled = true;
  try {
    setStatus("Lese Spielernamen von chess.com …");
    await loadPageData();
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

const ZEN_SCOPE_FIELDS = ["name", "rating", "avatar", "flag", "title", "flair", "captured"];
const ZEN_DEFAULTS = {
  enabled: true,
  name: "opponent",
  nameOpponent: "Player1",
  nameOwn: "Player2",
  rating: "opponent",
  avatar: "off",
  flag: "off",
  title: "off",
  flair: "off",
  captured: "off",
  clock: false
};
const zenForm = document.querySelector("#zen-form");
const zenStatus = document.querySelector("#zen-status");
let zenSaveTimer;

function readZen() {
  const zen = {
    enabled: zenForm.elements.namedItem("enabled").checked,
    nameOpponent: zenForm.elements.namedItem("nameOpponent").value.trim(),
    nameOwn: zenForm.elements.namedItem("nameOwn").value.trim(),
    clock: zenForm.elements.namedItem("clock").checked
  };
  for (const field of ZEN_SCOPE_FIELDS) zen[field] = zenForm.elements.namedItem(field).value;
  return zen;
}

function populateZen(zen) {
  zenForm.elements.namedItem("enabled").checked = zen.enabled;
  zenForm.elements.namedItem("nameOpponent").value = zen.nameOpponent ?? "";
  zenForm.elements.namedItem("nameOwn").value = zen.nameOwn ?? "";
  zenForm.elements.namedItem("clock").checked = Boolean(zen.clock);
  for (const field of ZEN_SCOPE_FIELDS) zenForm.elements.namedItem(field).value = zen[field] ?? "off";
}

async function saveZen() {
  try {
    const settings = readZen();
    await chrome.storage.local.set({ zen: settings });
    quickZen.checked = settings.enabled;
    zenStatus.textContent = "Gespeichert und in deiner Ansicht angewendet.";
    zenStatus.classList.remove("error");
  } catch (error) {
    zenStatus.textContent = "Speichern fehlgeschlagen. Bitte erneut versuchen.";
    zenStatus.classList.add("error");
  }
}

async function loadZen() {
  const { zen } = await chrome.storage.local.get("zen");
  const settings = { ...ZEN_DEFAULTS, ...zen, ...(zen ? {} : { enabled: false }) };
  populateZen(settings);
  quickZen.checked = settings.enabled;
}

zenForm.addEventListener("input", () => {
  clearTimeout(zenSaveTimer);
  zenSaveTimer = setTimeout(saveZen, 250);
});

quickZen.addEventListener("change", async () => {
  clearTimeout(zenSaveTimer);
  const enabled = quickZen.checked;
  try {
    await chrome.storage.local.set({ zen: { ...readZen(), enabled } });
    zenForm.elements.namedItem("enabled").checked = enabled;
    zenStatus.textContent = "Gespeichert und in deiner Ansicht angewendet.";
    zenStatus.classList.remove("error");
    quickStatus.textContent = "ZEN-Einstellung gespeichert.";
    quickStatus.classList.remove("error");
  } catch (error) {
    quickZen.checked = !enabled;
    quickStatus.textContent = "ZEN-Einstellung konnte nicht gespeichert werden.";
    quickStatus.classList.add("error");
  }
});

document.querySelector("#zen-preset").addEventListener("click", () => {
  const preset = { ...ZEN_DEFAULTS, clock: zenForm.elements.namedItem("clock").checked };
  for (const field of ZEN_SCOPE_FIELDS) preset[field] = "opponent";
  populateZen(preset);
  saveZen();
});

const tierForm = document.querySelector("#tier-form");
const tierStatus = document.querySelector("#tier-status");

async function saveTier() {
  try {
    const enabled = tierForm.elements.namedItem("enabled").checked;
    await chrome.storage.local.set({ tier: { enabled } });
    quickTier.checked = enabled;
    tierStatus.textContent = "Gespeichert und in deiner Ansicht angewendet.";
    tierStatus.classList.remove("error");
  } catch (error) {
    tierStatus.textContent = "Speichern fehlgeschlagen. Bitte erneut versuchen.";
    tierStatus.classList.add("error");
  }
}

async function loadTier() {
  const { tier } = await chrome.storage.local.get("tier");
  const enabled = Boolean(tier?.enabled);
  tierForm.elements.namedItem("enabled").checked = enabled;
  quickTier.checked = enabled;
}

tierForm.addEventListener("change", saveTier);

quickTier.addEventListener("change", async () => {
  const enabled = quickTier.checked;
  try {
    await chrome.storage.local.set({ tier: { enabled } });
    tierForm.elements.namedItem("enabled").checked = enabled;
    tierStatus.textContent = "Gespeichert und in deiner Ansicht angewendet.";
    tierStatus.classList.remove("error");
    quickStatus.textContent = "Tier-/Rang-Einstellung gespeichert.";
    quickStatus.classList.remove("error");
  } catch (error) {
    quickTier.checked = !enabled;
    quickStatus.textContent = "Tier-/Rang-Einstellung konnte nicht gespeichert werden.";
    quickStatus.classList.add("error");
  }
});

async function updateDailyLimitEnabled(enabled) {
  await chrome.storage.local.set({ dailyGameLimitEnabled: enabled });
  renderDailyLimit(dailyGamesToday, savedDailyLimit, enabled);
  setDailyLimitStatus(enabled ? "Spiellimit aktiviert." : "Spiellimit ausgeschaltet.");
}

dailyLimitForm.elements.namedItem("enabled").addEventListener("change", async (event) => {
  try {
    await updateDailyLimitEnabled(event.target.checked);
    quickLimit.checked = event.target.checked;
  } catch (error) {
    event.target.checked = !event.target.checked;
    setDailyLimitStatus("Spiellimit konnte nicht geändert werden.", true);
  }
});

quickLimit.addEventListener("change", async () => {
  const enabled = quickLimit.checked;
  try {
    await updateDailyLimitEnabled(enabled);
    dailyLimitForm.elements.namedItem("enabled").checked = enabled;
    quickStatus.textContent = enabled ? "Spiellimit aktiviert." : "Spiellimit ausgeschaltet.";
    quickStatus.classList.remove("error");
  } catch (error) {
    quickLimit.checked = !enabled;
    quickStatus.textContent = "Spiellimit konnte nicht geändert werden.";
    quickStatus.classList.add("error");
  }
});

loadSettings()
  .then(() => loadPageData())
  .catch(() => setStatus("Einstellungen konnten nicht geladen werden.", true));

loadTier().catch(() => {
  tierStatus.textContent = "Tier-Einstellungen konnten nicht geladen werden.";
  tierStatus.classList.add("error");
});

loadZen().catch(() => {
  zenStatus.textContent = "ZEN-Einstellungen konnten nicht geladen werden.";
  zenStatus.classList.add("error");
});

loadDailyLimit().catch(() => setDailyLimitStatus("Spiellimit konnte nicht geladen werden.", true));
