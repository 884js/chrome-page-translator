import { describe, it, expect } from 'vitest';
import { isProbablyCode } from './isProbablyCode';

describe('isProbablyCode', () => {
  describe('通常のテキスト（翻訳対象）', () => {
    it('通常の英文はfalse', () => {
      expect(isProbablyCode('Hello, world!')).toBe(false);
    });

    it('日本語テキストはfalse', () => {
      expect(isProbablyCode('こんにちは、世界！')).toBe(false);
    });

    it('長めの英文はfalse', () => {
      expect(
        isProbablyCode(
          'The quick brown fox jumps over the lazy dog. This is a sample sentence for testing.'
        )
      ).toBe(false);
    });

    it('疑問文はfalse', () => {
      expect(isProbablyCode('How do I install this package?')).toBe(false);
    });

    it('空白のみはfalse（翻訳不要だが除外は別処理）', () => {
      expect(isProbablyCode('   ')).toBe(false);
    });

    it('短いテキストはfalse', () => {
      expect(isProbablyCode('OK')).toBe(false);
    });
  });

  describe('コードパターン（翻訳除外）', () => {
    it('記号密度が高いテキストはtrue', () => {
      expect(isProbablyCode('const x = () => { return {}; }')).toBe(true);
    });

    it('アロー関数パターンはtrue', () => {
      expect(isProbablyCode('const fn = (x) => x + 1')).toBe(true);
    });

    it('関数定義はtrue', () => {
      expect(isProbablyCode('function getUserName() {')).toBe(true);
    });

    it('クラス定義はtrue', () => {
      expect(isProbablyCode('class MyComponent extends React.Component {')).toBe(true);
    });

    it('import文はtrue', () => {
      expect(isProbablyCode("import { useState } from 'react'")).toBe(true);
    });

    it('export文はtrue', () => {
      expect(isProbablyCode('export default function App() {')).toBe(true);
    });

    it('変数宣言はtrue', () => {
      expect(isProbablyCode('const myVariable = 123;')).toBe(true);
    });

    it('let宣言はtrue', () => {
      expect(isProbablyCode('let counter = 0;')).toBe(true);
    });

    it('三項演算子パターンはtrue', () => {
      expect(isProbablyCode('const result = isValid ? "yes" : "no"')).toBe(true);
    });

    it('厳密等価比較はtrue', () => {
      expect(isProbablyCode('if (a === b && c !== d) {')).toBe(true);
    });

    it('テンプレートリテラルはtrue', () => {
      expect(isProbablyCode('const msg = `Hello ${name}`')).toBe(true);
    });
  });

  describe('camelCase/snake_case', () => {
    it('camelCaseが多いとtrue', () => {
      expect(isProbablyCode('getUserName getPassword setToken')).toBe(true);
    });

    it('snake_caseが多いとtrue', () => {
      expect(isProbablyCode('user_name get_password set_token')).toBe(true);
    });

    it('SCREAMING_SNAKE_CASEはtrue', () => {
      expect(isProbablyCode('const MAX_RETRY_COUNT = 3')).toBe(true);
    });
  });

  describe('パス・拡張子', () => {
    it('ファイルパス（.ts）はtrue', () => {
      expect(isProbablyCode('src/components/Button.tsx')).toBe(true);
    });

    it('ファイルパス（.js）はtrue', () => {
      expect(isProbablyCode('./utils/helper.js')).toBe(true);
    });

    it('JSONファイルはtrue', () => {
      expect(isProbablyCode('package.json')).toBe(true);
    });

    it('Unixパスはtrue', () => {
      expect(isProbablyCode('/usr/local/bin/node')).toBe(true);
    });

    it('Windowsパスはtrue', () => {
      expect(isProbablyCode('C:\\Users\\Admin\\Documents')).toBe(true);
    });

    it('URLはtrue', () => {
      expect(isProbablyCode('https://api.example.com/v1/users')).toBe(true);
    });
  });

  describe('特殊パターン', () => {
    it('スコープ演算子（::）はtrue', () => {
      expect(isProbablyCode('std::vector<int>')).toBe(true);
    });

    it('ポインタアロー（->）はtrue', () => {
      expect(isProbablyCode('ptr->value')).toBe(true);
    });

    it('JSONオブジェクトはtrue', () => {
      expect(isProbablyCode('{ "name": "test", "value": 123 }')).toBe(true);
    });

    it('配列リテラルはtrue', () => {
      expect(isProbablyCode('[1, 2, 3, 4, 5]')).toBe(true);
    });

    it('オブジェクトプロパティアクセスはtrue', () => {
      expect(isProbablyCode('obj.property.nested.value')).toBe(true);
    });

    it('メソッドチェーンはtrue', () => {
      expect(isProbablyCode('array.map(x => x).filter(x => x).reduce()')).toBe(true);
    });
  });

  describe('スタックトレース・ログ', () => {
    it('スタックトレースはtrue', () => {
      expect(
        isProbablyCode('at Object.<anonymous> (/path/to/file.js:10:15)')
      ).toBe(true);
    });

    it('エラーメッセージ（コード含む）はtrue', () => {
      expect(
        isProbablyCode('TypeError: Cannot read property "foo" of undefined')
      ).toBe(true);
    });
  });

  describe('境界ケース', () => {
    it('空文字はfalse', () => {
      expect(isProbablyCode('')).toBe(false);
    });

    it('数字のみはfalse', () => {
      expect(isProbablyCode('12345')).toBe(false);
    });

    it('通常の括弧使用はfalse', () => {
      expect(isProbablyCode('Please see the documentation (section 3).')).toBe(false);
    });

    it('コロンを含む通常文はfalse', () => {
      expect(isProbablyCode('Note: This is important.')).toBe(false);
    });

    it('リスト表記はfalse', () => {
      expect(isProbablyCode('1. First item 2. Second item 3. Third item')).toBe(false);
    });
  });
});
