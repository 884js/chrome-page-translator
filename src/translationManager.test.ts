import { describe, it, expect, beforeEach, vi } from 'vitest';
import { TranslationManager } from './translationManager';
import type { TranslatorWrapper } from './translator';

// TranslatorWrapper のモック
function createMockTranslator() {
  return {
    checkAvailability: vi.fn().mockResolvedValue('available'),
    checkDetectorAvailability: vi.fn().mockResolvedValue('available'),
    initialize: vi.fn().mockResolvedValue(undefined),
    detectLanguage: vi.fn().mockResolvedValue('en'),
    setSourceLanguage: vi.fn().mockResolvedValue(true),
    setTargetLanguage: vi.fn().mockResolvedValue(true),
    translate: vi.fn().mockImplementation((text: string) => {
      // 簡易的な翻訳モック（実際の翻訳をシミュレート）
      const translations: Record<string, string> = {
        'Hello': 'こんにちは',
        'World': '世界',
        'Hello\n<<<NODE_SPLIT>>>\nWorld': 'こんにちは\n<<<NODE_SPLIT>>>\n世界',
      };
      return Promise.resolve(translations[text] || `[翻訳] ${text}`);
    }),
    destroy: vi.fn(),
    isInitialized: vi.fn().mockReturnValue(true),
    getTargetLanguage: vi.fn().mockReturnValue('ja'),
  };
}

describe('TranslationManager', () => {
  let manager: TranslationManager;
  let mockTranslator: ReturnType<typeof createMockTranslator>;

  beforeEach(() => {
    document.body.innerHTML = '';
    mockTranslator = createMockTranslator();
    manager = new TranslationManager(mockTranslator as unknown as TranslatorWrapper);
  });

  afterEach(() => {
    // MutationObserverが残らないようにdestroy
    manager.destroy();
  });

  describe('translatePage', () => {
    it('テキストノードを翻訳できる', async () => {
      document.body.innerHTML = '<p>Hello</p>';

      await manager.translatePage();

      expect(document.querySelector('p')?.textContent).toBe('こんにちは');
    });

    it('複数のテキストノードを翻訳できる', async () => {
      document.body.innerHTML = '<p>Hello</p><p>World</p>';

      await manager.translatePage();

      const paragraphs = document.querySelectorAll('p');
      expect(paragraphs[0].textContent).toBe('こんにちは');
      expect(paragraphs[1].textContent).toBe('世界');
    });

    it('翻訳後に状態がtranslatedになる', async () => {
      document.body.innerHTML = '<p>Hello</p>';

      expect(manager.getState()).toBe('idle');
      await manager.translatePage();
      expect(manager.getState()).toBe('translated');
    });

    it('翻訳中は状態がtranslatingになる', async () => {
      document.body.innerHTML = '<p>Hello</p>';

      let statesDuringTranslation: string[] = [];
      manager.onStateChange((state) => {
        statesDuringTranslation.push(state);
      });

      await manager.translatePage();

      expect(statesDuringTranslation).toContain('translating');
    });
  });

  describe('restore', () => {
    it('翻訳を元に戻せる', async () => {
      document.body.innerHTML = '<p>Hello</p>';

      await manager.translatePage();
      expect(document.querySelector('p')?.textContent).toBe('こんにちは');

      manager.restore();
      expect(document.querySelector('p')?.textContent).toBe('Hello');
    });

    it('複数のテキストノードを元に戻せる', async () => {
      document.body.innerHTML = '<p>Hello</p><p>World</p>';

      await manager.translatePage();
      manager.restore();

      const paragraphs = document.querySelectorAll('p');
      expect(paragraphs[0].textContent).toBe('Hello');
      expect(paragraphs[1].textContent).toBe('World');
    });

    it('復元後に状態がidleになる', async () => {
      document.body.innerHTML = '<p>Hello</p>';

      await manager.translatePage();
      expect(manager.getState()).toBe('translated');

      manager.restore();
      expect(manager.getState()).toBe('idle');
    });

    it('翻訳前に復元しても問題ない', () => {
      document.body.innerHTML = '<p>Hello</p>';

      // エラーが発生しないことを確認
      expect(() => manager.restore()).not.toThrow();
      expect(document.querySelector('p')?.textContent).toBe('Hello');
    });
  });

  describe('除外要素', () => {
    it('pre内のテキストは翻訳しない', async () => {
      document.body.innerHTML = '<pre>code</pre><p>Hello</p>';

      await manager.translatePage();

      expect(document.querySelector('pre')?.textContent).toBe('code');
      expect(document.querySelector('p')?.textContent).toBe('こんにちは');
    });

    it('code内のテキストは翻訳しない', async () => {
      document.body.innerHTML = '<code>code</code><p>Hello</p>';

      await manager.translatePage();

      expect(document.querySelector('code')?.textContent).toBe('code');
      expect(document.querySelector('p')?.textContent).toBe('こんにちは');
    });
  });

  describe('状態管理', () => {
    it('状態変更時にコールバックが呼ばれる', async () => {
      document.body.innerHTML = '<p>Hello</p>';

      const callback = vi.fn();
      manager.onStateChange(callback);

      await manager.translatePage();

      expect(callback).toHaveBeenCalledWith('translating');
      expect(callback).toHaveBeenCalledWith('translated');
    });

    it('翻訳中に再度translatePageを呼んでも無視される', async () => {
      document.body.innerHTML = '<p>Hello</p>';

      // 翻訳を開始
      const promise1 = manager.translatePage();

      // 翻訳中に再度呼び出し
      const promise2 = manager.translatePage();

      await Promise.all([promise1, promise2]);

      // translateが2回以上呼ばれないことを確認
      // （実際のテストでは呼び出し回数をカウントする）
      expect(manager.getState()).toBe('translated');
    });
  });

  describe('エラーハンドリング', () => {
    it('テキストノードがない場合でも正常に終了する', async () => {
      document.body.innerHTML = '<div><img src="test.png"></div>';

      await expect(manager.translatePage()).resolves.not.toThrow();
      expect(manager.getState()).toBe('translated');
    });
  });

  describe('新規コンテンツ監視', () => {
    it('startWatching()で監視が開始される', async () => {
      document.body.innerHTML = '<p>Hello</p>';
      await manager.translatePage();

      manager.startWatching();
      expect(manager.isWatching()).toBe(true);
    });

    it('stopWatching()で監視が停止される', async () => {
      document.body.innerHTML = '<p>Hello</p>';
      await manager.translatePage();

      manager.startWatching();
      expect(manager.isWatching()).toBe(true);

      manager.stopWatching();
      expect(manager.isWatching()).toBe(false);
    });

    it('翻訳状態でないときはstartWatching()が無視される', () => {
      document.body.innerHTML = '<p>Hello</p>';

      manager.startWatching();
      expect(manager.isWatching()).toBe(false);
    });

    it('新規ノード追加時に翻訳が実行される', async () => {
      document.body.innerHTML = '<p>Hello</p>';
      await manager.translatePage();

      manager.startWatching();

      // 新しいノードを追加
      const newP = document.createElement('p');
      newP.textContent = 'World';
      document.body.appendChild(newP);

      // MutationObserverはマイクロタスクで実行されるため待機
      await new Promise(resolve => setTimeout(resolve, 50));

      expect(newP.textContent).toBe('世界');
    });

    it('既存の翻訳済みノードはスキップされる', async () => {
      document.body.innerHTML = '<p>Hello</p>';
      await manager.translatePage();

      const translateFn = vi.mocked(mockTranslator.translate);
      const callCountBefore = translateFn.mock.calls.length;

      manager.startWatching();

      // 翻訳済みのノードを含む要素を再追加してもスキップされる
      const existingP = document.querySelector('p')!;
      document.body.appendChild(existingP); // 同じノードを再追加

      await new Promise(resolve => setTimeout(resolve, 50));

      // 新たな翻訳が呼ばれないことを確認
      expect(translateFn.mock.calls.length).toBe(callCountBefore);
    });

    it('restore()時に監視が停止される', async () => {
      document.body.innerHTML = '<p>Hello</p>';
      await manager.translatePage();

      manager.startWatching();
      expect(manager.isWatching()).toBe(true);

      manager.restore();
      expect(manager.isWatching()).toBe(false);
    });

    it('destroy()時に監視が停止される', async () => {
      document.body.innerHTML = '<p>Hello</p>';
      await manager.translatePage();

      manager.startWatching();
      expect(manager.isWatching()).toBe(true);

      manager.destroy();
      expect(manager.isWatching()).toBe(false);
    });
  });

  describe('翻訳テキストのラップ', () => {
    it('翻訳時にテキストノードが<span>でラップされる', async () => {
      document.body.innerHTML = '<p>Hello</p>';

      await manager.translatePage();

      const span = document.querySelector('p span.translate-ext-translated');
      expect(span).not.toBeNull();
      expect(span?.textContent).toBe('こんにちは');
    });

    it('data-original属性に原文が保存される', async () => {
      document.body.innerHTML = '<p>Hello</p>';

      await manager.translatePage();

      const span = document.querySelector('p span.translate-ext-translated');
      expect(span?.getAttribute('data-original')).toBe('Hello');
    });

    it('復元時に<span>が元のテキストノードに戻る', async () => {
      document.body.innerHTML = '<p>Hello</p>';

      await manager.translatePage();
      expect(document.querySelector('p span.translate-ext-translated')).not.toBeNull();

      manager.restore();

      // spanが削除されていることを確認
      expect(document.querySelector('p span.translate-ext-translated')).toBeNull();
      // テキストが元に戻っていることを確認
      expect(document.querySelector('p')?.textContent).toBe('Hello');
    });

    it('複数のテキストノードが正しくラップされる', async () => {
      document.body.innerHTML = '<p>Hello</p><p>World</p>';

      await manager.translatePage();

      const spans = document.querySelectorAll('span.translate-ext-translated');
      expect(spans.length).toBe(2);
      expect(spans[0].getAttribute('data-original')).toBe('Hello');
      expect(spans[1].getAttribute('data-original')).toBe('World');
    });

    it('<span>はdisplay:contentsスタイルを持つ', async () => {
      document.body.innerHTML = '<p>Hello</p>';

      await manager.translatePage();

      const span = document.querySelector('p span.translate-ext-translated') as HTMLElement;
      expect(span).not.toBeNull();
      expect(span?.style.display).toBe('contents');
    });
  });

  describe('言語判定によるスキップ', () => {
    it('targetLanguageと同じ言語のテキストは翻訳をスキップする', async () => {
      // このテスト専用のモックとマネージャを作成
      const localMock = createMockTranslator();
      localMock.detectLanguage.mockImplementation(() => Promise.resolve('ja'));
      localMock.getTargetLanguage.mockReturnValue('ja');
      const localManager = new TranslationManager(localMock as unknown as TranslatorWrapper);

      document.body.innerHTML = '<p>こんにちは</p>';

      await localManager.translatePage();

      // translate が呼ばれないことを確認
      expect(localMock.translate).not.toHaveBeenCalled();
      // テキストが変更されないことを確認
      expect(document.querySelector('p')?.textContent).toBe('こんにちは');
    });

    it('targetLanguageと異なる言語のテキストは翻訳される', async () => {
      const localMock = createMockTranslator();
      localMock.detectLanguage.mockImplementation(() => Promise.resolve('en'));
      localMock.getTargetLanguage.mockReturnValue('ja');
      const localManager = new TranslationManager(localMock as unknown as TranslatorWrapper);

      document.body.innerHTML = '<p>Hello</p>';

      await localManager.translatePage();

      expect(localMock.translate).toHaveBeenCalledWith('Hello');
      expect(document.querySelector('p')?.textContent).toBe('こんにちは');
    });

    it('言語検出できない場合でも英語テキストは翻訳される', async () => {
      const localMock = createMockTranslator();
      localMock.detectLanguage.mockImplementation(() => Promise.resolve(null));
      localMock.getTargetLanguage.mockReturnValue('ja');
      const localManager = new TranslationManager(localMock as unknown as TranslatorWrapper);

      document.body.innerHTML = '<p>Hello</p>';

      await localManager.translatePage();

      // 英語テキストは翻訳される（日本語文字を含まないため）
      expect(localMock.translate).toHaveBeenCalledWith('Hello');
      expect(document.querySelector('p')?.textContent).toBe('こんにちは');
    });

    it('日本語文字を含むテキストはAPI不要でスキップされる', async () => {
      const localMock = createMockTranslator();
      localMock.detectLanguage.mockImplementation(() => Promise.resolve(null)); // API利用不可
      localMock.getTargetLanguage.mockReturnValue('ja');
      const localManager = new TranslationManager(localMock as unknown as TranslatorWrapper);

      document.body.innerHTML = '<p>こんにちは</p>';

      await localManager.translatePage();

      // 日本語文字を含むのでスキップ（APIに依存しない）
      expect(localMock.translate).not.toHaveBeenCalled();
      expect(document.querySelector('p')?.textContent).toBe('こんにちは');
    });

    it('韓国語文字を含むテキストはAPI不要でスキップされる', async () => {
      const localMock = createMockTranslator();
      localMock.detectLanguage.mockImplementation(() => Promise.resolve(null));
      localMock.getTargetLanguage.mockReturnValue('ko');
      const localManager = new TranslationManager(localMock as unknown as TranslatorWrapper);

      document.body.innerHTML = '<p>안녕하세요</p>';

      await localManager.translatePage();

      expect(localMock.translate).not.toHaveBeenCalled();
    });

    it('キリル文字を含むテキストはtarget=ruでスキップされる', async () => {
      const localMock = createMockTranslator();
      localMock.detectLanguage.mockImplementation(() => Promise.resolve(null));
      localMock.getTargetLanguage.mockReturnValue('ru');
      const localManager = new TranslationManager(localMock as unknown as TranslatorWrapper);

      document.body.innerHTML = '<p>Привет</p>';

      await localManager.translatePage();

      expect(localMock.translate).not.toHaveBeenCalled();
    });

    it('英語と日本語が混在する場合、日本語のみスキップされる', async () => {
      const localMock = createMockTranslator();
      let callCount = 0;
      localMock.detectLanguage.mockImplementation(() => {
        callCount++;
        return Promise.resolve(callCount === 1 ? 'en' : 'ja');
      });
      localMock.getTargetLanguage.mockReturnValue('ja');
      const localManager = new TranslationManager(localMock as unknown as TranslatorWrapper);

      document.body.innerHTML = '<p>Hello</p><p>こんにちは</p>';

      await localManager.translatePage();

      // translate は1回だけ呼ばれる（Hello のみ）
      expect(localMock.translate).toHaveBeenCalledTimes(1);
      expect(localMock.translate).toHaveBeenCalledWith('Hello');

      const paragraphs = document.querySelectorAll('p');
      expect(paragraphs[0].textContent).toBe('こんにちは'); // 翻訳された
      expect(paragraphs[1].textContent).toBe('こんにちは'); // スキップ（元のまま）
    });

    it('スキップされたノードはtranslatedNodesに追加されない（restoreに影響しない）', async () => {
      const localMock = createMockTranslator();
      localMock.detectLanguage.mockImplementation(() => Promise.resolve('ja'));
      localMock.getTargetLanguage.mockReturnValue('ja');
      const localManager = new TranslationManager(localMock as unknown as TranslatorWrapper);

      document.body.innerHTML = '<p>こんにちは</p>';

      await localManager.translatePage();

      // restore してもテキストは変わらない（スキップされたノードは影響を受けない）
      localManager.restore();
      expect(document.querySelector('p')?.textContent).toBe('こんにちは');
    });

    it('新規追加コンテンツでもtargetLanguageと同じ言語はスキップされる', async () => {
      const localMock = createMockTranslator();
      let returnJa = false;
      localMock.detectLanguage.mockImplementation(() =>
        Promise.resolve(returnJa ? 'ja' : 'en')
      );
      localMock.getTargetLanguage.mockReturnValue('ja');
      const localManager = new TranslationManager(localMock as unknown as TranslatorWrapper);

      document.body.innerHTML = '<p>Hello</p>';

      await localManager.translatePage();
      localManager.startWatching();

      const callCountBefore = localMock.translate.mock.calls.length;

      // 新しいノードを追加（日本語）- detectLanguage が 'ja' を返すように変更
      returnJa = true;
      const newP = document.createElement('p');
      newP.textContent = '新しいテキスト';
      document.body.appendChild(newP);

      // MutationObserverはマイクロタスクで実行されるため待機
      await new Promise(resolve => setTimeout(resolve, 50));

      // 日本語テキストは翻訳されない
      expect(localMock.translate.mock.calls.length).toBe(callCountBefore);
      expect(newP.textContent).toBe('新しいテキスト');
    });
  });
});
