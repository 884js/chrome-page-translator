/**
 * テキストがコードである可能性が高いかを判定する
 * @param text 判定対象のテキスト
 * @returns コードである可能性が高い場合true
 */
export function isProbablyCode(text: string): boolean {
  // 空文字や空白のみは対象外
  if (!text || text.trim().length === 0) {
    return false;
  }

  const trimmed = text.trim();

  // 短すぎるテキストは通常のテキストとして扱う
  if (trimmed.length < 3) {
    return false;
  }

  // スコア方式で判定（閾値を超えたらコード）
  let score = 0;
  const length = trimmed.length;

  // 1. キーワード検出
  const codeKeywords = [
    /\b(const|let|var)\s+\w+\s*=/,
    /\b(function)\s+\w*\s*\(/,
    /\b(class)\s+\w+/,
    /\b(import|export)\s+/,
    /\b(return)\s+/,
    /\b(if|else|for|while|switch)\s*\(/,
    /\b(async|await)\s+/,
    /\b(new)\s+\w+/,
    /\b(typeof|instanceof)\s+/,
  ];

  for (const pattern of codeKeywords) {
    if (pattern.test(trimmed)) {
      score += 30;
      break; // 1つ見つかれば十分
    }
  }

  // 2. アロー関数パターン
  if (/=>\s*[{(]?/.test(trimmed)) {
    score += 25;
  }

  // 3. 特殊演算子
  if (/===|!==/.test(trimmed)) {
    score += 20;
  }
  if (/::/.test(trimmed)) {
    score += 20; // C++スコープ演算子
  }
  if (/->/.test(trimmed) && !/\s->\s/.test(trimmed)) {
    score += 30; // ポインタアロー（文中の矢印表現は除外）
  }

  // 4. 記号密度チェック
  const codeSymbols = trimmed.match(/[{}[\]()<>=;:,]/g) || [];
  const symbolDensity = codeSymbols.length / length;
  if (symbolDensity > 0.15) {
    score += 25;
  } else if (symbolDensity > 0.1) {
    score += 15;
  }

  // 5. camelCase検出（複数のcamelCase識別子がある場合はコード）
  const camelCaseMatches = trimmed.match(/[a-z][A-Z][a-z]/g) || [];
  if (camelCaseMatches.length >= 3) {
    score += 35; // 3つ以上あれば確実にコード
  } else if (camelCaseMatches.length >= 2) {
    score += 25;
  } else if (camelCaseMatches.length === 1 && length < 50) {
    score += 10;
  }

  // 6. snake_case検出（複数のsnake_case識別子がある場合はコード）
  const snakeCaseMatches = trimmed.match(/[a-z]_[a-z]/g) || [];
  if (snakeCaseMatches.length >= 3) {
    score += 35; // 3つ以上あれば確実にコード
  } else if (snakeCaseMatches.length >= 2) {
    score += 25;
  }

  // 7. SCREAMING_SNAKE_CASE検出
  if (/[A-Z]+_[A-Z]+/.test(trimmed)) {
    score += 15;
  }

  // 8. ファイルパス・拡張子検出（単独で検出可能）
  const fileExtensions = /\.(ts|tsx|js|jsx|json|py|rb|go|rs|java|cpp|c|h|css|scss|html|xml|yaml|yml|md|sh|bash)(\s|$|['")\]])/i;
  if (fileExtensions.test(trimmed)) {
    score += 30;
  }

  // 9. Unixパス検出（単独で検出可能）
  if (/\/usr\/|\/bin\/|\/etc\/|\/home\/|\/var\/|\.\/|\.\.\//.test(trimmed)) {
    score += 30;
  }

  // 10. Windowsパス検出（単独で検出可能）
  if (/[A-Z]:\\/.test(trimmed)) {
    score += 30;
  }

  // 11. URL検出（APIエンドポイントなど）
  if (/https?:\/\/[\w.-]+\/[\w./-]+/.test(trimmed)) {
    score += 20;
  }

  // 12. JSONオブジェクト/配列リテラル
  if (/^\s*[{\[]/.test(trimmed) && /[}\]]\s*$/.test(trimmed)) {
    score += 20;
  }

  // 13. プロパティアクセスチェーン（4つ以上の連続プロパティ）
  if (/\w+\.\w+\.\w+\.\w+/.test(trimmed)) {
    score += 30;
  } else if (/\w+\.\w+\.\w+/.test(trimmed)) {
    score += 20;
  }

  // 14. メソッド呼び出しチェーン
  if (/\)\.\w+\(/.test(trimmed)) {
    score += 20;
  }

  // 15. テンプレートリテラル
  if (/`[^`]*\$\{/.test(trimmed)) {
    score += 25;
  }

  // 16. スタックトレースパターン
  if (/at\s+\w+.*:\d+:\d+/.test(trimmed)) {
    score += 30;
  }

  // 17. エラーメッセージパターン（TypeError, ReferenceError等）
  if (/\b(TypeError|ReferenceError|SyntaxError|Error):/.test(trimmed)) {
    score += 30;
  }

  // 18. クォートで囲まれた文字列内の記述
  if (/["'][^"']{0,50}["']/.test(trimmed) && codeSymbols.length > 3) {
    score += 10;
  }

  // 閾値判定
  return score >= 30;
}
