import { WebContentsView, type BaseWindow, type Session } from 'electron';
import type { Rect } from '@shared/types/overlay';

export class ExtensionPopupController {
  private view: WebContentsView | null = null;
  private activeExtensionId: string | null = null;

  constructor(
    private readonly win: BaseWindow,
    private readonly ses: Session
  ) {}

  public isOpenFor(extensionId: string): boolean {
    return this.view !== null && this.activeExtensionId === extensionId;
  }

  public isOpen(): boolean {
    return this.view !== null;
  }

  public open(extensionId: string, popupUrl: string, anchor: Rect): void {
    if (this.isOpenFor(extensionId)) {
      this.close();
      return;
    }

    this.close();

    const content = this.win.getContentBounds();
    const width = 380;
    const height = Math.min(500, Math.max(240, content.height - Math.round(anchor.y + anchor.height) - 24));
    const x = Math.max(8, Math.min(content.width - width - 8, Math.round(anchor.x + anchor.width - width)));
    const y = Math.max(8, Math.round(anchor.y + anchor.height + 6));

    const view = new WebContentsView({
      webPreferences: {
        session: this.ses,
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true
      }
    });

    view.setBounds({ x, y, width, height });
    this.win.contentView.addChildView(view);
    this.view = view;
    this.activeExtensionId = extensionId;

    view.webContents.on('before-input-event', (event, input) => {
      if (input.type === 'keyDown' && input.key.toLowerCase() === 'escape') {
        event.preventDefault();
        this.close();
      }
    });

    view.webContents.on('blur', () => {
      this.close();
    });

    void view.webContents.loadURL(popupUrl);
    view.webContents.focus();
  }

  public raise(): void {
    if (this.view && !this.win.isDestroyed()) {
      this.win.contentView.addChildView(this.view);
    }
  }

  public close(): void {
    if (!this.view) return;
    const current = this.view;
    this.view = null;
    this.activeExtensionId = null;
    try {
      this.win.contentView.removeChildView(current);
    } catch {
      // ignore
    }
    if (!current.webContents.isDestroyed()) {
      current.webContents.close();
    }
  }
}
