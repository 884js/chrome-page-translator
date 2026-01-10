import type {
  TranslatorInstance,
  LanguageDetectorInstance,
} from './types';

export type TranslatorAvailability = 'available' | 'downloadable' | 'unavailable';

export interface TranslatorProgress {
  loaded: number;
}

/**
 * Chrome Translator API / LanguageDetector API のラッパークラス
 */
export class TranslatorWrapper {
  private translator: TranslatorInstance | null = null;
  private detector: LanguageDetectorInstance | null = null;
  private targetLanguage: string = 'ja';
  private sourceLanguage: string | null = null;

  /**
   * Translator API が利用可能かチェック
   */
  async checkAvailability(): Promise<TranslatorAvailability> {
    // APIが存在しない場合
    if (!('Translator' in window) || !window.Translator) {
      return 'unavailable';
    }

    try {
      // 英語→日本語の翻訳が可能かチェック
      const status = await window.Translator.availability({
        sourceLanguage: 'en',
        targetLanguage: this.targetLanguage,
      });

      if (status === 'available' || status === 'downloadable') {
        return status;
      }
      return 'unavailable';
    } catch {
      return 'unavailable';
    }
  }

  /**
   * LanguageDetector API が利用可能かチェック
   */
  async checkDetectorAvailability(): Promise<TranslatorAvailability> {
    if (!('LanguageDetector' in window) || !window.LanguageDetector) {
      return 'unavailable';
    }

    try {
      const status = await window.LanguageDetector.availability();
      if (status === 'available' || status === 'downloadable') {
        return status;
      }
      return 'unavailable';
    } catch {
      return 'unavailable';
    }
  }

  /**
   * 翻訳器を初期化
   */
  async initialize(
    sourceLanguage: string = 'en',
    targetLanguage: string = 'ja',
    onProgress?: (progress: TranslatorProgress) => void
  ): Promise<void> {
    if (!window.Translator) {
      throw new Error('Translator API is not available');
    }

    // ターゲット言語を設定
    this.targetLanguage = targetLanguage;

    // まず言語検出器を初期化（利用可能な場合）
    if (window.LanguageDetector) {
      try {
        this.detector = await window.LanguageDetector.create({
          monitor: onProgress
            ? (m) => {
                m.addEventListener('downloadprogress', (e) => {
                  onProgress({ loaded: e.loaded });
                });
              }
            : undefined,
        });
        console.log('[Translate Extension] LanguageDetector initialized successfully');
      } catch {
        // 言語検出器が使えなくても続行
        this.detector = null;
        console.log('[Translate Extension] LanguageDetector not available, using character-based fallback');
      }
    } else {
      console.log('[Translate Extension] LanguageDetector API not found, using character-based fallback');
    }

    // 翻訳器を初期化
    this.translator = await window.Translator.create({
      sourceLanguage,
      targetLanguage: this.targetLanguage,
      monitor: onProgress
        ? (m) => {
            m.addEventListener('downloadprogress', (e) => {
              onProgress({ loaded: e.loaded });
            });
          }
        : undefined,
    });

    this.sourceLanguage = sourceLanguage;
  }

  /**
   * テキストの言語を検出
   */
  async detectLanguage(text: string): Promise<string | null> {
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
  async setSourceLanguage(
    sourceLanguage: string,
    onProgress?: (progress: TranslatorProgress) => void
  ): Promise<boolean> {
    if (!window.Translator) {
      return false;
    }

    // 同じ言語なら何もしない
    if (this.sourceLanguage === sourceLanguage) {
      return true;
    }

    // ターゲット言語と同じなら翻訳不要
    if (sourceLanguage === this.targetLanguage) {
      return false;
    }

    try {
      // 新しい言語ペアが利用可能かチェック
      const status = await window.Translator.availability({
        sourceLanguage,
        targetLanguage: this.targetLanguage,
      });

      if (status === 'unavailable') {
        return false;
      }

      // 既存の翻訳器を破棄
      if (this.translator) {
        this.translator.destroy();
      }

      // 新しい翻訳器を作成
      this.translator = await window.Translator.create({
        sourceLanguage,
        targetLanguage: this.targetLanguage,
        monitor: onProgress
          ? (m) => {
              m.addEventListener('downloadprogress', (e) => {
                onProgress({ loaded: e.loaded });
              });
            }
          : undefined,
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
  async setTargetLanguage(
    targetLanguage: string,
    onProgress?: (progress: TranslatorProgress) => void
  ): Promise<boolean> {
    if (!window.Translator) {
      return false;
    }

    // 同じ言語なら何もしない
    if (this.targetLanguage === targetLanguage) {
      return true;
    }

    // ソース言語と同じなら翻訳不要
    if (this.sourceLanguage === targetLanguage) {
      return false;
    }

    try {
      // 新しい言語ペアが利用可能かチェック
      const status = await window.Translator.availability({
        sourceLanguage: this.sourceLanguage || 'en',
        targetLanguage,
      });

      if (status === 'unavailable') {
        return false;
      }

      // 既存の翻訳器を破棄
      if (this.translator) {
        this.translator.destroy();
      }

      // 新しい翻訳器を作成
      this.translator = await window.Translator.create({
        sourceLanguage: this.sourceLanguage || 'en',
        targetLanguage,
        monitor: onProgress
          ? (m) => {
              m.addEventListener('downloadprogress', (e) => {
                onProgress({ loaded: e.loaded });
              });
            }
          : undefined,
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
  async translate(text: string): Promise<string> {
    if (!this.translator) {
      throw new Error('Translator is not initialized');
    }

    try {
      return await this.translator.translate(text);
    } catch (error) {
      // 翻訳失敗時は原文を返す
      console.error('Translation failed:', error);
      return text;
    }
  }

  /**
   * リソースを解放
   */
  destroy(): void {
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
  isInitialized(): boolean {
    return this.translator !== null;
  }

  /**
   * 現在のターゲット言語を取得
   */
  getTargetLanguage(): string {
    return this.targetLanguage;
  }
}

// シングルトンインスタンスをエクスポート
export const translatorWrapper = new TranslatorWrapper();
