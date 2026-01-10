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
class ExclusionStorage {
  /**
   * URLを除外リストに追加
   */
  async excludeUrl(url) {
    const urls = await this.getExcludedUrls();
    if (!urls.includes(url)) {
      urls.push(url);
      await chrome.storage.local.set({ [STORAGE_KEYS.EXCLUDED_URLS]: urls });
    }
  }
  /**
   * オリジンを除外リストに追加
   */
  async excludeOrigin(origin) {
    const origins = await this.getExcludedOrigins();
    if (!origins.includes(origin)) {
      origins.push(origin);
      await chrome.storage.local.set({ [STORAGE_KEYS.EXCLUDED_ORIGINS]: origins });
    }
  }
  /**
   * URLまたはオリジンが除外リストに含まれているかチェック
   */
  async isExcluded(url) {
    const [urls, origins] = await Promise.all([
      this.getExcludedUrls(),
      this.getExcludedOrigins()
    ]);
    if (urls.includes(url)) {
      return true;
    }
    try {
      const urlOrigin = new URL(url).origin;
      return origins.includes(urlOrigin);
    } catch {
      return false;
    }
  }
  /**
   * 除外されたURL一覧を取得
   */
  async getExcludedUrls() {
    const result = await chrome.storage.local.get([STORAGE_KEYS.EXCLUDED_URLS]);
    return result[STORAGE_KEYS.EXCLUDED_URLS] || [];
  }
  /**
   * 除外されたオリジン一覧を取得
   */
  async getExcludedOrigins() {
    const result = await chrome.storage.local.get([STORAGE_KEYS.EXCLUDED_ORIGINS]);
    return result[STORAGE_KEYS.EXCLUDED_ORIGINS] || [];
  }
  /**
   * URLを除外リストから削除
   */
  async removeExcludedUrl(url) {
    const urls = await this.getExcludedUrls();
    const filtered = urls.filter((u) => u !== url);
    await chrome.storage.local.set({ [STORAGE_KEYS.EXCLUDED_URLS]: filtered });
  }
  /**
   * オリジンを除外リストから削除
   */
  async removeExcludedOrigin(origin) {
    const origins = await this.getExcludedOrigins();
    const filtered = origins.filter((o) => o !== origin);
    await chrome.storage.local.set({ [STORAGE_KEYS.EXCLUDED_ORIGINS]: filtered });
  }
}
const exclusionStorage = new ExclusionStorage();
class LanguageSettingsStorage {
  /**
   * 言語設定を取得
   */
  async get() {
    const result = await chrome.storage.local.get([STORAGE_KEYS.LANGUAGE_SETTINGS]);
    return result[STORAGE_KEYS.LANGUAGE_SETTINGS] || DEFAULT_LANGUAGE_SETTINGS;
  }
  /**
   * 言語設定を保存
   */
  async save(settings) {
    await chrome.storage.local.set({ [STORAGE_KEYS.LANGUAGE_SETTINGS]: settings });
  }
}
const languageSettingsStorage = new LanguageSettingsStorage();
class AutoTranslateStorage {
  /**
   * オリジンを自動翻訳リストに追加
   */
  async addOrigin(origin) {
    const origins = await this.getOrigins();
    if (!origins.includes(origin)) {
      origins.push(origin);
      await chrome.storage.local.set({ [STORAGE_KEYS.AUTO_TRANSLATE_ORIGINS]: origins });
    }
  }
  /**
   * オリジンを自動翻訳リストから削除
   */
  async removeOrigin(origin) {
    const origins = await this.getOrigins();
    const filtered = origins.filter((o) => o !== origin);
    await chrome.storage.local.set({ [STORAGE_KEYS.AUTO_TRANSLATE_ORIGINS]: filtered });
  }
  /**
   * 自動翻訳オリジン一覧を取得
   */
  async getOrigins() {
    const result = await chrome.storage.local.get([STORAGE_KEYS.AUTO_TRANSLATE_ORIGINS]);
    return result[STORAGE_KEYS.AUTO_TRANSLATE_ORIGINS] || [];
  }
  /**
   * URLのオリジンが自動翻訳リストに含まれているかチェック
   */
  async isAutoTranslate(url) {
    const origins = await this.getOrigins();
    try {
      const urlOrigin = new URL(url).origin;
      return origins.includes(urlOrigin);
    } catch {
      return false;
    }
  }
}
const autoTranslateStorage = new AutoTranslateStorage();

class TranslatorWrapper {
  translator = null;
  detector = null;
  targetLanguage = "ja";
  sourceLanguage = null;
  /**
   * Translator API が利用可能かチェック
   */
  async checkAvailability() {
    if (!("Translator" in window) || !window.Translator) {
      return "unavailable";
    }
    try {
      const status = await window.Translator.availability({
        sourceLanguage: "en",
        targetLanguage: this.targetLanguage
      });
      if (status === "available" || status === "downloadable") {
        return status;
      }
      return "unavailable";
    } catch {
      return "unavailable";
    }
  }
  /**
   * LanguageDetector API が利用可能かチェック
   */
  async checkDetectorAvailability() {
    if (!("LanguageDetector" in window) || !window.LanguageDetector) {
      return "unavailable";
    }
    try {
      const status = await window.LanguageDetector.availability();
      if (status === "available" || status === "downloadable") {
        return status;
      }
      return "unavailable";
    } catch {
      return "unavailable";
    }
  }
  /**
   * 翻訳器を初期化
   */
  async initialize(sourceLanguage = "en", targetLanguage = "ja", onProgress) {
    if (!window.Translator) {
      throw new Error("Translator API is not available");
    }
    this.targetLanguage = targetLanguage;
    if (window.LanguageDetector) {
      try {
        this.detector = await window.LanguageDetector.create({
          monitor: onProgress ? (m) => {
            m.addEventListener("downloadprogress", (e) => {
              onProgress({ loaded: e.loaded });
            });
          } : void 0
        });
        console.log("[Translate Extension] LanguageDetector initialized successfully");
      } catch {
        this.detector = null;
        console.log("[Translate Extension] LanguageDetector not available, using character-based fallback");
      }
    } else {
      console.log("[Translate Extension] LanguageDetector API not found, using character-based fallback");
    }
    this.translator = await window.Translator.create({
      sourceLanguage,
      targetLanguage: this.targetLanguage,
      monitor: onProgress ? (m) => {
        m.addEventListener("downloadprogress", (e) => {
          onProgress({ loaded: e.loaded });
        });
      } : void 0
    });
    this.sourceLanguage = sourceLanguage;
  }
  /**
   * テキストの言語を検出
   */
  async detectLanguage(text) {
    if (!this.detector) {
      return null;
    }
    try {
      const results = await this.detector.detect(text);
      if (results.length > 0 && results[0].confidence > 0.5) {
        return results[0].detectedLanguage;
      }
      return null;
    } catch {
      return null;
    }
  }
  /**
   * ソース言語を変更して翻訳器を再初期化
   */
  async setSourceLanguage(sourceLanguage, onProgress) {
    if (!window.Translator) {
      return false;
    }
    if (this.sourceLanguage === sourceLanguage) {
      return true;
    }
    if (sourceLanguage === this.targetLanguage) {
      return false;
    }
    try {
      const status = await window.Translator.availability({
        sourceLanguage,
        targetLanguage: this.targetLanguage
      });
      if (status === "unavailable") {
        return false;
      }
      if (this.translator) {
        this.translator.destroy();
      }
      this.translator = await window.Translator.create({
        sourceLanguage,
        targetLanguage: this.targetLanguage,
        monitor: onProgress ? (m) => {
          m.addEventListener("downloadprogress", (e) => {
            onProgress({ loaded: e.loaded });
          });
        } : void 0
      });
      this.sourceLanguage = sourceLanguage;
      return true;
    } catch {
      return false;
    }
  }
  /**
   * ターゲット言語を変更して翻訳器を再初期化
   */
  async setTargetLanguage(targetLanguage, onProgress) {
    if (!window.Translator) {
      return false;
    }
    if (this.targetLanguage === targetLanguage) {
      return true;
    }
    if (this.sourceLanguage === targetLanguage) {
      return false;
    }
    try {
      const status = await window.Translator.availability({
        sourceLanguage: this.sourceLanguage || "en",
        targetLanguage
      });
      if (status === "unavailable") {
        return false;
      }
      if (this.translator) {
        this.translator.destroy();
      }
      this.translator = await window.Translator.create({
        sourceLanguage: this.sourceLanguage || "en",
        targetLanguage,
        monitor: onProgress ? (m) => {
          m.addEventListener("downloadprogress", (e) => {
            onProgress({ loaded: e.loaded });
          });
        } : void 0
      });
      this.targetLanguage = targetLanguage;
      return true;
    } catch {
      return false;
    }
  }
  /**
   * テキストを翻訳
   */
  async translate(text) {
    if (!this.translator) {
      throw new Error("Translator is not initialized");
    }
    try {
      return await this.translator.translate(text);
    } catch (error) {
      console.error("Translation failed:", error);
      return text;
    }
  }
  /**
   * リソースを解放
   */
  destroy() {
    if (this.translator) {
      this.translator.destroy();
      this.translator = null;
    }
    if (this.detector) {
      this.detector.destroy();
      this.detector = null;
    }
    this.sourceLanguage = null;
  }
  /**
   * 初期化済みかどうか
   */
  isInitialized() {
    return this.translator !== null;
  }
  /**
   * 現在のターゲット言語を取得
   */
  getTargetLanguage() {
    return this.targetLanguage;
  }
}
const translatorWrapper = new TranslatorWrapper();

function isProbablyCode(text) {
  if (!text || text.trim().length === 0) {
    return false;
  }
  const trimmed = text.trim();
  if (trimmed.length < 3) {
    return false;
  }
  let score = 0;
  const length = trimmed.length;
  const codeKeywords = [
    /\b(const|let|var)\s+\w+\s*=/,
    /\b(function)\s+\w*\s*\(/,
    /\b(class)\s+\w+/,
    /\b(import|export)\s+/,
    /\b(return)\s+/,
    /\b(if|else|for|while|switch)\s*\(/,
    /\b(async|await)\s+/,
    /\b(new)\s+\w+/,
    /\b(typeof|instanceof)\s+/
  ];
  for (const pattern of codeKeywords) {
    if (pattern.test(trimmed)) {
      score += 30;
      break;
    }
  }
  if (/=>\s*[{(]?/.test(trimmed)) {
    score += 25;
  }
  if (/===|!==/.test(trimmed)) {
    score += 20;
  }
  if (/::/.test(trimmed)) {
    score += 20;
  }
  if (/->/.test(trimmed) && !/\s->\s/.test(trimmed)) {
    score += 30;
  }
  const codeSymbols = trimmed.match(/[{}[\]()<>=;:,]/g) || [];
  const symbolDensity = codeSymbols.length / length;
  if (symbolDensity > 0.15) {
    score += 25;
  } else if (symbolDensity > 0.1) {
    score += 15;
  }
  const camelCaseMatches = trimmed.match(/[a-z][A-Z][a-z]/g) || [];
  if (camelCaseMatches.length >= 3) {
    score += 35;
  } else if (camelCaseMatches.length >= 2) {
    score += 25;
  } else if (camelCaseMatches.length === 1 && length < 50) {
    score += 10;
  }
  const snakeCaseMatches = trimmed.match(/[a-z]_[a-z]/g) || [];
  if (snakeCaseMatches.length >= 3) {
    score += 35;
  } else if (snakeCaseMatches.length >= 2) {
    score += 25;
  }
  if (/[A-Z]+_[A-Z]+/.test(trimmed)) {
    score += 15;
  }
  const fileExtensions = /\.(ts|tsx|js|jsx|json|py|rb|go|rs|java|cpp|c|h|css|scss|html|xml|yaml|yml|md|sh|bash)(\s|$|['")\]])/i;
  if (fileExtensions.test(trimmed)) {
    score += 30;
  }
  if (/\/usr\/|\/bin\/|\/etc\/|\/home\/|\/var\/|\.\/|\.\.\//.test(trimmed)) {
    score += 30;
  }
  if (/[A-Z]:\\/.test(trimmed)) {
    score += 30;
  }
  if (/https?:\/\/[\w.-]+\/[\w./-]+/.test(trimmed)) {
    score += 20;
  }
  if (/^\s*[{\[]/.test(trimmed) && /[}\]]\s*$/.test(trimmed)) {
    score += 20;
  }
  if (/\w+\.\w+\.\w+\.\w+/.test(trimmed)) {
    score += 30;
  } else if (/\w+\.\w+\.\w+/.test(trimmed)) {
    score += 20;
  }
  if (/\)\.\w+\(/.test(trimmed)) {
    score += 20;
  }
  if (/`[^`]*\$\{/.test(trimmed)) {
    score += 25;
  }
  if (/at\s+\w+.*:\d+:\d+/.test(trimmed)) {
    score += 30;
  }
  if (/\b(TypeError|ReferenceError|SyntaxError|Error):/.test(trimmed)) {
    score += 30;
  }
  if (/["'][^"']{0,50}["']/.test(trimmed) && codeSymbols.length > 3) {
    score += 10;
  }
  return score >= 30;
}

function hasExcludedAncestor(node) {
  const parent = node.parentElement;
  if (!parent) {
    return false;
  }
  const excludeSelector = [
    // 標準的なコード要素
    "pre",
    "code",
    "kbd",
    "samp",
    "var",
    "script",
    "style",
    "noscript",
    "input",
    "textarea",
    '[contenteditable="true"]',
    "svg",
    "SVG",
    "canvas",
    '[translate="no"]',
    '[aria-hidden="true"]',
    // GitHub 固有のコード表示要素
    ".blob-code",
    ".blob-num",
    ".diff-table",
    ".highlight",
    ".file-info",
    ".file-header",
    "[data-code-text]",
    ".react-code-text",
    ".react-file-line",
    // Monaco Editor（VS Code ベースのエディタ）
    ".monaco-editor",
    ".view-lines",
    // その他のコードハイライター
    ".hljs",
    ".prism-code",
    ".CodeMirror"
  ].join(",");
  return parent.closest(excludeSelector) !== null;
}
function isValidTextNode(node) {
  const text = node.nodeValue;
  if (!text) {
    return false;
  }
  if (!text.trim()) {
    return false;
  }
  if (hasExcludedAncestor(node)) {
    return false;
  }
  if (isProbablyCode(text)) {
    return false;
  }
  return true;
}
function collectTextNodes(root = document.body) {
  const textNodes = [];
  const walker = document.createTreeWalker(
    root,
    NodeFilter.SHOW_TEXT,
    {
      acceptNode: (node2) => {
        return isValidTextNode(node2) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
      }
    }
  );
  let node;
  while (node = walker.nextNode()) {
    textNodes.push(node);
  }
  return textNodes;
}

const BATCH_SIZE = 50;
class TranslationManager {
  translator;
  originalTexts = /* @__PURE__ */ new WeakMap();
  translatedNodes = /* @__PURE__ */ new Set();
  wrappedElements = /* @__PURE__ */ new Map();
  state = "idle";
  stateChangeCallbacks = [];
  contentObserver = null;
  constructor(translator = translatorWrapper) {
    this.translator = translator;
  }
  /**
   * 現在の状態を取得
   */
  getState() {
    return this.state;
  }
  /**
   * 状態変更時のコールバックを登録
   */
  onStateChange(callback) {
    this.stateChangeCallbacks.push(callback);
    return () => {
      const index = this.stateChangeCallbacks.indexOf(callback);
      if (index > -1) {
        this.stateChangeCallbacks.splice(index, 1);
      }
    };
  }
  /**
   * 状態を更新
   */
  setState(newState) {
    this.state = newState;
    for (const callback of this.stateChangeCallbacks) {
      try {
        callback(newState);
      } catch (error) {
        console.error("State change callback error:", error);
      }
    }
  }
  /**
   * ページ全体を翻訳
   */
  async translatePage() {
    if (this.state === "translating") {
      return;
    }
    this.setState("translating");
    try {
      const textNodes = collectTextNodes();
      if (textNodes.length === 0) {
        this.setState("translated");
        return;
      }
      const batches = this.createBatches(textNodes);
      console.log(`[Translate Extension] Translating ${textNodes.length} nodes in ${batches.length} batches`);
      for (let i = 0; i < batches.length; i++) {
        await this.translateBatch(batches[i]);
        console.log(`[Translate Extension] Batch ${i + 1}/${batches.length} completed`);
        await this.yieldToMain();
      }
      this.setState("translated");
    } catch (error) {
      console.error("Translation failed:", error);
      this.setState("idle");
      throw error;
    }
  }
  /**
   * テキストノードをバッチに分割（UIブロッキング防止）
   */
  createBatches(nodes) {
    const batches = [];
    for (let i = 0; i < nodes.length; i += BATCH_SIZE) {
      batches.push(nodes.slice(i, i + BATCH_SIZE));
    }
    return batches;
  }
  /**
   * ターゲット言語の文字を含むかチェック（API不要のフォールバック）
   */
  containsTargetLanguageChars(text, targetLang) {
    const patterns = {
      "ja": /[\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FFF]/,
      // ひらがな・カタカナ・漢字
      "ko": /[\uAC00-\uD7AF\u1100-\u11FF]/,
      // ハングル
      "zh": /[\u4E00-\u9FFF]/,
      // 漢字（中国語）
      "ar": /[\u0600-\u06FF]/,
      // アラビア語
      "he": /[\u0590-\u05FF]/,
      // ヘブライ語
      "th": /[\u0E00-\u0E7F]/,
      // タイ語
      "ru": /[\u0400-\u04FF]/
      // キリル文字（ロシア語等）
    };
    const pattern = patterns[targetLang];
    return pattern ? pattern.test(text) : false;
  }
  /**
   * バッチ内のテキストノードを個別に翻訳
   */
  async translateBatch(nodes) {
    for (const node of nodes) {
      const originalText = node.nodeValue;
      if (!originalText || originalText.trim().length < 2) {
        continue;
      }
      try {
        const targetLanguage = this.translator.getTargetLanguage();
        if (this.containsTargetLanguageChars(originalText, targetLanguage)) {
          continue;
        }
        const detectedLanguage = await this.translator.detectLanguage(originalText);
        if (detectedLanguage && detectedLanguage === targetLanguage) {
          continue;
        }
        const translated = await this.translator.translate(originalText);
        this.originalTexts.set(node, originalText);
        this.wrapTextNode(node, originalText, translated);
        this.translatedNodes.add(node);
      } catch (error) {
        console.warn("[Translate Extension] Failed to translate node:", error);
      }
    }
  }
  /**
   * テキストノードを<span>でラップして翻訳結果を表示
   */
  wrapTextNode(node, originalText, translated) {
    const span = document.createElement("span");
    span.className = "translate-ext-translated";
    span.textContent = translated;
    span.dataset.original = originalText;
    span.style.display = "contents";
    node.parentNode?.replaceChild(span, node);
    this.wrappedElements.set(span, node);
  }
  /**
   * 翻訳を元に戻す
   */
  restore() {
    this.stopWatching();
    for (const [span, originalNode] of this.wrappedElements) {
      const originalText = span.dataset.original || "";
      originalNode.nodeValue = originalText;
      span.parentNode?.replaceChild(originalNode, span);
    }
    this.translatedNodes.clear();
    this.wrappedElements.clear();
    this.setState("idle");
  }
  /**
   * 新規コンテンツの監視を開始
   */
  startWatching() {
    if (this.state !== "translated" || this.contentObserver) {
      return;
    }
    this.contentObserver = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        for (const node of mutation.addedNodes) {
          if (node.nodeType === Node.ELEMENT_NODE) {
            this.translateNewContent(node);
          }
        }
      }
    });
    this.contentObserver.observe(document.body, {
      childList: true,
      subtree: true
    });
  }
  /**
   * 新規コンテンツの監視を停止
   */
  stopWatching() {
    if (this.contentObserver) {
      this.contentObserver.disconnect();
      this.contentObserver = null;
    }
  }
  /**
   * 監視中かどうかを返す
   */
  isWatching() {
    return this.contentObserver !== null;
  }
  /**
   * 新規追加された要素内のテキストを翻訳
   */
  async translateNewContent(element) {
    if (element.classList?.contains("translate-ext-translated")) {
      return;
    }
    const textNodes = collectTextNodes(element);
    if (textNodes.length === 0) {
      return;
    }
    for (const node of textNodes) {
      if (this.translatedNodes.has(node)) {
        continue;
      }
      if (node.parentElement?.classList?.contains("translate-ext-translated")) {
        continue;
      }
      const originalText = node.nodeValue;
      if (!originalText || originalText.trim().length < 2) {
        continue;
      }
      try {
        const targetLanguage = this.translator.getTargetLanguage();
        if (this.containsTargetLanguageChars(originalText, targetLanguage)) {
          continue;
        }
        const detectedLanguage = await this.translator.detectLanguage(originalText);
        if (detectedLanguage && detectedLanguage === targetLanguage) {
          continue;
        }
        const translated = await this.translator.translate(originalText);
        this.originalTexts.set(node, originalText);
        this.wrapTextNode(node, originalText, translated);
        this.translatedNodes.add(node);
      } catch (error) {
        console.warn("[Translate Extension] Failed to translate new node:", error);
      }
    }
  }
  /**
   * メインスレッドに制御を戻す
   */
  yieldToMain() {
    return new Promise((resolve) => {
      if ("requestIdleCallback" in window) {
        requestIdleCallback(() => resolve(), { timeout: 100 });
      } else {
        setTimeout(resolve, 0);
      }
    });
  }
  /**
   * リソースを解放
   */
  destroy() {
    this.restore();
    this.stateChangeCallbacks = [];
  }
}

const STYLES = `
  :host {
    all: initial;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  }

  .toast {
    position: fixed;
    bottom: 24px;
    left: 50%;
    transform: translateX(-50%);
    background: #333;
    color: white;
    padding: 12px 24px;
    border-radius: 8px;
    font-size: 14px;
    z-index: 2147483647;
    opacity: 0;
    transition: opacity 0.3s;
    pointer-events: none;
  }

  .toast.visible {
    opacity: 1;
  }

  .selection-popup {
    position: fixed;
    background: white;
    border-radius: 8px;
    box-shadow: 0 4px 20px rgba(0, 0, 0, 0.2);
    padding: 12px 16px;
    max-width: 400px;
    z-index: 2147483647;
    opacity: 0;
    transition: opacity 0.2s;
    pointer-events: auto;
    font-size: 14px;
    line-height: 1.5;
    color: #333;
  }

  .selection-popup.visible {
    opacity: 1;
  }

  .selection-popup-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 8px;
    padding-bottom: 8px;
    border-bottom: 1px solid #eee;
  }

  .selection-popup-title {
    font-weight: 600;
    color: #1976d2;
    font-size: 12px;
  }

  .selection-popup-close {
    background: none;
    border: none;
    cursor: pointer;
    padding: 4px;
    color: #999;
    font-size: 16px;
    line-height: 1;
  }

  .selection-popup-close:hover {
    color: #333;
  }

  .selection-popup-original {
    color: #666;
    font-size: 12px;
    margin-bottom: 8px;
  }

  .selection-popup-translated {
    color: #333;
  }

  .original-tooltip {
    position: fixed;
    background: white;
    border: 1px solid #ddd;
    border-radius: 8px;
    padding: 12px;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
    max-width: 400px;
    z-index: 2147483647;
    opacity: 0;
    transition: opacity 0.2s;
    pointer-events: auto;
    font-size: 14px;
    line-height: 1.5;
    color: #333;
  }

  .original-tooltip.visible {
    opacity: 1;
  }

  .original-tooltip-content {
    display: flex;
    align-items: flex-start;
    gap: 8px;
  }

  .original-tooltip-text {
    flex: 1;
    word-wrap: break-word;
    user-select: text;
    cursor: text;
  }

  .original-tooltip-copy {
    background: none;
    border: none;
    padding: 4px;
    cursor: pointer;
    color: #666;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .original-tooltip-copy:hover {
    color: #1976d2;
  }

  .original-tooltip-copy svg {
    width: 16px;
    height: 16px;
  }
`;
class TranslateUI {
  root = null;
  shadow = null;
  toast = null;
  selectionPopup = null;
  originalTooltip = null;
  toastTimeout = null;
  tooltipHideTimeout = null;
  isMouseDown = false;
  /**
   * UIをDOMにマウント
   */
  mount(container = document.body) {
    if (this.root) {
      return;
    }
    this.root = document.createElement("div");
    this.root.id = "translate-ext-root";
    this.shadow = this.root.attachShadow({ mode: "closed" });
    const style = document.createElement("style");
    style.textContent = STYLES;
    this.shadow.appendChild(style);
    this.toast = document.createElement("div");
    this.toast.className = "toast";
    this.shadow.appendChild(this.toast);
    this.selectionPopup = document.createElement("div");
    this.selectionPopup.className = "selection-popup";
    this.shadow.appendChild(this.selectionPopup);
    this.originalTooltip = document.createElement("div");
    this.originalTooltip.className = "original-tooltip";
    this.shadow.appendChild(this.originalTooltip);
    document.addEventListener("click", (e) => {
      if (!this.root?.contains(e.target)) {
        this.hideSelectionPopup();
      }
    });
    container.appendChild(this.root);
  }
  /**
   * UIをDOMから削除
   */
  unmount() {
    if (this.root && this.root.parentNode) {
      this.root.parentNode.removeChild(this.root);
    }
    this.root = null;
    this.shadow = null;
    this.toast = null;
    this.selectionPopup = null;
    this.originalTooltip = null;
  }
  /**
   * トーストメッセージを表示
   */
  showToast(message, duration = 3e3) {
    if (!this.toast) return;
    this.toast.textContent = message;
    this.toast.classList.add("visible");
    if (this.toastTimeout) {
      clearTimeout(this.toastTimeout);
    }
    this.toastTimeout = window.setTimeout(() => {
      this.toast?.classList.remove("visible");
    }, duration);
  }
  /**
   * 選択テキスト翻訳結果をポップアップ表示
   */
  showSelectionResult(original, translated, x, y) {
    if (!this.selectionPopup) return;
    this.selectionPopup.innerHTML = `
      <div class="selection-popup-header">
        <span class="selection-popup-title">翻訳結果</span>
        <button class="selection-popup-close" aria-label="閉じる">×</button>
      </div>
      <div class="selection-popup-original">${this.escapeHtml(original)}</div>
      <div class="selection-popup-translated">${this.escapeHtml(translated)}</div>
    `;
    const closeBtn = this.selectionPopup.querySelector(".selection-popup-close");
    closeBtn?.addEventListener("click", () => this.hideSelectionPopup());
    const padding = 16;
    const maxX = window.innerWidth - 400 - padding;
    const maxY = window.innerHeight - 200 - padding;
    this.selectionPopup.style.left = `${Math.min(Math.max(padding, x), maxX)}px`;
    this.selectionPopup.style.top = `${Math.min(Math.max(padding, y + 10), maxY)}px`;
    this.selectionPopup.classList.add("visible");
  }
  /**
   * 選択テキスト翻訳ポップアップを非表示
   */
  hideSelectionPopup() {
    this.selectionPopup?.classList.remove("visible");
  }
  /**
   * HTMLエスケープ
   */
  escapeHtml(text) {
    const div = document.createElement("div");
    div.textContent = text;
    return div.innerHTML;
  }
  /**
   * ホバーツールチップをセットアップ
   */
  setupHoverTooltip() {
    document.addEventListener("mouseover", (e) => {
      const target = e.target;
      if (target.classList?.contains("translate-ext-translated")) {
        const original = target.dataset.original;
        if (original) {
          if (this.tooltipHideTimeout) {
            clearTimeout(this.tooltipHideTimeout);
            this.tooltipHideTimeout = null;
          }
          this.showOriginalTooltip(original, e.clientX, e.clientY);
        }
      }
    });
    document.addEventListener("mouseout", (e) => {
      const target = e.target;
      if (target.classList?.contains("translate-ext-translated")) {
        if (this.isMouseDown) return;
        this.tooltipHideTimeout = window.setTimeout(() => {
          this.hideOriginalTooltip();
        }, 100);
      }
    });
    this.originalTooltip?.addEventListener("mouseenter", () => {
      if (this.tooltipHideTimeout) {
        clearTimeout(this.tooltipHideTimeout);
        this.tooltipHideTimeout = null;
      }
    });
    this.originalTooltip?.addEventListener("mouseleave", () => {
      if (!this.isMouseDown) {
        this.hideOriginalTooltip();
      }
    });
    this.originalTooltip?.addEventListener("mousedown", (e) => {
      e.stopPropagation();
    });
    document.addEventListener("mousedown", () => {
      this.isMouseDown = true;
      this.hideOriginalTooltip();
    });
    document.addEventListener("mouseup", () => {
      this.isMouseDown = false;
    });
  }
  /**
   * 原文ツールチップを表示
   */
  showOriginalTooltip(original, x, y) {
    if (!this.originalTooltip) return;
    this.originalTooltip.innerHTML = `
      <div class="original-tooltip-content">
        <div class="original-tooltip-text">${this.escapeHtml(original)}</div>
        <button class="original-tooltip-copy" aria-label="コピー">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
            <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
          </svg>
        </button>
      </div>
    `;
    const copyBtn = this.originalTooltip.querySelector(".original-tooltip-copy");
    copyBtn?.addEventListener("click", async (e) => {
      e.stopPropagation();
      this.hideOriginalTooltip();
      try {
        await navigator.clipboard.writeText(original);
        this.showToast("コピーしました");
      } catch (error) {
        console.error("Failed to copy:", error);
        this.showToast("コピーに失敗しました");
      }
    });
    const padding = 16;
    const maxX = window.innerWidth - 400 - padding;
    const maxY = window.innerHeight - 150 - padding;
    this.originalTooltip.style.left = `${Math.min(Math.max(padding, x), maxX)}px`;
    this.originalTooltip.style.top = `${Math.min(Math.max(padding, y + 20), maxY)}px`;
    this.originalTooltip.classList.add("visible");
  }
  /**
   * 原文ツールチップを非表示
   */
  hideOriginalTooltip() {
    this.originalTooltip?.classList.remove("visible");
  }
}

let manager = null;
let ui = null;
let isInitialized = false;
let lastSelectionPosition = { x: 0, y: 0 };
async function ensureTranslatorInitialized() {
  if (translatorWrapper.isInitialized()) {
    return true;
  }
  try {
    ui?.showToast("翻訳モデルを準備中...");
    const settings = await languageSettingsStorage.get();
    await translatorWrapper.initialize(settings.sourceLanguage, settings.targetLanguage);
    return true;
  } catch (error) {
    console.error("[Translate Extension] Failed to initialize translator:", error);
    ui?.showToast("翻訳モデルの初期化に失敗しました");
    return false;
  }
}
async function handleTranslatePage() {
  if (!manager) return;
  if (manager.getState() === "translating") {
    ui?.showToast("翻訳中です...");
    return;
  }
  if (manager.getState() === "translated") {
    ui?.showToast("既に翻訳済みです");
    return;
  }
  if (!await ensureTranslatorInitialized()) {
    return;
  }
  try {
    ui?.showToast("翻訳中...");
    await manager.translatePage();
    manager.startWatching();
    ui?.showToast("翻訳完了");
  } catch (error) {
    console.error("[Translate Extension] Translation failed:", error);
    ui?.showToast("翻訳に失敗しました");
  }
}
async function handleTranslateSelection(selectionText) {
  if (!selectionText || selectionText.trim().length === 0) {
    ui?.showToast("テキストが選択されていません");
    return;
  }
  if (!await ensureTranslatorInitialized()) {
    return;
  }
  try {
    const translated = await translatorWrapper.translate(selectionText);
    ui?.showSelectionResult(selectionText, translated, lastSelectionPosition.x, lastSelectionPosition.y);
  } catch (error) {
    console.error("[Translate Extension] Selection translation failed:", error);
    ui?.showToast("翻訳に失敗しました");
  }
}
function handleRestorePage() {
  if (!manager) return;
  if (manager.getState() !== "translated") {
    ui?.showToast("翻訳されていません");
    return;
  }
  manager.restore();
  ui?.showToast("翻訳を元に戻しました");
}
async function handleExcludePage() {
  await exclusionStorage.excludeUrl(location.href);
  ui?.showToast("このページを除外しました");
}
async function handleExcludeSite() {
  await exclusionStorage.excludeOrigin(location.origin);
  ui?.showToast("このサイトを除外しました");
}
async function handleAutoTranslateSite() {
  await autoTranslateStorage.addOrigin(location.origin);
  ui?.showToast("このサイトを自動翻訳に登録しました");
  await handleTranslatePage();
}
function setupMessageListener() {
  chrome.runtime.onMessage.addListener((message, _sender, _sendResponse) => {
    console.log("[Translate Extension] Received message:", message.action);
    switch (message.action) {
      case "translate-page":
        handleTranslatePage();
        break;
      case "translate-selection":
        handleTranslateSelection(message.selectionText);
        break;
      case "restore-page":
        handleRestorePage();
        break;
      case "exclude-page":
        handleExcludePage();
        break;
      case "exclude-site":
        handleExcludeSite();
        break;
      case "auto-translate-site":
        handleAutoTranslateSite();
        break;
    }
  });
}
function setupSelectionTracking() {
  document.addEventListener("mouseup", (e) => {
    const selection = window.getSelection();
    if (selection && selection.toString().trim().length > 0) {
      lastSelectionPosition = { x: e.clientX, y: e.clientY };
    }
  });
  document.addEventListener("contextmenu", (e) => {
    lastSelectionPosition = { x: e.clientX, y: e.clientY };
  });
}
function setupSPASupport() {
  if (!manager) return;
  const translatedUrls = /* @__PURE__ */ new Set();
  let currentUrl = location.href;
  let isNavigating = false;
  let stabilizeTimer = null;
  let pendingAutoTranslate = false;
  const STABILIZE_DELAY = 300;
  manager.onStateChange((state) => {
    if (state === "translated") {
      translatedUrls.add(location.href);
      manager?.startWatching();
    } else if (state === "idle") {
      manager?.stopWatching();
      if (!isNavigating) {
        translatedUrls.delete(location.href);
      }
    }
  });
  const urlObserver = new MutationObserver(async () => {
    if (location.href !== currentUrl) {
      const newUrl = location.href;
      const isAutoTranslateSite = await autoTranslateStorage.isAutoTranslate(newUrl);
      const shouldAutoTranslate = translatedUrls.has(newUrl) || isAutoTranslateSite;
      console.log("[Translate Extension] URL changed:", currentUrl, "->", newUrl, "autoTranslate:", shouldAutoTranslate, "isAutoTranslateSite:", isAutoTranslateSite);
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
            console.log("[Translate Extension] DOM stabilized, auto-translating...");
            pendingAutoTranslate = false;
            try {
              await manager?.translatePage();
            } catch (error) {
              console.error("[Translate Extension] Auto-translation failed:", error);
            }
          }
        }, STABILIZE_DELAY);
      }
    } else if (pendingAutoTranslate) {
      if (stabilizeTimer) {
        clearTimeout(stabilizeTimer);
      }
      stabilizeTimer = window.setTimeout(async () => {
        if (pendingAutoTranslate && manager?.getState() !== "translated") {
          console.log("[Translate Extension] DOM stabilized (continued), auto-translating...");
          pendingAutoTranslate = false;
          try {
            await manager?.translatePage();
          } catch (error) {
            console.error("[Translate Extension] Auto-translation failed:", error);
          }
        }
      }, STABILIZE_DELAY);
    }
  });
  urlObserver.observe(document.body, { childList: true, subtree: true });
}
async function main() {
  if (isInitialized) {
    return;
  }
  try {
    const isExcluded = await exclusionStorage.isExcluded(location.href);
    if (isExcluded) {
      console.log("[Translate Extension] This page/site is excluded");
      return;
    }
    const availability = await translatorWrapper.checkAvailability();
    if (availability === "unavailable") {
      console.log("[Translate Extension] Translator API is not available");
      return;
    }
    const pageLang = document.documentElement.lang?.split("-")[0];
    const settings = await languageSettingsStorage.get();
    if (pageLang && pageLang === settings.targetLanguage) {
      console.log(`[Translate Extension] Page is already in ${pageLang}, skipping initialization`);
      return;
    }
    ui = new TranslateUI();
    ui.mount(document.body);
    manager = new TranslationManager(translatorWrapper);
    setupMessageListener();
    setupSelectionTracking();
    ui.setupHoverTooltip();
    setupSPASupport();
    isInitialized = true;
    console.log("[Translate Extension] Initialized successfully");
    const isAutoTranslate = await autoTranslateStorage.isAutoTranslate(location.href);
    if (isAutoTranslate) {
      console.log("[Translate Extension] Auto-translating this site...");
      await handleTranslatePage();
    }
  } catch (error) {
    console.error("[Translate Extension] Initialization failed:", error);
  }
}
if (document.readyState === "complete") {
  main();
} else {
  window.addEventListener("load", main);
}
