import { copyFile, mkdir, readdir, unlink } from 'node:fs/promises';
import { extname, join } from 'node:path';
import {
  app,
  dialog,
  nativeTheme,
  shell,
  type BaseWindow,
  type WebContents
} from 'electron';
import { NORI_URLS } from '@shared/constants/urls';
import { resolveTheme } from '@shared/theme/generateTokens';
import type { SiteInfo } from '@shared/types/permission';
import type {
  AppInfo,
  BrowserSettings,
  BrowserSettingsPatch,
  ClearDataOptions,
  MemoryStats,
  SavedTabEntry
} from '@shared/types/settings';
import type { ResolvedTheme, ThemeConfig, ThemeMode } from '@shared/types/theme';
import { DownloadManager } from '../downloads/DownloadManager';
import { ExtensionManager } from '../extensions/ExtensionManager';
import { getWallpapersDir } from '../protocol/noriProtocol';
import { PermissionManager } from '../sessions/PermissionManager';
import { PrivacyShield } from '../sessions/PrivacyShield';
import { SessionManager } from '../sessions/SessionManager';
import { BookmarksStore } from '../storage/BookmarksStore';
import { HistoryStore } from '../storage/HistoryStore';
import { SessionStore } from '../storage/SessionStore';
import { SettingsStore } from '../storage/SettingsStore';
import { BrowserWindowController, type BrowserWindowOptions } from './BrowserWindowController';

const INCOGNITO_THEME: ThemeConfig = {
  mode: 'dark',
  presetId: 'monochrome',
  seedHex: '#5C6066',
  variant: 'monochrome',
  density: 'comfortable',
  autoAccentFromWallpaper: false
};

export class WindowManager {
  public readonly settingsStore = new SettingsStore();
  public readonly sessionStore = new SessionStore();
  public readonly bookmarksStore = new BookmarksStore();
  public readonly historyStore = new HistoryStore();
  public readonly privacyShield = new PrivacyShield();
  public readonly permissionManager = new PermissionManager();
  public readonly downloadManager: DownloadManager;
  public readonly extensionManager: ExtensionManager;

  private readonly windows = new Map<number, BrowserWindowController>();
  private incognitoCounter = 0;

  constructor(private readonly sessionManager: SessionManager) {
    this.downloadManager = new DownloadManager(() => this.broadcastDownloads());
    this.extensionManager = new ExtensionManager((state) => this.broadcastExtensions(state));

    const initial = this.settingsStore.get();
    nativeTheme.themeSource = initial.theme.mode;

    nativeTheme.on('updated', () => {
      if (this.settingsStore.get().theme.mode === 'system') {
        this.broadcastTheme();
      }
    });
  }

  public getSettings(): BrowserSettings {
    return this.settingsStore.get();
  }

  public getResolvedTheme(isIncognito = false): ResolvedTheme {
    if (isIncognito) {
      const density = this.settingsStore.get().theme.density;
      return resolveTheme({ ...INCOGNITO_THEME, density }, true);
    }
    return resolveTheme(this.settingsStore.get().theme, nativeTheme.shouldUseDarkColors);
  }

  public setThemeMode(mode: ThemeMode): ResolvedTheme {
    const next = this.settingsStore.update({ theme: { mode } });
    nativeTheme.themeSource = mode;
    const resolved = this.getResolvedTheme(false);
    this.broadcastTheme();
    this.broadcastSettings(next);
    return resolved;
  }

  public updateSettings(patch: BrowserSettingsPatch): BrowserSettings {
    const next = this.settingsStore.update(patch);
    if (patch.theme?.mode) {
      nativeTheme.themeSource = patch.theme.mode;
    }
    this.broadcastSettings(next);
    if (patch.theme) {
      this.broadcastTheme();
    }
    return next;
  }

  public resetSettings(): BrowserSettings {
    const next = this.settingsStore.reset();
    nativeTheme.themeSource = next.theme.mode;
    this.broadcastSettings(next);
    this.broadcastTheme();
    return next;
  }

  public createInitialWindow(): BrowserWindowController {
    const settings = this.settingsStore.get();

    if (settings.startup.behavior === 'restore') {
      const saved = this.sessionStore.load();
      if (saved.tabs.length > 0) {
        return this.createWindow({
          initialTabs: saved.tabs,
          initialActiveIndex: saved.activeIndex
        });
      }
    }

    if (settings.startup.behavior === 'custom' && settings.startup.customUrls.length > 0) {
      const tabs: SavedTabEntry[] = settings.startup.customUrls.map((url) => ({
        url,
        title: url,
        pinned: false,
        muted: false
      }));
      return this.createWindow({ initialTabs: tabs, initialActiveIndex: 0 });
    }

    return this.createWindow({
      initialTabs: [{ url: NORI_URLS.newtab, title: 'Новая вкладка', pinned: false, muted: false }],
      initialActiveIndex: 0
    });
  }

  public createWindow(options?: BrowserWindowOptions): BrowserWindowController {
    const isIncognito = Boolean(options?.isIncognito);
    const ses = isIncognito
      ? this.sessionManager.createIncognitoSession(++this.incognitoCounter)
      : this.sessionManager.getDefaultSession();

    const controllerRef: { current: BrowserWindowController | null } = { current: null };

    this.downloadManager.attachToSession(ses, isIncognito);
    this.privacyShield.attachToSession(ses, {
      isBlockEnabled: () => this.settingsStore.get().privacy.blockTrackers,
      isDntEnabled: () => this.settingsStore.get().privacy.doNotTrack,
      onBlocked: (wc) => {
        for (const winCtrl of this.windows.values()) {
          winCtrl.tabManager.incrementBlockedCount(wc);
        }
      }
    });
    this.permissionManager.attachToSession(ses, isIncognito, () => {
      return controllerRef.current?.win ?? this.getFirstWindow()?.win ?? null;
    });

    const controller = new BrowserWindowController(
      ses,
      {
        getResolvedTheme: (inc) => this.getResolvedTheme(inc),
        getSettings: () => this.getSettings(),
        onSessionChanged: (ctrl, sessionSnapshot) => {
          const firstRegular = this.getFirstRegularWindow();
          if (firstRegular === ctrl) {
            this.sessionStore.scheduleSave(sessionSnapshot);
          }
        },
        onVisitRecorded: (url, title, favicon) => {
          this.historyStore.recordVisit({ url, title, favicon });
        },
        onVisitMetadataUpdated: (url, title, favicon) => {
          this.historyStore.updateMetadata({ url, title, favicon });
        },
        onOpenNewWindow: () => {
          this.createWindow();
        },
        onOpenIncognitoWindow: () => {
          this.createWindow({ isIncognito: true });
        },
        onToggleBookmarksBar: () => {
          const current = this.settingsStore.get().bookmarksBarVisible;
          this.updateSettings({ bookmarksBarVisible: !current });
        },
        onClosed: (closedCtrl) => {
          this.windows.delete(closedCtrl.id);
          if (closedCtrl.isIncognito) {
            void this.sessionManager.destroyIncognitoSession(closedCtrl.session);
            if (!this.hasAnyIncognitoWindow()) {
              this.downloadManager.cleanupIncognito();
            }
          }
        }
      },
      options
    );

    controllerRef.current = controller;
    this.windows.set(controller.id, controller);
    return controller;
  }

  public getSiteInfoForController(controller: BrowserWindowController): SiteInfo | null {
    const active = controller.tabManager.getActiveRecord();
    if (!active) return null;

    const url = active.state.url;
    let origin = url;
    let hostname = '';
    try {
      const parsed = new URL(url);
      origin = parsed.origin;
      hostname = parsed.hostname;
    } catch {
      return null;
    }

    return {
      origin,
      hostname,
      url,
      security: active.state.security,
      blockedCount: active.state.blockedCount,
      shieldEnabledForSite: this.privacyShield.isSiteShieldEnabled(hostname),
      permissions: this.permissionManager.getPermissionsForOrigin(origin, controller.isIncognito)
    };
  }

  public async initExtensions(): Promise<void> {
    await this.extensionManager.init(this.sessionManager.getDefaultSession());
  }

  public broadcastExtensions(state = this.extensionManager.getState()): void {
    for (const controller of this.windows.values()) {
      controller.broadcastExtensions(state);
    }
  }

  public broadcastBookmarks(): void {
    const nodes = this.bookmarksStore.list();
    for (const controller of this.windows.values()) {
      controller.broadcastBookmarks(nodes);
    }
  }

  public broadcastDownloads(): void {
    for (const controller of this.windows.values()) {
      controller.broadcastDownloads(this.downloadManager.list(controller.isIncognito));
    }
  }

  public async pickWallpaper(ownerWindow: BaseWindow): Promise<string | null> {
    const result = await dialog.showOpenDialog(ownerWindow, {
      title: 'Выбрать обои для новой вкладки',
      properties: ['openFile'],
      filters: [
        {
          name: 'Изображения',
          extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif', 'avif']
        }
      ]
    });

    if (result.canceled || result.filePaths.length === 0) {
      return null;
    }

    const sourcePath = result.filePaths[0];
    const ext = extname(sourcePath).toLowerCase() || '.png';
    const wallpapersDir = getWallpapersDir();
    await mkdir(wallpapersDir, { recursive: true });

    try {
      const existing = await readdir(wallpapersDir);
      await Promise.all(
        existing
          .filter((name) => name.startsWith('custom-'))
          .map((name) => unlink(join(wallpapersDir, name)).catch(() => undefined))
      );
    } catch {
      // ignore cleanup errors
    }

    const targetName = `custom-${Date.now()}${ext}`;
    const targetPath = join(wallpapersDir, targetName);
    await copyFile(sourcePath, targetPath);

    const wallpaperUrl = `nori://wallpaper/${targetName}`;
    this.updateSettings({
      newTab: {
        wallpaperType: 'custom',
        customWallpaperUrl: wallpaperUrl
      }
    });

    return wallpaperUrl;
  }

  public async clearWallpaper(): Promise<BrowserSettings> {
    const wallpapersDir = getWallpapersDir();
    try {
      const existing = await readdir(wallpapersDir);
      await Promise.all(
        existing
          .filter((name) => name.startsWith('custom-'))
          .map((name) => unlink(join(wallpapersDir, name)).catch(() => undefined))
      );
    } catch {
      // folder may not exist
    }

    return this.updateSettings({
      newTab: {
        wallpaperType: 'gradient',
        customWallpaperUrl: null
      }
    });
  }

  public async clearBrowsingData(options: ClearDataOptions): Promise<void> {
    const ses = this.sessionManager.getDefaultSession();
    const tasks: Promise<void>[] = [];

    if (options.cache) {
      tasks.push(ses.clearCache());
    }

    const storages: Array<
      | 'cookies'
      | 'filesystem'
      | 'indexdb'
      | 'localstorage'
      | 'shadercache'
      | 'serviceworkers'
      | 'cachestorage'
    > = [];

    if (options.cookies) storages.push('cookies');
    if (options.storage) {
      storages.push('localstorage', 'indexdb', 'serviceworkers', 'cachestorage');
    }

    if (storages.length > 0) {
      tasks.push(ses.clearStorageData({ storages }));
    }

    await Promise.all(tasks);
  }

  public getAppInfo(): AppInfo {
    return {
      name: 'Nori',
      version: app.getVersion(),
      electronVersion: process.versions.electron ?? 'unknown',
      chromeVersion: process.versions.chrome ?? 'unknown',
      nodeVersion: process.versions.node ?? 'unknown',
      v8Version: process.versions.v8 ?? 'unknown',
      platform: process.platform,
      arch: process.arch,
      userDataPath: app.getPath('userData')
    };
  }

  public async openUserDataFolder(): Promise<void> {
    await shell.openPath(app.getPath('userData'));
  }

  public getMemoryStats(): MemoryStats {
    const metrics = app.getAppMetrics();
    let browserKB = 0;
    let gpuKB = 0;
    let rendererKB = 0;
    let otherKB = 0;

    for (const m of metrics) {
      const kb = m.memory?.workingSetSize ?? 0;
      if (m.type === 'Browser') {
        browserKB += kb;
      } else if (m.type === 'GPU') {
        gpuKB += kb;
      } else if (m.type === 'Tab' || m.type === 'Sandbox helper' || m.type.includes('Renderer')) {
        rendererKB += kb;
      } else {
        otherKB += kb;
      }
    }

    let totalTabs = 0;
    let awakeTabs = 0;
    let sleepingTabs = 0;
    for (const controller of this.windows.values()) {
      const counts = controller.tabManager.getTabCounts();
      totalTabs += counts.total;
      awakeTabs += counts.awake;
      sleepingTabs += counts.sleeping;
    }

    const totalKB = browserKB + gpuKB + rendererKB + otherKB;
    return {
      totalMB: Math.round(totalKB / 1024),
      browserMB: Math.round(browserKB / 1024),
      gpuMB: Math.round(gpuKB / 1024),
      rendererMB: Math.round(rendererKB / 1024),
      otherMB: Math.round(otherKB / 1024),
      processCount: metrics.length,
      totalTabs,
      awakeTabs,
      sleepingTabs
    };
  }

  public discardInactiveTabsAcrossWindows(): number {
    let total = 0;
    for (const controller of this.windows.values()) {
      total += controller.tabManager.discardInactiveTabs(true);
    }
    return total;
  }

  public handleBeforeQuit(): void {
    this.historyStore.flush();

    const firstRegular = this.getFirstRegularWindow();
    if (firstRegular && !firstRegular.win.isDestroyed()) {
      const snapshot = firstRegular.captureSession();
      if (snapshot.tabs.length > 0) {
        this.sessionStore.saveNow(snapshot);
      }
    } else {
      this.sessionStore.flush();
    }

    if (this.settingsStore.get().privacy.clearOnExit) {
      void this.clearBrowsingData({ cache: true, cookies: true, storage: true });
    }
  }

  public findByShellOrOverlay(wc: WebContents): BrowserWindowController | null {
    for (const controller of this.windows.values()) {
      if (controller.isShellOrOverlay(wc)) return controller;
    }
    return null;
  }

  public findByInternalTab(wc: WebContents): BrowserWindowController | null {
    for (const controller of this.windows.values()) {
      if (controller.isInternalTab(wc)) return controller;
    }
    return null;
  }

  public getFirstWindow(): BrowserWindowController | null {
    return this.windows.values().next().value ?? null;
  }

  public getFirstRegularWindow(): BrowserWindowController | null {
    for (const controller of this.windows.values()) {
      if (!controller.isIncognito) return controller;
    }
    return null;
  }

  public getCount(): number {
    return this.windows.size;
  }

  private hasAnyIncognitoWindow(): boolean {
    for (const controller of this.windows.values()) {
      if (controller.isIncognito) return true;
    }
    return false;
  }

  private broadcastTheme(): void {
    for (const controller of this.windows.values()) {
      controller.applyTheme(this.getResolvedTheme(controller.isIncognito));
    }
  }

  private broadcastSettings(settings: BrowserSettings = this.settingsStore.get()): void {
    for (const controller of this.windows.values()) {
      controller.applySettings(settings);
    }
  }
}
