import { useEffect, useMemo, useState } from 'react';
import { DEFAULT_BROWSER_SETTINGS } from '@shared/constants/wallpapers';
import type { BookmarkNode } from '@shared/types/bookmark';
import type { DownloadItemRecord } from '@shared/types/download';
import type { ExtensionsState } from '@shared/types/extension';
import type { BrowserSettings } from '@shared/types/settings';
import type { WindowSnapshot } from '@shared/types/tab';
import { BookmarksBar } from './components/BookmarksBar';
import { TabSidebarVertical } from './components/TabSidebarVertical';
import { TabStripHorizontal } from './components/TabStripHorizontal';
import { Toolbar } from './components/Toolbar';
import { ViewportSlot } from './components/ViewportSlot';

const EMPTY_SNAPSHOT: WindowSnapshot = {
  windowId: 0,
  tabs: [],
  groups: [],
  activeTabId: null,
  splitView: {
    enabled: false,
    secondaryTabId: null,
    ratio: 0.5,
    activePane: 'primary'
  },
  isMaximized: false,
  isFullScreen: false,
  isFocused: true,
  isIncognito: false,
  platform: 'win32',
  searchEngineId: 'google'
};

const EMPTY_EXTENSIONS: ExtensionsState = {
  developerMode: false,
  items: []
};

function normalizeUrlForCompare(raw: string): string {
  try {
    return new URL(raw).href.replace(/\/+$/, '').toLowerCase();
  } catch {
    return raw.trim().replace(/\/+$/, '').toLowerCase();
  }
}

export function App() {
  const [snapshot, setSnapshot] = useState<WindowSnapshot>(EMPTY_SNAPSHOT);
  const [settings, setSettings] = useState<BrowserSettings>(DEFAULT_BROWSER_SETTINGS);
  const [bookmarks, setBookmarks] = useState<BookmarkNode[]>([]);
  const [downloads, setDownloads] = useState<DownloadItemRecord[]>([]);
  const [extensionsState, setExtensionsState] = useState<ExtensionsState>(EMPTY_EXTENSIONS);

  useEffect(() => {
    const api = window.noriShell;
    if (!api) return;

    void api.getWindowSnapshot().then((initial) => setSnapshot(initial));
    void api.getSettings().then((initialSettings) => setSettings(initialSettings));
    void api.listBookmarks().then((initialBookmarks) => setBookmarks(initialBookmarks));
    void api.listDownloads().then((initialDownloads) => setDownloads(initialDownloads));
    void api.getExtensionsState().then((initialExt) => setExtensionsState(initialExt));

    const unsubState = api.onWindowState((next) => setSnapshot(next));
    const unsubTab = api.onTabUpdated((updatedTab) => {
      setSnapshot((prev) => ({
        ...prev,
        tabs: prev.tabs.map((tab) => (tab.id === updatedTab.id ? updatedTab : tab))
      }));
    });
    const unsubSettings = api.onSettingsChanged((nextSettings) => setSettings(nextSettings));
    const unsubBookmarks = api.onBookmarksChanged((nextNodes) => setBookmarks(nextNodes));
    const unsubDownloads = api.onDownloadsChanged((nextItems) => setDownloads(nextItems));
    const unsubExt = api.onExtensionsChanged((nextExt) => setExtensionsState(nextExt));

    return () => {
      unsubState();
      unsubTab();
      unsubSettings();
      unsubBookmarks();
      unsubDownloads();
      unsubExt();
    };
  }, []);

  const activeTabId =
    snapshot.splitView.enabled &&
    snapshot.splitView.activePane === 'secondary' &&
    snapshot.splitView.secondaryTabId
      ? snapshot.splitView.secondaryTabId
      : snapshot.activeTabId;

  const activeTab = snapshot.tabs.find((t) => t.id === activeTabId) ?? null;
  const isLeftLayout = settings.tabLayout === 'left';

  const isBookmarked = useMemo(() => {
    if (!activeTab || activeTab.isInternal) return false;
    const target = normalizeUrlForCompare(activeTab.url);
    return bookmarks.some(
      (b) => b.type === 'bookmark' && b.url && normalizeUrlForCompare(b.url) === target
    );
  }, [activeTab, bookmarks]);

  const hasActiveDownload = downloads.some((d) => d.state === 'progressing');

  return (
    <div
      className={[
        'shell-root',
        `shell-root--${snapshot.platform}`,
        snapshot.isFocused ? '' : 'shell-root--unfocused',
        snapshot.isIncognito ? 'shell-root--incognito' : '',
        isLeftLayout ? 'shell-root--left-tabs' : ''
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <header className="shell-chrome">
        {!isLeftLayout && (
          <TabStripHorizontal
            tabs={snapshot.tabs}
            groups={snapshot.groups}
            activeTabId={snapshot.activeTabId}
            splitView={snapshot.splitView}
            platform={snapshot.platform}
            isMaximized={snapshot.isMaximized}
            isFullScreen={snapshot.isFullScreen}
            isIncognito={snapshot.isIncognito}
          />
        )}
        <Toolbar
          activeTab={activeTab}
          isBookmarked={isBookmarked}
          hasActiveDownload={hasActiveDownload}
          isIncognito={snapshot.isIncognito}
          splitEnabled={snapshot.splitView.enabled}
          extensionsState={extensionsState}
          sidebarMode={isLeftLayout}
          platform={snapshot.platform}
          isMaximized={snapshot.isMaximized}
          isFullScreen={snapshot.isFullScreen}
        />
        {settings.bookmarksBarVisible && <BookmarksBar nodes={bookmarks} />}
      </header>

      <div className="shell-body">
        {isLeftLayout && (
          <TabSidebarVertical
            tabs={snapshot.tabs}
            groups={snapshot.groups}
            activeTabId={snapshot.activeTabId}
            splitView={snapshot.splitView}
            collapsed={settings.sidebarCollapsed}
            onToggleCollapsed={() =>
              void window.noriShell?.updateSettings({
                sidebarCollapsed: !settings.sidebarCollapsed
              })
            }
            onSwitchToTop={() => void window.noriShell?.updateSettings({ tabLayout: 'top' })}
          />
        )}
        <ViewportSlot splitView={snapshot.splitView} />
      </div>
    </div>
  );
}
