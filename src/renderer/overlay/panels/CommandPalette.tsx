import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { NORI_PAGES } from '@shared/constants/urls';
import { THEME_PRESETS } from '@shared/theme/presets';
import type { WindowSnapshot } from '@shared/types/tab';
import { Icon } from '../../design-system/Icon';

interface PaletteAction {
  id: string;
  title: string;
  subtitle: string;
  category: string;
  icon: string;
  run: () => unknown;
}

export function CommandPalette() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [snapshot, setSnapshot] = useState<WindowSnapshot | null>(null);

  useEffect(() => {
    inputRef.current?.focus();
    void window.noriShell?.getWindowSnapshot().then((s) => setSnapshot(s));
  }, []);

  const actions = useMemo<PaletteAction[]>(() => {
    const api = window.noriShell;
    if (!api) return [];

    const items: PaletteAction[] = [];

    // Open tabs
    for (const tab of snapshot?.tabs ?? []) {
      items.push({
        id: `tab:${tab.id}`,
        title: tab.title || tab.url,
        subtitle: tab.url,
        category: 'Вкладка',
        icon: 'tab',
        run: () => api.activateTab(tab.id)
      });
    }

    // Quick browser actions
    items.push(
      {
        id: 'act:new-tab',
        title: 'Новая вкладка',
        subtitle: 'Ctrl+T',
        category: 'Действие',
        icon: 'add',
        run: () => api.createTab({ active: true })
      },
      {
        id: 'act:reopen-tab',
        title: 'Восстановить закрытую вкладку',
        subtitle: 'Ctrl+Shift+T',
        category: 'Действие',
        icon: 'restore_page',
        run: () => api.reopenClosedTab()
      },
      {
        id: 'act:split-view',
        title: snapshot?.splitView.enabled
          ? 'Выключить Split View'
          : 'Включить Split View (две страницы рядом)',
        subtitle: 'Ctrl+Shift+S',
        category: 'Действие',
        icon: 'vertical_split',
        run: () => api.toggleSplitView()
      },
      {
        id: 'act:incognito',
        title: 'Открыть окно инкогнито',
        subtitle: 'Ctrl+Shift+N',
        category: 'Действие',
        icon: 'visibility_off',
        run: () => api.openIncognitoWindow()
      },
      {
        id: 'act:toggle-sidebar',
        title: 'Переключить расположение вкладок (Сверху / Сбоку)',
        subtitle: 'Интерфейс',
        category: 'Действие',
        icon: 'dock_to_left',
        run: async () => {
          const s = await api.getSettings();
          await api.updateSettings({ tabLayout: s.tabLayout === 'left' ? 'top' : 'left' });
        }
      },
      {
        id: 'act:toggle-bookmarks-bar',
        title: 'Показать / скрыть панель закладок',
        subtitle: 'Ctrl+Shift+B',
        category: 'Действие',
        icon: 'bookmarks',
        run: async () => {
          const s = await api.getSettings();
          await api.updateSettings({ bookmarksBarVisible: !s.bookmarksBarVisible });
        }
      },
      {
        id: 'act:sleep-tabs',
        title: 'Усыпить неактивные вкладки',
        subtitle: 'Освободить оперативную память',
        category: 'Производительность',
        icon: 'bedtime',
        run: () => api.discardInactiveTabs()
      },
      {
        id: 'act:devtools',
        title: 'Открыть / закрыть DevTools',
        subtitle: 'F12',
        category: 'Действие',
        icon: 'code',
        run: () => api.toggleDevTools()
      },
      {
        id: 'act:theme-light',
        title: 'Тема: Светлая',
        subtitle: 'Оформление',
        category: 'Тема',
        icon: 'light_mode',
        run: () => api.setThemeMode('light')
      },
      {
        id: 'act:theme-dark',
        title: 'Тема: Тёмная',
        subtitle: 'Оформление',
        category: 'Тема',
        icon: 'dark_mode',
        run: () => api.setThemeMode('dark')
      },
      {
        id: 'act:theme-system',
        title: 'Тема: Как в системе',
        subtitle: 'Оформление',
        category: 'Тема',
        icon: 'contrast',
        run: () => api.setThemeMode('system')
      }
    );

    // M3 Palettes
    for (const preset of THEME_PRESETS) {
      items.push({
        id: `palette:${preset.id}`,
        title: `Палитра: ${preset.name}`,
        subtitle: preset.description,
        category: 'Палитра',
        icon: 'palette',
        run: () =>
          api.updateSettings({
            theme: {
              presetId: preset.id,
              seedHex: preset.seedHex,
              variant: preset.variant,
              autoAccentFromWallpaper: false
            }
          })
      });
    }

    // Internal pages
    for (const page of NORI_PAGES) {
      items.push({
        id: `page:${page.key}`,
        title: `Открыть: ${page.title}`,
        subtitle: page.url,
        category: 'Nori',
        icon: page.icon,
        run: () => api.createTab({ url: page.url, active: true })
      });
    }

    return items;
  }, [snapshot]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return actions.slice(0, 14);
    return actions
      .filter(
        (a) =>
          a.title.toLowerCase().includes(q) ||
          a.subtitle.toLowerCase().includes(q) ||
          a.category.toLowerCase().includes(q)
      )
      .slice(0, 14);
  }, [actions, query]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  const execute = (action: PaletteAction): void => {
    void window.noriShell?.closeOverlay();
    void action.run();
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>): void => {
    if (e.key === 'Escape') {
      e.preventDefault();
      void window.noriShell?.closeOverlay();
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (filtered.length > 0) {
        setSelectedIndex((prev) => (prev + 1) % filtered.length);
      }
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (filtered.length > 0) {
        setSelectedIndex((prev) => (prev - 1 + filtered.length) % filtered.length);
      }
      return;
    }
    if (e.key === 'Enter' && filtered[selectedIndex]) {
      e.preventDefault();
      execute(filtered[selectedIndex]);
    }
  };

  return (
    <div
      className="cmd-scrim"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          void window.noriShell?.closeOverlay();
        }
      }}
    >
      <div className="cmd-card" role="dialog" aria-modal="true" aria-label="Палитра команд">
        <div className="cmd-input-row">
          <Icon name="search" size={20} />
          <input
            ref={inputRef}
            type="text"
            className="cmd-input"
            placeholder="Поиск вкладок, команд, тем и настроек..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
          />
          <kbd className="cmd-kbd">Esc</kbd>
        </div>

        <div className="cmd-list">
          {filtered.length === 0 ? (
            <div className="panel-empty">Ничего не найдено</div>
          ) : (
            filtered.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                className={`suggestion-row ${
                  idx === selectedIndex ? 'suggestion-row--selected' : ''
                }`}
                onMouseEnter={() => setSelectedIndex(idx)}
                onClick={() => execute(item)}
              >
                <span className="suggestion-row__icon">
                  <Icon name={item.icon} size={16} />
                </span>
                <span className="suggestion-row__text">
                  <span className="suggestion-row__title">{item.title}</span>
                  <span className="suggestion-row__subtitle">{item.subtitle}</span>
                </span>
                <span className="suggestion-row__badge">{item.category}</span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
