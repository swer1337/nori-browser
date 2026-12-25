import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { BaseWindow, WebContentsView, type Session, type WebContents } from 'electron';
import { NORI_URLS } from '@shared/constants/urls';
import { IPC_CHANNELS } from '@shared/ipc/channels';
import type { BookmarkNode } from '@shared/types/bookmark';
import type { DownloadItemRecord } from '@shared/types/download';
import type { ExtensionsState } from '@shared/types/extension';
import type {
  BookmarkEditOverlayPayload,
  FindResult,
  OmniboxOverlayPayload,
  OverlayKind,
  OverlayPayload,
  OverlayState,
  Rect
} from '@shared/types/overlay';
import type { BrowserSettings, SavedTabEntry, SavedTabSession } from '@shared/types/settings';
import type { TabState, WindowSnapshot } from '@shared/types/tab';
import type { ResolvedTheme } from '@shared/types/theme';
import { ExtensionPopupController } from '../extensions/ExtensionPopupController';
import { TabManager } from '../tabs/TabManager';

const FALLBACK_VIEWPORT: Rect = { x: 0, y: 92, width: 1320, height: 748 };

function clampRect(rect: Rect): Rect {
  return {
    x: Math.max(0, Math.round(rect.x)),
    y: Math.max(0, Math.round(rect.y)),
    width: Math.max(0, Math.round(rect.width)),
    height: Math.max(0, Math.round(rect.height))
  };
}

export interface BrowserWindowOptions {
  isIncognito?: boolean;
  initialTabs?: SavedTabEntry[];
  initialActiveIndex?: number;
}

export interface BrowserWindowCallbacks {
  getResolvedTheme: (isIncognito: boolean) => ResolvedTheme;
  getSettings: () => BrowserSettings;
  onSessionChanged: (controller: BrowserWindowController, session: SavedTabSession) => void;
  onVisitRecorded: (url: string, title: string, favicon: string | null) => void;
  onVisitMetadataUpdated: (url: string, title?: string, favicon?: string | null) => void;
  onOpenNewWindow: () => void;
  onOpenIncognitoWindow: () => void;
  onToggleBookmarksBar: () => void;
  onClosed: (controller: BrowserWindowController) => void;
}

export class BrowserWindowController {
  public readonly win: BaseWindow;
  public readonly id: number;
  public readonly isIncognito: boolean;
  public readonly session: Session;
  public readonly shellView: WebContentsView;
  private overlayView: WebContentsView | null = null;
  public readonly tabManager: TabManager;
  public readonly extensionPopup: ExtensionPopupController;

  private viewportRect: Rect = { ...FALLBACK_VIEWPORT };
  private overlayVisible = false;
  private overlayKind: OverlayKind = 'none';
  private currentOverlayState: OverlayState = { kind: 'none', bounds: null, payload: null };
  private overlayIdleTimer: NodeJS.Timeout | null = null;
  private isInitializing = true;
  private isClosing = false;

  constructor(
    ses: Session,
    private readonly callbacks: BrowserWindowCallbacks,
    options?: BrowserWindowOptions
  ) {
    this.session = ses;
    this.isIncognito = Boolean(options?.isIncognito);
    const initialTheme = callbacks.getResolvedTheme(this.isIncognito);
    const isWin = process.platform === 'win32';
    const isMac = process.platform === 'darwin';
    const overlayHeight = initialTheme.config.density === 'compact' ? 34 : 40;
    const iconPath = join(__dirname, '../../build/icon.png');

    this.win = new BaseWindow({
      width: 1320,
      height: 840,
      minWidth: 760,
      minHeight: 500,
      frame: false,
      backgroundColor: initialTheme.tokens.surfaceContainer,
      title: this.isIncognito ? 'Nori (Инкогнито)' : 'Nori',
      ...(existsSync(iconPath) ? { icon: iconPath } : {}),
      titleBarStyle: isMac ? 'hiddenInset' : 'hidden',
      ...(isWin
        ? {
            titleBarOverlay: {
              color: initialTheme.tokens.surfaceContainer,
              symbolColor: initialTheme.tokens.onSurface,
              height: overlayHeight
            }
          }
        : {}),
      ...(isMac
        ? {
            trafficLightPosition: { x: 14, y: 12 }
          }
        : {})
    });

    this.id = this.win.id;
    const shellPreload = join(__dirname, '../preload/shell.js');

    this.shellView = new WebContentsView({
      webPreferences: {
        session: ses,
        preload: shellPreload,
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        spellcheck: false,
        backgroundThrottling: true
      }
    });

    this.win.contentView.addChildView(this.shellView);
    this.extensionPopup = new ExtensionPopupController(this.win, ses);

    this.tabManager = new TabManager(this.win, ses, {
      onStateChange: () => {
        this.broadcastWindowState();
        this.emitSessionSnapshot();
      },
      onTabUpdated: (tab) => {
        this.sendToShell(IPC_CHANNELS.EVENT_TAB_UPDATED, tab);
        this.emitSessionSnapshot();
      },
      onShortcut: (input, event) => this.handleShortcut(input, event),
      onInternalThemeSync: (wc) => {
        this.sendThemeToWebContents(wc, this.callbacks.getResolvedTheme(this.isIncognito));
        this.sendSettingsToWebContents(wc, this.callbacks.getSettings());
      },
      onVisitRecorded: (url, title, favicon) => {
        if (!this.isIncognito) {
          this.callbacks.onVisitRecorded(url, title, favicon);
        }
      },
      onVisitMetadataUpdated: (url, title, favicon) => {
        if (!this.isIncognito) {
          this.callbacks.onVisitMetadataUpdated(url, title, favicon);
        }
      },
      onFindResult: (result: FindResult) => {
        if (this.overlayView && !this.overlayView.webContents.isDestroyed()) {
          this.sendToWebContents(
            this.overlayView.webContents,
            IPC_CHANNELS.EVENT_FIND_RESULT,
            result
          );
        }
      },
      getSearchEngineId: () => this.callbacks.getSettings().search.defaultEngineId,
      getCustomSearch: () => {
        const { customEngineName, customEngineUrl } = this.callbacks.getSettings().search;
        return { name: customEngineName, urlTemplate: customEngineUrl };
      },
      getHomeUrl: () => this.callbacks.getSettings().startup.homeUrl,
      getPerformanceSettings: () => this.callbacks.getSettings().performance,
      getViewportRect: () => this.viewportRect,
      raiseOverlay: () => this.raiseOverlay()
    });

    this.syncShellBounds();
    this.attachWindowListeners();
    this.attachShellListeners();
    void this.loadEntry(this.shellView, 'shell/index.html');

    const initialTabs =
      options?.initialTabs && options.initialTabs.length > 0
        ? options.initialTabs
        : [{ url: NORI_URLS.newtab, title: 'Новая вкладка', pinned: false, muted: false }];

    const activeIndex = Math.max(
      0,
      Math.min(initialTabs.length - 1, options?.initialActiveIndex ?? initialTabs.length - 1)
    );

    const lazyRestore = this.callbacks.getSettings().performance.lazyRestoreTabs;
    const createdIds: string[] = [];
    for (let i = 0; i < initialTabs.length; i += 1) {
      const entry = initialTabs[i];
      const isInitialActive = i === activeIndex;
      const created = this.tabManager.createTab({
        url: entry.url,
        title: entry.title,
        pinned: entry.pinned,
        muted: entry.muted,
        active: isInitialActive,
        lazy: lazyRestore && !isInitialActive
      });
      createdIds.push(created.id);
    }

    if (createdIds[activeIndex]) {
      this.tabManager.activateTab(createdIds[activeIndex]);
    }

    this.isInitializing = false;
  }

  public getSnapshot(): WindowSnapshot {
    const platform =
      process.platform === 'win32' || process.platform === 'darwin'
        ? process.platform
        : 'linux';
    return {
      windowId: this.id,
      tabs: this.tabManager.getTabStates(),
      groups: this.tabManager.getGroups(),
      activeTabId: this.tabManager.getActiveTabId(),
      splitView: this.tabManager.getSplitViewState(),
      isMaximized: this.win.isMaximized(),
      isFullScreen: this.win.isFullScreen(),
      isFocused: this.win.isFocused(),
      isIncognito: this.isIncognito,
      platform,
      searchEngineId: this.callbacks.getSettings().search.defaultEngineId
    };
  }

  public captureSession(): SavedTabSession {
    const tabs = this.tabManager.getTabStates();
    const activeId = this.tabManager.getActiveTabId();
    const activeIndex = Math.max(
      0,
      tabs.findIndex((t) => t.id === activeId)
    );
    return {
      tabs: tabs.map((t) => ({
        url: t.url,
        title: t.title,
        pinned: t.pinned,
        muted: t.muted
      })),
      activeIndex,
      savedAt: Date.now()
    };
  }

  public getOverlayState(): OverlayState {
    return this.currentOverlayState;
  }

  public setViewportBounds(rect: Rect): void {
    this.viewportRect = clampRect(rect);
    this.tabManager.updateViewportBounds(this.viewportRect);
    if (this.overlayVisible && this.overlayKind === 'find' && this.overlayView) {
      this.overlayView.setBounds(this.computeFindOverlayBounds());
    }
    this.raiseOverlay();
  }

  public openOmniboxOverlay(bounds: Rect, payload: OmniboxOverlayPayload): void {
    const view = this.ensureOverlayView();
    const clamped = clampRect(bounds);
    this.overlayKind = 'omnibox';
    view.setBounds(clamped);
    const state: OverlayState = {
      kind: 'omnibox',
      bounds: clamped,
      payload
    };
    this.currentOverlayState = state;
    this.sendToWebContents(view.webContents, IPC_CHANNELS.EVENT_OVERLAY_STATE, state);
    if (!this.overlayVisible) {
      this.overlayVisible = true;
      view.setVisible(true);
    }
    this.raiseOverlay();
  }

  public updateOmniboxOverlay(bounds: Rect, payload: OmniboxOverlayPayload): void {
    if (!this.overlayVisible || this.overlayKind !== 'omnibox' || !this.overlayView) {
      this.openOmniboxOverlay(bounds, payload);
      return;
    }
    const clamped = clampRect(bounds);
    this.overlayView.setBounds(clamped);
    const state: OverlayState = {
      kind: 'omnibox',
      bounds: clamped,
      payload
    };
    this.currentOverlayState = state;
    this.sendToWebContents(this.overlayView.webContents, IPC_CHANNELS.EVENT_OVERLAY_STATE, state);
  }

  public openPanelOverlay(
    kind: Exclude<OverlayKind, 'none' | 'omnibox'>,
    bounds: Rect,
    payload: OverlayPayload = null
  ): void {
    if (
      this.overlayVisible &&
      this.overlayKind === kind &&
      kind !== 'find' &&
      kind !== 'bookmark-edit'
    ) {
      this.closeOverlay();
      return;
    }
    const view = this.ensureOverlayView();
    const clamped = clampRect(bounds);
    this.overlayKind = kind;
    view.setBounds(clamped);
    const state: OverlayState = { kind, bounds: clamped, payload };
    this.currentOverlayState = state;
    this.sendToWebContents(view.webContents, IPC_CHANNELS.EVENT_OVERLAY_STATE, state);
    this.overlayVisible = true;
    view.setVisible(true);
    this.raiseOverlay();
    if (!view.webContents.isDestroyed()) {
      view.webContents.focus();
    }
  }

  public openFindOverlay(): void {
    this.extensionPopup.close();
    const bounds = this.computeFindOverlayBounds();
    this.openPanelOverlay('find', bounds, { initialQuery: '' });
  }

  public openCommandPalette(): void {
    this.extensionPopup.close();
    const { width, height } = this.win.getContentBounds();
    this.openPanelOverlay('command-palette', { x: 0, y: 0, width, height }, null);
  }

  public openBookmarkEditor(payload: BookmarkEditOverlayPayload): void {
    this.extensionPopup.close();
    const { width, height } = this.win.getContentBounds();
    this.openPanelOverlay('bookmark-edit', { x: 0, y: 0, width, height }, payload);
  }

  public closeOverlay(): void {
    this.extensionPopup.close();
    if (!this.overlayVisible) return;
    if (this.overlayKind === 'find') {
      this.tabManager.stopFindInPage();
    }
    this.overlayVisible = false;
    this.overlayKind = 'none';
    const state: OverlayState = {
      kind: 'none',
      bounds: null,
      payload: null
    };
    this.currentOverlayState = state;
    if (this.overlayView && !this.overlayView.webContents.isDestroyed()) {
      this.sendToWebContents(this.overlayView.webContents, IPC_CHANNELS.EVENT_OVERLAY_STATE, state);
      this.overlayView.setVisible(false);
    }
    this.scheduleOverlayDispose();
  }

  public applyTheme(theme: ResolvedTheme): void {
    if (this.win.isDestroyed()) return;

    this.win.setBackgroundColor(theme.tokens.surfaceContainer);

    if (process.platform === 'win32') {
      try {
        this.win.setTitleBarOverlay({
          color: theme.tokens.surfaceContainer,
          symbolColor: theme.tokens.onSurface,
          height: theme.config.density === 'compact' ? 34 : 40
        });
      } catch {
        // ignore if unsupported
      }
    }

    this.sendThemeToWebContents(this.shellView.webContents, theme);
    if (this.overlayView && !this.overlayView.webContents.isDestroyed()) {
      this.sendThemeToWebContents(this.overlayView.webContents, theme);
    }
    for (const wc of this.tabManager.getInternalWebContents()) {
      this.sendThemeToWebContents(wc, theme);
    }
  }

  public applySettings(settings: BrowserSettings): void {
    if (this.win.isDestroyed()) return;
    this.sendSettingsToWebContents(this.shellView.webContents, settings);
    if (this.overlayView && !this.overlayView.webContents.isDestroyed()) {
      this.sendSettingsToWebContents(this.overlayView.webContents, settings);
    }
    for (const wc of this.tabManager.getInternalWebContents()) {
      this.sendSettingsToWebContents(wc, settings);
    }
    this.tabManager.sweepIdleTabs();
    this.broadcastWindowState();
  }

  public broadcastBookmarks(nodes: BookmarkNode[]): void {
    this.sendToShell(IPC_CHANNELS.EVENT_BOOKMARKS_CHANGED, nodes);
    if (this.overlayView && !this.overlayView.webContents.isDestroyed()) {
      this.sendToWebContents(
        this.overlayView.webContents,
        IPC_CHANNELS.EVENT_BOOKMARKS_CHANGED,
        nodes
      );
    }
    for (const wc of this.tabManager.getInternalWebContents()) {
      this.sendToWebContents(wc, IPC_CHANNELS.EVENT_BOOKMARKS_CHANGED, nodes);
    }
  }

  public broadcastDownloads(items: DownloadItemRecord[]): void {
    this.sendToShell(IPC_CHANNELS.EVENT_DOWNLOADS_CHANGED, items);
    if (this.overlayView && !this.overlayView.webContents.isDestroyed()) {
      this.sendToWebContents(
        this.overlayView.webContents,
        IPC_CHANNELS.EVENT_DOWNLOADS_CHANGED,
        items
      );
    }
    for (const wc of this.tabManager.getInternalWebContents()) {
      this.sendToWebContents(wc, IPC_CHANNELS.EVENT_DOWNLOADS_CHANGED, items);
    }
  }

  public broadcastExtensions(state: ExtensionsState): void {
    this.sendToShell(IPC_CHANNELS.EVENT_EXTENSIONS_CHANGED, state);
    if (this.overlayView && !this.overlayView.webContents.isDestroyed()) {
      this.sendToWebContents(
        this.overlayView.webContents,
        IPC_CHANNELS.EVENT_EXTENSIONS_CHANGED,
        state
      );
    }
    for (const wc of this.tabManager.getInternalWebContents()) {
      this.sendToWebContents(wc, IPC_CHANNELS.EVENT_EXTENSIONS_CHANGED, state);
    }
  }

  public isShellOrOverlay(wc: WebContents): boolean {
    return (
      wc === this.shellView.webContents ||
      (this.overlayView !== null && wc === this.overlayView.webContents)
    );
  }

  public isInternalTab(wc: WebContents): boolean {
    const id = this.tabManager.getTabIdByWebContents(wc);
    if (!id) return false;
    return Boolean(this.tabManager.getTabRecord(id)?.isInternal);
  }

  public broadcastWindowState(): void {
    this.sendToShell(IPC_CHANNELS.EVENT_WINDOW_STATE, this.getSnapshot());
  }

  public focusOmnibox(): void {
    if (!this.shellView.webContents.isDestroyed()) {
      this.shellView.webContents.focus();
    }
    this.sendToShell(IPC_CHANNELS.EVENT_FOCUS_OMNIBOX);
  }

  public getSearchEngineId(): string {
    return this.callbacks.getSettings().search.defaultEngineId;
  }

  public getCustomSearch(): { name?: string; urlTemplate?: string } {
    const { customEngineName, customEngineUrl } = this.callbacks.getSettings().search;
    return { name: customEngineName, urlTemplate: customEngineUrl };
  }

  public getTabsSnapshot(): TabState[] {
    return this.tabManager.getTabStates();
  }

  private computeFindOverlayBounds(): Rect {
    const width = 368;
    const height = 60;
    const x = Math.max(8, this.viewportRect.x + this.viewportRect.width - width - 16);
    const y = Math.max(8, this.viewportRect.y + 12);
    return clampRect({ x, y, width, height });
  }

  private emitSessionSnapshot(): void {
    if (this.isIncognito || this.isInitializing || this.isClosing || this.win.isDestroyed()) {
      return;
    }
    const snapshot = this.captureSession();
    if (snapshot.tabs.length > 0) {
      this.callbacks.onSessionChanged(this, snapshot);
    }
  }

  private raiseOverlay(): void {
    if (this.overlayVisible && this.overlayView && !this.win.isDestroyed()) {
      this.win.contentView.addChildView(this.overlayView);
    }
    this.extensionPopup.raise();
  }

  private ensureOverlayView(): WebContentsView {
    if (this.overlayIdleTimer) {
      clearTimeout(this.overlayIdleTimer);
      this.overlayIdleTimer = null;
    }
    if (this.overlayView && !this.overlayView.webContents.isDestroyed()) {
      return this.overlayView;
    }

    const shellPreload = join(__dirname, '../preload/shell.js');
    const view = new WebContentsView({
      webPreferences: {
        session: this.session,
        preload: shellPreload,
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        spellcheck: false,
        backgroundThrottling: true
      }
    });
    view.setBackgroundColor('#00000000');
    view.setVisible(false);
    this.win.contentView.addChildView(view);

    view.webContents.on('preload-error', (_event, preloadPath, error) => {
      console.error('[Nori] Overlay preload error:', preloadPath, error);
    });
    view.webContents.on('did-finish-load', () => {
      this.sendThemeToWebContents(
        view.webContents,
        this.callbacks.getResolvedTheme(this.isIncognito)
      );
      this.sendSettingsToWebContents(view.webContents, this.callbacks.getSettings());
      this.sendToWebContents(
        view.webContents,
        IPC_CHANNELS.EVENT_OVERLAY_STATE,
        this.currentOverlayState
      );
    });
    view.webContents.on('before-input-event', (event, input) => {
      if (input.type === 'keyDown') {
        this.handleShortcut(input, event);
      }
    });

    this.overlayView = view;
    void this.loadEntry(view, 'overlay/index.html');
    return view;
  }

  private disposeOverlayView(): void {
    if (this.overlayIdleTimer) {
      clearTimeout(this.overlayIdleTimer);
      this.overlayIdleTimer = null;
    }
    if (!this.overlayView) return;
    const view = this.overlayView;
    this.overlayView = null;
    try {
      this.win.contentView.removeChildView(view);
    } catch {
      // ignore
    }
    if (!view.webContents.isDestroyed()) {
      view.webContents.close();
    }
  }

  private scheduleOverlayDispose(): void {
    if (this.overlayIdleTimer) {
      clearTimeout(this.overlayIdleTimer);
    }
    this.overlayIdleTimer = setTimeout(() => {
      this.overlayIdleTimer = null;
      if (!this.overlayVisible) {
        this.disposeOverlayView();
      }
    }, 60_000);
  }

  private sendToShell(channel: string, payload?: unknown): void {
    this.sendToWebContents(this.shellView.webContents, channel, payload);
  }

  private sendThemeToWebContents(wc: WebContents, theme: ResolvedTheme): void {
    this.sendToWebContents(wc, IPC_CHANNELS.EVENT_THEME_CHANGED, theme);
  }

  private sendSettingsToWebContents(wc: WebContents, settings: BrowserSettings): void {
    this.sendToWebContents(wc, IPC_CHANNELS.EVENT_SETTINGS_CHANGED, settings);
  }

  private sendToWebContents(wc: WebContents, channel: string, payload?: unknown): void {
    if (wc.isDestroyed()) return;
    if (payload === undefined) {
      wc.send(channel);
    } else {
      wc.send(channel, payload);
    }
  }

  private async loadEntry(view: WebContentsView, relativeHtml: string): Promise<void> {
    const devServerUrl = process.env['ELECTRON_RENDERER_URL'];
    if (devServerUrl) {
      const base = devServerUrl.replace(/\/$/, '');
      await view.webContents.loadURL(`${base}/${relativeHtml}`);
    } else {
      await view.webContents.loadFile(join(__dirname, '../renderer', relativeHtml));
    }
  }

  private syncShellBounds(): void {
    if (this.win.isDestroyed()) return;
    const { width, height } = this.win.getContentBounds();
    this.shellView.setBounds({ x: 0, y: 0, width, height });
  }

  private attachWindowListeners(): void {
    this.win.on('resize', () => {
      this.syncShellBounds();
      if (this.overlayVisible && this.overlayKind !== 'find') {
        this.closeOverlay();
      }
    });

    this.win.on('maximize', () => this.broadcastWindowState());
    this.win.on('unmaximize', () => this.broadcastWindowState());
    this.win.on('enter-full-screen', () => this.broadcastWindowState());
    this.win.on('leave-full-screen', () => this.broadcastWindowState());
    this.win.on('focus', () => this.broadcastWindowState());
    this.win.on('blur', () => {
      if (this.overlayVisible && this.overlayKind !== 'find') {
        this.closeOverlay();
      }
      this.broadcastWindowState();
    });

    this.win.on('close', () => {
      this.isClosing = true;
    });

    this.win.on('closed', () => {
      this.extensionPopup.close();
      this.tabManager.destroyAll();
      if (!this.shellView.webContents.isDestroyed()) {
        this.shellView.webContents.close();
      }
      this.disposeOverlayView();
      this.callbacks.onClosed(this);
    });
  }

  private attachShellListeners(): void {
    this.shellView.webContents.on('preload-error', (_event, preloadPath, error) => {
      console.error('[Nori] Shell preload error:', preloadPath, error);
    });

    this.shellView.webContents.on('did-finish-load', () => {
      this.applyTheme(this.callbacks.getResolvedTheme(this.isIncognito));
      this.applySettings(this.callbacks.getSettings());
    });

    this.shellView.webContents.on('before-input-event', (event, input) => {
      if (input.type === 'keyDown') {
        this.handleShortcut(input, event);
      }
    });
  }

  private handleShortcut(input: Electron.Input, event: Electron.Event): void {
    const primaryMod = process.platform === 'darwin' ? input.meta : input.control;
    const key = input.key.toLowerCase();

    if (key === 'f12') {
      event.preventDefault();
      this.tabManager.toggleDevTools();
      return;
    }

    if (key === 'f5') {
      event.preventDefault();
      this.tabManager.reload(primaryMod || input.shift);
      return;
    }

    if (key === 'escape' && (this.overlayVisible || this.extensionPopup.isOpen())) {
      event.preventDefault();
      this.closeOverlay();
      return;
    }

    if (input.alt && !primaryMod) {
      if (key === 'arrowleft') {
        event.preventDefault();
        this.tabManager.goBack();
        return;
      }
      if (key === 'arrowright') {
        event.preventDefault();
        this.tabManager.goForward();
        return;
      }
      if (key === 'd') {
        event.preventDefault();
        this.focusOmnibox();
        return;
      }
    }

    if (!primaryMod) return;

    if (key === 'n' && input.shift) {
      event.preventDefault();
      this.callbacks.onOpenIncognitoWindow();
      return;
    }

    if (key === 'n' && !input.shift) {
      event.preventDefault();
      this.callbacks.onOpenNewWindow();
      return;
    }

    if (key === 'b' && input.shift) {
      event.preventDefault();
      this.callbacks.onToggleBookmarksBar();
      return;
    }

    if ((key === 'k' && !input.shift) || (key === 'p' && input.shift)) {
      event.preventDefault();
      this.openCommandPalette();
      return;
    }

    if (key === 's' && input.shift) {
      event.preventDefault();
      this.tabManager.toggleSplitView();
      return;
    }

    if (key === 'f' && !input.shift) {
      event.preventDefault();
      this.openFindOverlay();
      return;
    }

    if (key === 'h' && !input.shift) {
      event.preventDefault();
      this.tabManager.createTab({ url: NORI_URLS.history, active: true });
      return;
    }

    if (key === 'j' && !input.shift) {
      event.preventDefault();
      this.tabManager.createTab({ url: NORI_URLS.downloads, active: true });
      return;
    }

    if (key === 't' && input.shift) {
      event.preventDefault();
      this.tabManager.reopenClosedTab();
      return;
    }

    if (key === 't' && !input.shift) {
      event.preventDefault();
      this.tabManager.createTab({ url: NORI_URLS.newtab, active: true });
      this.focusOmnibox();
      return;
    }

    if (key === 'w' && !input.shift) {
      event.preventDefault();
      const activeId = this.tabManager.getActiveTabId();
      if (activeId) this.tabManager.closeTab(activeId);
      return;
    }

    if (key === 'l' && !input.shift) {
      event.preventDefault();
      this.focusOmnibox();
      return;
    }

    if (key === 'r') {
      event.preventDefault();
      this.tabManager.reload(input.shift);
      return;
    }

    if (key === 'tab') {
      event.preventDefault();
      this.tabManager.activateRelativeTab(input.shift ? -1 : 1);
      return;
    }

    if (key === '=' || key === '+') {
      event.preventDefault();
      this.tabManager.zoom('in');
      return;
    }

    if (key === '-') {
      event.preventDefault();
      this.tabManager.zoom('out');
      return;
    }

    if (key === '0') {
      event.preventDefault();
      this.tabManager.zoom('reset');
      return;
    }

    if (/^[1-9]$/.test(key) && !input.shift) {
      event.preventDefault();
      this.tabManager.activateTabByPosition(Number(key));
    }
  }
}
