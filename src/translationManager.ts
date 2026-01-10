import { collectTextNodes } from './domWalker';
import { TranslatorWrapper, translatorWrapper } from './translator';
import type { TranslationState } from './types';

const BATCH_SIZE = 50; // 1バッチあたりのノード数

type StateChangeCallback = (state: TranslationState) => void;

/**
 * ページ翻訳の実行と復元を管理するクラス
 */
export class TranslationManager {
  private translator: TranslatorWrapper;
  private originalTexts: WeakMap<Text, string> = new WeakMap();
  private translatedNodes: Set<Text> = new Set();
  private wrappedElements: Map<HTMLSpanElement, Text> = new Map();
  private state: TranslationState = 'idle';
  private stateChangeCallbacks: StateChangeCallback[] = [];
  private contentObserver: MutationObserver | null = null;

  constructor(translator: TranslatorWrapper = translatorWrapper) {
    this.translator = translator;
  }

  /**
   * 現在の状態を取得
   */
  getState(): TranslationState {
    return this.state;
  }

  /**
   * 状態変更時のコールバックを登録
   */
  onStateChange(callback: StateChangeCallback): () => void {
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
  private setState(newState: TranslationState): void {
    this.state = newState;
    for (const callback of this.stateChangeCallbacks) {
      try {
        callback(newState);
      } catch (error) {
        console.error('State change callback error:', error);
      }
    }
  }

  /**
   * ページ全体を翻訳
   */
  async translatePage(): Promise<void> {
    // 翻訳中の場合は無視
    if (this.state === 'translating') {
      return;
    }

    this.setState('translating');

    try {
      // 翻訳対象のテキストノードを収集
      const textNodes = collectTextNodes();

      if (textNodes.length === 0) {
        this.setState('translated');
        return;
      }

      // バッチに分割して翻訳
      const batches = this.createBatches(textNodes);
      console.log(`[Translate Extension] Translating ${textNodes.length} nodes in ${batches.length} batches`);

      for (let i = 0; i < batches.length; i++) {
        await this.translateBatch(batches[i]);
        console.log(`[Translate Extension] Batch ${i + 1}/${batches.length} completed`);
        // UIをブロックしないように少し待機
        await this.yieldToMain();
      }

      this.setState('translated');
    } catch (error) {
      console.error('Translation failed:', error);
      this.setState('idle');
      throw error;
    }
  }

  /**
   * テキストノードをバッチに分割（UIブロッキング防止）
   */
  private createBatches(nodes: Text[]): Text[][] {
    const batches: Text[][] = [];

    for (let i = 0; i < nodes.length; i += BATCH_SIZE) {
      batches.push(nodes.slice(i, i + BATCH_SIZE));
    }

    return batches;
  }

  /**
   * ターゲット言語の文字を含むかチェック（API不要のフォールバック）
   */
  private containsTargetLanguageChars(text: string, targetLang: string): boolean {
    const patterns: Record<string, RegExp> = {
      'ja': /[\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FFF]/, // ひらがな・カタカナ・漢字
      'ko': /[\uAC00-\uD7AF\u1100-\u11FF]/,              // ハングル
      'zh': /[\u4E00-\u9FFF]/,                           // 漢字（中国語）
      'ar': /[\u0600-\u06FF]/,                           // アラビア語
      'he': /[\u0590-\u05FF]/,                           // ヘブライ語
      'th': /[\u0E00-\u0E7F]/,                           // タイ語
      'ru': /[\u0400-\u04FF]/,                           // キリル文字（ロシア語等）
    };

    const pattern = patterns[targetLang];
    return pattern ? pattern.test(text) : false;
  }

  /**
   * バッチ内のテキストノードを個別に翻訳
   */
  private async translateBatch(nodes: Text[]): Promise<void> {
    for (const node of nodes) {
      const originalText = node.nodeValue;

      // 空テキストや短すぎるテキストはスキップ
      if (!originalText || originalText.trim().length < 2) {
        continue;
      }

      try {
        const targetLanguage = this.translator.getTargetLanguage();

        // Stage 1: 文字パターンによる判定（API不要）
        if (this.containsTargetLanguageChars(originalText, targetLanguage)) {
          continue;
        }

        // Stage 2: 言語検出APIによる判定（利用可能な場合）
        const detectedLanguage = await this.translator.detectLanguage(originalText);
        if (detectedLanguage && detectedLanguage === targetLanguage) {
          continue;
        }

        // Stage 3: 翻訳を実行
        const translated = await this.translator.translate(originalText);

        // 原文を保存
        this.originalTexts.set(node, originalText);

        // テキストノードを<span>でラップ
        this.wrapTextNode(node, originalText, translated);
        this.translatedNodes.add(node);
      } catch (error) {
        // 個別の翻訳エラーはログして継続
        console.warn('[Translate Extension] Failed to translate node:', error);
      }
    }
  }

  /**
   * テキストノードを<span>でラップして翻訳結果を表示
   */
  private wrapTextNode(node: Text, originalText: string, translated: string): void {
    const span = document.createElement('span');
    span.className = 'translate-ext-translated';
    span.textContent = translated;
    span.dataset.original = originalText;
    span.style.display = 'contents';

    // テキストノードを<span>に置き換え
    node.parentNode?.replaceChild(span, node);

    // 復元用にマッピングを保存
    this.wrappedElements.set(span, node);
  }

  /**
   * 翻訳を元に戻す
   */
  restore(): void {
    this.stopWatching();

    // <span>を元のテキストノードに戻す
    for (const [span, originalNode] of this.wrappedElements) {
      const originalText = span.dataset.original || '';
      originalNode.nodeValue = originalText;
      span.parentNode?.replaceChild(originalNode, span);
    }

    // クリーンアップ
    this.translatedNodes.clear();
    this.wrappedElements.clear();
    // WeakMapは自動的にGCされるので明示的なクリアは不要

    this.setState('idle');
  }

  /**
   * 新規コンテンツの監視を開始
   */
  startWatching(): void {
    // 翻訳状態でない場合、または既に監視中の場合は無視
    if (this.state !== 'translated' || this.contentObserver) {
      return;
    }

    this.contentObserver = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        for (const node of mutation.addedNodes) {
          if (node.nodeType === Node.ELEMENT_NODE) {
            this.translateNewContent(node as Element);
          }
        }
      }
    });

    this.contentObserver.observe(document.body, {
      childList: true,
      subtree: true,
    });
  }

  /**
   * 新規コンテンツの監視を停止
   */
  stopWatching(): void {
    if (this.contentObserver) {
      this.contentObserver.disconnect();
      this.contentObserver = null;
    }
  }

  /**
   * 監視中かどうかを返す
   */
  isWatching(): boolean {
    return this.contentObserver !== null;
  }

  /**
   * 新規追加された要素内のテキストを翻訳
   */
  private async translateNewContent(element: Element): Promise<void> {
    // 翻訳拡張が追加した要素はスキップ
    if (element.classList?.contains('translate-ext-translated')) {
      return;
    }

    const textNodes = collectTextNodes(element);
    if (textNodes.length === 0) {
      return;
    }

    for (const node of textNodes) {
      // 既に翻訳済みのノードはスキップ
      if (this.translatedNodes.has(node)) {
        continue;
      }

      // 翻訳済みspan内のテキストノードはスキップ
      if (node.parentElement?.classList?.contains('translate-ext-translated')) {
        continue;
      }

      const originalText = node.nodeValue;
      if (!originalText || originalText.trim().length < 2) {
        continue;
      }

      try {
        const targetLanguage = this.translator.getTargetLanguage();

        // Stage 1: 文字パターンによる判定（API不要）
        if (this.containsTargetLanguageChars(originalText, targetLanguage)) {
          continue;
        }

        // Stage 2: 言語検出APIによる判定（利用可能な場合）
        const detectedLanguage = await this.translator.detectLanguage(originalText);
        if (detectedLanguage && detectedLanguage === targetLanguage) {
          continue;
        }

        // Stage 3: 翻訳を実行
        const translated = await this.translator.translate(originalText);
        this.originalTexts.set(node, originalText);
        this.wrapTextNode(node, originalText, translated);
        this.translatedNodes.add(node);
      } catch (error) {
        console.warn('[Translate Extension] Failed to translate new node:', error);
      }
    }
  }

  /**
   * メインスレッドに制御を戻す
   */
  private yieldToMain(): Promise<void> {
    return new Promise(resolve => {
      if ('requestIdleCallback' in window) {
        requestIdleCallback(() => resolve(), { timeout: 100 });
      } else {
        setTimeout(resolve, 0);
      }
    });
  }

  /**
   * リソースを解放
   */
  destroy(): void {
    this.restore();
    this.stateChangeCallbacks = [];
  }
}

// シングルトンインスタンスをエクスポート
export const translationManager = new TranslationManager();
