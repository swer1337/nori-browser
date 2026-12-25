import { clipboard, ipcMain, Menu, type IpcMainInvokeEvent } from 'electron';
import {
  buildSearchUrl,
  getSearchEngine,
  looksLikeUrl,
  resolveOmniboxInput
} from '@shared/constants/searchEngines';
import { formatUrlForDisplay, isNoriUrl, NORI_PAGES, NORI_URLS } from '@shared/constants/urls';
import { IPC_CHANNELS } from '@shared/ipc/channels';
import {
  bookmarkContextMenuSchema,
  clearDataSchema,
  createBookmarkSchema,
  createTabGroupSchema,
  createTabSchema,
  extensionPinSchema,
  extensionPopupSchema,
  extensionToggleSchema,
  findInPageSchema,
  historyClearRangeSchema,
  historyQuerySchema,
  navGoSchema,
  nodeIdSchema,
  omniboxQuerySchema,
  omniboxSuggestionSchema,
  openOmniboxOverlaySchema,
  openPanelOverlaySchema,
  rectSchema,
  reorderTabSchema,
  setPermissionSchema,
  setTabGroupSchema,
  settingsPatchSchema,
  splitPaneSchema,
  splitRatioSchema,
  tabIdSchema,
  themeModeSchema,
  toggleShieldSiteSchema,
  updateBookmarkSchema,
  updateTabGroupSchema,
  updateTabSchema,
  zoomActionSchema
} from '@shared/ipc/validators';
import { BOOKMARK_ROOT_BAR } from '@shared/types/bookmark';
import type { OmniboxSuggestion, OverlayPayload } from '@shared/types/overlay';
import type { BrowserWindowController } from '../windows/BrowserWindowController';
import type { WindowManager } from '../windows/WindowManager';

function assertShellController(
  windowManager: WindowManager,
  event: IpcMainInvokeEvent
): BrowserWindowController {
  const controller = windowManager.findByShellOrOverlay(event.sender);
  if (!controller) {
    throw new Error('Unauthorized IPC sender: expected shell or overlay view');
  }
  return controller;
}

function assertInternalController(
  windowManager: WindowManager,
  event: IpcMainInvokeEvent
): BrowserWindowController {
  const frameUrl = event.senderFrame?.url ?? '';
  if (!isNoriUrl(frameUrl)) {
    throw new Error('Unauthorized IPC sender: expected nori:// origin');
  }
  const controller = windowManager.findByInternalTab(event.sender);
  if (!controller) {
    throw new Error('Unauthorized IPC sender: unknown internal tab');
  }
  return controller;
}

function assertShellOrInternalController(
  windowManager: WindowManager,
  event: IpcMainInvokeEvent
): BrowserWindowController {
  const shell = windowManager.findByShellOrOverlay(event.sender);
  if (shell) return shell;
  return assertInternalController(windowManager, event);
}

function buildOmniboxSuggestions(
  windowManager: WindowManager,
  controller: BrowserWindowController,
  rawQuery: string
): OmniboxSuggestion[] {
  const query = rawQuery.trim();
  const lowered = query.toLowerCase();
  const engine = getSearchEngine(
    controller.getSearchEngineId(),
    controller.getCustomSearch()
  );
  const suggestions: OmniboxSuggestion[] = [];
  const seenUrls = new Set<string>();

  if (query) {
    if (looksLikeUrl(query)) {
      const target = resolveOmniboxInput(query, engine.id, controller.getCustomSearch());
      suggestions.push({
        id: `url:${target}`,
        kind: isNoriUrl(target) ? 'internal' : 'url',
        title: query,
        subtitle: `Перейти: ${target}`,
        target,
        icon: isNoriUrl(target) ? 'apps' : 'public'
      });
      seenUrls.add(target);
    } else {
      suggestions.push({
        id: `search:${query}`,
        kind: 'search',
        title: query,
        subtitle: `Искать в ${engine.name}`,
        target: buildSearchUrl(query, engine.id, controller.getCustomSearch()),
        icon: 'search'
      });
    }
  }

  // Open tabs
  const tabs = controller.getTabsSnapshot();
  const matchingTabs = tabs
    .filter((tab) => {
      if (!lowered) return true;
      return (
        tab.title.toLowerCase().includes(lowered) || tab.url.toLowerCase().includes(lowered)
      );
    })
    .slice(0, query ? 3 : 3);

  for (const tab of matchingTabs) {
    if (tab.url === 'nori://newtab/' && !lowered) continue;
    suggestions.push({
      id: `tab:${tab.id}`,
      kind: 'tab',
      title: tab.title || tab.url,
      subtitle: formatUrlForDisplay(tab.url) || 'Новая вкладка',
      target: tab.url,
      tabId: tab.id,
      favicon: tab.favicon,
      icon: 'tab'
    });
    seenUrls.add(tab.url);
  }

  // Bookmarks
  if (lowered) {
    const bookmarkHits = windowManager.bookmarksStore.search(query, 3);
    for (const bm of bookmarkHits) {
      if (!bm.url || seenUrls.has(bm.url)) continue;
      suggestions.push({
        id: `bm:${bm.id}`,
        kind: 'bookmark',
        title: bm.title,
        subtitle: bm.url,
        target: bm.url,
        favicon: bm.favicon ?? null,
        icon: 'star'
      });
      seenUrls.add(bm.url);
    }

    // History (skip in incognito to keep suggestions private or allow read-only? Keep read-only)
    const historyHits = windowManager.historyStore.searchForOmnibox(query, 4);
    for (const item of historyHits) {
      if (seenUrls.has(item.url)) continue;
      suggestions.push({
        id: `hist:${item.id}`,
        kind: 'history',
        title: item.title,
        subtitle: item.url,
        target: item.url,
        favicon: item.favicon,
        icon: 'history'
      });
      seenUrls.add(item.url);
    }
  }

  // Internal pages
  const matchingPages = NORI_PAGES.filter((page) => {
    if (!lowered) return page.key !== 'newtab';
    return (
      page.title.toLowerCase().includes(lowered) ||
      page.url.toLowerCase().includes(lowered) ||
      page.key.toLowerCase().includes(lowered)
    );
  }).slice(0, lowered ? 2 : 4);

  for (const page of matchingPages) {
    if (seenUrls.has(page.url)) continue;
    suggestions.push({
      id: `internal:${page.key}`,
      kind: 'internal',
      title: page.title,
      subtitle: page.description,
      target: page.url,
      icon: page.icon
    });
  }

  return suggestions.slice(0, 8);
}

export function registerIpcHandlers(windowManager: WindowManager): void {
  // Window
  ipcMain.handle(IPC_CHANNELS.WINDOW_MINIMIZE, (event) => {
    assertShellController(windowManager, event).win.minimize();
  });

  ipcMain.handle(IPC_CHANNELS.WINDOW_TOGGLE_MAXIMIZE, (event) => {
    const win = assertShellController(windowManager, event).win;
    if (win.isMaximized()) {
      win.unmaximize();
    } else {
      win.maximize();
    }
  });

  ipcMain.handle(IPC_CHANNELS.WINDOW_CLOSE, (event) => {
    assertShellController(windowManager, event).win.close();
  });

  ipcMain.handle(IPC_CHANNELS.WINDOW_GET_SNAPSHOT, (event) => {
    return assertShellController(windowManager, event).getSnapshot();
  });

  ipcMain.handle(IPC_CHANNELS.WINDOW_NEW, (event) => {
    assertShellOrInternalController(windowManager, event);
    windowManager.createWindow();
  });

  ipcMain.handle(IPC_CHANNELS.WINDOW_NEW_INCOGNITO, (event) => {
    assertShellOrInternalController(windowManager, event);
    windowManager.createWindow({ isIncognito: true });
  });

  ipcMain.handle(IPC_CHANNELS.WINDOW_IS_INCOGNITO, (event) => {
    return assertShellOrInternalController(windowManager, event).isIncognito;
  });

  // Layout
  ipcMain.handle(IPC_CHANNELS.LAYOUT_SET_VIEWPORT, (event, rawRect: unknown) => {
    const controller = assertShellController(windowManager, event);
    const rect = rectSchema.parse(rawRect);
    controller.setViewportBounds(rect);
  });

  // Tabs
  ipcMain.handle(IPC_CHANNELS.TABS_CREATE, (event, rawOptions: unknown) => {
    const controller = assertShellOrInternalController(windowManager, event);
    const options = createTabSchema.parse(rawOptions);
    return controller.tabManager.createTab(options);
  });

  ipcMain.handle(IPC_CHANNELS.TABS_ACTIVATE, (event, rawTabId: unknown) => {
    const controller = assertShellController(windowManager, event);
    controller.tabManager.activateTab(tabIdSchema.parse(rawTabId));
  });

  ipcMain.handle(IPC_CHANNELS.TABS_CLOSE, (event, rawTabId: unknown) => {
    const controller = assertShellController(windowManager, event);
    controller.tabManager.closeTab(tabIdSchema.parse(rawTabId));
  });

  ipcMain.handle(IPC_CHANNELS.TABS_DUPLICATE, (event, rawTabId: unknown) => {
    const controller = assertShellController(windowManager, event);
    controller.tabManager.duplicateTab(tabIdSchema.parse(rawTabId));
  });

  ipcMain.handle(IPC_CHANNELS.TABS_REOPEN_CLOSED, (event) => {
    assertShellController(windowManager, event).tabManager.reopenClosedTab();
  });

  ipcMain.handle(IPC_CHANNELS.TABS_UPDATE, (event, rawPayload: unknown) => {
    const controller = assertShellController(windowManager, event);
    const payload = updateTabSchema.parse(rawPayload);
    controller.tabManager.updateTab(payload);
  });

  ipcMain.handle(IPC_CHANNELS.TABS_REORDER, (event, rawPayload: unknown) => {
    const controller = assertShellController(windowManager, event);
    const payload = reorderTabSchema.parse(rawPayload);
    controller.tabManager.reorderTab(payload.tabId, payload.newIndex);
  });

  ipcMain.handle(IPC_CHANNELS.TABS_CONTEXT_MENU, (event, rawTabId: unknown) => {
    const controller = assertShellController(windowManager, event);
    controller.tabManager.showTabContextMenu(tabIdSchema.parse(rawTabId));
  });

  ipcMain.handle(IPC_CHANNELS.TABS_DISCARD, (event, rawTabId: unknown) => {
    const controller = assertShellController(windowManager, event);
    return controller.tabManager.discardTab(tabIdSchema.parse(rawTabId), true);
  });

  ipcMain.handle(IPC_CHANNELS.TABS_DISCARD_INACTIVE, (event) => {
    const shell = windowManager.findByShellOrOverlay(event.sender);
    if (shell) {
      return shell.tabManager.discardInactiveTabs(true);
    }
    assertInternalController(windowManager, event);
    return windowManager.discardInactiveTabsAcrossWindows();
  });

  // Tab Groups
  ipcMain.handle(IPC_CHANNELS.TABS_GROUP_CREATE, (event, rawPayload: unknown) => {
    const controller = assertShellController(windowManager, event);
    const payload = createTabGroupSchema.parse(rawPayload);
    controller.tabManager.createGroup(payload.tabId, payload.title, payload.color);
  });

  ipcMain.handle(IPC_CHANNELS.TABS_GROUP_UPDATE, (event, rawPayload: unknown) => {
    const controller = assertShellController(windowManager, event);
    const payload = updateTabGroupSchema.parse(rawPayload);
    controller.tabManager.updateGroup(payload.groupId, {
      title: payload.title,
      color: payload.color,
      collapsed: payload.collapsed
    });
  });

  ipcMain.handle(IPC_CHANNELS.TABS_GROUP_DELETE, (event, rawGroupId: unknown) => {
    const controller = assertShellController(windowManager, event);
    controller.tabManager.deleteGroup(nodeIdSchema.parse(rawGroupId));
  });

  ipcMain.handle(IPC_CHANNELS.TABS_SET_GROUP, (event, rawPayload: unknown) => {
    const controller = assertShellController(windowManager, event);
    const payload = setTabGroupSchema.parse(rawPayload);
    controller.tabManager.setTabGroup(payload.tabId, payload.groupId);
  });

  // Split View
  ipcMain.handle(IPC_CHANNELS.TABS_SPLIT_TOGGLE, (event, rawSecondaryTabId: unknown) => {
    const controller = assertShellController(windowManager, event);
    const secondaryTabId =
      typeof rawSecondaryTabId === 'string' ? tabIdSchema.parse(rawSecondaryTabId) : undefined;
    controller.tabManager.toggleSplitView(secondaryTabId);
  });

  ipcMain.handle(IPC_CHANNELS.TABS_SPLIT_SET_RATIO, (event, rawRatio: unknown) => {
    const controller = assertShellController(windowManager, event);
    controller.tabManager.setSplitRatio(splitRatioSchema.parse(rawRatio));
  });

  ipcMain.handle(IPC_CHANNELS.TABS_SPLIT_SWAP, (event) => {
    assertShellController(windowManager, event).tabManager.swapSplitPanes();
  });

  ipcMain.handle(IPC_CHANNELS.TABS_SPLIT_SET_ACTIVE_PANE, (event, rawPane: unknown) => {
    const controller = assertShellController(windowManager, event);
    controller.tabManager.setSplitActivePane(splitPaneSchema.parse(rawPane));
  });

  // Navigation & Page
  ipcMain.handle(IPC_CHANNELS.NAV_GO, (event, rawPayload: unknown) => {
    const controller = assertShellOrInternalController(windowManager, event);
    const payload = navGoSchema.parse(rawPayload);
    const senderTabId = controller.tabManager.getTabIdByWebContents(event.sender);
    controller.closeOverlay();
    controller.tabManager.navigate(payload.input, payload.tabId ?? senderTabId ?? undefined);
  });

  ipcMain.handle(IPC_CHANNELS.NAV_BACK, (event) => {
    assertShellController(windowManager, event).tabManager.goBack();
  });

  ipcMain.handle(IPC_CHANNELS.NAV_FORWARD, (event) => {
    assertShellController(windowManager, event).tabManager.goForward();
  });

  ipcMain.handle(IPC_CHANNELS.NAV_RELOAD, (event, rawHard: unknown) => {
    assertShellController(windowManager, event).tabManager.reload(Boolean(rawHard));
  });

  ipcMain.handle(IPC_CHANNELS.NAV_STOP, (event) => {
    assertShellController(windowManager, event).tabManager.stop();
  });

  ipcMain.handle(IPC_CHANNELS.NAV_HOME, (event) => {
    assertShellController(windowManager, event).tabManager.goHome();
  });

  ipcMain.handle(IPC_CHANNELS.PAGE_ZOOM, (event, rawPayload: unknown) => {
    const controller = assertShellController(windowManager, event);
    const payload = zoomActionSchema.parse(rawPayload);
    return controller.tabManager.zoom(payload.action, payload.factor);
  });

  ipcMain.handle(IPC_CHANNELS.PAGE_DEVTOOLS, (event) => {
    assertShellController(windowManager, event).tabManager.toggleDevTools();
  });

  ipcMain.handle(IPC_CHANNELS.PAGE_PIP, (event) => {
    return assertShellController(windowManager, event).tabManager.togglePictureInPicture();
  });

  ipcMain.handle(IPC_CHANNELS.PAGE_FIND, (event, rawPayload: unknown) => {
    const controller = assertShellController(windowManager, event);
    const payload = findInPageSchema.parse(rawPayload);
    controller.tabManager.findInPage(payload.text, {
      forward: payload.forward,
      findNext: payload.findNext,
      matchCase: payload.matchCase
    });
  });

  ipcMain.handle(IPC_CHANNELS.PAGE_FIND_STOP, (event) => {
    assertShellController(windowManager, event).tabManager.stopFindInPage();
  });

  // Omnibox & Overlay
  ipcMain.handle(IPC_CHANNELS.OMNIBOX_SUGGEST, (event, rawQuery: unknown) => {
    const controller = assertShellController(windowManager, event);
    const query = omniboxQuerySchema.parse(rawQuery);
    return buildOmniboxSuggestions(windowManager, controller, query);
  });

  ipcMain.handle(IPC_CHANNELS.OMNIBOX_SUBMIT_SUGGESTION, (event, rawSuggestion: unknown) => {
    const controller = assertShellController(windowManager, event);
    const suggestion = omniboxSuggestionSchema.parse(rawSuggestion);
    controller.closeOverlay();
    if (suggestion.kind === 'tab' && suggestion.tabId) {
      controller.tabManager.activateTab(suggestion.tabId);
    } else {
      controller.tabManager.navigate(suggestion.target);
    }
  });

  ipcMain.handle(IPC_CHANNELS.OVERLAY_OPEN_OMNIBOX, (event, rawPayload: unknown) => {
    const controller = assertShellController(windowManager, event);
    const payload = openOmniboxOverlaySchema.parse(rawPayload);
    controller.openOmniboxOverlay(payload.bounds, {
      query: payload.query,
      suggestions: payload.suggestions,
      selectedIndex: payload.selectedIndex
    });
  });

  ipcMain.handle(IPC_CHANNELS.OVERLAY_UPDATE_OMNIBOX, (event, rawPayload: unknown) => {
    const controller = assertShellController(windowManager, event);
    const payload = openOmniboxOverlaySchema.parse(rawPayload);
    controller.updateOmniboxOverlay(payload.bounds, {
      query: payload.query,
      suggestions: payload.suggestions,
      selectedIndex: payload.selectedIndex
    });
  });

  ipcMain.handle(IPC_CHANNELS.OVERLAY_OPEN_PANEL, (event, rawPayload: unknown) => {
    const controller = assertShellController(windowManager, event);
    const payload = openPanelOverlaySchema.parse(rawPayload);
    controller.openPanelOverlay(
      payload.kind,
      payload.bounds,
      (payload.payload ?? null) as OverlayPayload
    );
  });

  ipcMain.handle(IPC_CHANNELS.OVERLAY_OPEN_FIND, (event) => {
    assertShellController(windowManager, event).openFindOverlay();
  });

  ipcMain.handle(IPC_CHANNELS.OVERLAY_OPEN_COMMAND_PALETTE, (event) => {
    assertShellController(windowManager, event).openCommandPalette();
  });

  ipcMain.handle(IPC_CHANNELS.OVERLAY_CLOSE, (event) => {
    assertShellController(windowManager, event).closeOverlay();
  });

  ipcMain.handle(IPC_CHANNELS.OVERLAY_GET_STATE, (event) => {
    return assertShellController(windowManager, event).getOverlayState();
  });

  // Theme & Settings
  ipcMain.handle(IPC_CHANNELS.THEME_GET, (event) => {
    const controller = assertShellOrInternalController(windowManager, event);
    return windowManager.getResolvedTheme(controller.isIncognito);
  });

  ipcMain.handle(IPC_CHANNELS.THEME_SET_MODE, (event, rawMode: unknown) => {
    assertShellOrInternalController(windowManager, event);
    const mode = themeModeSchema.parse(rawMode);
    return windowManager.setThemeMode(mode);
  });

  ipcMain.handle(IPC_CHANNELS.SETTINGS_GET, (event) => {
    assertShellOrInternalController(windowManager, event);
    return windowManager.getSettings();
  });

  ipcMain.handle(IPC_CHANNELS.SETTINGS_UPDATE, (event, rawPatch: unknown) => {
    assertShellOrInternalController(windowManager, event);
    const patch = settingsPatchSchema.parse(rawPatch);
    return windowManager.updateSettings(patch);
  });

  ipcMain.handle(IPC_CHANNELS.SETTINGS_RESET, (event) => {
    assertShellOrInternalController(windowManager, event);
    return windowManager.resetSettings();
  });

  ipcMain.handle(IPC_CHANNELS.WALLPAPER_PICK, (event) => {
    const controller = assertShellOrInternalController(windowManager, event);
    return windowManager.pickWallpaper(controller.win);
  });

  ipcMain.handle(IPC_CHANNELS.WALLPAPER_CLEAR, (event) => {
    assertShellOrInternalController(windowManager, event);
    return windowManager.clearWallpaper();
  });

  // Bookmarks
  ipcMain.handle(IPC_CHANNELS.BOOKMARKS_LIST, (event) => {
    assertShellOrInternalController(windowManager, event);
    return windowManager.bookmarksStore.list();
  });

  ipcMain.handle(IPC_CHANNELS.BOOKMARKS_CREATE, (event, rawInput: unknown) => {
    assertShellOrInternalController(windowManager, event);
    const input = createBookmarkSchema.parse(rawInput);
    const created = windowManager.bookmarksStore.create(input);
    windowManager.broadcastBookmarks();
    return created;
  });

  ipcMain.handle(IPC_CHANNELS.BOOKMARKS_UPDATE, (event, rawInput: unknown) => {
    assertShellOrInternalController(windowManager, event);
    const input = updateBookmarkSchema.parse(rawInput);
    const updated = windowManager.bookmarksStore.update(input);
    windowManager.broadcastBookmarks();
    return updated;
  });

  ipcMain.handle(IPC_CHANNELS.BOOKMARKS_DELETE, (event, rawId: unknown) => {
    assertShellOrInternalController(windowManager, event);
    windowManager.bookmarksStore.delete(nodeIdSchema.parse(rawId));
    windowManager.broadcastBookmarks();
  });

  ipcMain.handle(IPC_CHANNELS.BOOKMARKS_TOGGLE_CURRENT, (event) => {
    const controller = assertShellController(windowManager, event);
    const active = controller.tabManager.getActiveRecord();
    if (!active || !active.state.url) return false;
    const isNowBookmarked = windowManager.bookmarksStore.toggleUrl({
      url: active.state.url,
      title: active.state.title,
      favicon: active.state.favicon
    });
    windowManager.broadcastBookmarks();
    return isNowBookmarked;
  });

  ipcMain.handle(IPC_CHANNELS.BOOKMARKS_CONTEXT_MENU, (event, rawPayload: unknown) => {
    const controller = assertShellController(windowManager, event);
    const payload = bookmarkContextMenuSchema.parse(rawPayload) ?? {};

    let template: Electron.MenuItemConstructorOptions[];

    if (payload.nodeId) {
      const node = windowManager.bookmarksStore.list().find((n) => n.id === payload.nodeId);
      if (!node) return;

      if (node.type === 'bookmark') {
        template = [
          {
            label: 'Открыть в новой вкладке',
            enabled: Boolean(node.url),
            click: () => {
              controller.closeOverlay();
              if (node.url) {
                controller.tabManager.createTab({ url: node.url, active: true });
              }
            }
          },
          {
            label: 'Открыть в фоновой вкладке',
            enabled: Boolean(node.url),
            click: () => {
              controller.closeOverlay();
              if (node.url) {
                controller.tabManager.createTab({ url: node.url, active: false });
              }
            }
          },
          { type: 'separator' },
          {
            label: 'Изменить...',
            click: () => controller.openBookmarkEditor({ mode: 'edit', nodeId: node.id })
          },
          {
            label: 'Копировать адрес',
            enabled: Boolean(node.url),
            click: () => {
              if (node.url) clipboard.writeText(node.url);
            }
          },
          { type: 'separator' },
          {
            label: 'Удалить',
            click: () => {
              windowManager.bookmarksStore.delete(node.id);
              windowManager.broadcastBookmarks();
            }
          }
        ];
      } else {
        template = [
          {
            label: 'Изменить папку...',
            click: () => controller.openBookmarkEditor({ mode: 'edit', nodeId: node.id })
          },
          {
            label: 'Добавить закладку в папку...',
            click: () =>
              controller.openBookmarkEditor({ mode: 'create-bookmark', parentId: node.id })
          },
          {
            label: 'Новая подпапка...',
            click: () =>
              controller.openBookmarkEditor({ mode: 'create-folder', parentId: node.id })
          },
          { type: 'separator' },
          {
            label: 'Удалить папку',
            click: () => {
              windowManager.bookmarksStore.delete(node.id);
              windowManager.broadcastBookmarks();
            }
          }
        ];
      }
    } else {
      const parentId = payload.parentId ?? BOOKMARK_ROOT_BAR;
      template = [
        {
          label: 'Добавить закладку...',
          click: () => controller.openBookmarkEditor({ mode: 'create-bookmark', parentId })
        },
        {
          label: 'Новая папка...',
          click: () => controller.openBookmarkEditor({ mode: 'create-folder', parentId })
        },
        { type: 'separator' },
        {
          label: 'Менеджер закладок',
          click: () => {
            controller.closeOverlay();
            controller.tabManager.createTab({ url: NORI_URLS.bookmarks, active: true });
          }
        },
        {
          label: 'Скрыть панель закладок',
          click: () => {
            windowManager.updateSettings({ bookmarksBarVisible: false });
          }
        }
      ];
    }

    Menu.buildFromTemplate(template).popup({ window: controller.win });
  });

  // History
  ipcMain.handle(IPC_CHANNELS.HISTORY_QUERY, (event, rawQuery: unknown) => {
    assertInternalController(windowManager, event);
    const query = historyQuerySchema.parse(rawQuery);
    return windowManager.historyStore.query(query);
  });

  ipcMain.handle(IPC_CHANNELS.HISTORY_DELETE_ITEM, (event, rawId: unknown) => {
    assertInternalController(windowManager, event);
    windowManager.historyStore.deleteItem(nodeIdSchema.parse(rawId));
  });

  ipcMain.handle(IPC_CHANNELS.HISTORY_CLEAR, (event, rawRange: unknown) => {
    assertInternalController(windowManager, event);
    windowManager.historyStore.clearRange(historyClearRangeSchema.parse(rawRange));
  });

  // Downloads
  ipcMain.handle(IPC_CHANNELS.DOWNLOADS_LIST, (event) => {
    const controller = assertShellOrInternalController(windowManager, event);
    return windowManager.downloadManager.list(controller.isIncognito);
  });

  ipcMain.handle(IPC_CHANNELS.DOWNLOADS_PAUSE, (event, rawId: unknown) => {
    assertShellOrInternalController(windowManager, event);
    windowManager.downloadManager.pause(nodeIdSchema.parse(rawId));
  });

  ipcMain.handle(IPC_CHANNELS.DOWNLOADS_RESUME, (event, rawId: unknown) => {
    assertShellOrInternalController(windowManager, event);
    windowManager.downloadManager.resume(nodeIdSchema.parse(rawId));
  });

  ipcMain.handle(IPC_CHANNELS.DOWNLOADS_CANCEL, (event, rawId: unknown) => {
    assertShellOrInternalController(windowManager, event);
    windowManager.downloadManager.cancel(nodeIdSchema.parse(rawId));
  });

  ipcMain.handle(IPC_CHANNELS.DOWNLOADS_OPEN, async (event, rawId: unknown) => {
    assertShellOrInternalController(windowManager, event);
    await windowManager.downloadManager.openFile(nodeIdSchema.parse(rawId));
  });

  ipcMain.handle(IPC_CHANNELS.DOWNLOADS_SHOW_IN_FOLDER, (event, rawId: unknown) => {
    assertShellOrInternalController(windowManager, event);
    windowManager.downloadManager.showInFolder(nodeIdSchema.parse(rawId));
  });

  ipcMain.handle(IPC_CHANNELS.DOWNLOADS_REMOVE, (event, rawId: unknown) => {
    assertShellOrInternalController(windowManager, event);
    windowManager.downloadManager.removeItem(nodeIdSchema.parse(rawId));
  });

  ipcMain.handle(IPC_CHANNELS.DOWNLOADS_CLEAR_FINISHED, (event) => {
    const controller = assertShellOrInternalController(windowManager, event);
    windowManager.downloadManager.clearFinished(controller.isIncognito);
  });

  // Privacy & Permissions
  ipcMain.handle(IPC_CHANNELS.PRIVACY_CLEAR_DATA, async (event, rawOptions: unknown) => {
    assertShellOrInternalController(windowManager, event);
    const options = clearDataSchema.parse(rawOptions);
    await windowManager.clearBrowsingData(options);
  });

  ipcMain.handle(IPC_CHANNELS.PRIVACY_GET_SITE_INFO, (event) => {
    const controller = assertShellController(windowManager, event);
    return windowManager.getSiteInfoForController(controller);
  });

  ipcMain.handle(IPC_CHANNELS.PRIVACY_SET_PERMISSION, (event, rawPayload: unknown) => {
    const controller = assertShellController(windowManager, event);
    const payload = setPermissionSchema.parse(rawPayload);
    windowManager.permissionManager.setPermission(
      payload.origin,
      payload.kind,
      payload.decision,
      controller.isIncognito
    );
    return windowManager.getSiteInfoForController(controller);
  });

  ipcMain.handle(IPC_CHANNELS.PRIVACY_TOGGLE_SHIELD_SITE, (event, rawPayload: unknown) => {
    const controller = assertShellController(windowManager, event);
    const payload = toggleShieldSiteSchema.parse(rawPayload);
    windowManager.privacyShield.toggleSiteShield(payload.hostname);
    return windowManager.getSiteInfoForController(controller);
  });

  // Extensions
  ipcMain.handle(IPC_CHANNELS.EXTENSIONS_GET_STATE, (event) => {
    assertShellOrInternalController(windowManager, event);
    return windowManager.extensionManager.getState();
  });

  ipcMain.handle(IPC_CHANNELS.EXTENSIONS_LOAD_UNPACKED, (event) => {
    const controller = assertShellOrInternalController(windowManager, event);
    return windowManager.extensionManager.loadUnpacked(controller.win);
  });

  ipcMain.handle(IPC_CHANNELS.EXTENSIONS_TOGGLE, (event, rawPayload: unknown) => {
    assertShellOrInternalController(windowManager, event);
    const payload = extensionToggleSchema.parse(rawPayload);
    return windowManager.extensionManager.toggle(payload.id, payload.enabled);
  });

  ipcMain.handle(IPC_CHANNELS.EXTENSIONS_RELOAD, (event, rawId: unknown) => {
    assertShellOrInternalController(windowManager, event);
    return windowManager.extensionManager.reload(nodeIdSchema.parse(rawId));
  });

  ipcMain.handle(IPC_CHANNELS.EXTENSIONS_REMOVE, (event, rawId: unknown) => {
    assertShellOrInternalController(windowManager, event);
    return windowManager.extensionManager.remove(nodeIdSchema.parse(rawId));
  });

  ipcMain.handle(IPC_CHANNELS.EXTENSIONS_SET_PINNED, (event, rawPayload: unknown) => {
    assertShellOrInternalController(windowManager, event);
    const payload = extensionPinSchema.parse(rawPayload);
    return windowManager.extensionManager.setPinned(payload.id, payload.pinned);
  });

  ipcMain.handle(IPC_CHANNELS.EXTENSIONS_SET_DEV_MODE, (event, rawEnabled: unknown) => {
    assertShellOrInternalController(windowManager, event);
    return windowManager.extensionManager.setDeveloperMode(Boolean(rawEnabled));
  });

  ipcMain.handle(IPC_CHANNELS.EXTENSIONS_OPEN_POPUP, (event, rawPayload: unknown) => {
    const controller = assertShellController(windowManager, event);
    if (controller.isIncognito) return;
    const payload = extensionPopupSchema.parse(rawPayload);
    const popupUrl = windowManager.extensionManager.getPopupUrl(payload.id);
    if (popupUrl) {
      controller.closeOverlay();
      controller.extensionPopup.open(payload.id, popupUrl, payload.anchor);
    } else {
      const optionsUrl = windowManager.extensionManager.getOptionsUrl(payload.id);
      if (optionsUrl) {
        controller.closeOverlay();
        controller.tabManager.createTab({ url: optionsUrl, active: true });
      }
    }
  });

  ipcMain.handle(IPC_CHANNELS.EXTENSIONS_CLOSE_POPUP, (event) => {
    assertShellController(windowManager, event).extensionPopup.close();
  });

  ipcMain.handle(IPC_CHANNELS.EXTENSIONS_OPEN_OPTIONS, (event, rawId: unknown) => {
    const controller = assertShellOrInternalController(windowManager, event);
    const optionsUrl = windowManager.extensionManager.getOptionsUrl(nodeIdSchema.parse(rawId));
    if (optionsUrl) {
      controller.closeOverlay();
      controller.tabManager.createTab({ url: optionsUrl, active: true });
    }
  });

  // App info
  ipcMain.handle(IPC_CHANNELS.APP_GET_INFO, (event) => {
    assertShellOrInternalController(windowManager, event);
    return windowManager.getAppInfo();
  });

  ipcMain.handle(IPC_CHANNELS.APP_OPEN_USER_DATA, async (event) => {
    assertShellOrInternalController(windowManager, event);
    await windowManager.openUserDataFolder();
  });

  ipcMain.handle(IPC_CHANNELS.APP_GET_MEMORY_STATS, (event) => {
    assertShellOrInternalController(windowManager, event);
    return windowManager.getMemoryStats();
  });
}
