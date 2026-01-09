import { describe, it, expect, beforeEach, vi } from 'vitest';

// Chrome API のモック
const mockContextMenusCreate = vi.fn();
const mockContextMenusUpdate = vi.fn();
const mockContextMenusOnClickedAddListener = vi.fn();
const mockRuntimeOnInstalledAddListener = vi.fn();
const mockTabsSendMessage = vi.fn();
const mockStorageLocalGet = vi.fn().mockResolvedValue({});
const mockStorageLocalSet = vi.fn().mockResolvedValue(undefined);
const mockStorageOnChangedAddListener = vi.fn();

vi.stubGlobal('chrome', {
  contextMenus: {
    create: mockContextMenusCreate,
    update: mockContextMenusUpdate,
    onClicked: {
      addListener: mockContextMenusOnClickedAddListener,
    },
  },
  runtime: {
    onInstalled: {
      addListener: mockRuntimeOnInstalledAddListener,
    },
  },
  tabs: {
    sendMessage: mockTabsSendMessage,
  },
  storage: {
    local: {
      get: mockStorageLocalGet,
      set: mockStorageLocalSet,
    },
    onChanged: {
      addListener: mockStorageOnChangedAddListener,
    },
  },
});

describe('Background Service Worker', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.resetModules();
  });

  describe('コンテキストメニュー登録', () => {
    it('onInstalledでコンテキストメニューが登録される', async () => {
      // background.tsをインポート（副作用でリスナーが登録される）
      await import('./background');

      // onInstalledリスナーが登録されていることを確認
      expect(mockRuntimeOnInstalledAddListener).toHaveBeenCalled();

      // リスナーを実行
      const onInstalledCallback = mockRuntimeOnInstalledAddListener.mock.calls[0][0];
      onInstalledCallback();

      // コンテキストメニューが作成されていることを確認
      expect(mockContextMenusCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'translate-page',
          title: 'ページを翻訳',
          contexts: ['page'],
        })
      );

      expect(mockContextMenusCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'translate-selection',
          title: '「%s」を翻訳',
          contexts: ['selection'],
        })
      );

      expect(mockContextMenusCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'restore-page',
          title: '翻訳を元に戻す',
          contexts: ['page'],
        })
      );

      expect(mockContextMenusCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'exclude-page',
          title: 'このページを除外',
          contexts: ['page'],
        })
      );

      expect(mockContextMenusCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'exclude-site',
          title: 'このサイトを除外',
          contexts: ['page'],
        })
      );
    });
  });

  describe('メニュークリック処理', () => {
    it('メニュークリック時にContent Scriptへメッセージを送信する', async () => {
      await import('./background');

      // onClickedリスナーを取得
      expect(mockContextMenusOnClickedAddListener).toHaveBeenCalled();
      const onClickedCallback = mockContextMenusOnClickedAddListener.mock.calls[0][0];

      // メニュークリックをシミュレート
      onClickedCallback(
        { menuItemId: 'translate-page', selectionText: undefined },
        { id: 123 }
      );

      expect(mockTabsSendMessage).toHaveBeenCalledWith(123, {
        action: 'translate-page',
        selectionText: undefined,
      });
    });

    it('選択テキスト翻訳時にselectionTextが送信される', async () => {
      await import('./background');

      const onClickedCallback = mockContextMenusOnClickedAddListener.mock.calls[0][0];

      onClickedCallback(
        { menuItemId: 'translate-selection', selectionText: 'Hello World' },
        { id: 456 }
      );

      expect(mockTabsSendMessage).toHaveBeenCalledWith(456, {
        action: 'translate-selection',
        selectionText: 'Hello World',
      });
    });

    it('タブIDがない場合はメッセージを送信しない', async () => {
      await import('./background');

      const onClickedCallback = mockContextMenusOnClickedAddListener.mock.calls[0][0];

      onClickedCallback(
        { menuItemId: 'translate-page' },
        { id: undefined }
      );

      expect(mockTabsSendMessage).not.toHaveBeenCalled();
    });
  });
});
