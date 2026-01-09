// Chrome Translator API 型定義
// Chrome 141+ のグローバルAPI

export interface TranslatorAvailabilityOptions {
  sourceLanguage: string;
  targetLanguage: string;
}

export interface TranslatorCreateOptions {
  sourceLanguage: string;
  targetLanguage: string;
  monitor?: (monitor: TranslatorMonitor) => void;
}

export interface TranslatorMonitor {
  addEventListener(
    type: 'downloadprogress',
    listener: (event: TranslatorDownloadProgressEvent) => void
  ): void;
}

export interface TranslatorDownloadProgressEvent {
  loaded: number;
}

export interface TranslatorInstance {
  translate(text: string): Promise<string>;
  translateStreaming(text: string): AsyncIterable<string>;
  destroy(): void;
}

export interface LanguageDetectorCreateOptions {
  monitor?: (monitor: TranslatorMonitor) => void;
}

export interface LanguageDetectionResult {
  detectedLanguage: string;
  confidence: number;
}

export interface LanguageDetectorInstance {
  detect(text: string): Promise<LanguageDetectionResult[]>;
  destroy(): void;
}

// グローバルAPIの型拡張
declare global {
  interface Window {
    Translator?: {
      availability(
        options: TranslatorAvailabilityOptions
      ): Promise<'available' | 'downloadable' | 'unavailable'>;
      create(options: TranslatorCreateOptions): Promise<TranslatorInstance>;
    };
    LanguageDetector?: {
      availability(): Promise<'available' | 'downloadable' | 'unavailable'>;
      create(options?: LanguageDetectorCreateOptions): Promise<LanguageDetectorInstance>;
    };
  }
}

// Storage 型定義
export interface LanguageSettings {
  sourceLanguage: string;  // 'en', 'zh' など
  targetLanguage: string;  // 'ja', 'en' など
}

export interface StorageData {
  excludedUrls: string[];
  excludedOrigins: string[];
  autoTranslateOrigins?: string[];
  languageSettings?: LanguageSettings;
}

// 翻訳状態
export type TranslationState = 'idle' | 'translating' | 'translated';
