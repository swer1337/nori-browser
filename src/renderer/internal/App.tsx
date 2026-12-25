import { useEffect, useState } from 'react';
import { getNoriPageKey, NORI_PAGES } from '@shared/constants/urls';
import { DEFAULT_BROWSER_SETTINGS } from '@shared/constants/wallpapers';
import type { BrowserSettings, BrowserSettingsPatch } from '@shared/types/settings';
import { BookmarksPage } from './pages/BookmarksPage';
import { DownloadsPage } from './pages/DownloadsPage';
import { ExtensionsPage } from './pages/ExtensionsPage';
import { HistoryPage } from './pages/HistoryPage';
import { NewTabPage } from './pages/NewTabPage';
import { SettingsPage } from './pages/SettingsPage';

export function App() {
  const pageKey = getNoriPageKey(window.location.href);
  const [settings, setSettings] = useState<BrowserSettings>(DEFAULT_BROWSER_SETTINGS);

  useEffect(() => {
    const meta = NORI_PAGES.find((p) => p.key === pageKey);
    document.title = meta ? `${meta.title} — Nori` : 'Nori';
  }, [pageKey]);

  useEffect(() => {
    const api = window.noriInternal;
    if (!api) return;
    let active = true;

    void api.getSettings().then((initial) => {
      if (active) setSettings(initial);
    });

    const unsub = api.onSettingsChanged((next) => {
      if (active) setSettings(next);
    });

    return () => {
      active = false;
      unsub();
    };
  }, []);

  const handleUpdateSettings = async (patch: BrowserSettingsPatch): Promise<void> => {
    const api = window.noriInternal;
    if (!api) return;
    const next = await api.updateSettings(patch);
    setSettings(next);
  };

  const handleResetSettings = async (): Promise<void> => {
    const api = window.noriInternal;
    if (!api) return;
    const next = await api.resetSettings();
    setSettings(next);
  };

  if (pageKey === 'newtab') {
    return (
      <NewTabPage
        settings={settings}
        onUpdateSettings={handleUpdateSettings}
      />
    );
  }

  if (pageKey === 'settings') {
    return (
      <SettingsPage
        settings={settings}
        onUpdateSettings={handleUpdateSettings}
        onResetSettings={handleResetSettings}
      />
    );
  }

  if (pageKey === 'bookmarks') {
    return (
      <BookmarksPage
        settings={settings}
        onUpdateSettings={handleUpdateSettings}
      />
    );
  }

  if (pageKey === 'history') {
    return <HistoryPage />;
  }

  if (pageKey === 'downloads') {
    return <DownloadsPage />;
  }

  if (pageKey === 'extensions') {
    return <ExtensionsPage />;
  }

  return (
    <NewTabPage
      settings={settings}
      onUpdateSettings={handleUpdateSettings}
    />
  );
}
