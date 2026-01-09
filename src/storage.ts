import type { StorageData, LanguageSettings } from './types';

const STORAGE_KEYS = {
  EXCLUDED_URLS: 'excludedUrls',
  EXCLUDED_ORIGINS: 'excludedOrigins',
  AUTO_TRANSLATE_ORIGINS: 'autoTranslateOrigins',
  LANGUAGE_SETTINGS: 'languageSettings',
} as const;

const DEFAULT_LANGUAGE_SETTINGS: LanguageSettings = {
  sourceLanguage: 'en',
  targetLanguage: 'ja',
};

/**
 * 除外設定を管理するストレージクラス
 */
export class ExclusionStorage {
  /**
   * URLを除外リストに追加
   */
  async excludeUrl(url: string): Promise<void> {
    const urls = await this.getExcludedUrls();
    if (!urls.includes(url)) {
      urls.push(url);
      await chrome.storage.local.set({ [STORAGE_KEYS.EXCLUDED_URLS]: urls });
    }
  }

  /**
   * オリジンを除外リストに追加
   */
  async excludeOrigin(origin: string): Promise<void> {
    const origins = await this.getExcludedOrigins();
    if (!origins.includes(origin)) {
      origins.push(origin);
      await chrome.storage.local.set({ [STORAGE_KEYS.EXCLUDED_ORIGINS]: origins });
    }
  }

  /**
   * URLまたはオリジンが除外リストに含まれているかチェック
   */
  async isExcluded(url: string): Promise<boolean> {
    const [urls, origins] = await Promise.all([
      this.getExcludedUrls(),
      this.getExcludedOrigins(),
    ]);

    // URL完全一致チェック
    if (urls.includes(url)) {
      return true;
    }

    // オリジン一致チェック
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
  async getExcludedUrls(): Promise<string[]> {
    const result = await chrome.storage.local.get([STORAGE_KEYS.EXCLUDED_URLS]);
    return (result[STORAGE_KEYS.EXCLUDED_URLS] as string[]) || [];
  }

  /**
   * 除外されたオリジン一覧を取得
   */
  async getExcludedOrigins(): Promise<string[]> {
    const result = await chrome.storage.local.get([STORAGE_KEYS.EXCLUDED_ORIGINS]);
    return (result[STORAGE_KEYS.EXCLUDED_ORIGINS] as string[]) || [];
  }

  /**
   * URLを除外リストから削除
   */
  async removeExcludedUrl(url: string): Promise<void> {
    const urls = await this.getExcludedUrls();
    const filtered = urls.filter(u => u !== url);
    await chrome.storage.local.set({ [STORAGE_KEYS.EXCLUDED_URLS]: filtered });
  }

  /**
   * オリジンを除外リストから削除
   */
  async removeExcludedOrigin(origin: string): Promise<void> {
    const origins = await this.getExcludedOrigins();
    const filtered = origins.filter(o => o !== origin);
    await chrome.storage.local.set({ [STORAGE_KEYS.EXCLUDED_ORIGINS]: filtered });
  }
}

// シングルトンインスタンスをエクスポート
export const exclusionStorage = new ExclusionStorage();

/**
 * 言語設定を管理するストレージクラス
 */
export class LanguageSettingsStorage {
  /**
   * 言語設定を取得
   */
  async get(): Promise<LanguageSettings> {
    const result = await chrome.storage.local.get([STORAGE_KEYS.LANGUAGE_SETTINGS]);
    return (result[STORAGE_KEYS.LANGUAGE_SETTINGS] as LanguageSettings) || DEFAULT_LANGUAGE_SETTINGS;
  }

  /**
   * 言語設定を保存
   */
  async save(settings: LanguageSettings): Promise<void> {
    await chrome.storage.local.set({ [STORAGE_KEYS.LANGUAGE_SETTINGS]: settings });
  }
}

// シングルトンインスタンスをエクスポート
export const languageSettingsStorage = new LanguageSettingsStorage();

/**
 * 自動翻訳サイトを管理するストレージクラス
 */
export class AutoTranslateStorage {
  /**
   * オリジンを自動翻訳リストに追加
   */
  async addOrigin(origin: string): Promise<void> {
    const origins = await this.getOrigins();
    if (!origins.includes(origin)) {
      origins.push(origin);
      await chrome.storage.local.set({ [STORAGE_KEYS.AUTO_TRANSLATE_ORIGINS]: origins });
    }
  }

  /**
   * オリジンを自動翻訳リストから削除
   */
  async removeOrigin(origin: string): Promise<void> {
    const origins = await this.getOrigins();
    const filtered = origins.filter(o => o !== origin);
    await chrome.storage.local.set({ [STORAGE_KEYS.AUTO_TRANSLATE_ORIGINS]: filtered });
  }

  /**
   * 自動翻訳オリジン一覧を取得
   */
  async getOrigins(): Promise<string[]> {
    const result = await chrome.storage.local.get([STORAGE_KEYS.AUTO_TRANSLATE_ORIGINS]);
    return (result[STORAGE_KEYS.AUTO_TRANSLATE_ORIGINS] as string[]) || [];
  }

  /**
   * URLのオリジンが自動翻訳リストに含まれているかチェック
   */
  async isAutoTranslate(url: string): Promise<boolean> {
    const origins = await this.getOrigins();
    try {
      const urlOrigin = new URL(url).origin;
      return origins.includes(urlOrigin);
    } catch {
      return false;
    }
  }
}

// シングルトンインスタンスをエクスポート
export const autoTranslateStorage = new AutoTranslateStorage();
