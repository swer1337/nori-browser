import { useEffect, useMemo, useState, type MouseEvent } from 'react';
import { SEARCH_ENGINES } from '@shared/constants/searchEngines';
import { NORI_PAGES } from '@shared/constants/urls';
import { getWallpaperPreset, WALLPAPER_PRESETS } from '@shared/constants/wallpapers';
import { normalizeHex } from '@shared/theme/generateTokens';
import { THEME_PRESETS } from '@shared/theme/presets';
import {
  BOOKMARK_ROOT_BAR,
  BOOKMARK_ROOT_OTHER,
  type BookmarkNode
} from '@shared/types/bookmark';
import type {
  AppInfo,
  BrowserSettings,
  BrowserSettingsPatch,
  MemoryStats,
  StartupBehavior
} from '@shared/types/settings';
import type { DensityMode, TabLayoutMode, ThemeMode, ThemePresetId } from '@shared/types/theme';
import { Button, IconButton } from '../../design-system/Button';
import { Dialog } from '../../design-system/Dialog';
import { extractAccentFromImage } from '../../design-system/extractAccent';
import { Icon } from '../../design-system/Icon';
import { SegmentedButton } from '../../design-system/SegmentedButton';
import { Switch } from '../../design-system/Switch';
import { useTheme } from '../../design-system/ThemeProvider';

type SettingsSection =
  | 'general'
  | 'appearance'
  | 'bookmarksBar'
  | 'performance'
  | 'search'
  | 'privacy'
  | 'shortcuts'
  | 'about';

const SECTIONS: Array<{ id: SettingsSection; label: string; icon: string }> = [
  { id: 'general', label: 'Общие', icon: 'tune' },
  { id: 'appearance', label: 'Внешний вид и темы', icon: 'palette' },
  { id: 'bookmarksBar', label: 'Панель закладок', icon: 'bookmarks' },
  { id: 'performance', label: 'Производительность', icon: 'speed' },
  { id: 'search', label: 'Поиск', icon: 'search' },
  { id: 'privacy', label: 'Приватность', icon: 'shield' },
  { id: 'shortcuts', label: 'Горячие клавиши', icon: 'keyboard' },
  { id: 'about', label: 'О браузере Nori', icon: 'info' }
];

function isBookmarkDescendant(
  nodes: BookmarkNode[],
  candidateParentId: string,
  ancestorId: string
): boolean {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  let currentId: string | undefined = candidateParentId;
  const visited = new Set<string>();
  while (currentId && !visited.has(currentId)) {
    if (currentId === ancestorId) return true;
    visited.add(currentId);
    currentId = byId.get(currentId)?.parentId;
  }
  return false;
}

const SHORTCUT_GROUPS = [
  {
    title: 'Вкладки',
    items: [
      { label: 'Новая вкладка', keys: 'Ctrl + T' },
      { label: 'Закрыть вкладку', keys: 'Ctrl + W' },
      { label: 'Восстановить закрытую вкладку', keys: 'Ctrl + Shift + T' },
      { label: 'Следующая / предыдущая вкладка', keys: 'Ctrl + Tab / Ctrl + Shift + Tab' },
      { label: 'Перейти к вкладке 1–8 / последней', keys: 'Ctrl + 1–8 / Ctrl + 9' }
    ]
  },
  {
    title: 'Навигация и масштаб',
    items: [
      { label: 'Фокус на адресную строку', keys: 'Ctrl + L или Alt + D' },
      { label: 'Назад / Вперёд', keys: 'Alt + ← / Alt + →' },
      { label: 'Обновить / Жёсткое обновление', keys: 'Ctrl + R (F5) / Ctrl + Shift + R' },
      { label: 'Увеличить / Уменьшить / Сбросить масштаб', keys: 'Ctrl + + / Ctrl + - / Ctrl + 0' }
    ]
  },
  {
    title: 'Инструменты',
    items: [
      { label: 'Палитра команд', keys: 'Ctrl + K или Ctrl + Shift + P' },
      { label: 'Поиск по странице', keys: 'Ctrl + F' },
      { label: 'Split View (две страницы рядом)', keys: 'Ctrl + Shift + S' },
      { label: 'Показать / скрыть панель закладок', keys: 'Ctrl + Shift + B' },
      { label: 'Новое окно / Окно инкогнито', keys: 'Ctrl + N / Ctrl + Shift + N' },
      { label: 'История / Загрузки', keys: 'Ctrl + H / Ctrl + J' },
      { label: 'Инструменты разработчика (DevTools)', keys: 'F12' },
      { label: 'Закрыть панель / подсказки', keys: 'Escape' }
    ]
  }
];

interface SettingsPageProps {
  settings: BrowserSettings;
  onUpdateSettings: (patch: BrowserSettingsPatch) => Promise<void>;
  onResetSettings: () => Promise<void>;
}

export function SettingsPage({
  settings,
  onUpdateSettings,
  onResetSettings
}: SettingsPageProps) {
  const { theme } = useTheme();
  const [section, setSection] = useState<SettingsSection>('appearance');
  const [hexInput, setHexInput] = useState(settings.theme.seedHex);
  const [customUrlsText, setCustomUrlsText] = useState(settings.startup.customUrls.join('\n'));
  const [homeUrlInput, setHomeUrlInput] = useState(settings.startup.homeUrl);
  const [customEngineName, setCustomEngineName] = useState(settings.search.customEngineName);
  const [customEngineUrl, setCustomEngineUrl] = useState(settings.search.customEngineUrl);
  const [appInfo, setAppInfo] = useState<AppInfo | null>(null);
  const [memoryStats, setMemoryStats] = useState<MemoryStats | null>(null);
  const [sleepStatus, setSleepStatus] = useState<string | null>(null);

  // Bookmarks Bar management state
  const [bookmarks, setBookmarks] = useState<BookmarkNode[]>([]);
  const [bmDialogMode, setBmDialogMode] = useState<
    'create-bookmark' | 'create-folder' | 'edit' | null
  >(null);
  const [editingBookmark, setEditingBookmark] = useState<BookmarkNode | null>(null);
  const [bmTitleInput, setBmTitleInput] = useState('');
  const [bmUrlInput, setBmUrlInput] = useState('');
  const [bmParentInput, setBmParentInput] = useState<string>(BOOKMARK_ROOT_BAR);
  const [bmContextMenu, setBmContextMenu] = useState<{
    node: BookmarkNode;
    x: number;
    y: number;
  } | null>(null);

  // Dialogs & status feedback
  const [clearDialogOpen, setClearDialogOpen] = useState(false);
  const [clearCache, setClearCache] = useState(true);
  const [clearCookies, setClearCookies] = useState(false);
  const [clearStorage, setClearStorage] = useState(false);
  const [clearStatus, setClearStatus] = useState<string | null>(null);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);

  useEffect(() => {
    setHexInput(settings.theme.seedHex);
  }, [settings.theme.seedHex]);

  useEffect(() => {
    setCustomUrlsText(settings.startup.customUrls.join('\n'));
  }, [settings.startup.customUrls]);

  useEffect(() => {
    setHomeUrlInput(settings.startup.homeUrl);
  }, [settings.startup.homeUrl]);

  useEffect(() => {
    setCustomEngineName(settings.search.customEngineName);
    setCustomEngineUrl(settings.search.customEngineUrl);
  }, [settings.search.customEngineName, settings.search.customEngineUrl]);

  useEffect(() => {
    if (section === 'about' && !appInfo) {
      void window.noriInternal?.getAppInfo().then((info) => {
        if (info) setAppInfo(info);
      });
    }
  }, [section, appInfo]);

  useEffect(() => {
    if (section !== 'performance') return;
    const api = window.noriInternal;
    if (!api) return;
    const fetchStats = (): void => {
      void api.getMemoryStats().then((stats) => setMemoryStats(stats));
    };
    fetchStats();
    const timer = window.setInterval(fetchStats, 3000);
    return () => window.clearInterval(timer);
  }, [section]);

  const handleSleepInactiveTabs = async (): Promise<void> => {
    const api = window.noriInternal;
    if (!api) return;
    const count = await api.discardInactiveTabs();
    setSleepStatus(count > 0 ? `Усыплено вкладок: ${count}` : 'Все фоновые вкладки уже спят');
    window.setTimeout(() => setSleepStatus(null), 4000);
    window.setTimeout(() => {
      void api.getMemoryStats().then((stats) => setMemoryStats(stats));
    }, 600);
  };

  useEffect(() => {
    const api = window.noriInternal;
    if (!api) return;
    void api.listBookmarks().then((all) => setBookmarks(all));
    return api.onBookmarksChanged((all) => setBookmarks(all));
  }, []);

  useEffect(() => {
    if (!bmContextMenu) return;
    const close = (): void => setBmContextMenu(null);
    const onKeyDown = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') close();
    };
    window.addEventListener('click', close);
    window.addEventListener('scroll', close, true);
    window.addEventListener('blur', close);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('click', close);
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('blur', close);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [bmContextMenu]);

  const bookmarkFolders = useMemo(
    () => bookmarks.filter((n) => n.type === 'folder'),
    [bookmarks]
  );

  const barBookmarks = useMemo(
    () => bookmarks.filter((n) => n.parentId === BOOKMARK_ROOT_BAR),
    [bookmarks]
  );

  const openBmCreateBookmark = (): void => {
    setEditingBookmark(null);
    setBmTitleInput('');
    setBmUrlInput('');
    setBmParentInput(BOOKMARK_ROOT_BAR);
    setBmDialogMode('create-bookmark');
  };

  const openBmCreateFolder = (): void => {
    setEditingBookmark(null);
    setBmTitleInput('');
    setBmUrlInput('');
    setBmParentInput(BOOKMARK_ROOT_BAR);
    setBmDialogMode('create-folder');
  };

  const openBmEdit = (node: BookmarkNode): void => {
    setEditingBookmark(node);
    setBmTitleInput(node.title);
    setBmUrlInput(node.url ?? '');
    setBmParentInput(node.parentId);
    setBmDialogMode('edit');
  };

  const handleBmSave = async (): Promise<void> => {
    const api = window.noriInternal;
    const title = bmTitleInput.trim();
    if (!api || !title) return;

    if (bmDialogMode === 'create-folder') {
      await api.createBookmark({ type: 'folder', title, parentId: bmParentInput });
    } else if (bmDialogMode === 'create-bookmark') {
      const rawUrl = bmUrlInput.trim();
      if (!rawUrl) return;
      const url = /^(https?|nori):\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
      await api.createBookmark({ type: 'bookmark', title, url, parentId: bmParentInput });
    } else if (bmDialogMode === 'edit' && editingBookmark) {
      const rawUrl = bmUrlInput.trim();
      const url =
        editingBookmark.type === 'bookmark' && rawUrl
          ? /^(https?|nori):\/\//i.test(rawUrl)
            ? rawUrl
            : `https://${rawUrl}`
          : undefined;
      await api.updateBookmark({
        id: editingBookmark.id,
        title,
        url,
        parentId: bmParentInput
      });
    }
    setBmDialogMode(null);
  };

  const handleBmDelete = async (id: string): Promise<void> => {
    await window.noriInternal?.deleteBookmark(id);
  };

  const openBmContextMenu = (e: MouseEvent, node: BookmarkNode): void => {
    e.preventDefault();
    e.stopPropagation();
    const menuWidth = 224;
    const menuHeight = node.type === 'bookmark' ? 148 : 104;
    const x = Math.max(8, Math.min(e.clientX, window.innerWidth - menuWidth - 8));
    const y = Math.max(8, Math.min(e.clientY, window.innerHeight - menuHeight - 8));
    setBmContextMenu({ node, x, y });
  };

  const handleSelectPreset = async (presetId: Exclude<ThemePresetId, 'custom'>): Promise<void> => {
    const preset = THEME_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    await onUpdateSettings({
      theme: {
        presetId: preset.id,
        seedHex: preset.seedHex,
        variant: preset.variant,
        autoAccentFromWallpaper: false
      }
    });
  };

  const handleCustomHexChange = (raw: string): void => {
    setHexInput(raw);
    const cleaned = raw.trim();
    if (/^#?[0-9a-fA-F]{6}$/.test(cleaned)) {
      const normalized = normalizeHex(cleaned);
      void onUpdateSettings({
        theme: {
          presetId: 'custom',
          seedHex: normalized,
          variant: 'tonalSpot',
          autoAccentFromWallpaper: false
        }
      });
    }
  };

  const handleToggleAutoAccent = async (checked: boolean): Promise<void> => {
    await onUpdateSettings({ theme: { autoAccentFromWallpaper: checked } });
    if (!checked) return;

    if (settings.newTab.wallpaperType === 'preset') {
      const preset = getWallpaperPreset(settings.newTab.wallpaperPresetId);
      await onUpdateSettings({
        theme: { presetId: 'custom', seedHex: preset.seedHex, variant: 'tonalSpot' }
      });
    } else if (
      settings.newTab.wallpaperType === 'custom' &&
      settings.newTab.customWallpaperUrl
    ) {
      const extracted = await extractAccentFromImage(settings.newTab.customWallpaperUrl);
      if (extracted) {
        await onUpdateSettings({
          theme: { presetId: 'custom', seedHex: extracted, variant: 'tonalSpot' }
        });
      }
    }
  };

  const handleClearData = async (): Promise<void> => {
    if (!clearCache && !clearCookies && !clearStorage) return;
    await window.noriInternal?.clearBrowsingData({
      cache: clearCache,
      cookies: clearCookies,
      storage: clearStorage
    });
    setClearDialogOpen(false);
    setClearStatus('Выбранные данные успешно очищены.');
    window.setTimeout(() => setClearStatus(null), 4000);
  };

  const customEngineValid =
    !customEngineUrl.trim() || customEngineUrl.trim().includes('%s');

  const tokenSwatches = [
    { label: 'Primary', bg: theme.tokens.primary, fg: theme.tokens.onPrimary },
    { label: 'Primary Container', bg: theme.tokens.primaryContainer, fg: theme.tokens.onPrimaryContainer },
    { label: 'Secondary', bg: theme.tokens.secondary, fg: theme.tokens.onSecondary },
    { label: 'Tertiary', bg: theme.tokens.tertiary, fg: theme.tokens.onTertiary },
    { label: 'Surface High', bg: theme.tokens.surfaceContainerHigh, fg: theme.tokens.onSurface }
  ];

  return (
    <div className="internal-layout">
      <aside className="internal-sidebar">
        <div className="internal-sidebar__brand">
          <span className="internal-sidebar__dot" />
          <span>Настройки</span>
        </div>

        <nav className="internal-sidebar__nav" aria-label="Разделы настроек">
          {SECTIONS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`internal-nav-item ${
                section === item.id ? 'internal-nav-item--active' : ''
              }`}
              onClick={() => setSection(item.id)}
            >
              <Icon name={item.icon} size={18} filled={section === item.id} />
              <span>{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="internal-sidebar__footer">
          {NORI_PAGES.filter((p) => p.key !== 'settings').map((page) => (
            <button
              key={page.key}
              type="button"
              className="internal-nav-item internal-nav-item--subtle"
              onClick={() => void window.noriInternal?.navigate(page.url)}
            >
              <Icon name={page.icon} size={16} />
              <span>{page.title}</span>
            </button>
          ))}
        </div>
      </aside>

      <main className="settings-main">
        <div className="settings-container">
          {section === 'general' && (
            <>
              <h1 className="settings-title">Общие</h1>

              <div className="settings-card">
                <h2 className="settings-card__heading">При запуске Nori</h2>
                <div className="radio-list">
                  {(
                    [
                      {
                        value: 'restore',
                        title: 'Восстанавливать прошлую сессию',
                        desc: 'Открывает вкладки, которые были активны перед закрытием браузера'
                      },
                      {
                        value: 'newtab',
                        title: 'Открывать новую вкладку',
                        desc: 'Всегда запускает Nori со стартовой страницы nori://newtab'
                      },
                      {
                        value: 'custom',
                        title: 'Открывать заданные страницы',
                        desc: 'Список адресов по одному в каждой строке'
                      }
                    ] as Array<{ value: StartupBehavior; title: string; desc: string }>
                  ).map((opt) => (
                    <label key={opt.value} className="radio-row">
                      <input
                        type="radio"
                        name="startup-behavior"
                        checked={settings.startup.behavior === opt.value}
                        onChange={() =>
                          void onUpdateSettings({ startup: { behavior: opt.value } })
                        }
                      />
                      <span className="radio-row__text">
                        <span className="radio-row__title">{opt.title}</span>
                        <span className="radio-row__desc">{opt.desc}</span>
                      </span>
                    </label>
                  ))}
                </div>

                {settings.startup.behavior === 'custom' && (
                  <div className="field" style={{ marginTop: 12 }}>
                    <span className="field__label">Стартовые URL (по одному в строке)</span>
                    <textarea
                      className="field__textarea"
                      rows={3}
                      value={customUrlsText}
                      onChange={(e) => setCustomUrlsText(e.target.value)}
                      onBlur={() =>
                        void onUpdateSettings({
                          startup: {
                            customUrls: customUrlsText
                              .split('\n')
                              .map((s) => s.trim())
                              .filter(Boolean)
                          }
                        })
                      }
                    />
                  </div>
                )}

                <div className="settings-divider" />

                <div className="setting-row">
                  <div className="setting-row__info">
                    <div className="setting-row__title">Домашняя страница</div>
                    <div className="setting-row__desc">
                      Открывается по нажатию кнопки «Домой» в панели инструментов
                    </div>
                  </div>
                  <div className="setting-row__control-inline">
                    <input
                      type="text"
                      className="field__input field__input--compact"
                      value={homeUrlInput}
                      onChange={(e) => setHomeUrlInput(e.target.value)}
                      onBlur={() =>
                        void onUpdateSettings({
                          startup: { homeUrl: homeUrlInput.trim() || 'nori://newtab/' }
                        })
                      }
                    />
                  </div>
                </div>
              </div>

              <div className="settings-card">
                <h2 className="settings-card__heading">Интерфейс</h2>

                <div className="setting-row">
                  <div className="setting-row__info">
                    <div className="setting-row__title">Расположение вкладок</div>
                    <div className="setting-row__desc">
                      Классическая верхняя полоса или вертикальная боковая панель
                    </div>
                  </div>
                  <SegmentedButton<TabLayoutMode>
                    value={settings.tabLayout}
                    onChange={(tabLayout) => void onUpdateSettings({ tabLayout })}
                    options={[
                      { value: 'top', label: 'Сверху', icon: 'view_agenda' },
                      { value: 'left', label: 'Сбоку', icon: 'dock_to_left' }
                    ]}
                  />
                </div>

                <div className="settings-divider" />

                <div className="setting-row">
                  <div className="setting-row__info">
                    <div className="setting-row__title">Плотность интерфейса</div>
                    <div className="setting-row__desc">
                      Размер панелей вкладок, адресной строки и кнопок
                    </div>
                  </div>
                  <SegmentedButton<DensityMode>
                    value={settings.theme.density}
                    onChange={(density) => void onUpdateSettings({ theme: { density } })}
                    options={[
                      { value: 'comfortable', label: 'Комфортный' },
                      { value: 'compact', label: 'Компактный' }
                    ]}
                  />
                </div>

                <div className="settings-divider" />

                <div className="setting-row">
                  <div className="setting-row__info">
                    <div className="setting-row__title">Показывать панель закладок</div>
                    <div className="setting-row__desc">
                      Быстрый доступ под адресной строкой (Ctrl+Shift+B)
                    </div>
                  </div>
                  <Switch
                    checked={settings.bookmarksBarVisible}
                    onChange={(bookmarksBarVisible) =>
                      void onUpdateSettings({ bookmarksBarVisible })
                    }
                  />
                </div>
              </div>

              <div className="settings-card">
                <h2 className="settings-card__heading">Новая вкладка</h2>

                <div className="setting-row">
                  <div className="setting-row__info">
                    <div className="setting-row__title">Часы и дата</div>
                  </div>
                  <Switch
                    checked={settings.newTab.showClock}
                    onChange={(showClock) => void onUpdateSettings({ newTab: { showClock } })}
                  />
                </div>

                <div className="settings-divider" />

                <div className="setting-row">
                  <div className="setting-row__info">
                    <div className="setting-row__title">Приветствие</div>
                  </div>
                  <Switch
                    checked={settings.newTab.showGreeting}
                    onChange={(showGreeting) =>
                      void onUpdateSettings({ newTab: { showGreeting } })
                    }
                  />
                </div>

                <div className="settings-divider" />

                <div className="setting-row">
                  <div className="setting-row__info">
                    <div className="setting-row__title">Плитки быстрого доступа</div>
                  </div>
                  <Switch
                    checked={settings.newTab.showShortcuts}
                    onChange={(showShortcuts) =>
                      void onUpdateSettings({ newTab: { showShortcuts } })
                    }
                  />
                </div>
              </div>
            </>
          )}

          {section === 'appearance' && (
            <>
              <h1 className="settings-title">Внешний вид и темы</h1>

              <div className="settings-card">
                <h2 className="settings-card__heading">Режим оформления</h2>
                <div className="setting-row">
                  <div className="setting-row__info">
                    <div className="setting-row__title">Цветовая схема</div>
                    <div className="setting-row__desc">
                      Применяется мгновенно к оболочке и всем внутренним страницам Nori
                    </div>
                  </div>
                  <SegmentedButton<ThemeMode>
                    value={settings.theme.mode}
                    onChange={(mode) => void onUpdateSettings({ theme: { mode } })}
                    options={[
                      { value: 'light', label: 'Светлая', icon: 'light_mode' },
                      { value: 'dark', label: 'Тёмная', icon: 'dark_mode' },
                      { value: 'system', label: 'Система', icon: 'contrast' }
                    ]}
                  />
                </div>
              </div>

              <div className="settings-card">
                <h2 className="settings-card__heading">Палитры Material You (HCT)</h2>
                <div className="palette-grid">
                  {THEME_PRESETS.map((preset) => {
                    const active = settings.theme.presetId === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        className={`palette-card ${active ? 'palette-card--active' : ''}`}
                        onClick={() => void handleSelectPreset(preset.id)}
                      >
                        <div className="palette-swatch">
                          <span style={{ background: preset.seedHex }} />
                          <span
                            style={{
                              background: `color-mix(in srgb, ${preset.seedHex} 45%, #ffffff)`
                            }}
                          />
                          <span
                            style={{
                              background: `color-mix(in srgb, ${preset.seedHex} 65%, #181d19)`
                            }}
                          />
                          <span
                            style={{
                              background: `color-mix(in srgb, ${preset.seedHex} 22%, #f1f5ef)`
                            }}
                          />
                        </div>
                        <div className="palette-card__meta">
                          <span className="palette-card__name">{preset.name}</span>
                          {active && (
                            <Icon name="check_circle" size={18} filled style={{ color: 'var(--md-sys-color-primary)' }} />
                          )}
                        </div>
                        <div className="palette-card__desc">{preset.description}</div>
                      </button>
                    );
                  })}
                </div>

                <div className="settings-divider" />

                <div className="setting-row">
                  <div className="setting-row__info">
                    <div className="setting-row__title">Пользовательский акцентный цвет</div>
                    <div className="setting-row__desc">
                      Пересчитывает всю светлую и тёмную тональную схему на лету
                    </div>
                  </div>
                  <div className="color-picker-group">
                    <input
                      type="color"
                      className="color-picker-native"
                      aria-label="Выбрать цвет"
                      value={normalizeHex(settings.theme.seedHex)}
                      onChange={(e) => handleCustomHexChange(e.target.value)}
                    />
                    <input
                      type="text"
                      className="field__input field__input--hex"
                      value={hexInput}
                      maxLength={7}
                      onChange={(e) => handleCustomHexChange(e.target.value)}
                    />
                  </div>
                </div>

                <div className="token-strip" aria-label="Предпросмотр токенов M3">
                  {tokenSwatches.map((sw) => (
                    <div
                      key={sw.label}
                      className="token-pill"
                      style={{ backgroundColor: sw.bg, color: sw.fg }}
                    >
                      {sw.label}
                    </div>
                  ))}
                </div>
              </div>

              <div className="settings-card">
                <h2 className="settings-card__heading">Обои новой вкладки</h2>

                <div className="setting-row">
                  <div className="setting-row__info">
                    <div className="setting-row__title">Подбирать акцент по обоям</div>
                    <div className="setting-row__desc">
                      Автоматически извлекает seed-цвет из пресета или загруженного изображения
                    </div>
                  </div>
                  <Switch
                    checked={settings.theme.autoAccentFromWallpaper}
                    onChange={(checked) => void handleToggleAutoAccent(checked)}
                  />
                </div>

                <div className="settings-divider" />

                <div className="wallpaper-grid wallpaper-grid--settings">
                  {WALLPAPER_PRESETS.map((preset) => {
                    const selected =
                      settings.newTab.wallpaperType === 'preset' &&
                      settings.newTab.wallpaperPresetId === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        className={`wallpaper-card ${selected ? 'wallpaper-card--active' : ''}`}
                        style={{ backgroundImage: preset.gradientCss }}
                        onClick={async () => {
                          await onUpdateSettings({
                            newTab: { wallpaperType: 'preset', wallpaperPresetId: preset.id }
                          });
                          if (settings.theme.autoAccentFromWallpaper) {
                            await onUpdateSettings({
                              theme: {
                                presetId: 'custom',
                                seedHex: preset.seedHex,
                                variant: 'tonalSpot'
                              }
                            });
                          }
                        }}
                      >
                        <span className="wallpaper-card__label">{preset.name}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="nt-custom-row" style={{ marginTop: 14 }}>
                  <Button
                    variant="tonal"
                    icon="upload"
                    onClick={async () => {
                      const picked = await window.noriInternal?.pickWallpaper();
                      if (picked && settings.theme.autoAccentFromWallpaper) {
                        const extracted = await extractAccentFromImage(picked);
                        if (extracted) {
                          await onUpdateSettings({
                            theme: {
                              presetId: 'custom',
                              seedHex: extracted,
                              variant: 'tonalSpot'
                            }
                          });
                        }
                      }
                    }}
                  >
                    Загрузить свои обои
                  </Button>
                  {settings.newTab.customWallpaperUrl && (
                    <Button
                      variant="text"
                      icon="delete"
                      onClick={() => void window.noriInternal?.clearWallpaper()}
                    >
                      Убрать свои обои
                    </Button>
                  )}
                </div>
              </div>
            </>
          )}

          {section === 'bookmarksBar' && (
            <>
              <div className="page-header-row">
                <h1 className="settings-title">Панель закладок</h1>
                <div className="page-header-actions">
                  <Button variant="outlined" icon="create_new_folder" onClick={openBmCreateFolder}>
                    Папка
                  </Button>
                  <Button variant="filled" icon="bookmark_add" onClick={openBmCreateBookmark}>
                    Добавить
                  </Button>
                  <Button
                    variant="tonal"
                    icon="open_in_new"
                    onClick={() => void window.noriInternal?.navigate('nori://bookmarks/')}
                  >
                    Все закладки
                  </Button>
                </div>
              </div>

              <div className="settings-card">
                <div className="setting-row">
                  <div className="setting-row__info">
                    <div className="setting-row__title">Показывать панель закладок</div>
                    <div className="setting-row__desc">
                      Быстрый доступ под адресной строкой (Ctrl+Shift+B)
                    </div>
                  </div>
                  <Switch
                    checked={settings.bookmarksBarVisible}
                    onChange={(bookmarksBarVisible) =>
                      void onUpdateSettings({ bookmarksBarVisible })
                    }
                  />
                </div>
              </div>

              <div className="settings-card">
                <h2 className="settings-card__heading">Элементы на панели</h2>
                {barBookmarks.length === 0 ? (
                  <div className="empty-state">
                    <Icon name="bookmark_border" size={38} />
                    <p>На панели закладок пока пусто</p>
                  </div>
                ) : (
                  <div className="list-rows">
                    {barBookmarks.map((node) => (
                      <div
                        key={node.id}
                        className="list-row"
                        onContextMenu={(e) => openBmContextMenu(e, node)}
                      >
                        <button
                          type="button"
                          className="list-row__main"
                          onClick={() => {
                            if (node.type === 'folder') {
                              void window.noriInternal?.navigate('nori://bookmarks/');
                            } else if (node.url) {
                              void window.noriInternal?.navigate(node.url);
                            }
                          }}
                        >
                          <span className="list-row__icon">
                            {node.favicon ? (
                              <img src={node.favicon} alt="" className="list-row__favicon" />
                            ) : (
                              <Icon
                                name={node.type === 'folder' ? 'folder' : 'public'}
                                size={18}
                                filled={node.type === 'folder'}
                              />
                            )}
                          </span>
                          <span className="list-row__text">
                            <span className="list-row__title">{node.title}</span>
                            {node.url && <span className="list-row__sub">{node.url}</span>}
                          </span>
                        </button>

                        <div className="list-row__actions">
                          {node.url && (
                            <IconButton
                              icon="open_in_new"
                              size={30}
                              iconSize={16}
                              title="Открыть в новой вкладке"
                              onClick={() => void window.noriInternal?.createTab(node.url)}
                            />
                          )}
                          <IconButton
                            icon="edit"
                            size={30}
                            iconSize={16}
                            title="Изменить"
                            onClick={() => openBmEdit(node)}
                          />
                          <IconButton
                            icon="delete"
                            size={30}
                            iconSize={16}
                            title="Удалить"
                            onClick={() => void handleBmDelete(node.id)}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}

          {section === 'performance' && (
            <>
              <h1 className="settings-title">Производительность и память</h1>

              <div className="settings-card">
                <h2 className="settings-card__heading">Потребление памяти</h2>
                {memoryStats ? (
                  <div className="about-grid">
                    <div className="about-item">
                      <span>Всего ОЗУ</span>
                      <strong>{memoryStats.totalMB} МБ</strong>
                    </div>
                    <div className="about-item">
                      <span>Вкладки (рендеры)</span>
                      <strong>{memoryStats.rendererMB} МБ</strong>
                    </div>
                    <div className="about-item">
                      <span>GPU и графика</span>
                      <strong>{memoryStats.gpuMB} МБ</strong>
                    </div>
                    <div className="about-item">
                      <span>Ядро и процессы</span>
                      <strong>
                        {memoryStats.browserMB + memoryStats.otherMB} МБ ({memoryStats.processCount} проц.)
                      </strong>
                    </div>
                    <div className="about-item">
                      <span>Активные вкладки</span>
                      <strong>{memoryStats.awakeTabs}</strong>
                    </div>
                    <div className="about-item">
                      <span>Спящие вкладки (0 МБ)</span>
                      <strong>{memoryStats.sleepingTabs}</strong>
                    </div>
                  </div>
                ) : (
                  <div className="setting-row__desc">Замер потребления памяти...</div>
                )}

                <div className="settings-divider" />

                <div className="setting-row">
                  <div className="setting-row__info">
                    <div className="setting-row__title">Освободить память прямо сейчас</div>
                    <div className="setting-row__desc">
                      Выгрузит все фоновые вкладки, кроме активной и Split View
                    </div>
                  </div>
                  <Button
                    variant="filled"
                    icon="bedtime"
                    onClick={() => void handleSleepInactiveTabs()}
                  >
                    Усыпить неактивные вкладки
                  </Button>
                </div>
                {sleepStatus && <div className="settings-toast">{sleepStatus}</div>}
              </div>

              <div className="settings-card">
                <h2 className="settings-card__heading">Экономия памяти</h2>

                <div className="setting-row">
                  <div className="setting-row__info">
                    <div className="setting-row__title">Автоматический сон вкладок</div>
                    <div className="setting-row__desc">
                      Выгружает неактивные фоновые вкладки из ОЗУ. Они мгновенно загрузятся снова при клике.
                    </div>
                  </div>
                  <Switch
                    checked={settings.performance.memorySaverEnabled}
                    onChange={(memorySaverEnabled) =>
                      void onUpdateSettings({ performance: { memorySaverEnabled } })
                    }
                  />
                </div>

                {settings.performance.memorySaverEnabled && (
                  <>
                    <div className="settings-divider" />

                    <div className="setting-row">
                      <div className="setting-row__info">
                        <div className="setting-row__title">Усыплять неактивные вкладки через</div>
                        <div className="setting-row__desc">
                          Время простоя фоновой вкладки до выгрузки из оперативной памяти
                        </div>
                      </div>
                      <SegmentedButton<string>
                        value={String(settings.performance.sleepAfterMinutes)}
                        onChange={(val) =>
                          void onUpdateSettings({
                            performance: { sleepAfterMinutes: Number(val) }
                          })
                        }
                        options={[
                          { value: '1', label: '1 мин' },
                          { value: '3', label: '3 мин' },
                          { value: '5', label: '5 мин' },
                          { value: '15', label: '15 мин' },
                          { value: '30', label: '30 мин' }
                        ]}
                      />
                    </div>

                    <div className="settings-divider" />

                    <div className="setting-row">
                      <div className="setting-row__info">
                        <div className="setting-row__title">Максимум активных вкладок в ОЗУ</div>
                        <div className="setting-row__desc">
                          Самые давние фоновые вкладки сразу переходят в сон при открытии новых
                        </div>
                      </div>
                      <SegmentedButton<string>
                        value={String(settings.performance.maxAwakeTabs)}
                        onChange={(val) =>
                          void onUpdateSettings({
                            performance: { maxAwakeTabs: Number(val) }
                          })
                        }
                        options={[
                          { value: '1', label: '1' },
                          { value: '2', label: '2' },
                          { value: '3', label: '3' },
                          { value: '5', label: '5' },
                          { value: '0', label: 'Без лимита' }
                        ]}
                      />
                    </div>
                  </>
                )}

                <div className="settings-divider" />

                <div className="setting-row">
                  <div className="setting-row__info">
                    <div className="setting-row__title">Отложенная загрузка при запуске</div>
                    <div className="setting-row__desc">
                      При восстановлении сессии загружается только активная вкладка; остальные спят до первого клика
                    </div>
                  </div>
                  <Switch
                    checked={settings.performance.lazyRestoreTabs}
                    onChange={(lazyRestoreTabs) =>
                      void onUpdateSettings({ performance: { lazyRestoreTabs } })
                    }
                  />
                </div>

                <div className="settings-divider" />

                <div className="setting-row">
                  <div className="setting-row__info">
                    <div className="setting-row__title">Усыплять закреплённые вкладки</div>
                    <div className="setting-row__desc">
                      По умолчанию закреплённые вкладки остаются в памяти
                    </div>
                  </div>
                  <Switch
                    checked={settings.performance.sleepPinnedTabs}
                    onChange={(sleepPinnedTabs) =>
                      void onUpdateSettings({ performance: { sleepPinnedTabs } })
                    }
                  />
                </div>
              </div>
            </>
          )}

          {section === 'search' && (
            <>
              <h1 className="settings-title">Поиск</h1>

              <div className="settings-card">
                <h2 className="settings-card__heading">Поисковая система по умолчанию</h2>
                <div className="radio-list">
                  {SEARCH_ENGINES.map((engine) => (
                    <label key={engine.id} className="radio-row">
                      <input
                        type="radio"
                        name="search-engine"
                        checked={settings.search.defaultEngineId === engine.id}
                        onChange={() =>
                          void onUpdateSettings({ search: { defaultEngineId: engine.id } })
                        }
                      />
                      <span className="radio-row__text">
                        <span className="radio-row__title">{engine.name}</span>
                        <span className="radio-row__desc">{engine.urlTemplate}</span>
                      </span>
                    </label>
                  ))}

                  <label className="radio-row">
                    <input
                      type="radio"
                      name="search-engine"
                      checked={settings.search.defaultEngineId === 'custom'}
                      onChange={() =>
                        void onUpdateSettings({ search: { defaultEngineId: 'custom' } })
                      }
                    />
                    <span className="radio-row__text">
                      <span className="radio-row__title">Свой поисковик</span>
                      <span className="radio-row__desc">
                        Используйте шаблон URL с параметром <code>%s</code> для запроса
                      </span>
                    </span>
                  </label>
                </div>

                {settings.search.defaultEngineId === 'custom' && (
                  <div className="custom-engine-fields">
                    <label className="field">
                      <span className="field__label">Название</span>
                      <input
                        type="text"
                        className="field__input"
                        placeholder="Например, Kagi"
                        value={customEngineName}
                        onChange={(e) => setCustomEngineName(e.target.value)}
                        onBlur={() =>
                          void onUpdateSettings({
                            search: { customEngineName: customEngineName.trim() || 'Мой поиск' }
                          })
                        }
                      />
                    </label>
                    <label className="field">
                      <span className="field__label">URL-шаблон (с %s)</span>
                      <input
                        type="text"
                        className={`field__input ${
                          customEngineValid ? '' : 'field__input--error'
                        }`}
                        placeholder="https://example.com/search?q=%s"
                        value={customEngineUrl}
                        onChange={(e) => setCustomEngineUrl(e.target.value)}
                        onBlur={() => {
                          if (customEngineValid) {
                            void onUpdateSettings({
                              search: { customEngineUrl: customEngineUrl.trim() }
                            });
                          }
                        }}
                      />
                      {!customEngineValid && (
                        <span className="field__error">
                          Шаблон должен содержать <code>%s</code> на месте поискового запроса.
                        </span>
                      )}
                    </label>
                  </div>
                )}
              </div>
            </>
          )}

          {section === 'privacy' && (
            <>
              <h1 className="settings-title">Приватность</h1>

              <div className="settings-card">
                <h2 className="settings-card__heading">Защита</h2>

                <div className="setting-row">
                  <div className="setting-row__info">
                    <div className="setting-row__title">Блокировка трекеров и рекламы</div>
                    <div className="setting-row__desc">
                      Фильтрация известных трекеров и рекламных доменов через <code>session.webRequest</code>
                    </div>
                  </div>
                  <Switch
                    checked={settings.privacy.blockTrackers}
                    onChange={(blockTrackers) =>
                      void onUpdateSettings({ privacy: { blockTrackers } })
                    }
                  />
                </div>

                <div className="settings-divider" />

                <div className="setting-row">
                  <div className="setting-row__info">
                    <div className="setting-row__title">Отправлять заголовок Do Not Track</div>
                    <div className="setting-row__desc">
                      Просить сайты не отслеживать вашу активность
                    </div>
                  </div>
                  <Switch
                    checked={settings.privacy.doNotTrack}
                    onChange={(doNotTrack) =>
                      void onUpdateSettings({ privacy: { doNotTrack } })
                    }
                  />
                </div>

                <div className="settings-divider" />

                <div className="setting-row">
                  <div className="setting-row__info">
                    <div className="setting-row__title">Очищать данные при выходе</div>
                    <div className="setting-row__desc">
                      Автоматически удалять кэш, cookies и локальные данные сайтов при закрытии Nori
                    </div>
                  </div>
                  <Switch
                    checked={settings.privacy.clearOnExit}
                    onChange={(clearOnExit) =>
                      void onUpdateSettings({ privacy: { clearOnExit } })
                    }
                  />
                </div>
              </div>

              <div className="settings-card">
                <h2 className="settings-card__heading">Данные браузера</h2>
                <div className="setting-row">
                  <div className="setting-row__info">
                    <div className="setting-row__title">Очистить данные сайтов</div>
                    <div className="setting-row__desc">
                      Удалить кэш изображений, cookies или локальные хранилища
                    </div>
                  </div>
                  <Button
                    variant="tonal"
                    icon="delete_sweep"
                    onClick={() => setClearDialogOpen(true)}
                  >
                    Очистить
                  </Button>
                </div>
                {clearStatus && <div className="settings-toast">{clearStatus}</div>}
              </div>
            </>
          )}

          {section === 'shortcuts' && (
            <>
              <h1 className="settings-title">Горячие клавиши</h1>

              {SHORTCUT_GROUPS.map((group) => (
                <div key={group.title} className="settings-card">
                  <h2 className="settings-card__heading">{group.title}</h2>
                  <div className="shortcut-list">
                    {group.items.map((item) => (
                      <div key={item.label} className="shortcut-row">
                        <span>{item.label}</span>
                        <kbd className="kbd">{item.keys}</kbd>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </>
          )}

          {section === 'about' && (
            <>
              <h1 className="settings-title">О браузере Nori</h1>

              <div className="settings-card">
                <div className="about-header">
                  <div className="about-logo">
                    <span className="about-logo__dot" />
                  </div>
                  <div>
                    <h2 className="about-title">Nori</h2>
                    <p className="about-subtitle">
                      Быстрый десктопный браузер в стиле Material Design 3 (Material You)
                    </p>
                  </div>
                </div>

                {appInfo && (
                  <div className="about-grid">
                    <div className="about-item">
                      <span>Версия Nori</span>
                      <strong>{appInfo.version}</strong>
                    </div>
                    <div className="about-item">
                      <span>Electron</span>
                      <strong>{appInfo.electronVersion}</strong>
                    </div>
                    <div className="about-item">
                      <span>Chromium</span>
                      <strong>{appInfo.chromeVersion}</strong>
                    </div>
                    <div className="about-item">
                      <span>Node.js</span>
                      <strong>{appInfo.nodeVersion}</strong>
                    </div>
                    <div className="about-item">
                      <span>V8</span>
                      <strong>{appInfo.v8Version}</strong>
                    </div>
                    <div className="about-item">
                      <span>Платформа</span>
                      <strong>
                        {appInfo.platform} ({appInfo.arch})
                      </strong>
                    </div>
                  </div>
                )}

                {appInfo && (
                  <>
                    <div className="settings-divider" />
                    <div className="setting-row">
                      <div className="setting-row__info">
                        <div className="setting-row__title">Папка профиля</div>
                        <div className="setting-row__desc about-path">
                          {appInfo.userDataPath}
                        </div>
                      </div>
                      <Button
                        variant="outlined"
                        icon="folder_open"
                        onClick={() => void window.noriInternal?.openUserDataFolder()}
                      >
                        Открыть
                      </Button>
                    </div>
                  </>
                )}

                <div className="settings-divider" />

                <div className="setting-row">
                  <div className="setting-row__info">
                    <div className="setting-row__title">Сбросить настройки</div>
                    <div className="setting-row__desc">
                      Вернёт тему, расположение вкладок, поиск и плитки новой вкладки по умолчанию
                    </div>
                  </div>
                  <Button
                    variant="text"
                    icon="restart_alt"
                    style={{ color: 'var(--md-sys-color-error)' }}
                    onClick={() => setResetConfirmOpen(true)}
                  >
                    Сбросить
                  </Button>
                </div>
              </div>
            </>
          )}
        </div>
      </main>

      {/* Clear Browsing Data Dialog */}
      <Dialog
        open={clearDialogOpen}
        title="Очистка данных браузера"
        onClose={() => setClearDialogOpen(false)}
        actions={
          <>
            <Button variant="text" onClick={() => setClearDialogOpen(false)}>
              Отмена
            </Button>
            <Button
              variant="filled"
              disabled={!clearCache && !clearCookies && !clearStorage}
              onClick={() => void handleClearData()}
            >
              Очистить
            </Button>
          </>
        }
      >
        <label className="check-row">
          <input
            type="checkbox"
            checked={clearCache}
            onChange={(e) => setClearCache(e.target.checked)}
          />
          <span>Кэшированные изображения и файлы</span>
        </label>
        <label className="check-row">
          <input
            type="checkbox"
            checked={clearCookies}
            onChange={(e) => setClearCookies(e.target.checked)}
          />
          <span>Cookies и активные входы на сайтах</span>
        </label>
        <label className="check-row">
          <input
            type="checkbox"
            checked={clearStorage}
            onChange={(e) => setClearStorage(e.target.checked)}
          />
          <span>LocalStorage, IndexedDB и Service Workers</span>
        </label>
      </Dialog>

      {/* Reset Settings Confirm Dialog */}
      <Dialog
        open={resetConfirmOpen}
        title="Сбросить все настройки?"
        onClose={() => setResetConfirmOpen(false)}
        actions={
          <>
            <Button variant="text" onClick={() => setResetConfirmOpen(false)}>
              Отмена
            </Button>
            <Button
              variant="filled"
              style={{
                backgroundColor: 'var(--md-sys-color-error)',
                color: 'var(--md-sys-color-on-error)'
              }}
              onClick={async () => {
                await onResetSettings();
                setResetConfirmOpen(false);
              }}
            >
              Сбросить
            </Button>
          </>
        }
      >
        <p style={{ margin: 0 }}>
          Все параметры внешнего вида, поисковика, запуска и плиток быстрого доступа вернутся к
          исходным значениям Nori.
        </p>
      </Dialog>

      {/* Bookmark Create / Edit Dialog */}
      <Dialog
        open={bmDialogMode !== null}
        title={
          bmDialogMode === 'create-folder'
            ? 'Новая папка'
            : bmDialogMode === 'create-bookmark'
              ? 'Добавить закладку'
              : editingBookmark?.type === 'folder'
                ? 'Изменить папку'
                : 'Изменить закладку'
        }
        onClose={() => setBmDialogMode(null)}
        actions={
          <>
            <Button variant="text" onClick={() => setBmDialogMode(null)}>
              Отмена
            </Button>
            <Button
              variant="filled"
              disabled={
                !bmTitleInput.trim() ||
                ((bmDialogMode === 'create-bookmark' ||
                  (bmDialogMode === 'edit' && editingBookmark?.type === 'bookmark')) &&
                  !bmUrlInput.trim())
              }
              onClick={() => void handleBmSave()}
            >
              Сохранить
            </Button>
          </>
        }
      >
        <label className="field">
          <span className="field__label">Название</span>
          <input
            type="text"
            className="field__input"
            value={bmTitleInput}
            onChange={(e) => setBmTitleInput(e.target.value)}
          />
        </label>

        {(bmDialogMode === 'create-bookmark' ||
          (bmDialogMode === 'edit' && editingBookmark?.type === 'bookmark')) && (
          <label className="field">
            <span className="field__label">Адрес (URL)</span>
            <input
              type="text"
              className="field__input"
              placeholder="https://example.com"
              value={bmUrlInput}
              onChange={(e) => setBmUrlInput(e.target.value)}
            />
          </label>
        )}

        <label className="field">
          <span className="field__label">Расположение</span>
          <select
            className="field__input"
            value={bmParentInput}
            onChange={(e) => setBmParentInput(e.target.value)}
          >
            <option value={BOOKMARK_ROOT_BAR}>Панель закладок</option>
            <option value={BOOKMARK_ROOT_OTHER}>Другие закладки</option>
            {bookmarkFolders
              .filter(
                (f) =>
                  f.id !== editingBookmark?.id &&
                  !(
                    editingBookmark?.type === 'folder' &&
                    isBookmarkDescendant(bookmarks, f.id, editingBookmark.id)
                  )
              )
              .map((folder) => (
                <option key={folder.id} value={folder.id}>
                  {folder.title}
                </option>
              ))}
          </select>
        </label>
      </Dialog>

      {bmContextMenu && (
        <div
          className="context-menu"
          role="menu"
          style={{ left: bmContextMenu.x, top: bmContextMenu.y }}
          onClick={(e) => e.stopPropagation()}
          onContextMenu={(e) => e.preventDefault()}
        >
          {bmContextMenu.node.type === 'bookmark' && bmContextMenu.node.url && (
            <>
              <button
                type="button"
                className="context-menu__item"
                role="menuitem"
                onClick={() => {
                  const targetUrl = bmContextMenu.node.url;
                  setBmContextMenu(null);
                  if (targetUrl) void window.noriInternal?.createTab(targetUrl);
                }}
              >
                <Icon name="open_in_new" size={16} />
                <span>Открыть в новой вкладке</span>
              </button>
              <div className="context-menu__divider" />
            </>
          )}
          <button
            type="button"
            className="context-menu__item"
            role="menuitem"
            onClick={() => {
              const node = bmContextMenu.node;
              setBmContextMenu(null);
              openBmEdit(node);
            }}
          >
            <Icon name="edit" size={16} />
            <span>Изменить</span>
          </button>
          <button
            type="button"
            className="context-menu__item context-menu__item--danger"
            role="menuitem"
            onClick={() => {
              const id = bmContextMenu.node.id;
              setBmContextMenu(null);
              void handleBmDelete(id);
            }}
          >
            <Icon name="delete" size={16} />
            <span>Удалить</span>
          </button>
        </div>
      )}
    </div>
  );
}
