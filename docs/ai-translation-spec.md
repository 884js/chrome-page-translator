# AI翻訳機能 仕様書

## 1. 現状の翻訳方式

### Chrome Translator API

現在は Chrome 141+ で利用可能な `window.Translator` API を使用。

```typescript
const translator = await window.Translator.create({
  sourceLanguage: 'en',
  targetLanguage: 'ja',
});
const result = await translator.translate(text);
```

### メリット
- 無料
- オフライン動作可能
- 高速（ローカル処理）
- APIキー不要
- プライバシー（データが外部に送信されない）

### デメリット
- 精度はChrome/Googleの翻訳モデルに依存
- 文脈理解が限定的
- 専門用語の翻訳が弱い場合がある
- Chrome限定（他ブラウザ非対応）

---

## 2. AI翻訳の選択肢

### 2.1 OpenAI GPT API

**エンドポイント**: `https://api.openai.com/v1/chat/completions`

**特徴**:
- GPT-4o, GPT-4o-mini 等のモデルが利用可能
- 文脈を考慮した高精度な翻訳
- カスタムプロンプトで翻訳スタイル調整可能

**料金** (2024年時点):
| モデル | 入力 | 出力 |
|--------|------|------|
| GPT-4o | $2.50/1M tokens | $10.00/1M tokens |
| GPT-4o-mini | $0.15/1M tokens | $0.60/1M tokens |

### 2.2 Anthropic Claude API

**エンドポイント**: `https://api.anthropic.com/v1/messages`

**特徴**:
- Claude 3.5 Sonnet, Claude 3 Haiku 等
- 長文の文脈理解に優れる
- 自然な日本語出力

**料金** (2024年時点):
| モデル | 入力 | 出力 |
|--------|------|------|
| Claude 3.5 Sonnet | $3.00/1M tokens | $15.00/1M tokens |
| Claude 3 Haiku | $0.25/1M tokens | $1.25/1M tokens |

### 2.3 DeepL API

**エンドポイント**: `https://api-free.deepl.com/v2/translate` (Free) / `https://api.deepl.com/v2/translate` (Pro)

**特徴**:
- 翻訳専用サービスで高精度
- シンプルなAPI
- 日本語翻訳の評判が良い

**料金**:
| プラン | 料金 | 制限 |
|--------|------|------|
| Free | 無料 | 50万文字/月 |
| Pro | $5.49/月 + $20/100万文字 | 無制限 |

### 2.4 Google Cloud Translation API

**エンドポイント**: `https://translation.googleapis.com/language/translate/v2`

**特徴**:
- Chrome内蔵翻訳と同じGoogle翻訳エンジン
- Neural Machine Translation (NMT) モデル

**料金**:
- $20/100万文字（最初の50万文字/月は無料）

---

## 3. 比較表

| 項目 | Chrome内蔵 | OpenAI | Claude | DeepL | Google Cloud |
|------|------------|--------|--------|-------|--------------|
| **精度** | 中 | 高 | 高 | 高 | 中〜高 |
| **速度** | 最速 | 中 | 中 | 速い | 速い |
| **コスト** | 無料 | 有料 | 有料 | 無料枠あり | 無料枠あり |
| **オフライン** | 可 | 不可 | 不可 | 不可 | 不可 |
| **文脈理解** | 限定的 | 優秀 | 優秀 | 良好 | 限定的 |
| **APIキー** | 不要 | 必要 | 必要 | 必要 | 必要 |

---

## 4. 実装案

### 4.1 アーキテクチャ

```
┌─────────────────────────────────────────────────┐
│                  TranslatorWrapper              │
├─────────────────────────────────────────────────┤
│  translate(text: string): Promise<string>       │
│  setProvider(provider: TranslationProvider)     │
└─────────────────────────────────────────────────┘
                        │
        ┌───────────────┼───────────────┐
        ▼               ▼               ▼
┌──────────────┐ ┌──────────────┐ ┌──────────────┐
│ ChromeProvider│ │ OpenAIProvider│ │ DeepLProvider │
└──────────────┘ └──────────────┘ └──────────────┘
```

### 4.2 インターフェース設計

```typescript
interface TranslationProvider {
  name: string;
  translate(text: string, source: string, target: string): Promise<string>;
  isAvailable(): Promise<boolean>;
}

interface TranslationSettings {
  provider: 'chrome' | 'openai' | 'claude' | 'deepl' | 'google';
  apiKey?: string;
  model?: string;  // OpenAI/Claude用
}
```

### 4.3 APIキー管理

```typescript
// chrome.storage.local に暗号化して保存
const STORAGE_KEY = 'apiKeys';

interface ApiKeys {
  openai?: string;
  claude?: string;
  deepl?: string;
  google?: string;
}

// 保存
await chrome.storage.local.set({ [STORAGE_KEY]: encryptedKeys });

// 取得
const result = await chrome.storage.local.get([STORAGE_KEY]);
```

**注意**: chrome.storage.local は暗号化されないため、本格運用では以下を検討:
- ユーザーのマスターパスワードで暗号化
- 都度入力方式

### 4.4 フォールバック戦略

```typescript
async function translateWithFallback(text: string): Promise<string> {
  const providers = [primaryProvider, ...fallbackProviders];

  for (const provider of providers) {
    try {
      if (await provider.isAvailable()) {
        return await provider.translate(text, source, target);
      }
    } catch (error) {
      console.warn(`${provider.name} failed, trying next...`);
    }
  }

  throw new Error('All translation providers failed');
}
```

### 4.5 UI変更点

**オプションページに追加**:
- 翻訳プロバイダー選択ドロップダウン
- APIキー入力フィールド（マスク表示）
- APIキーテストボタン
- 使用量表示（可能な場合）

**コンテキストメニューに追加**（任意）:
- 翻訳プロバイダー切り替え

---

## 5. セキュリティ考慮事項

### 5.1 APIキーの保存

| 方法 | セキュリティ | 利便性 |
|------|-------------|--------|
| chrome.storage.local（平文） | 低 | 高 |
| chrome.storage.local（暗号化） | 中 | 中 |
| 都度入力 | 高 | 低 |
| Service Worker メモリのみ | 中 | 低 |

**推奨**: 暗号化保存 + セッション中はメモリにキャッシュ

### 5.2 データの取り扱い

- 翻訳テキストは外部APIに送信される
- センシティブな情報を含むページでは警告を表示することを検討
- プライバシーポリシーの明示が必要

### 5.3 CORS対応

Content Script から直接外部APIを呼び出すと CORS エラーになる。

**解決策**:
1. Service Worker (background.ts) 経由でAPI呼び出し
2. `host_permissions` に各APIエンドポイントを追加

```json
// manifest.json
{
  "host_permissions": [
    "<all_urls>",
    "https://api.openai.com/*",
    "https://api.anthropic.com/*",
    "https://api-free.deepl.com/*",
    "https://api.deepl.com/*"
  ]
}
```

---

## 6. 実装優先度

1. **Phase 1**: DeepL Free（無料枠で試せる、実装シンプル）
2. **Phase 2**: OpenAI GPT-4o-mini（低コストで高精度）
3. **Phase 3**: Claude / Google Cloud（需要に応じて）

---

## 7. 参考リンク

- [OpenAI API Documentation](https://platform.openai.com/docs/api-reference)
- [Anthropic API Documentation](https://docs.anthropic.com/claude/reference)
- [DeepL API Documentation](https://www.deepl.com/docs-api)
- [Google Cloud Translation API](https://cloud.google.com/translate/docs)
