const LANGUAGES = [
  { code: "en", name: "English" },
  { code: "ja", name: "日本語" },
  { code: "zh", name: "中文" },
  { code: "ko", name: "한국어" },
  { code: "fr", name: "Français" },
  { code: "de", name: "Deutsch" },
  { code: "es", name: "Español" },
  { code: "pt", name: "Português" },
  { code: "ru", name: "Русский" },
  { code: "ar", name: "العربية" },
  { code: "it", name: "Italiano" },
  { code: "nl", name: "Nederlands" },
  { code: "vi", name: "Tiếng Việt" },
  { code: "th", name: "ไทย" },
  { code: "id", name: "Bahasa Indonesia" }
];
const STORAGE_KEY = "languageSettings";
const DEFAULT_SETTINGS = {
  sourceLanguage: "en",
  targetLanguage: "ja"
};
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: "translate-page",
    title: "ページを翻訳",
    contexts: ["page"]
  });
  chrome.contextMenus.create({
    id: "translate-selection",
    title: "「%s」を翻訳",
    contexts: ["selection"]
  });
  chrome.contextMenus.create({
    id: "restore-page",
    title: "翻訳を元に戻す",
    contexts: ["page"]
  });
  chrome.contextMenus.create({
    id: "separator",
    type: "separator",
    contexts: ["page"]
  });
  chrome.contextMenus.create({
    id: "exclude-page",
    title: "このページを除外",
    contexts: ["page"]
  });
  chrome.contextMenus.create({
    id: "exclude-site",
    title: "このサイトを除外",
    contexts: ["page"]
  });
  chrome.contextMenus.create({
    id: "auto-translate-site",
    title: "このサイトを自動翻訳",
    contexts: ["page"]
  });
  chrome.contextMenus.create({
    id: "separator2",
    type: "separator",
    contexts: ["page"]
  });
  chrome.contextMenus.create({
    id: "language-settings",
    title: "言語設定",
    contexts: ["page"]
  });
  chrome.contextMenus.create({
    id: "source-language",
    title: "翻訳元言語",
    parentId: "language-settings",
    contexts: ["page"]
  });
  chrome.contextMenus.create({
    id: "target-language",
    title: "翻訳先言語",
    parentId: "language-settings",
    contexts: ["page"]
  });
  for (const lang of LANGUAGES) {
    chrome.contextMenus.create({
      id: `source-lang-${lang.code}`,
      title: lang.name,
      type: "radio",
      parentId: "source-language",
      contexts: ["page"]
    });
    chrome.contextMenus.create({
      id: `target-lang-${lang.code}`,
      title: lang.name,
      type: "radio",
      parentId: "target-language",
      contexts: ["page"]
    });
  }
  updateMenuCheckedState();
});
async function updateMenuCheckedState() {
  const result = await chrome.storage.local.get([STORAGE_KEY]);
  const settings = result[STORAGE_KEY] || DEFAULT_SETTINGS;
  for (const lang of LANGUAGES) {
    chrome.contextMenus.update(`source-lang-${lang.code}`, {
      checked: lang.code === settings.sourceLanguage
    });
    chrome.contextMenus.update(`target-lang-${lang.code}`, {
      checked: lang.code === settings.targetLanguage
    });
  }
}
async function saveLanguageSetting(type, langCode) {
  const result = await chrome.storage.local.get([STORAGE_KEY]);
  const settings = result[STORAGE_KEY] || DEFAULT_SETTINGS;
  if (type === "source") {
    settings.sourceLanguage = langCode;
  } else {
    settings.targetLanguage = langCode;
  }
  await chrome.storage.local.set({ [STORAGE_KEY]: settings });
}
chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  const menuItemId = info.menuItemId;
  if (menuItemId.startsWith("source-lang-")) {
    const langCode = menuItemId.replace("source-lang-", "");
    await saveLanguageSetting("source", langCode);
    return;
  }
  if (menuItemId.startsWith("target-lang-")) {
    const langCode = menuItemId.replace("target-lang-", "");
    await saveLanguageSetting("target", langCode);
    return;
  }
  if (!tab?.id) {
    return;
  }
  chrome.tabs.sendMessage(tab.id, {
    action: menuItemId,
    selectionText: info.selectionText
  });
});
chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName === "local" && changes[STORAGE_KEY]) {
    updateMenuCheckedState();
  }
});
