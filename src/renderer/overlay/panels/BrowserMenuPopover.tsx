import { useEffect, useState } from 'react';
import { DEFAULT_BROWSER_SETTINGS } from '@shared/constants/wallpapers';
import type { BrowserSettings } from '@shared/types/settings';
import type { WindowSnapshot } from '@shared/types/tab';
import { Icon } from '../../design-system/Icon';
import { useTheme } from '../../design-system/ThemeProvider';

interface MenuItemProps {
  icon: string;
  label: string;
  shortcut?: string;
  checked?: boolean;
  disabled?: boolean;
  onClick: () => void | Promise<unknown>;
}

function MenuItem({
  icon,
  label,
  shortcut,
  checked,
  disabled = false,
  onClick
}: MenuItemProps) {
  return (
    <button
      type="button"
      className="menu-item"
      disabled={disabled}
      onClick={() => {
        void onClick();
      }}
    >
      <span className="menu-item__icon">
        <Icon name={icon} size={18} />
      </span>
      <span className="menu-item__label">{label}</span>
      {checked !== undefined ? (
        <span className={`menu-item__check ${checked ? 'menu-item__check--on' : ''}`}>
          {checked ? <Icon name="check" size={16} weight={600} /> : null}
        </span>
      ) : shortcut ? (
        <span className="menu-item__shortcut">{shortcut}</span>
      ) : null}
    </button>
  );
}

export function BrowserMenuPopover() {
  const { theme, setThemeMode } = useTheme();
  const [snapshot, setSnapshot] = useState<WindowSnapshot | null>(null);
  const [settings, setSettings] = useState<BrowserSettings>(DEFAULT_BROWSER_SETTINGS);

  useEffect(() => {
    const api = window.noriShell;
    if (!api) return;
    void api.getWindowSnapshot().then((s) => setSnapshot(s));
    void api.getSettings().then((st) => setSettings(st));
  }, []);

  const api = window.noriShell;
  const isIncognito = snapshot?.isIncognito ?? false;
  const splitEnabled = snapshot?.splitView.enabled ?? false;
  const isLeftLayout = settings.tabLayout === 'left';

  const activeTabId =
    snapshot?.splitView.enabled &&
    snapshot.splitView.activePane === 'secondary' &&
    snapshot.splitView.secondaryTabId
      ? snapshot.splitView.secondaryTabId
      : snapshot?.activeTabId ?? null;
  const activeTab = snapshot?.tabs.find((t) => t.id === activeTabId) ?? null;

  const runAndClose = (fn: () => unknown): void => {
    void api?.closeOverlay();
    void fn();
  };

  return (
    <div className="panel-popover browser-menu" role="menu" aria-label="Меню Nori">
      <div className="browser-menu__scroll">
        {/* Group 1: Windows & Tabs */}
        <MenuItem
          icon="add"
          label="Новая вкладка"
          shortcut="Ctrl+T"
          onClick={() => runAndClose(() => api?.createTab({ active: true }))}
        />
        <MenuItem
          icon="open_in_new"
          label="Новое окно"
          shortcut="Ctrl+N"
          onClick={() => runAndClose(() => api?.openNewWindow())}
        />
        <MenuItem
          icon="visibility_off"
          label="Новое окно инкогнито"
          shortcut="Ctrl+Shift+N"
          onClick={() => runAndClose(() => api?.openIncognitoWindow())}
        />
        <MenuItem
          icon="vertical_split"
          label={splitEnabled ? 'Выключить Split View' : 'Разделённый экран (Split View)'}
          shortcut="Ctrl+Shift+S"
          onClick={() => runAndClose(() => api?.toggleSplitView())}
        />
        {splitEnabled && (
          <MenuItem
            icon="swap_horiz"
            label="Поменять панели местами"
            onClick={() => runAndClose(() => api?.swapSplitPanes())}
          />
        )}

        <div className="menu-divider" role="separator" />

        {/* Group 2: Library & Sections */}
        <MenuItem
          icon="history"
          label="История"
          shortcut="Ctrl+H"
          onClick={() => runAndClose(() => api?.createTab({ url: 'nori://history/', active: true }))}
        />
        <MenuItem
          icon="bookmarks"
          label="Закладки"
          onClick={() =>
            runAndClose(() => api?.createTab({ url: 'nori://bookmarks/', active: true }))
          }
        />
        <MenuItem
          icon="bookmark"
          label="Панель закладок"
          checked={settings.bookmarksBarVisible}
          onClick={() =>
            runAndClose(() =>
              api?.updateSettings({ bookmarksBarVisible: !settings.bookmarksBarVisible })
            )
          }
        />
        <MenuItem
          icon="download"
          label="Загрузки"
          shortcut="Ctrl+J"
          onClick={() =>
            runAndClose(() => api?.createTab({ url: 'nori://downloads/', active: true }))
          }
        />
        <MenuItem
          icon="extension"
          label="Расширения"
          onClick={() =>
            runAndClose(() => api?.createTab({ url: 'nori://extensions/', active: true }))
          }
        />

        <div className="menu-divider" role="separator" />

        {/* Group 3: View & Tools */}
        <MenuItem
          icon="search"
          label="Палитра команд"
          shortcut="Ctrl+K"
          onClick={() => {
            void api?.openCommandPalette();
          }}
        />
        <MenuItem
          icon="find_in_page"
          label="Найти на странице"
          shortcut="Ctrl+F"
          onClick={() => {
            void api?.openFindOverlay();
          }}
        />
        <MenuItem
          icon={isLeftLayout ? 'view_agenda' : 'dock_to_left'}
          label={isLeftLayout ? 'Вкладки сверху' : 'Вкладки сбоку'}
          onClick={() =>
            runAndClose(() => api?.updateSettings({ tabLayout: isLeftLayout ? 'top' : 'left' }))
          }
        />
        {!isIncognito && (
          <MenuItem
            icon={theme.isDark ? 'light_mode' : 'dark_mode'}
            label={theme.isDark ? 'Светлая тема' : 'Тёмная тема'}
            onClick={() => runAndClose(() => setThemeMode(theme.isDark ? 'light' : 'dark'))}
          />
        )}
        <MenuItem
          icon="picture_in_picture_alt"
          label="Картинка в картинке"
          disabled={!activeTab || activeTab.isInternal}
          onClick={() => runAndClose(() => api?.togglePictureInPicture())}
        />
        <MenuItem
          icon="code"
          label="Инструменты разработчика"
          shortcut="F12"
          onClick={() => runAndClose(() => api?.toggleDevTools())}
        />

        <div className="menu-divider" role="separator" />

        {/* Group 4: Settings */}
        <MenuItem
          icon="settings"
          label="Настройки"
          onClick={() => runAndClose(() => api?.navigate('nori://settings/'))}
        />
      </div>
    </div>
  );
}
