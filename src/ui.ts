/**
 * 翻訳UI（トースト通知、選択テキスト翻訳結果表示）を管理するクラス
 */

const STYLES = `
  :host {
    all: initial;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  }

  .toast {
    position: fixed;
    bottom: 24px;
    left: 50%;
    transform: translateX(-50%);
    background: #333;
    color: white;
    padding: 12px 24px;
    border-radius: 8px;
    font-size: 14px;
    z-index: 2147483647;
    opacity: 0;
    transition: opacity 0.3s;
    pointer-events: none;
  }

  .toast.visible {
    opacity: 1;
  }

  .selection-popup {
    position: fixed;
    background: white;
    border-radius: 8px;
    box-shadow: 0 4px 20px rgba(0, 0, 0, 0.2);
    padding: 12px 16px;
    max-width: 400px;
    z-index: 2147483647;
    opacity: 0;
    transition: opacity 0.2s;
    pointer-events: auto;
    font-size: 14px;
    line-height: 1.5;
    color: #333;
  }

  .selection-popup.visible {
    opacity: 1;
  }

  .selection-popup-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 8px;
    padding-bottom: 8px;
    border-bottom: 1px solid #eee;
  }

  .selection-popup-title {
    font-weight: 600;
    color: #1976d2;
    font-size: 12px;
  }

  .selection-popup-close {
    background: none;
    border: none;
    cursor: pointer;
    padding: 4px;
    color: #999;
    font-size: 16px;
    line-height: 1;
  }

  .selection-popup-close:hover {
    color: #333;
  }

  .selection-popup-original {
    color: #666;
    font-size: 12px;
    margin-bottom: 8px;
  }

  .selection-popup-translated {
    color: #333;
  }

  .original-tooltip {
    position: fixed;
    background: white;
    border: 1px solid #ddd;
    border-radius: 8px;
    padding: 12px;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
    max-width: 400px;
    z-index: 2147483647;
    opacity: 0;
    transition: opacity 0.2s;
    pointer-events: auto;
    font-size: 14px;
    line-height: 1.5;
    color: #333;
  }

  .original-tooltip.visible {
    opacity: 1;
  }

  .original-tooltip-content {
    display: flex;
    align-items: flex-start;
    gap: 8px;
  }

  .original-tooltip-text {
    flex: 1;
    word-wrap: break-word;
    user-select: text;
    cursor: text;
  }

  .original-tooltip-copy {
    background: none;
    border: none;
    padding: 4px;
    cursor: pointer;
    color: #666;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .original-tooltip-copy:hover {
    color: #1976d2;
  }

  .original-tooltip-copy svg {
    width: 16px;
    height: 16px;
  }
`;

export class TranslateUI {
  private root: HTMLElement | null = null;
  private shadow: ShadowRoot | null = null;
  private toast: HTMLDivElement | null = null;
  private selectionPopup: HTMLDivElement | null = null;
  private originalTooltip: HTMLDivElement | null = null;
  private toastTimeout: number | null = null;
  private tooltipHideTimeout: number | null = null;
  private isMouseDown = false;

  /**
   * UIをDOMにマウント
   */
  mount(container: HTMLElement = document.body): void {
    if (this.root) {
      return;
    }

    this.root = document.createElement('div');
    this.root.id = 'translate-ext-root';

    this.shadow = this.root.attachShadow({ mode: 'closed' });

    const style = document.createElement('style');
    style.textContent = STYLES;
    this.shadow.appendChild(style);

    // トーストを作成
    this.toast = document.createElement('div');
    this.toast.className = 'toast';
    this.shadow.appendChild(this.toast);

    // 選択テキスト翻訳ポップアップを作成
    this.selectionPopup = document.createElement('div');
    this.selectionPopup.className = 'selection-popup';
    this.shadow.appendChild(this.selectionPopup);

    // 原文ツールチップを作成
    this.originalTooltip = document.createElement('div');
    this.originalTooltip.className = 'original-tooltip';
    this.shadow.appendChild(this.originalTooltip);

    // ドキュメントクリックでポップアップを閉じる
    document.addEventListener('click', (e) => {
      if (!this.root?.contains(e.target as Node)) {
        this.hideSelectionPopup();
      }
    });

    container.appendChild(this.root);
  }

  /**
   * UIをDOMから削除
   */
  unmount(): void {
    if (this.root && this.root.parentNode) {
      this.root.parentNode.removeChild(this.root);
    }
    this.root = null;
    this.shadow = null;
    this.toast = null;
    this.selectionPopup = null;
    this.originalTooltip = null;
  }

  /**
   * トーストメッセージを表示
   */
  showToast(message: string, duration: number = 3000): void {
    if (!this.toast) return;

    this.toast.textContent = message;
    this.toast.classList.add('visible');

    if (this.toastTimeout) {
      clearTimeout(this.toastTimeout);
    }

    this.toastTimeout = window.setTimeout(() => {
      this.toast?.classList.remove('visible');
    }, duration);
  }

  /**
   * 選択テキスト翻訳結果をポップアップ表示
   */
  showSelectionResult(original: string, translated: string, x: number, y: number): void {
    if (!this.selectionPopup) return;

    this.selectionPopup.innerHTML = `
      <div class="selection-popup-header">
        <span class="selection-popup-title">翻訳結果</span>
        <button class="selection-popup-close" aria-label="閉じる">×</button>
      </div>
      <div class="selection-popup-original">${this.escapeHtml(original)}</div>
      <div class="selection-popup-translated">${this.escapeHtml(translated)}</div>
    `;

    // 閉じるボタンのイベント
    const closeBtn = this.selectionPopup.querySelector('.selection-popup-close');
    closeBtn?.addEventListener('click', () => this.hideSelectionPopup());

    // 位置を設定（画面端を考慮）
    const padding = 16;
    const maxX = window.innerWidth - 400 - padding;
    const maxY = window.innerHeight - 200 - padding;

    this.selectionPopup.style.left = `${Math.min(Math.max(padding, x), maxX)}px`;
    this.selectionPopup.style.top = `${Math.min(Math.max(padding, y + 10), maxY)}px`;

    this.selectionPopup.classList.add('visible');
  }

  /**
   * 選択テキスト翻訳ポップアップを非表示
   */
  hideSelectionPopup(): void {
    this.selectionPopup?.classList.remove('visible');
  }

  /**
   * HTMLエスケープ
   */
  private escapeHtml(text: string): string {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  /**
   * ホバーツールチップをセットアップ
   */
  setupHoverTooltip(): void {
    document.addEventListener('mouseover', (e) => {
      const target = e.target as HTMLElement;
      if (target.classList?.contains('translate-ext-translated')) {
        const original = target.dataset.original;
        if (original) {
          // 非表示タイマーをクリア
          if (this.tooltipHideTimeout) {
            clearTimeout(this.tooltipHideTimeout);
            this.tooltipHideTimeout = null;
          }
          this.showOriginalTooltip(original, e.clientX, e.clientY);
        }
      }
    });

    document.addEventListener('mouseout', (e) => {
      const target = e.target as HTMLElement;
      if (target.classList?.contains('translate-ext-translated')) {
        // ドラッグ中は閉じない
        if (this.isMouseDown) return;

        // 少し遅延させて、ツールチップへのマウス移動を許可
        this.tooltipHideTimeout = window.setTimeout(() => {
          this.hideOriginalTooltip();
        }, 100);
      }
    });

    // ツールチップ自体へのホバーを処理
    this.originalTooltip?.addEventListener('mouseenter', () => {
      if (this.tooltipHideTimeout) {
        clearTimeout(this.tooltipHideTimeout);
        this.tooltipHideTimeout = null;
      }
    });

    this.originalTooltip?.addEventListener('mouseleave', () => {
      // ドラッグ中は閉じない
      if (!this.isMouseDown) {
        this.hideOriginalTooltip();
      }
    });

    // ツールチップ内でのmousedownはイベント伝播を停止
    this.originalTooltip?.addEventListener('mousedown', (e) => {
      e.stopPropagation();
    });

    // マウスボタンの状態を追跡（ツールチップ外でのクリックで閉じる）
    document.addEventListener('mousedown', () => {
      this.isMouseDown = true;
      this.hideOriginalTooltip();
    });

    document.addEventListener('mouseup', () => {
      this.isMouseDown = false;
    });
  }

  /**
   * 原文ツールチップを表示
   */
  private showOriginalTooltip(original: string, x: number, y: number): void {
    if (!this.originalTooltip) return;

    this.originalTooltip.innerHTML = `
      <div class="original-tooltip-content">
        <div class="original-tooltip-text">${this.escapeHtml(original)}</div>
        <button class="original-tooltip-copy" aria-label="コピー">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
            <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
          </svg>
        </button>
      </div>
    `;

    // コピーボタンのイベント
    const copyBtn = this.originalTooltip.querySelector('.original-tooltip-copy');
    copyBtn?.addEventListener('click', async (e) => {
      e.stopPropagation();
      this.hideOriginalTooltip();
      try {
        await navigator.clipboard.writeText(original);
        this.showToast('コピーしました');
      } catch (error) {
        console.error('Failed to copy:', error);
        this.showToast('コピーに失敗しました');
      }
    });

    // 位置を設定（画面端を考慮）
    const padding = 16;
    const maxX = window.innerWidth - 400 - padding;
    const maxY = window.innerHeight - 150 - padding;

    this.originalTooltip.style.left = `${Math.min(Math.max(padding, x), maxX)}px`;
    this.originalTooltip.style.top = `${Math.min(Math.max(padding, y + 20), maxY)}px`;

    this.originalTooltip.classList.add('visible');
  }

  /**
   * 原文ツールチップを非表示
   */
  private hideOriginalTooltip(): void {
    this.originalTooltip?.classList.remove('visible');
  }
}
