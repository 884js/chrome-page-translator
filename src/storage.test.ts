import { describe, it, expect, beforeEach, vi } from 'vitest';
import { ExclusionStorage, AutoTranslateStorage } from './storage';

// chrome.storage.local のモック
const mockStorage: { [key: string]: unknown } = {};

vi.stubGlobal('chrome', {
  storage: {
    local: {
      get: vi.fn((keys: string[]) => {
        const result: { [key: string]: unknown } = {};
        for (const key of keys) {
          if (key in mockStorage) {
            result[key] = mockStorage[key];
          }
        }
        return Promise.resolve(result);
      }),
      set: vi.fn((items: { [key: string]: unknown }) => {
        Object.assign(mockStorage, items);
        return Promise.resolve();
      }),
    },
  },
});

describe('ExclusionStorage', () => {
  let storage: ExclusionStorage;

  beforeEach(() => {
    // モックストレージをクリア
    Object.keys(mockStorage).forEach(key => delete mockStorage[key]);
    storage = new ExclusionStorage();
  });

  describe('excludeUrl', () => {
    it('URLを除外リストに追加できる', async () => {
      await storage.excludeUrl('https://example.com/page');

      const isExcluded = await storage.isExcluded('https://example.com/page');
      expect(isExcluded).toBe(true);
    });

    it('複数のURLを追加できる', async () => {
      await storage.excludeUrl('https://example.com/page1');
      await storage.excludeUrl('https://example.com/page2');

      expect(await storage.isExcluded('https://example.com/page1')).toBe(true);
      expect(await storage.isExcluded('https://example.com/page2')).toBe(true);
    });

    it('同じURLを重複して追加しない', async () => {
      await storage.excludeUrl('https://example.com/page');
      await storage.excludeUrl('https://example.com/page');

      const urls = await storage.getExcludedUrls();
      expect(urls.length).toBe(1);
    });
  });

  describe('excludeOrigin', () => {
    it('オリジンを除外リストに追加できる', async () => {
      await storage.excludeOrigin('https://example.com');

      const isExcluded = await storage.isExcluded('https://example.com/any-page');
      expect(isExcluded).toBe(true);
    });

    it('オリジンが一致すればパスが異なっても除外される', async () => {
      await storage.excludeOrigin('https://example.com');

      expect(await storage.isExcluded('https://example.com/')).toBe(true);
      expect(await storage.isExcluded('https://example.com/page')).toBe(true);
      expect(await storage.isExcluded('https://example.com/deep/nested/path')).toBe(true);
    });

    it('異なるオリジンは除外されない', async () => {
      await storage.excludeOrigin('https://example.com');

      expect(await storage.isExcluded('https://other.com/page')).toBe(false);
    });

    it('同じオリジンを重複して追加しない', async () => {
      await storage.excludeOrigin('https://example.com');
      await storage.excludeOrigin('https://example.com');

      const origins = await storage.getExcludedOrigins();
      expect(origins.length).toBe(1);
    });
  });

  describe('isExcluded', () => {
    it('URLとオリジン両方をチェックする', async () => {
      await storage.excludeUrl('https://example.com/specific-page');
      await storage.excludeOrigin('https://blocked.com');

      // URL完全一致
      expect(await storage.isExcluded('https://example.com/specific-page')).toBe(true);
      // URLは一致しないがオリジンが一致
      expect(await storage.isExcluded('https://blocked.com/any')).toBe(true);
      // どちらも一致しない
      expect(await storage.isExcluded('https://example.com/other-page')).toBe(false);
    });

    it('空のストレージでは除外されない', async () => {
      expect(await storage.isExcluded('https://example.com/page')).toBe(false);
    });
  });

  describe('removeExcludedUrl', () => {
    it('URLを除外リストから削除できる', async () => {
      await storage.excludeUrl('https://example.com/page');
      await storage.removeExcludedUrl('https://example.com/page');

      expect(await storage.isExcluded('https://example.com/page')).toBe(false);
    });

    it('存在しないURLを削除しても問題ない', async () => {
      await storage.removeExcludedUrl('https://nonexistent.com/page');
      // エラーが発生しなければOK
      expect(true).toBe(true);
    });
  });

  describe('removeExcludedOrigin', () => {
    it('オリジンを除外リストから削除できる', async () => {
      await storage.excludeOrigin('https://example.com');
      await storage.removeExcludedOrigin('https://example.com');

      expect(await storage.isExcluded('https://example.com/page')).toBe(false);
    });
  });

  describe('getExcludedUrls / getExcludedOrigins', () => {
    it('除外されたURL一覧を取得できる', async () => {
      await storage.excludeUrl('https://a.com/1');
      await storage.excludeUrl('https://b.com/2');

      const urls = await storage.getExcludedUrls();
      expect(urls).toContain('https://a.com/1');
      expect(urls).toContain('https://b.com/2');
    });

    it('除外されたオリジン一覧を取得できる', async () => {
      await storage.excludeOrigin('https://a.com');
      await storage.excludeOrigin('https://b.com');

      const origins = await storage.getExcludedOrigins();
      expect(origins).toContain('https://a.com');
      expect(origins).toContain('https://b.com');
    });

    it('空の場合は空配列を返す', async () => {
      expect(await storage.getExcludedUrls()).toEqual([]);
      expect(await storage.getExcludedOrigins()).toEqual([]);
    });
  });
});

describe('AutoTranslateStorage', () => {
  let storage: AutoTranslateStorage;

  beforeEach(() => {
    // モックストレージをクリア
    Object.keys(mockStorage).forEach(key => delete mockStorage[key]);
    storage = new AutoTranslateStorage();
  });

  describe('addOrigin', () => {
    it('オリジンを自動翻訳リストに追加できる', async () => {
      await storage.addOrigin('https://example.com');

      const origins = await storage.getOrigins();
      expect(origins).toContain('https://example.com');
    });

    it('同じオリジンを重複して追加しない', async () => {
      await storage.addOrigin('https://example.com');
      await storage.addOrigin('https://example.com');

      const origins = await storage.getOrigins();
      expect(origins.length).toBe(1);
    });
  });

  describe('isAutoTranslate', () => {
    it('登録されたオリジンのURLに対してtrueを返す', async () => {
      await storage.addOrigin('https://example.com');

      expect(await storage.isAutoTranslate('https://example.com/page')).toBe(true);
      expect(await storage.isAutoTranslate('https://example.com/deep/path')).toBe(true);
    });

    it('登録されていないオリジンのURLに対してfalseを返す', async () => {
      await storage.addOrigin('https://example.com');

      expect(await storage.isAutoTranslate('https://other.com/page')).toBe(false);
    });

    it('SPA遷移時の新しいパスでもオリジンが同じならtrueを返す', async () => {
      await storage.addOrigin('https://example.com');

      // 初回訪問
      expect(await storage.isAutoTranslate('https://example.com/')).toBe(true);
      // SPA遷移後の新しいページ
      expect(await storage.isAutoTranslate('https://example.com/new-page')).toBe(true);
      expect(await storage.isAutoTranslate('https://example.com/another/page')).toBe(true);
    });

    it('空のストレージではfalseを返す', async () => {
      expect(await storage.isAutoTranslate('https://example.com/page')).toBe(false);
    });
  });

  describe('removeOrigin', () => {
    it('オリジンを自動翻訳リストから削除できる', async () => {
      await storage.addOrigin('https://example.com');
      await storage.removeOrigin('https://example.com');

      expect(await storage.isAutoTranslate('https://example.com/page')).toBe(false);
    });
  });
});
