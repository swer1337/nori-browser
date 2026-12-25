import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron';
import { IPC_CHANNELS } from '@shared/ipc/channels';
import type { NoriInternalAPI, Unsubscribe } from '@shared/ipc/contracts';
import type { BookmarkNode } from '@shared/types/bookmark';
import type { DownloadItemRecord } from '@shared/types/download';
import type { ExtensionsState } from '@shared/types/extension';
import type { BrowserSettings } from '@shared/types/settings';
import type { ResolvedTheme } from '@shared/types/theme';

function subscribe<T>(channel: string, cb: (payload: T) => void): Unsubscribe {
  const handler = (_event: IpcRendererEvent, payload: T): void => cb(payload);
  ipcRenderer.on(channel, handler);
  return () => ipcRenderer.removeListener(channel, handler);
}

if (window.location.protocol === 'nori:') {
  const api: NoriInternalAPI = {
    getTheme: () => ipcRenderer.invoke(IPC_CHANNELS.THEME_GET),
    setThemeMode: (mode) => ipcRenderer.invoke(IPC_CHANNELS.THEME_SET_MODE, mode),
    getSettings: () => ipcRenderer.invoke(IPC_CHANNELS.SETTINGS_GET),
    updateSettings: (patch) => ipcRenderer.invoke(IPC_CHANNELS.SETTINGS_UPDATE, patch),
    resetSettings: () => ipcRenderer.invoke(IPC_CHANNELS.SETTINGS_RESET),
    isIncognitoWindow: () => ipcRenderer.invoke(IPC_CHANNELS.WINDOW_IS_INCOGNITO),
    openIncognitoWindow: () => ipcRenderer.invoke(IPC_CHANNELS.WINDOW_NEW_INCOGNITO),

    // Bookmarks
    listBookmarks: () => ipcRenderer.invoke(IPC_CHANNELS.BOOKMARKS_LIST),
    createBookmark: (input) => ipcRenderer.invoke(IPC_CHANNELS.BOOKMARKS_CREATE, input),
    updateBookmark: (input) => ipcRenderer.invoke(IPC_CHANNELS.BOOKMARKS_UPDATE, input),
    deleteBookmark: (id) => ipcRenderer.invoke(IPC_CHANNELS.BOOKMARKS_DELETE, id),

    // History
    queryHistory: (query) => ipcRenderer.invoke(IPC_CHANNELS.HISTORY_QUERY, query),
    deleteHistoryItem: (id) => ipcRenderer.invoke(IPC_CHANNELS.HISTORY_DELETE_ITEM, id),
    clearHistory: (range) => ipcRenderer.invoke(IPC_CHANNELS.HISTORY_CLEAR, range),

    // Downloads
    listDownloads: () => ipcRenderer.invoke(IPC_CHANNELS.DOWNLOADS_LIST),
    pauseDownload: (id) => ipcRenderer.invoke(IPC_CHANNELS.DOWNLOADS_PAUSE, id),
    resumeDownload: (id) => ipcRenderer.invoke(IPC_CHANNELS.DOWNLOADS_RESUME, id),
    cancelDownload: (id) => ipcRenderer.invoke(IPC_CHANNELS.DOWNLOADS_CANCEL, id),
    openDownload: (id) => ipcRenderer.invoke(IPC_CHANNELS.DOWNLOADS_OPEN, id),
    showDownloadInFolder: (id) => ipcRenderer.invoke(IPC_CHANNELS.DOWNLOADS_SHOW_IN_FOLDER, id),
    removeDownload: (id) => ipcRenderer.invoke(IPC_CHANNELS.DOWNLOADS_REMOVE, id),
    clearFinishedDownloads: () => ipcRenderer.invoke(IPC_CHANNELS.DOWNLOADS_CLEAR_FINISHED),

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
    openExtensionOptions: (id) => ipcRenderer.invoke(IPC_CHANNELS.EXTENSIONS_OPEN_OPTIONS, id),

    // Wallpaper & Privacy & App
    pickWallpaper: () => ipcRenderer.invoke(IPC_CHANNELS.WALLPAPER_PICK),
    clearWallpaper: () => ipcRenderer.invoke(IPC_CHANNELS.WALLPAPER_CLEAR),
    clearBrowsingData: (options) => ipcRenderer.invoke(IPC_CHANNELS.PRIVACY_CLEAR_DATA, options),
    getAppInfo: () => ipcRenderer.invoke(IPC_CHANNELS.APP_GET_INFO),
    openUserDataFolder: () => ipcRenderer.invoke(IPC_CHANNELS.APP_OPEN_USER_DATA),
    getMemoryStats: () => ipcRenderer.invoke(IPC_CHANNELS.APP_GET_MEMORY_STATS),
    discardInactiveTabs: () => ipcRenderer.invoke(IPC_CHANNELS.TABS_DISCARD_INACTIVE),
    navigate: (input) => ipcRenderer.invoke(IPC_CHANNELS.NAV_GO, { input }),
    createTab: (url) => ipcRenderer.invoke(IPC_CHANNELS.TABS_CREATE, { url, active: true }),

    // Events
    onThemeChanged: (cb) => subscribe<ResolvedTheme>(IPC_CHANNELS.EVENT_THEME_CHANGED, cb),
    onSettingsChanged: (cb) => subscribe<BrowserSettings>(IPC_CHANNELS.EVENT_SETTINGS_CHANGED, cb),
    onBookmarksChanged: (cb) => subscribe<BookmarkNode[]>(IPC_CHANNELS.EVENT_BOOKMARKS_CHANGED, cb),
    onDownloadsChanged: (cb) =>
      subscribe<DownloadItemRecord[]>(IPC_CHANNELS.EVENT_DOWNLOADS_CHANGED, cb),
    onExtensionsChanged: (cb) =>
      subscribe<ExtensionsState>(IPC_CHANNELS.EVENT_EXTENSIONS_CHANGED, cb)
  };

  contextBridge.exposeInMainWorld('noriInternal', api);
}
