import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron';
import { IPC_CHANNELS } from '@shared/ipc/channels';
import type { NoriShellAPI, Unsubscribe } from '@shared/ipc/contracts';
import type { BookmarkNode } from '@shared/types/bookmark';
import type { DownloadItemRecord } from '@shared/types/download';
import type { ExtensionsState } from '@shared/types/extension';
import type { FindResult, OverlayState } from '@shared/types/overlay';
import type { BrowserSettings } from '@shared/types/settings';
import type { TabState, WindowSnapshot } from '@shared/types/tab';
import type { ResolvedTheme } from '@shared/types/theme';

function subscribe<T>(channel: string, cb: (payload: T) => void): Unsubscribe {
  const handler = (_event: IpcRendererEvent, payload: T): void => cb(payload);
  ipcRenderer.on(channel, handler);
  return () => ipcRenderer.removeListener(channel, handler);
}

const api: NoriShellAPI = {
  // Window
  minimizeWindow: () => ipcRenderer.invoke(IPC_CHANNELS.WINDOW_MINIMIZE),
  toggleMaximizeWindow: () => ipcRenderer.invoke(IPC_CHANNELS.WINDOW_TOGGLE_MAXIMIZE),
  closeWindow: () => ipcRenderer.invoke(IPC_CHANNELS.WINDOW_CLOSE),
  getWindowSnapshot: () => ipcRenderer.invoke(IPC_CHANNELS.WINDOW_GET_SNAPSHOT),
  openNewWindow: () => ipcRenderer.invoke(IPC_CHANNELS.WINDOW_NEW),
  openIncognitoWindow: () => ipcRenderer.invoke(IPC_CHANNELS.WINDOW_NEW_INCOGNITO),

  // Layout
  setViewportBounds: (rect) => ipcRenderer.invoke(IPC_CHANNELS.LAYOUT_SET_VIEWPORT, rect),

  // Tabs
  createTab: (options) => ipcRenderer.invoke(IPC_CHANNELS.TABS_CREATE, options),
  activateTab: (tabId) => ipcRenderer.invoke(IPC_CHANNELS.TABS_ACTIVATE, tabId),
  closeTab: (tabId) => ipcRenderer.invoke(IPC_CHANNELS.TABS_CLOSE, tabId),
  duplicateTab: (tabId) => ipcRenderer.invoke(IPC_CHANNELS.TABS_DUPLICATE, tabId),
  reopenClosedTab: () => ipcRenderer.invoke(IPC_CHANNELS.TABS_REOPEN_CLOSED),
  updateTab: (options) => ipcRenderer.invoke(IPC_CHANNELS.TABS_UPDATE, options),
  reorderTab: (tabId, newIndex) =>
    ipcRenderer.invoke(IPC_CHANNELS.TABS_REORDER, { tabId, newIndex }),
  showTabContextMenu: (tabId) => ipcRenderer.invoke(IPC_CHANNELS.TABS_CONTEXT_MENU, tabId),
  discardTab: (tabId) => ipcRenderer.invoke(IPC_CHANNELS.TABS_DISCARD, tabId),
  discardInactiveTabs: () => ipcRenderer.invoke(IPC_CHANNELS.TABS_DISCARD_INACTIVE),

  // Tab Groups
  createTabGroup: (tabId, title, color) =>
    ipcRenderer.invoke(IPC_CHANNELS.TABS_GROUP_CREATE, { tabId, title, color }),
  updateTabGroup: (groupId, patch) =>
    ipcRenderer.invoke(IPC_CHANNELS.TABS_GROUP_UPDATE, { groupId, ...patch }),
  deleteTabGroup: (groupId) => ipcRenderer.invoke(IPC_CHANNELS.TABS_GROUP_DELETE, groupId),
  setTabGroup: (tabId, groupId) =>
    ipcRenderer.invoke(IPC_CHANNELS.TABS_SET_GROUP, { tabId, groupId }),

  // Split View
  toggleSplitView: (secondaryTabId) =>
    ipcRenderer.invoke(IPC_CHANNELS.TABS_SPLIT_TOGGLE, secondaryTabId),
  setSplitRatio: (ratio) => ipcRenderer.invoke(IPC_CHANNELS.TABS_SPLIT_SET_RATIO, ratio),
  swapSplitPanes: () => ipcRenderer.invoke(IPC_CHANNELS.TABS_SPLIT_SWAP),
  setSplitActivePane: (pane) =>
    ipcRenderer.invoke(IPC_CHANNELS.TABS_SPLIT_SET_ACTIVE_PANE, pane),

  // Navigation & Page
  navigate: (input, tabId) => ipcRenderer.invoke(IPC_CHANNELS.NAV_GO, { input, tabId }),
  goBack: () => ipcRenderer.invoke(IPC_CHANNELS.NAV_BACK),
  goForward: () => ipcRenderer.invoke(IPC_CHANNELS.NAV_FORWARD),
  reload: (hard = false) => ipcRenderer.invoke(IPC_CHANNELS.NAV_RELOAD, hard),
  stop: () => ipcRenderer.invoke(IPC_CHANNELS.NAV_STOP),
  goHome: () => ipcRenderer.invoke(IPC_CHANNELS.NAV_HOME),
  zoom: (action, factor) => ipcRenderer.invoke(IPC_CHANNELS.PAGE_ZOOM, { action, factor }),
  toggleDevTools: () => ipcRenderer.invoke(IPC_CHANNELS.PAGE_DEVTOOLS),
  togglePictureInPicture: () => ipcRenderer.invoke(IPC_CHANNELS.PAGE_PIP),
  findInPage: (text, options) =>
    ipcRenderer.invoke(IPC_CHANNELS.PAGE_FIND, { text, ...(options ?? {}) }),
  stopFindInPage: () => ipcRenderer.invoke(IPC_CHANNELS.PAGE_FIND_STOP),

  // Omnibox & Overlay
  suggestOmnibox: (query) => ipcRenderer.invoke(IPC_CHANNELS.OMNIBOX_SUGGEST, query),
  submitOmniboxSuggestion: (suggestion) =>
    ipcRenderer.invoke(IPC_CHANNELS.OMNIBOX_SUBMIT_SUGGESTION, suggestion),
  openOmniboxOverlay: (bounds, query, suggestions, selectedIndex) =>
    ipcRenderer.invoke(IPC_CHANNELS.OVERLAY_OPEN_OMNIBOX, {
      bounds,
      query,
      suggestions,
      selectedIndex
    }),
  updateOmniboxOverlay: (bounds, query, suggestions, selectedIndex) =>
    ipcRenderer.invoke(IPC_CHANNELS.OVERLAY_UPDATE_OMNIBOX, {
      bounds,
      query,
      suggestions,
      selectedIndex
    }),
  openPanelOverlay: (kind, bounds, payload) =>
    ipcRenderer.invoke(IPC_CHANNELS.OVERLAY_OPEN_PANEL, { kind, bounds, payload }),
  openFindOverlay: () => ipcRenderer.invoke(IPC_CHANNELS.OVERLAY_OPEN_FIND),
  openCommandPalette: () => ipcRenderer.invoke(IPC_CHANNELS.OVERLAY_OPEN_COMMAND_PALETTE),
  closeOverlay: () => ipcRenderer.invoke(IPC_CHANNELS.OVERLAY_CLOSE),
  getOverlayState: () => ipcRenderer.invoke(IPC_CHANNELS.OVERLAY_GET_STATE),

  // Theme & Settings
  getTheme: () => ipcRenderer.invoke(IPC_CHANNELS.THEME_GET),
  setThemeMode: (mode) => ipcRenderer.invoke(IPC_CHANNELS.THEME_SET_MODE, mode),
  getSettings: () => ipcRenderer.invoke(IPC_CHANNELS.SETTINGS_GET),
  updateSettings: (patch) => ipcRenderer.invoke(IPC_CHANNELS.SETTINGS_UPDATE, patch),
  resetSettings: () => ipcRenderer.invoke(IPC_CHANNELS.SETTINGS_RESET),

  // Bookmarks
  listBookmarks: () => ipcRenderer.invoke(IPC_CHANNELS.BOOKMARKS_LIST),
  createBookmark: (input) => ipcRenderer.invoke(IPC_CHANNELS.BOOKMARKS_CREATE, input),
  updateBookmark: (input) => ipcRenderer.invoke(IPC_CHANNELS.BOOKMARKS_UPDATE, input),
  deleteBookmark: (id) => ipcRenderer.invoke(IPC_CHANNELS.BOOKMARKS_DELETE, id),
  toggleCurrentBookmark: () => ipcRenderer.invoke(IPC_CHANNELS.BOOKMARKS_TOGGLE_CURRENT),
  showBookmarkContextMenu: (options) =>
    ipcRenderer.invoke(IPC_CHANNELS.BOOKMARKS_CONTEXT_MENU, options),

  // Downloads
  listDownloads: () => ipcRenderer.invoke(IPC_CHANNELS.DOWNLOADS_LIST),
  pauseDownload: (id) => ipcRenderer.invoke(IPC_CHANNELS.DOWNLOADS_PAUSE, id),
  resumeDownload: (id) => ipcRenderer.invoke(IPC_CHANNELS.DOWNLOADS_RESUME, id),
  cancelDownload: (id) => ipcRenderer.invoke(IPC_CHANNELS.DOWNLOADS_CANCEL, id),
  openDownload: (id) => ipcRenderer.invoke(IPC_CHANNELS.DOWNLOADS_OPEN, id),
  showDownloadInFolder: (id) => ipcRenderer.invoke(IPC_CHANNELS.DOWNLOADS_SHOW_IN_FOLDER, id),
  removeDownload: (id) => ipcRenderer.invoke(IPC_CHANNELS.DOWNLOADS_REMOVE, id),
  clearFinishedDownloads: () => ipcRenderer.invoke(IPC_CHANNELS.DOWNLOADS_CLEAR_FINISHED),

  // Privacy & Permissions
  clearBrowsingData: (options) => ipcRenderer.invoke(IPC_CHANNELS.PRIVACY_CLEAR_DATA, options),
  getSiteInfo: () => ipcRenderer.invoke(IPC_CHANNELS.PRIVACY_GET_SITE_INFO),
  setSitePermission: (origin, kind, decision) =>
    ipcRenderer.invoke(IPC_CHANNELS.PRIVACY_SET_PERMISSION, { origin, kind, decision }),
  toggleShieldForSite: (hostname) =>
    ipcRenderer.invoke(IPC_CHANNELS.PRIVACY_TOGGLE_SHIELD_SITE, { hostname }),

  // Extensions
  getExtensionsState: () => ipcRenderer.invoke(IPC_CHANNELS.EXTENSIONS_GET_STATE),
  loadUnpackedExtension: () => ipcRenderer.invoke(IPC_CHANNELS.EXTENSIONS_LOAD_UNPACKED),
  toggleExtension: (id, enabled) =>
    ipcRenderer.invoke(IPC_CHANNELS.EXTENSIONS_TOGGLE, { id, enabled }),
  reloadExtension: (id) => ipcRenderer.invoke(IPC_CHANNELS.EXTENSIONS_RELOAD, id),
  removeExtension: (id) => ipcRenderer.invoke(IPC_CHANNELS.EXTENSIONS_REMOVE, id),
  setExtensionPinned: (id, pinned) =>
    ipcRenderer.invoke(IPC_CHANNELS.EXTENSIONS_SET_PINNED, { id, pinned }),
  setExtensionDevMode: (enabled) =>
    ipcRenderer.invoke(IPC_CHANNELS.EXTENSIONS_SET_DEV_MODE, enabled),
  openExtensionPopup: (id, anchor) =>
    ipcRenderer.invoke(IPC_CHANNELS.EXTENSIONS_OPEN_POPUP, { id, anchor }),
  closeExtensionPopup: () => ipcRenderer.invoke(IPC_CHANNELS.EXTENSIONS_CLOSE_POPUP),
  openExtensionOptions: (id) => ipcRenderer.invoke(IPC_CHANNELS.EXTENSIONS_OPEN_OPTIONS, id),

  // Wallpaper & App
  pickWallpaper: () => ipcRenderer.invoke(IPC_CHANNELS.WALLPAPER_PICK),
  clearWallpaper: () => ipcRenderer.invoke(IPC_CHANNELS.WALLPAPER_CLEAR),
  getAppInfo: () => ipcRenderer.invoke(IPC_CHANNELS.APP_GET_INFO),
  openUserDataFolder: () => ipcRenderer.invoke(IPC_CHANNELS.APP_OPEN_USER_DATA),
  getMemoryStats: () => ipcRenderer.invoke(IPC_CHANNELS.APP_GET_MEMORY_STATS),

  // Events
  onWindowState: (cb) => subscribe<WindowSnapshot>(IPC_CHANNELS.EVENT_WINDOW_STATE, cb),
  onTabUpdated: (cb) => subscribe<TabState>(IPC_CHANNELS.EVENT_TAB_UPDATED, cb),
  onThemeChanged: (cb) => subscribe<ResolvedTheme>(IPC_CHANNELS.EVENT_THEME_CHANGED, cb),
  onSettingsChanged: (cb) => subscribe<BrowserSettings>(IPC_CHANNELS.EVENT_SETTINGS_CHANGED, cb),
  onBookmarksChanged: (cb) => subscribe<BookmarkNode[]>(IPC_CHANNELS.EVENT_BOOKMARKS_CHANGED, cb),
  onDownloadsChanged: (cb) =>
    subscribe<DownloadItemRecord[]>(IPC_CHANNELS.EVENT_DOWNLOADS_CHANGED, cb),
  onExtensionsChanged: (cb) =>
    subscribe<ExtensionsState>(IPC_CHANNELS.EVENT_EXTENSIONS_CHANGED, cb),
  onFindResult: (cb) => subscribe<FindResult>(IPC_CHANNELS.EVENT_FIND_RESULT, cb),
  onOverlayState: (cb) => subscribe<OverlayState>(IPC_CHANNELS.EVENT_OVERLAY_STATE, cb),
  onFocusOmnibox: (cb) => {
    const handler = (): void => cb();
    ipcRenderer.on(IPC_CHANNELS.EVENT_FOCUS_OMNIBOX, handler);
    return () => ipcRenderer.removeListener(IPC_CHANNELS.EVENT_FOCUS_OMNIBOX, handler);
  }
};

contextBridge.exposeInMainWorld('noriShell', api);
