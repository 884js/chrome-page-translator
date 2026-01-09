# ページ翻訳 Chrome 拡張

Chrome 内蔵の Translator API を使用して、Web ページを日本語に翻訳する Chrome 拡張機能です。

## 機能

- **ワンクリック翻訳**: ページ右下のフローティングボタン（FAB）をクリックするだけでページ全体を日本語に翻訳
- **元に戻す**: 翻訳後、再度ボタンをクリックすると原文に復元
- **コード除外**: pre, code, kbd などのコードブロックは自動的に翻訳対象から除外
- **ヒューリスティック除外**: コードっぽいテキスト（記号密度が高い、camelCase など）も除外
- **ページ/サイト除外**: 右クリックメニューから特定のページやサイトを除外設定可能
- **Shadow DOM**: UI はページのスタイルと衝突しないよう隔離

## 必要条件

- Chrome 141 以降（Translator API / LanguageDetector API が必要）
- Chrome flags で以下を有効化する必要がある場合があります：
  - `chrome://flags/#language-detection-api` → Enabled
  - `chrome://flags/#optimization-guide-on-device-model` → Enabled

## インストール手順

### 開発者モードでインストール

1. リポジトリをクローンまたはダウンロード

2. 依存関係をインストール
   ```bash
   cd translate-chrome
   npm install
   ```

3. ビルド
   ```bash
   npm run build
   ```

4. Chrome で `chrome://extensions` を開く

5. 右上の「デベロッパーモード」を有効化

6. 「パッケージ化されていない拡張機能を読み込む」をクリック

7. `dist` フォルダを選択

8. Chrome を再起動（必要に応じて）

## 使い方

1. 任意の Web ページを開く
2. 右下に表示される「翻訳」ボタンをクリック
3. ページが日本語に翻訳される
4. 「元に戻す」をクリックすると原文に戻る

### 除外設定

- 翻訳ボタンを**右クリック**するとメニューが表示される
  - 「このページを除外」: 現在の URL を除外
  - 「このサイトを除外」: 現在のオリジン（ドメイン）を除外
- 除外設定は拡張機能の「オプション」ページで管理可能

## 開発

### テスト実行
```bash
npm run test      # ウォッチモード
npm run test:run  # 一回実行
```

### 開発ビルド（ウォッチモード）
```bash
npm run dev
```

## ファイル構成

```
translate-chrome/
├── manifest.json           # Chrome 拡張設定
├── vite.config.ts          # ビルド設定
├── tsconfig.json           # TypeScript 設定
├── package.json            # 依存関係
├── src/
│   ├── contentScript.ts    # エントリーポイント
│   ├── ui.ts               # Shadow DOM UI
│   ├── translator.ts       # Translator API ラッパー
│   ├── storage.ts          # 除外設定管理
│   ├── domWalker.ts        # TextNode 収集
│   ├── translationManager.ts # 翻訳実行・復元
│   ├── isProbablyCode.ts   # コード判定
│   └── types.ts            # 型定義
├── options/
│   ├── options.html        # 設定ページ
│   └── options.ts          # 設定ページロジック
└── dist/                   # ビルド出力
```

## 技術仕様

- **Manifest V3** 準拠
- **TypeScript** で実装
- **Vite** でビルド
- **vitest** でテスト
- **Chrome Translator API** / **LanguageDetector API** を使用

## 制限事項

- デスクトップ Chrome 専用（モバイル非対応）
- Translator API が利用できない環境では FAB が表示されない
- 翻訳は英語→日本語が中心
- React/Vue などの SPA では再レンダリング時に翻訳が失われる可能性あり

## ライセンス

MIT
