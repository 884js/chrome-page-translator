const STORAGE_KEYS = {
  EXCLUDED_URLS: "excludedUrls",
  EXCLUDED_ORIGINS: "excludedOrigins",
  AUTO_TRANSLATE_ORIGINS: "autoTranslateOrigins",
  LANGUAGE_SETTINGS: "languageSettings"
};
const DEFAULT_LANGUAGE_SETTINGS = {
  sourceLanguage: "en",
  targetLanguage: "ja"
};
async function getLanguageSettings() {
  const result = await chrome.storage.local.get([STORAGE_KEYS.LANGUAGE_SETTINGS]);
  return result[STORAGE_KEYS.LANGUAGE_SETTINGS] || DEFAULT_LANGUAGE_SETTINGS;
}
async function saveLanguageSettings(settings) {
  await chrome.storage.local.set({ [STORAGE_KEYS.LANGUAGE_SETTINGS]: settings });
}
async function getExcludedUrls() {
  const result = await chrome.storage.local.get([STORAGE_KEYS.EXCLUDED_URLS]);
  return result[STORAGE_KEYS.EXCLUDED_URLS] || [];
}
async function getExcludedOrigins() {
  const result = await chrome.storage.local.get([STORAGE_KEYS.EXCLUDED_ORIGINS]);
  return result[STORAGE_KEYS.EXCLUDED_ORIGINS] || [];
}
async function removeExcludedUrl(url) {
  const urls = await getExcludedUrls();
  const filtered = urls.filter((u) => u !== url);
  await chrome.storage.local.set({ [STORAGE_KEYS.EXCLUDED_URLS]: filtered });
}
async function removeExcludedOrigin(origin) {
  const origins = await getExcludedOrigins();
  const filtered = origins.filter((o) => o !== origin);
  await chrome.storage.local.set({ [STORAGE_KEYS.EXCLUDED_ORIGINS]: filtered });
}
async function getAutoTranslateOrigins() {
  const result = await chrome.storage.local.get([STORAGE_KEYS.AUTO_TRANSLATE_ORIGINS]);
  return result[STORAGE_KEYS.AUTO_TRANSLATE_ORIGINS] || [];
}
async function removeAutoTranslateOrigin(origin) {
  const origins = await getAutoTranslateOrigins();
  const filtered = origins.filter((o) => o !== origin);
  await chrome.storage.local.set({ [STORAGE_KEYS.AUTO_TRANSLATE_ORIGINS]: filtered });
}
function createListItem(text, onDelete) {
  const li = document.createElement("li");
  li.className = "list-item";
  const span = document.createElement("span");
  span.className = "list-item-text";
  span.textContent = text;
  const button = document.createElement("button");
  button.className = "delete-btn";
  button.textContent = "削除";
  button.addEventListener("click", onDelete);
  li.appendChild(span);
  li.appendChild(button);
  return li;
}
function showEmptyMessage(list, message) {
  list.innerHTML = "";
  const li = document.createElement("li");
  li.className = "empty-message";
  li.textContent = message;
  list.appendChild(li);
}
async function renderAutoTranslateOrigins() {
  const list = document.getElementById("auto-translate-list");
  if (!list) return;
  const origins = await getAutoTranslateOrigins();
  if (origins.length === 0) {
    showEmptyMessage(list, "自動翻訳サイトはありません");
    return;
  }
  list.innerHTML = "";
  for (const origin of origins) {
    const item = createListItem(origin, async () => {
      await removeAutoTranslateOrigin(origin);
      renderAutoTranslateOrigins();
    });
    list.appendChild(item);
  }
}
async function renderOrigins() {
  const list = document.getElementById("origins-list");
  if (!list) return;
  const origins = await getExcludedOrigins();
  if (origins.length === 0) {
    showEmptyMessage(list, "除外されたサイトはありません");
    return;
  }
  list.innerHTML = "";
  for (const origin of origins) {
    const item = createListItem(origin, async () => {
      await removeExcludedOrigin(origin);
      renderOrigins();
    });
    list.appendChild(item);
  }
}
async function renderUrls() {
  const list = document.getElementById("urls-list");
  if (!list) return;
  const urls = await getExcludedUrls();
  if (urls.length === 0) {
    showEmptyMessage(list, "除外されたページはありません");
    return;
  }
  list.innerHTML = "";
  for (const url of urls) {
    const item = createListItem(url, async () => {
      await removeExcludedUrl(url);
      renderUrls();
    });
    list.appendChild(item);
  }
}
async function initLanguageSettings() {
  const sourceSelect = document.getElementById("source-language");
  const targetSelect = document.getElementById("target-language");
  const saveBtn = document.getElementById("save-language-btn");
  const statusSpan = document.getElementById("language-status");
  if (!sourceSelect || !targetSelect || !saveBtn) return;
  const settings = await getLanguageSettings();
  sourceSelect.value = settings.sourceLanguage;
  targetSelect.value = settings.targetLanguage;
  saveBtn.addEventListener("click", async () => {
    const sourceLanguage = sourceSelect.value;
    const targetLanguage = targetSelect.value;
    if (sourceLanguage === targetLanguage) {
      statusSpan.textContent = "翻訳元と翻訳先は異なる言語を選択してください";
      statusSpan.style.color = "#f44336";
      return;
    }
    saveBtn.disabled = true;
    try {
      await saveLanguageSettings({ sourceLanguage, targetLanguage });
      statusSpan.textContent = "保存しました";
      statusSpan.style.color = "#4caf50";
      setTimeout(() => {
        statusSpan.textContent = "";
      }, 3e3);
    } catch (error) {
      statusSpan.textContent = "保存に失敗しました";
      statusSpan.style.color = "#f44336";
    } finally {
      saveBtn.disabled = false;
    }
  });
}
async function init() {
  await Promise.all([
    initLanguageSettings(),
    renderAutoTranslateOrigins(),
    renderOrigins(),
    renderUrls()
  ]);
}
document.addEventListener("DOMContentLoaded", init);
