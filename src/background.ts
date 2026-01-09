/**
 * Service Worker (Background Script)
 * コンテキストメニューの登録とContent Scriptへのメッセージング
 */

// 言語リスト
const LANGUAGES = [
  { code: 'en', name: 'English' },
  { code: 'ja', name: '日本語' },
  { code: 'zh', name: '中文' },
  { code: 'ko', name: '한국어' },
  { code: 'fr', name: 'Français' },
  { code: 'de', name: 'Deutsch' },
  { code: 'es', name: 'Español' },
  { code: 'pt', name: 'Português' },
  { code: 'ru', name: 'Русский' },
  { code: 'ar', name: 'العربية' },
  { code: 'it', name: 'Italiano' },
  { code: 'nl', name: 'Nederlands' },
  { code: 'vi', name: 'Tiếng Việt' },
  { code: 'th', name: 'ไทย' },
  { code: 'id', name: 'Bahasa Indonesia' },
];

// ストレージキー
const STORAGE_KEY = 'languageSettings';

// デフォルト言語設定
const DEFAULT_SETTINGS = {
  sourceLanguage: 'en',
  targetLanguage: 'ja',
};

// コンテキストメニューの登録
chrome.runtime.onInstalled.addListener(() => {
  // ページ翻訳
  chrome.contextMenus.create({
    id: 'translate-page',
    title: 'ページを翻訳',
    contexts: ['page'],
  });

  // 選択テキスト翻訳
  chrome.contextMenus.create({
    id: 'translate-selection',
    title: '「%s」を翻訳',
    contexts: ['selection'],
  });

  // 翻訳を元に戻す
  chrome.contextMenus.create({
    id: 'restore-page',
    title: '翻訳を元に戻す',
    contexts: ['page'],
  });

  // セパレーター
  chrome.contextMenus.create({
    id: 'separator',
    type: 'separator',
    contexts: ['page'],
  });

  // このページを除外
  chrome.contextMenus.create({
    id: 'exclude-page',
    title: 'このページを除外',
    contexts: ['page'],
  });

  // このサイトを除外
  chrome.contextMenus.create({
    id: 'exclude-site',
    title: 'このサイトを除外',
    contexts: ['page'],
  });

  // このサイトを自動翻訳
  chrome.contextMenus.create({
    id: 'auto-translate-site',
    title: 'このサイトを自動翻訳',
    contexts: ['page'],
  });

  // セパレーター2
  chrome.contextMenus.create({
    id: 'separator2',
    type: 'separator',
    contexts: ['page'],
  });

  // 言語設定親メニュー
  chrome.contextMenus.create({
    id: 'language-settings',
    title: '言語設定',
    contexts: ['page'],
  });

  // 翻訳元言語サブメニュー
  chrome.contextMenus.create({
    id: 'source-language',
    title: '翻訳元言語',
    parentId: 'language-settings',
    contexts: ['page'],
  });

  // 翻訳先言語サブメニュー
  chrome.contextMenus.create({
    id: 'target-language',
    title: '翻訳先言語',
    parentId: 'language-settings',
    contexts: ['page'],
  });

  // 各言語オプションを追加
  for (const lang of LANGUAGES) {
    // 翻訳元言語オプション
    chrome.contextMenus.create({
      id: `source-lang-${lang.code}`,
      title: lang.name,
      type: 'radio',
      parentId: 'source-language',
      contexts: ['page'],
    });

    // 翻訳先言語オプション
    chrome.contextMenus.create({
      id: `target-lang-${lang.code}`,
      title: lang.name,
      type: 'radio',
      parentId: 'target-language',
      contexts: ['page'],
    });
  }

  // 初期チェック状態を設定
  updateMenuCheckedState();
});

// メニューのチェック状態を更新
async function updateMenuCheckedState(): Promise<void> {
  const result = await chrome.storage.local.get([STORAGE_KEY]);
  const settings = result[STORAGE_KEY] || DEFAULT_SETTINGS;

  // 翻訳元言語のチェック状態を更新
  for (const lang of LANGUAGES) {
    chrome.contextMenus.update(`source-lang-${lang.code}`, {
      checked: lang.code === settings.sourceLanguage,
    });
    chrome.contextMenus.update(`target-lang-${lang.code}`, {
      checked: lang.code === settings.targetLanguage,
    });
  }
}

// 言語設定を保存
async function saveLanguageSetting(type: 'source' | 'target', langCode: string): Promise<void> {
  const result = await chrome.storage.local.get([STORAGE_KEY]);
  const settings = result[STORAGE_KEY] || DEFAULT_SETTINGS;

  if (type === 'source') {
    settings.sourceLanguage = langCode;
  } else {
    settings.targetLanguage = langCode;
  }

  await chrome.storage.local.set({ [STORAGE_KEY]: settings });
}

// メニュークリック処理
chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  const menuItemId = info.menuItemId as string;

  // 翻訳元言語の選択
  if (menuItemId.startsWith('source-lang-')) {
    const langCode = menuItemId.replace('source-lang-', '');
    await saveLanguageSetting('source', langCode);
    // radioタイプは自動でチェックが更新される
    return;
  }

  // 翻訳先言語の選択
  if (menuItemId.startsWith('target-lang-')) {
    const langCode = menuItemId.replace('target-lang-', '');
    await saveLanguageSetting('target', langCode);
    // radioタイプは自動でチェックが更新される
    return;
  }

  // その他のメニュー項目はContent Scriptに送信
  if (!tab?.id) {
    return;
  }

  chrome.tabs.sendMessage(tab.id, {
    action: menuItemId,
    selectionText: info.selectionText,
  });
});

// ストレージ変更を監視（オプションページからの変更に対応）
chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName === 'local' && changes[STORAGE_KEY]) {
    updateMenuCheckedState();
  }
});
