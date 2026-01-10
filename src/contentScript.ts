import { exclusionStorage, languageSettingsStorage, autoTranslateStorage } from './storage';
import { translatorWrapper } from './translator';
import { TranslationManager } from './translationManager';
import { TranslateUI } from './ui';

// グローバル変数
let manager: TranslationManager | null = null;
let ui: TranslateUI | null = null;
let isInitialized = false;
let lastSelectionPosition = { x: 0, y: 0 };

/**
 * 翻訳器の初期化
 */
async function ensureTranslatorInitialized(): Promise<boolean> {
  if (translatorWrapper.isInitialized()) {
    return true;
  }

  try {
    ui?.showToast('翻訳モデルを準備中...');
    // 保存された言語設定を読み込み
    const settings = await languageSettingsStorage.get();
    await translatorWrapper.initialize(settings.sourceLanguage, settings.targetLanguage);
    return true;
  } catch (error) {
    console.error('[Translate Extension] Failed to initialize translator:', error);
    ui?.showToast('翻訳モデルの初期化に失敗しました');
    return false;
  }
}

/**
 * ページ翻訳を実行
 */
async function handleTranslatePage(): Promise<void> {
  if (!manager) return;

  if (manager.getState() === 'translating') {
    ui?.showToast('翻訳中です...');
    return;
  }

  if (manager.getState() === 'translated') {
    ui?.showToast('既に翻訳済みです');
    return;
  }

  if (!(await ensureTranslatorInitialized())) {
    return;
  }

  try {
    ui?.showToast('翻訳中...');
    await manager.translatePage();
    manager.startWatching();
    ui?.showToast('翻訳完了');
  } catch (error) {
    console.error('[Translate Extension] Translation failed:', error);
    ui?.showToast('翻訳に失敗しました');
  }
}

/**
 * 選択テキストを翻訳
 */
async function handleTranslateSelection(selectionText: string): Promise<void> {
  if (!selectionText || selectionText.trim().length === 0) {
    ui?.showToast('テキストが選択されていません');
    return;
  }

  if (!(await ensureTranslatorInitialized())) {
    return;
  }

  try {
    const translated = await translatorWrapper.translate(selectionText);
    ui?.showSelectionResult(selectionText, translated, lastSelectionPosition.x, lastSelectionPosition.y);
  } catch (error) {
    console.error('[Translate Extension] Selection translation failed:', error);
    ui?.showToast('翻訳に失敗しました');
  }
}

/**
 * ページ翻訳を復元
 */
function handleRestorePage(): void {
  if (!manager) return;

  if (manager.getState() !== 'translated') {
    ui?.showToast('翻訳されていません');
    return;
  }

  manager.restore();
  ui?.showToast('翻訳を元に戻しました');
}

/**
 * このページを除外
 */
async function handleExcludePage(): Promise<void> {
  await exclusionStorage.excludeUrl(location.href);
  ui?.showToast('このページを除外しました');
}

/**
 * このサイトを除外
 */
async function handleExcludeSite(): Promise<void> {
  await exclusionStorage.excludeOrigin(location.origin);
  ui?.showToast('このサイトを除外しました');
}

/**
 * このサイトを自動翻訳リストに追加
 */
async function handleAutoTranslateSite(): Promise<void> {
  await autoTranslateStorage.addOrigin(location.origin);
  ui?.showToast('このサイトを自動翻訳に登録しました');
  await handleTranslatePage();
}

/**
 * Service Workerからのメッセージを処理
 */
function setupMessageListener(): void {
  chrome.runtime.onMessage.addListener((message, _sender, _sendResponse) => {
    console.log('[Translate Extension] Received message:', message.action);

    switch (message.action) {
      case 'translate-page':
        handleTranslatePage();
        break;
      case 'translate-selection':
        handleTranslateSelection(message.selectionText);
        break;
      case 'restore-page':
        handleRestorePage();
        break;
      case 'exclude-page':
        handleExcludePage();
        break;
      case 'exclude-site':
        handleExcludeSite();
        break;
      case 'auto-translate-site':
        handleAutoTranslateSite();
        break;
    }
  });
}

/**
 * 選択位置を追跡（右クリック時のポップアップ位置用）
 */
function setupSelectionTracking(): void {
  document.addEventListener('mouseup', (e) => {
    const selection = window.getSelection();
    if (selection && selection.toString().trim().length > 0) {
      lastSelectionPosition = { x: e.clientX, y: e.clientY };
    }
  });

  document.addEventListener('contextmenu', (e) => {
    lastSelectionPosition = { x: e.clientX, y: e.clientY };
  });
}

/**
 * SPA対応: URL変更を監視
 */
function setupSPASupport(): void {
  if (!manager) return;

  const translatedUrls = new Set<string>();
  let currentUrl = location.href;
  let isNavigating = false;
  let stabilizeTimer: number | null = null;
  let pendingAutoTranslate = false;
  const STABILIZE_DELAY = 300;

  manager.onStateChange((state) => {
    if (state === 'translated') {
      translatedUrls.add(location.href);
      manager?.startWatching();
    } else if (state === 'idle') {
      manager?.stopWatching();
      if (!isNavigating) {
        translatedUrls.delete(location.href);
      }
    }
  });

  const urlObserver = new MutationObserver(async () => {
    if (location.href !== currentUrl) {
      const newUrl = location.href;
      // 登録済みドメインかどうかもチェック
      const isAutoTranslateSite = await autoTranslateStorage.isAutoTranslate(newUrl);
      const shouldAutoTranslate = translatedUrls.has(newUrl) || isAutoTranslateSite;
      console.log('[Translate Extension] URL changed:', currentUrl, '->', newUrl, 'autoTranslate:', shouldAutoTranslate, 'isAutoTranslateSite:', isAutoTranslateSite);

      currentUrl = newUrl;

      isNavigating = true;
      manager?.restore();
      isNavigating = false;

      if (shouldAutoTranslate) {
        pendingAutoTranslate = true;
        if (stabilizeTimer) {
          clearTimeout(stabilizeTimer);
        }
        stabilizeTimer = window.setTimeout(async () => {
          if (pendingAutoTranslate) {
            console.log('[Translate Extension] DOM stabilized, auto-translating...');
            pendingAutoTranslate = false;
            try {
              await manager?.translatePage();
            } catch (error) {
              console.error('[Translate Extension] Auto-translation failed:', error);
            }
          }
        }, STABILIZE_DELAY);
      }
    } else if (pendingAutoTranslate) {
      if (stabilizeTimer) {
        clearTimeout(stabilizeTimer);
      }
      stabilizeTimer = window.setTimeout(async () => {
        if (pendingAutoTranslate && manager?.getState() !== 'translated') {
          console.log('[Translate Extension] DOM stabilized (continued), auto-translating...');
          pendingAutoTranslate = false;
          try {
            await manager?.translatePage();
          } catch (error) {
            console.error('[Translate Extension] Auto-translation failed:', error);
          }
        }
      }, STABILIZE_DELAY);
    }
  });

  urlObserver.observe(document.body, { childList: true, subtree: true });
}

/**
 * メインエントリーポイント
 */
async function main(): Promise<void> {
  if (isInitialized) {
    return;
  }

  try {
    // 除外チェック
    const isExcluded = await exclusionStorage.isExcluded(location.href);
    if (isExcluded) {
      console.log('[Translate Extension] This page/site is excluded');
      return;
    }

    // Translator API 利用可能チェック
    const availability = await translatorWrapper.checkAvailability();
    if (availability === 'unavailable') {
      console.log('[Translate Extension] Translator API is not available');
      return;
    }

    // ページ言語チェック: targetLanguageと同じ場合はスキップ
    const pageLang = document.documentElement.lang?.split('-')[0];
    const settings = await languageSettingsStorage.get();
    if (pageLang && pageLang === settings.targetLanguage) {
      console.log(`[Translate Extension] Page is already in ${pageLang}, skipping initialization`);
      return;
    }

    // UI初期化
    ui = new TranslateUI();
    ui.mount(document.body);

    // TranslationManager初期化
    manager = new TranslationManager(translatorWrapper);

    // メッセージリスナーをセットアップ
    setupMessageListener();

    // 選択位置追跡をセットアップ
    setupSelectionTracking();

    // ホバーツールチップをセットアップ
    ui.setupHoverTooltip();

    // SPA対応をセットアップ
    setupSPASupport();

    isInitialized = true;
    console.log('[Translate Extension] Initialized successfully');

    // 自動翻訳サイトの場合は自動で翻訳開始
    const isAutoTranslate = await autoTranslateStorage.isAutoTranslate(location.href);
    if (isAutoTranslate) {
      console.log('[Translate Extension] Auto-translating this site...');
      await handleTranslatePage();
    }
  } catch (error) {
    console.error('[Translate Extension] Initialization failed:', error);
  }
}

// ページ読み込み完了後に実行
if (document.readyState === 'complete') {
  main();
} else {
  window.addEventListener('load', main);
}
