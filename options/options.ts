// ストレージキー
const STORAGE_KEYS = {
  EXCLUDED_URLS: 'excludedUrls',
  EXCLUDED_ORIGINS: 'excludedOrigins',
  AUTO_TRANSLATE_ORIGINS: 'autoTranslateOrigins',
  LANGUAGE_SETTINGS: 'languageSettings',
} as const;

// 言語設定の型
interface LanguageSettings {
  sourceLanguage: string;
  targetLanguage: string;
}

// デフォルト言語設定
const DEFAULT_LANGUAGE_SETTINGS: LanguageSettings = {
  sourceLanguage: 'en',
  targetLanguage: 'ja',
};

/**
 * 言語設定を取得
 */
async function getLanguageSettings(): Promise<LanguageSettings> {
  const result = await chrome.storage.local.get([STORAGE_KEYS.LANGUAGE_SETTINGS]);
  return (result[STORAGE_KEYS.LANGUAGE_SETTINGS] as LanguageSettings) || DEFAULT_LANGUAGE_SETTINGS;
}

/**
 * 言語設定を保存
 */
async function saveLanguageSettings(settings: LanguageSettings): Promise<void> {
  await chrome.storage.local.set({ [STORAGE_KEYS.LANGUAGE_SETTINGS]: settings });
}

/**
 * 除外されたURL一覧を取得
 */
async function getExcludedUrls(): Promise<string[]> {
  const result = await chrome.storage.local.get([STORAGE_KEYS.EXCLUDED_URLS]);
  return (result[STORAGE_KEYS.EXCLUDED_URLS] as string[]) || [];
}

/**
 * 除外されたオリジン一覧を取得
 */
async function getExcludedOrigins(): Promise<string[]> {
  const result = await chrome.storage.local.get([STORAGE_KEYS.EXCLUDED_ORIGINS]);
  return (result[STORAGE_KEYS.EXCLUDED_ORIGINS] as string[]) || [];
}

/**
 * URLを除外リストから削除
 */
async function removeExcludedUrl(url: string): Promise<void> {
  const urls = await getExcludedUrls();
  const filtered = urls.filter(u => u !== url);
  await chrome.storage.local.set({ [STORAGE_KEYS.EXCLUDED_URLS]: filtered });
}

/**
 * オリジンを除外リストから削除
 */
async function removeExcludedOrigin(origin: string): Promise<void> {
  const origins = await getExcludedOrigins();
  const filtered = origins.filter(o => o !== origin);
  await chrome.storage.local.set({ [STORAGE_KEYS.EXCLUDED_ORIGINS]: filtered });
}

/**
 * 自動翻訳オリジン一覧を取得
 */
async function getAutoTranslateOrigins(): Promise<string[]> {
  const result = await chrome.storage.local.get([STORAGE_KEYS.AUTO_TRANSLATE_ORIGINS]);
  return (result[STORAGE_KEYS.AUTO_TRANSLATE_ORIGINS] as string[]) || [];
}

/**
 * 自動翻訳オリジンを削除
 */
async function removeAutoTranslateOrigin(origin: string): Promise<void> {
  const origins = await getAutoTranslateOrigins();
  const filtered = origins.filter(o => o !== origin);
  await chrome.storage.local.set({ [STORAGE_KEYS.AUTO_TRANSLATE_ORIGINS]: filtered });
}

/**
 * リストアイテムのHTMLを生成
 */
function createListItem(text: string, onDelete: () => void): HTMLLIElement {
  const li = document.createElement('li');
  li.className = 'list-item';

  const span = document.createElement('span');
  span.className = 'list-item-text';
  span.textContent = text;

  const button = document.createElement('button');
  button.className = 'delete-btn';
  button.textContent = '削除';
  button.addEventListener('click', onDelete);

  li.appendChild(span);
  li.appendChild(button);

  return li;
}

/**
 * 空メッセージを表示
 */
function showEmptyMessage(list: HTMLUListElement, message: string): void {
  list.innerHTML = '';
  const li = document.createElement('li');
  li.className = 'empty-message';
  li.textContent = message;
  list.appendChild(li);
}

/**
 * 自動翻訳サイト一覧を表示
 */
async function renderAutoTranslateOrigins(): Promise<void> {
  const list = document.getElementById('auto-translate-list') as HTMLUListElement;
  if (!list) return;

  const origins = await getAutoTranslateOrigins();

  if (origins.length === 0) {
    showEmptyMessage(list, '自動翻訳サイトはありません');
    return;
  }

  list.innerHTML = '';
  for (const origin of origins) {
    const item = createListItem(origin, async () => {
      await removeAutoTranslateOrigin(origin);
      renderAutoTranslateOrigins();
    });
    list.appendChild(item);
  }
}

/**
 * オリジン一覧を表示
 */
async function renderOrigins(): Promise<void> {
  const list = document.getElementById('origins-list') as HTMLUListElement;
  if (!list) return;

  const origins = await getExcludedOrigins();

  if (origins.length === 0) {
    showEmptyMessage(list, '除外されたサイトはありません');
    return;
  }

  list.innerHTML = '';
  for (const origin of origins) {
    const item = createListItem(origin, async () => {
      await removeExcludedOrigin(origin);
      renderOrigins();
    });
    list.appendChild(item);
  }
}

/**
 * URL一覧を表示
 */
async function renderUrls(): Promise<void> {
  const list = document.getElementById('urls-list') as HTMLUListElement;
  if (!list) return;

  const urls = await getExcludedUrls();

  if (urls.length === 0) {
    showEmptyMessage(list, '除外されたページはありません');
    return;
  }

  list.innerHTML = '';
  for (const url of urls) {
    const item = createListItem(url, async () => {
      await removeExcludedUrl(url);
      renderUrls();
    });
    list.appendChild(item);
  }
}

/**
 * 言語設定を初期化
 */
async function initLanguageSettings(): Promise<void> {
  const sourceSelect = document.getElementById('source-language') as HTMLSelectElement;
  const targetSelect = document.getElementById('target-language') as HTMLSelectElement;
  const saveBtn = document.getElementById('save-language-btn') as HTMLButtonElement;
  const statusSpan = document.getElementById('language-status') as HTMLSpanElement;

  if (!sourceSelect || !targetSelect || !saveBtn) return;

  // 保存された設定を読み込み
  const settings = await getLanguageSettings();
  sourceSelect.value = settings.sourceLanguage;
  targetSelect.value = settings.targetLanguage;

  // 保存ボタンのイベント
  saveBtn.addEventListener('click', async () => {
    const sourceLanguage = sourceSelect.value;
    const targetLanguage = targetSelect.value;

    // 同じ言語の選択を防止
    if (sourceLanguage === targetLanguage) {
      statusSpan.textContent = '翻訳元と翻訳先は異なる言語を選択してください';
      statusSpan.style.color = '#f44336';
      return;
    }

    saveBtn.disabled = true;
    try {
      await saveLanguageSettings({ sourceLanguage, targetLanguage });
      statusSpan.textContent = '保存しました';
      statusSpan.style.color = '#4caf50';
      setTimeout(() => {
        statusSpan.textContent = '';
      }, 3000);
    } catch (error) {
      statusSpan.textContent = '保存に失敗しました';
      statusSpan.style.color = '#f44336';
    } finally {
      saveBtn.disabled = false;
    }
  });
}

/**
 * 初期化
 */
async function init(): Promise<void> {
  await Promise.all([
    initLanguageSettings(),
    renderAutoTranslateOrigins(),
    renderOrigins(),
    renderUrls(),
  ]);
}

// ページ読み込み時に初期化
document.addEventListener('DOMContentLoaded', init);
