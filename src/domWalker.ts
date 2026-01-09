import { isProbablyCode } from './isProbablyCode';

/**
 * 除外対象の要素セレクタ
 */
const EXCLUDE_SELECTORS = [
  'pre',
  'code',
  'kbd',
  'samp',
  'var',
  'script',
  'style',
  'noscript',
  'input',
  'textarea',
  '[contenteditable="true"]',
  'svg',
  'canvas',
  '[translate="no"]',
  '[aria-hidden="true"]',
] as const;

/**
 * 除外対象のタグ名（大文字）
 */
const EXCLUDE_TAG_NAMES = new Set([
  'PRE',
  'CODE',
  'KBD',
  'SAMP',
  'VAR',
  'SCRIPT',
  'STYLE',
  'NOSCRIPT',
  'INPUT',
  'TEXTAREA',
  'SVG',
  'CANVAS',
]);

/**
 * 要素が除外対象かどうかをチェック
 */
function isExcludedElement(element: Element): boolean {
  // タグ名で判定
  if (EXCLUDE_TAG_NAMES.has(element.tagName)) {
    return true;
  }

  // 属性で判定
  if (element.getAttribute('contenteditable') === 'true') {
    return true;
  }
  if (element.getAttribute('translate') === 'no') {
    return true;
  }
  if (element.getAttribute('aria-hidden') === 'true') {
    return true;
  }

  return false;
}

/**
 * 親要素のいずれかが除外対象かどうかをチェック
 */
function hasExcludedAncestor(node: Node): boolean {
  const parent = node.parentElement;
  if (!parent) {
    return false;
  }

  // closestを使用して除外対象の祖先を効率的に検索
  // SVGは大文字小文字両方をチェック（HTML/SVG名前空間の違い）
  const excludeSelector = [
    // 標準的なコード要素
    'pre', 'code', 'kbd', 'samp', 'var',
    'script', 'style', 'noscript',
    'input', 'textarea',
    '[contenteditable="true"]',
    'svg', 'SVG',
    'canvas',
    '[translate="no"]',
    '[aria-hidden="true"]',
    // GitHub 固有のコード表示要素
    '.blob-code',
    '.blob-num',
    '.diff-table',
    '.highlight',
    '.file-info',
    '.file-header',
    '[data-code-text]',
    '.react-code-text',
    '.react-file-line',
    // Monaco Editor（VS Code ベースのエディタ）
    '.monaco-editor',
    '.view-lines',
    // その他のコードハイライター
    '.hljs',
    '.prism-code',
    '.CodeMirror',
  ].join(',');

  return parent.closest(excludeSelector) !== null;
}

/**
 * テキストノードが翻訳対象として有効かどうかをチェック
 */
function isValidTextNode(node: Text): boolean {
  const text = node.nodeValue;

  // 空またはnullの場合は除外
  if (!text) {
    return false;
  }

  // 空白のみの場合は除外
  if (!text.trim()) {
    return false;
  }

  // 親要素が除外対象の場合は除外
  if (hasExcludedAncestor(node)) {
    return false;
  }

  // コードっぽいテキストは除外
  if (isProbablyCode(text)) {
    return false;
  }

  return true;
}

/**
 * ページ内の翻訳対象テキストノードを収集する
 * @param root 走査開始要素（デフォルトはdocument.body）
 * @returns 翻訳対象のテキストノード配列
 */
export function collectTextNodes(root: Node = document.body): Text[] {
  const textNodes: Text[] = [];

  // TreeWalkerでテキストノードを走査
  const walker = document.createTreeWalker(
    root,
    NodeFilter.SHOW_TEXT,
    {
      acceptNode: (node: Text) => {
        return isValidTextNode(node)
          ? NodeFilter.FILTER_ACCEPT
          : NodeFilter.FILTER_REJECT;
      },
    }
  );

  let node: Text | null;
  while ((node = walker.nextNode() as Text | null)) {
    textNodes.push(node);
  }

  return textNodes;
}
