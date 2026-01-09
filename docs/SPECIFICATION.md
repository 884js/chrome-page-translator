# ページ翻訳 Chrome 拡張機能 仕様書

## 概要

Chrome 内蔵の Translator API を使用して、Web ページを英語から日本語に翻訳する Chrome 拡張機能。

## 機能一覧

### 1. ワンクリック翻訳
- ページ右下のフローティングボタン（FAB）をクリックでページ全体を翻訳
- 翻訳中はスピナーと進捗表示

### 2. 翻訳の復元
- 翻訳後、「元に戻す」ボタンで原文に復元可能

### 3. 翻訳対象の自動除外
以下の要素は翻訳対象から自動的に除外される：

#### コード関連要素
- `<pre>`, `<code>`, `<kbd>`, `<samp>`, `<var>`
- `<script>`, `<style>`, `<noscript>`

#### フォーム要素
- `<input>`, `<textarea>`
- `[contenteditable="true"]`

#### グラフィック要素
- `<svg>`, `<canvas>`

#### 属性による除外
- `[translate="no"]`
- `[aria-hidden="true"]`

#### GitHub 固有の要素
- `.blob-code`, `.blob-num`, `.diff-table`
- `.highlight`, `.file-info`, `.file-header`
- `[data-code-text]`, `.react-code-text`, `.react-file-line`

#### コードエディタ
- `.monaco-editor`, `.view-lines`
- `.hljs`, `.prism-code`, `.CodeMirror`

#### リンク内テキスト
- `<a>` タグ内のテキスト（ユーザー名、ファイル名など）

#### コードっぽいテキスト（ヒューリスティック判定）
- 記号密度が高いテキスト（`{}[]()<>=;:` など）
- camelCase / snake_case パターン
- プログラミングキーワード（`const`, `function`, `import` など）
- ファイルパス / 拡張子

### 4. ページ・サイト除外機能
- FAB を右クリックでメニュー表示
- 「このページを除外」：現在の URL を除外リストに追加
- 「このサイトを除外」：現在のオリジン（ドメイン）を除外リストに追加
- 除外設定はオプションページで管理可能

### 5. SPA 対応
- URL 変更を MutationObserver で検出
- ページ遷移時に翻訳状態をリセット
- 翻訳済みページに戻ると自動で再翻訳（DOM 安定後）

---

## 技術仕様

### 使用 API

#### Chrome Translator API
```typescript
Translator.availability({ sourceLanguage: 'en', targetLanguage: 'ja' })
// → 'available' | 'downloadable' | 'unavailable'

Translator.create({ sourceLanguage: 'en', targetLanguage: 'ja', monitor })
// → Translator インスタンス

translator.translate(text)
// → 翻訳結果
```

### アーキテクチャ

```
┌─────────────────────────────────────────────────────────┐
│                    contentScript.ts                      │
│  ┌─────────────┐  ┌──────────────────┐  ┌────────────┐  │
│  │ TranslateUI │  │TranslationManager│  │  storage   │  │
│  │   (ui.ts)   │  │                  │  │            │  │
│  └──────┬──────┘  └────────┬─────────┘  └─────┬──────┘  │
│         │                  │                  │         │
│         │         ┌────────┴────────┐         │         │
│         │         │                 │         │         │
│  ┌──────▼─────────▼───┐  ┌──────────▼─────────▼──────┐  │
│  │  translator.ts     │  │     domWalker.ts          │  │
│  │ (Translator API)   │  │  (TextNode収集・除外)     │  │
│  └────────────────────┘  └───────────┬───────────────┘  │
│                                      │                  │
│                          ┌───────────▼───────────┐      │
│                          │  isProbablyCode.ts    │      │
│                          │  (コード判定)         │      │
│                          └───────────────────────┘      │
└─────────────────────────────────────────────────────────┘
```

### ファイル構成

| ファイル | 役割 |
|----------|------|
| `contentScript.ts` | メインエントリーポイント、各モジュールの統合 |
| `ui.ts` | Shadow DOM ベースの UI（FAB、メニュー、トースト） |
| `translator.ts` | Chrome Translator API のラッパー |
| `translationManager.ts` | 翻訳の実行・復元・状態管理 |
| `domWalker.ts` | 翻訳対象テキストノードの収集・フィルタリング |
| `isProbablyCode.ts` | コードっぽいテキストのヒューリスティック判定 |
| `storage.ts` | 除外設定の永続化（chrome.storage.local） |
| `types.ts` | 型定義 |
| `options/options.ts` | オプションページのロジック |

---

## 状態遷移

```
        ┌─────────────────────────────────────┐
        │                                     │
        ▼                                     │
    ┌───────┐    翻訳クリック    ┌────────────┴──┐
    │ idle  │ ───────────────▶ │  translating  │
    │       │                  │               │
    └───┬───┘                  └───────┬───────┘
        ▲                              │
        │                              │ 翻訳完了
        │   復元クリック               ▼
        │                      ┌───────────────┐
        └───────────────────── │  translated   │
              または           │               │
           ページ遷移          └───────────────┘
```

### 状態の説明

| 状態 | FAB 表示 | 説明 |
|------|----------|------|
| `idle` | 「翻訳」 | 初期状態、翻訳待機中 |
| `translating` | スピナー + 「翻訳中...」 | 翻訳処理中 |
| `translated` | 「元に戻す」 | 翻訳完了、復元可能 |

---

## データ構造

### 除外設定（chrome.storage.local）

```typescript
interface StorageData {
  excludedUrls: string[];    // 除外されたURL一覧
  excludedOrigins: string[]; // 除外されたオリジン一覧
}
```

### 翻訳状態

```typescript
type TranslationState = 'idle' | 'translating' | 'translated';
```

---

## 制約事項

1. **Chrome 専用**: Chrome 141 以降が必要
2. **デスクトップ限定**: モバイル Chrome 非対応
3. **翻訳方向**: 英語 → 日本語のみ
4. **API 有効化**: chrome://flags での設定が必要な場合あり
   - `#language-detection-api`
   - `#optimization-guide-on-device-model`
5. **SPA 制限**: React/Vue などの SPA で再レンダリング時に翻訳が失われる可能性あり

---

## パフォーマンス考慮

### バッチ処理
- テキストノードを 50 件ずつバッチ処理
- バッチ間で `requestIdleCallback` で UI をブロックしない

### SPA 対応
- DOM 変更を MutationObserver で監視
- DOM が 300ms 安定してから翻訳を実行（非同期読み込み対応）

### メモリ管理
- 原文を WeakMap で保持（GC 対応）
- 翻訳済みノードを Set で管理

---

## セキュリティ

- Shadow DOM で UI を隔離（ページスタイルとの衝突防止）
- `chrome.storage.local` でデータを安全に永続化
- 外部通信なし（オンデバイス翻訳）

---

## テスト

### 自動テスト（vitest）
- `isProbablyCode.test.ts`: 39 テスト
- `storage.test.ts`: 15 テスト
- `domWalker.test.ts`: 24 テスト
- `translationManager.test.ts`: 13 テスト

**合計: 91 テスト**

### 手動テスト項目
1. FAB 表示確認
2. 翻訳実行・復元
3. コード除外確認
4. リンク内テキスト除外確認
5. ページ・サイト除外機能
6. SPA ページ遷移時の動作
7. オプションページでの除外管理
