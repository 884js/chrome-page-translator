# API リファレンス

## モジュール一覧

---

## translator.ts

Chrome Translator API のラッパークラス。

### TranslatorWrapper

```typescript
class TranslatorWrapper {
  checkAvailability(): Promise<'available' | 'downloadable' | 'unavailable'>
  initialize(onProgress?: (progress: DownloadProgress) => void): Promise<void>
  isInitialized(): boolean
  translate(text: string): Promise<string>
  destroy(): void
}
```

#### メソッド

| メソッド | 説明 |
|----------|------|
| `checkAvailability()` | Translator API の利用可能状態を確認 |
| `initialize(onProgress?)` | 翻訳モデルを初期化（必要に応じてダウンロード） |
| `isInitialized()` | 初期化済みかどうかを確認 |
| `translate(text)` | テキストを英語から日本語に翻訳 |
| `destroy()` | リソースを解放 |

#### エクスポート

```typescript
export const translatorWrapper: TranslatorWrapper
```

---

## translationManager.ts

ページ翻訳の実行と復元を管理。

### TranslationManager

```typescript
class TranslationManager {
  constructor(translator?: TranslatorWrapper)
  getState(): TranslationState
  onStateChange(callback: (state: TranslationState) => void): () => void
  translatePage(): Promise<void>
  restore(): void
  destroy(): void
}
```

#### メソッド

| メソッド | 説明 |
|----------|------|
| `getState()` | 現在の翻訳状態を取得 |
| `onStateChange(callback)` | 状態変更時のコールバックを登録（解除関数を返す） |
| `translatePage()` | ページ全体を翻訳 |
| `restore()` | 翻訳を元に戻す |
| `destroy()` | リソースを解放 |

#### エクスポート

```typescript
export const translationManager: TranslationManager
```

---

## domWalker.ts

翻訳対象のテキストノードを収集。

### collectTextNodes

```typescript
function collectTextNodes(root?: Node): Text[]
```

#### パラメータ

| パラメータ | 型 | デフォルト | 説明 |
|------------|------|------------|------|
| `root` | `Node` | `document.body` | 走査開始要素 |

#### 戻り値

翻訳対象のテキストノード配列。

#### 除外条件

- 除外対象要素の子孫
- `<a>` タグ内
- コードっぽいテキスト（`isProbablyCode` で判定）

---

## isProbablyCode.ts

テキストがコードっぽいかどうかをヒューリスティックに判定。

### isProbablyCode

```typescript
function isProbablyCode(text: string): boolean
```

#### 判定基準（スコア制）

| 判定項目 | スコア |
|----------|--------|
| 記号密度 15% 以上 | +20 |
| 記号密度 25% 以上 | +15（追加） |
| 特殊パターン（`::`, `=>`, `->` など） | +15 |
| camelCase 単語 3つ以上 | +20 |
| snake_case 単語 2つ以上 | +15 |
| キーワード 2つ以上 | +15 |
| ファイルパス / 拡張子 | +25 |

**閾値: 30 以上でコードと判定**

---

## storage.ts

除外設定の永続化。

### ExclusionStorage

```typescript
class ExclusionStorage {
  isExcluded(url: string): Promise<boolean>
  excludeUrl(url: string): Promise<void>
  excludeOrigin(origin: string): Promise<void>
  removeUrl(url: string): Promise<void>
  removeOrigin(origin: string): Promise<void>
  getAll(): Promise<{ excludedUrls: string[]; excludedOrigins: string[] }>
  clear(): Promise<void>
}
```

#### メソッド

| メソッド | 説明 |
|----------|------|
| `isExcluded(url)` | URL が除外対象かどうかを確認（URL・オリジン両方をチェック） |
| `excludeUrl(url)` | URL を除外リストに追加 |
| `excludeOrigin(origin)` | オリジンを除外リストに追加 |
| `removeUrl(url)` | URL を除外リストから削除 |
| `removeOrigin(origin)` | オリジンを除外リストから削除 |
| `getAll()` | 全ての除外設定を取得 |
| `clear()` | 全ての除外設定をクリア |

#### エクスポート

```typescript
export const exclusionStorage: ExclusionStorage
```

---

## ui.ts

Shadow DOM ベースの UI コンポーネント。

### TranslateUI

```typescript
class TranslateUI {
  mount(container?: HTMLElement): void
  unmount(): void
  setState(state: TranslationState): void
  setProgress(percent: number): void
  showToast(message: string, duration?: number): void
  onTranslate(callback: () => void): void
  onRestore(callback: () => void): void
  onExcludePage(callback: () => void): void
  onExcludeSite(callback: () => void): void
  hide(): void
  show(): void
}
```

#### メソッド

| メソッド | 説明 |
|----------|------|
| `mount(container?)` | UI を DOM にマウント |
| `unmount()` | UI を DOM から削除 |
| `setState(state)` | 翻訳状態を設定（FAB 表示を更新） |
| `setProgress(percent)` | 進捗を表示（0-1） |
| `showToast(message, duration?)` | トーストメッセージを表示 |
| `onTranslate(callback)` | 翻訳ボタンクリック時のコールバックを設定 |
| `onRestore(callback)` | 復元ボタンクリック時のコールバックを設定 |
| `onExcludePage(callback)` | ページ除外クリック時のコールバックを設定 |
| `onExcludeSite(callback)` | サイト除外クリック時のコールバックを設定 |
| `hide()` | FAB を非表示 |
| `show()` | FAB を表示 |

---

## types.ts

共通の型定義。

```typescript
export type TranslationState = 'idle' | 'translating' | 'translated';
```
