import type {
  BookmarkNode,
  CreateBookmarkInput,
  UpdateBookmarkInput
} from '../types/bookmark';
import type { DownloadItemRecord } from '../types/download';
import type { ExtensionsState } from '../types/extension';
import type {
  HistoryClearRange,
  HistoryEntry,
  HistoryQuery
} from '../types/history';
import type {
  FindResult,
  OmniboxSuggestion,
  OverlayKind,
  OverlayPayload,
  OverlayState,
  Rect
} from '../types/overlay';
import type {
  PermissionDecision,
  SiteInfo,
  SitePermissionKind
} from '../types/permission';
import type {
  AppInfo,
  BrowserSettings,
  BrowserSettingsPatch,
  ClearDataOptions,
  MemoryStats
} from '../types/settings';
import type { TabGroupColor, TabState, WindowSnapshot } from '../types/tab';
import type { ResolvedTheme, ThemeMode } from '../types/theme';

export type Unsubscribe = () => void;

export interface NoriShellAPI {
  // Window
  minimizeWindow(): Promise<void>;
  toggleMaximizeWindow(): Promise<void>;
  closeWindow(): Promise<void>;
  getWindowSnapshot(): Promise<WindowSnapshot>;
  openNewWindow(): Promise<void>;
  openIncognitoWindow(): Promise<void>;

  // Layout
  setViewportBounds(rect: Rect): Promise<void>;

  // Tabs
  createTab(options?: { url?: string; active?: boolean; index?: number }): Promise<TabState>;
  activateTab(tabId: string): Promise<void>;
  closeTab(tabId: string): Promise<void>;
  duplicateTab(tabId: string): Promise<void>;
  reopenClosedTab(): Promise<void>;
  updateTab(options: { tabId: string; pinned?: boolean; muted?: boolean }): Promise<void>;
  reorderTab(tabId: string, newIndex: number): Promise<void>;
  showTabContextMenu(tabId: string): Promise<void>;
  discardTab(tabId: string): Promise<boolean>;
  discardInactiveTabs(): Promise<number>;

  // Tab Groups
  createTabGroup(tabId: string, title?: string, color?: TabGroupColor): Promise<void>;
  updateTabGroup(
    groupId: string,
    patch: { title?: string; color?: TabGroupColor; collapsed?: boolean }
  ): Promise<void>;
  deleteTabGroup(groupId: string): Promise<void>;
  setTabGroup(tabId: string, groupId: string | null): Promise<void>;

  // Split View
  toggleSplitView(secondaryTabId?: string): Promise<void>;
  setSplitRatio(ratio: number): Promise<void>;
  swapSplitPanes(): Promise<void>;
  setSplitActivePane(pane: 'primary' | 'secondary'): Promise<void>;

  // Navigation & Page
  navigate(input: string, tabId?: string): Promise<void>;
  goBack(): Promise<void>;
  goForward(): Promise<void>;
  reload(hard?: boolean): Promise<void>;
  stop(): Promise<void>;
  goHome(): Promise<void>;
  zoom(action: 'in' | 'out' | 'reset' | 'set', factor?: number): Promise<number>;
  toggleDevTools(): Promise<void>;
  togglePictureInPicture(): Promise<boolean>;
  findInPage(
    text: string,
    options?: { forward?: boolean; findNext?: boolean; matchCase?: boolean }
  ): Promise<void>;
  stopFindInPage(): Promise<void>;

  // Omnibox & Overlay
  suggestOmnibox(query: string): Promise<OmniboxSuggestion[]>;
  submitOmniboxSuggestion(suggestion: OmniboxSuggestion): Promise<void>;
  openOmniboxOverlay(
    bounds: Rect,
    query: string,
    suggestions: OmniboxSuggestion[],
    selectedIndex: number
  ): Promise<void>;
  updateOmniboxOverlay(
    bounds: Rect,
    query: string,
    suggestions: OmniboxSuggestion[],
    selectedIndex: number
  ): Promise<void>;
  openPanelOverlay(
    kind: Exclude<OverlayKind, 'none' | 'omnibox'>,
    bounds: Rect,
    payload?: OverlayPayload
  ): Promise<void>;
  openFindOverlay(): Promise<void>;
  openCommandPalette(): Promise<void>;
  closeOverlay(): Promise<void>;
  getOverlayState(): Promise<OverlayState>;

  // Theme & Settings
  getTheme(): Promise<ResolvedTheme>;
  setThemeMode(mode: ThemeMode): Promise<ResolvedTheme>;
  getSettings(): Promise<BrowserSettings>;
  updateSettings(patch: BrowserSettingsPatch): Promise<BrowserSettings>;
  resetSettings(): Promise<BrowserSettings>;

  // Bookmarks
  listBookmarks(): Promise<BookmarkNode[]>;
  createBookmark(input: CreateBookmarkInput): Promise<BookmarkNode>;
  updateBookmark(input: UpdateBookmarkInput): Promise<BookmarkNode | null>;
  deleteBookmark(id: string): Promise<void>;
  toggleCurrentBookmark(): Promise<boolean>;
  showBookmarkContextMenu(options?: { nodeId?: string; parentId?: string }): Promise<void>;

  // Downloads
  listDownloads(): Promise<DownloadItemRecord[]>;
  pauseDownload(id: string): Promise<void>;
  resumeDownload(id: string): Promise<void>;
  cancelDownload(id: string): Promise<void>;
  openDownload(id: string): Promise<void>;
  showDownloadInFolder(id: string): Promise<void>;
  removeDownload(id: string): Promise<void>;
  clearFinishedDownloads(): Promise<void>;

  // Privacy & Permissions
  clearBrowsingData(options: ClearDataOptions): Promise<void>;
  getSiteInfo(): Promise<SiteInfo | null>;
  setSitePermission(
    origin: string,
    kind: SitePermissionKind,
    decision: PermissionDecision
  ): Promise<SiteInfo | null>;
  toggleShieldForSite(hostname: string): Promise<SiteInfo | null>;

  // Extensions
  getExtensionsState(): Promise<ExtensionsState>;
  loadUnpackedExtension(): Promise<ExtensionsState>;
  toggleExtension(id: string, enabled: boolean): Promise<ExtensionsState>;
  reloadExtension(id: string): Promise<ExtensionsState>;
  removeExtension(id: string): Promise<ExtensionsState>;
  setExtensionPinned(id: string, pinned: boolean): Promise<ExtensionsState>;
  setExtensionDevMode(enabled: boolean): Promise<ExtensionsState>;
  openExtensionPopup(id: string, anchor: Rect): Promise<void>;
  closeExtensionPopup(): Promise<void>;
  openExtensionOptions(id: string): Promise<void>;

  // Wallpaper & App
  pickWallpaper(): Promise<string | null>;
  clearWallpaper(): Promise<BrowserSettings>;
  getAppInfo(): Promise<AppInfo>;
  openUserDataFolder(): Promise<void>;
  getMemoryStats(): Promise<MemoryStats>;

  // Events
  onWindowState(cb: (snapshot: WindowSnapshot) => void): Unsubscribe;
  onTabUpdated(cb: (tab: TabState) => void): Unsubscribe;
  onThemeChanged(cb: (theme: ResolvedTheme) => void): Unsubscribe;
  onSettingsChanged(cb: (settings: BrowserSettings) => void): Unsubscribe;
  onBookmarksChanged(cb: (nodes: BookmarkNode[]) => void): Unsubscribe;
  onDownloadsChanged(cb: (items: DownloadItemRecord[]) => void): Unsubscribe;
  onExtensionsChanged(cb: (state: ExtensionsState) => void): Unsubscribe;
  onFindResult(cb: (result: FindResult) => void): Unsubscribe;
  onOverlayState(cb: (state: OverlayState) => void): Unsubscribe;
  onFocusOmnibox(cb: () => void): Unsubscribe;
}

export interface NoriInternalAPI {
  getTheme(): Promise<ResolvedTheme>;
  setThemeMode(mode: ThemeMode): Promise<ResolvedTheme>;
  getSettings(): Promise<BrowserSettings>;
  updateSettings(patch: BrowserSettingsPatch): Promise<BrowserSettings>;
  resetSettings(): Promise<BrowserSettings>;
  isIncognitoWindow(): Promise<boolean>;
  openIncognitoWindow(): Promise<void>;

  // Bookmarks
  listBookmarks(): Promise<BookmarkNode[]>;
  createBookmark(input: CreateBookmarkInput): Promise<BookmarkNode>;
  updateBookmark(input: UpdateBookmarkInput): Promise<BookmarkNode | null>;
  deleteBookmark(id: string): Promise<void>;

  // History
  queryHistory(query?: HistoryQuery): Promise<HistoryEntry[]>;
  deleteHistoryItem(id: string): Promise<void>;
  clearHistory(range: HistoryClearRange): Promise<void>;

  // Downloads
  listDownloads(): Promise<DownloadItemRecord[]>;
  pauseDownload(id: string): Promise<void>;
  resumeDownload(id: string): Promise<void>;
  cancelDownload(id: string): Promise<void>;
  openDownload(id: string): Promise<void>;
  showDownloadInFolder(id: string): Promise<void>;
  removeDownload(id: string): Promise<void>;
  clearFinishedDownloads(): Promise<void>;

  // Extensions
  getExtensionsState(): Promise<ExtensionsState>;
  loadUnpackedExtension(): Promise<ExtensionsState>;
  toggleExtension(id: string, enabled: boolean): Promise<ExtensionsState>;
  reloadExtension(id: string): Promise<ExtensionsState>;
  removeExtension(id: string): Promise<ExtensionsState>;
  setExtensionPinned(id: string, pinned: boolean): Promise<ExtensionsState>;
  setExtensionDevMode(enabled: boolean): Promise<ExtensionsState>;
  openExtensionOptions(id: string): Promise<void>;

  // Wallpaper & Privacy & App
  pickWallpaper(): Promise<string | null>;
  clearWallpaper(): Promise<BrowserSettings>;
  clearBrowsingData(options: ClearDataOptions): Promise<void>;
  getAppInfo(): Promise<AppInfo>;
  openUserDataFolder(): Promise<void>;
  getMemoryStats(): Promise<MemoryStats>;
  discardInactiveTabs(): Promise<number>;
  navigate(input: string): Promise<void>;
  createTab(url?: string): Promise<TabState>;

  // Events
  onThemeChanged(cb: (theme: ResolvedTheme) => void): Unsubscribe;
  onSettingsChanged(cb: (settings: BrowserSettings) => void): Unsubscribe;
  onBookmarksChanged(cb: (nodes: BookmarkNode[]) => void): Unsubscribe;
  onDownloadsChanged(cb: (items: DownloadItemRecord[]) => void): Unsubscribe;
  onExtensionsChanged(cb: (state: ExtensionsState) => void): Unsubscribe;
}
