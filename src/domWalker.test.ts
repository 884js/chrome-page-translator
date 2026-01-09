import { describe, it, expect, beforeEach } from 'vitest';
import { collectTextNodes } from './domWalker';

describe('collectTextNodes', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  describe('基本的なテキストノード収集', () => {
    it('テキストノードを収集できる', () => {
      document.body.innerHTML = '<p>Hello</p>';
      const nodes = collectTextNodes();
      expect(nodes.length).toBe(1);
      expect(nodes[0].nodeValue).toBe('Hello');
    });

    it('複数のテキストノードを収集できる', () => {
      document.body.innerHTML = '<p>Hello</p><p>World</p>';
      const nodes = collectTextNodes();
      expect(nodes.length).toBe(2);
    });

    it('ネストした要素内のテキストも収集できる', () => {
      document.body.innerHTML = '<div><span>Nested</span></div>';
      const nodes = collectTextNodes();
      expect(nodes.length).toBe(1);
      expect(nodes[0].nodeValue).toBe('Nested');
    });

    it('空白のみのテキストノードは除外する', () => {
      document.body.innerHTML = '<p>Hello</p>   \n\t  <p>World</p>';
      const nodes = collectTextNodes();
      expect(nodes.length).toBe(2);
      expect(nodes.every(n => n.nodeValue?.trim())).toBe(true);
    });
  });

  describe('除外要素', () => {
    it('pre内のテキストは除外する', () => {
      document.body.innerHTML = '<pre>code here</pre><p>text</p>';
      const nodes = collectTextNodes();
      expect(nodes.length).toBe(1);
      expect(nodes[0].nodeValue).toBe('text');
    });

    it('code内のテキストは除外する', () => {
      document.body.innerHTML = '<code>inline code</code><p>text</p>';
      const nodes = collectTextNodes();
      expect(nodes.length).toBe(1);
      expect(nodes[0].nodeValue).toBe('text');
    });

    it('kbd内のテキストは除外する', () => {
      document.body.innerHTML = '<kbd>Ctrl+C</kbd><p>text</p>';
      const nodes = collectTextNodes();
      expect(nodes.length).toBe(1);
      expect(nodes[0].nodeValue).toBe('text');
    });

    it('samp内のテキストは除外する', () => {
      document.body.innerHTML = '<samp>output</samp><p>text</p>';
      const nodes = collectTextNodes();
      expect(nodes.length).toBe(1);
    });

    it('var内のテキストは除外する', () => {
      document.body.innerHTML = '<var>x</var><p>text</p>';
      const nodes = collectTextNodes();
      expect(nodes.length).toBe(1);
    });

    it('script内のテキストは除外する', () => {
      document.body.innerHTML = '<script>console.log("test")</script><p>text</p>';
      const nodes = collectTextNodes();
      expect(nodes.length).toBe(1);
      expect(nodes[0].nodeValue).toBe('text');
    });

    it('style内のテキストは除外する', () => {
      document.body.innerHTML = '<style>.class { color: red; }</style><p>text</p>';
      const nodes = collectTextNodes();
      expect(nodes.length).toBe(1);
      expect(nodes[0].nodeValue).toBe('text');
    });

    it('noscript内のテキストは除外する', () => {
      document.body.innerHTML = '<noscript>No JS</noscript><p>text</p>';
      const nodes = collectTextNodes();
      expect(nodes.length).toBe(1);
    });

    it('input内のテキストは収集しない', () => {
      document.body.innerHTML = '<input value="input text"><p>text</p>';
      const nodes = collectTextNodes();
      expect(nodes.length).toBe(1);
      expect(nodes[0].nodeValue).toBe('text');
    });

    it('textarea内のテキストは除外する', () => {
      document.body.innerHTML = '<textarea>textarea content</textarea><p>text</p>';
      const nodes = collectTextNodes();
      expect(nodes.length).toBe(1);
      expect(nodes[0].nodeValue).toBe('text');
    });

    it('contenteditable=true内のテキストは除外する', () => {
      document.body.innerHTML = '<div contenteditable="true">editable</div><p>text</p>';
      const nodes = collectTextNodes();
      expect(nodes.length).toBe(1);
      expect(nodes[0].nodeValue).toBe('text');
    });

    it('svg内のテキストは除外する', () => {
      document.body.innerHTML = '<svg><text>svg text</text></svg><p>text</p>';
      const nodes = collectTextNodes();
      expect(nodes.length).toBe(1);
      expect(nodes[0].nodeValue).toBe('text');
    });

    it('translate="no"内のテキストは除外する', () => {
      document.body.innerHTML = '<span translate="no">no translate</span><p>text</p>';
      const nodes = collectTextNodes();
      expect(nodes.length).toBe(1);
      expect(nodes[0].nodeValue).toBe('text');
    });

    it('aria-hidden="true"内のテキストは除外する', () => {
      document.body.innerHTML = '<span aria-hidden="true">hidden</span><p>text</p>';
      const nodes = collectTextNodes();
      expect(nodes.length).toBe(1);
      expect(nodes[0].nodeValue).toBe('text');
    });
  });

  describe('ネストした除外要素', () => {
    it('pre内のネストしたテキストも除外する', () => {
      document.body.innerHTML = '<pre><span>nested in pre</span></pre><p>text</p>';
      const nodes = collectTextNodes();
      expect(nodes.length).toBe(1);
      expect(nodes[0].nodeValue).toBe('text');
    });

    it('translate="no"内のネストしたテキストも除外する', () => {
      document.body.innerHTML = '<div translate="no"><p><span>nested</span></p></div><p>text</p>';
      const nodes = collectTextNodes();
      expect(nodes.length).toBe(1);
      expect(nodes[0].nodeValue).toBe('text');
    });
  });

  describe('コードっぽいテキストの除外', () => {
    it('コードっぽいテキストは除外する', () => {
      document.body.innerHTML = '<p>const x = () => { return {}; }</p><p>Hello World</p>';
      const nodes = collectTextNodes();
      expect(nodes.length).toBe(1);
      expect(nodes[0].nodeValue).toBe('Hello World');
    });

    it('ファイルパスは除外する', () => {
      document.body.innerHTML = '<p>/usr/local/bin/node</p><p>Normal text</p>';
      const nodes = collectTextNodes();
      expect(nodes.length).toBe(1);
      expect(nodes[0].nodeValue).toBe('Normal text');
    });
  });

  describe('エッジケース', () => {
    it('空のbodyでは空配列を返す', () => {
      document.body.innerHTML = '';
      const nodes = collectTextNodes();
      expect(nodes).toEqual([]);
    });

    it('テキストを含まない要素のみの場合は空配列を返す', () => {
      document.body.innerHTML = '<div><img src="test.png"><br></div>';
      const nodes = collectTextNodes();
      expect(nodes).toEqual([]);
    });
  });
});
