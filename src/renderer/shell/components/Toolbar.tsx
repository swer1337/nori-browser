import type { ExtensionsState } from '@shared/types/extension';
import type { TabState } from '@shared/types/tab';
import { IconButton } from '../../design-system/Button';
import { ExtensionBar } from './ExtensionBar';
import { Omnibox } from './Omnibox';

interface ToolbarProps {
  activeTab: TabState | null;
  isBookmarked: boolean;
  hasActiveDownload: boolean;
  isIncognito: boolean;
  splitEnabled: boolean;
  extensionsState: ExtensionsState;
  sidebarMode?: boolean;
  platform?: 'win32' | 'darwin' | 'linux';
  isMaximized?: boolean;
  isFullScreen?: boolean;
}

export function Toolbar({
  activeTab,
  isBookmarked,
  hasActiveDownload,
  isIncognito,
  splitEnabled,
  extensionsState,
  sidebarMode = false,
  platform = 'win32',
  isMaximized = false,
  isFullScreen = false
}: ToolbarProps) {
  const handleOpenDownloads = (el: HTMLButtonElement): void => {
    const api = window.noriShell;
    if (!api) return;
    const rect = el.getBoundingClientRect();
    const width = 360;
    const x = Math.max(8, Math.min(window.innerWidth - width - 10, Math.round(rect.right - width)));
    void api.openPanelOverlay(
      'downloads',
      {
        x,
        y: Math.round(rect.bottom + 8),
        width,
        height: 360
      },
      null
    );
  };

  const handleOpenMenu = (el: HTMLButtonElement): void => {
    const api = window.noriShell;
    if (!api) return;
    const rect = el.getBoundingClientRect();
    const width = 304;
    const x = Math.max(8, Math.min(window.innerWidth - width - 10, Math.round(rect.right - width)));
    const estimatedHeight = (splitEnabled ? 17 : 16) * 37 + 44 - (isIncognito ? 37 : 0);
    const maxHeight = Math.max(220, window.innerHeight - Math.round(rect.bottom) - 16);
    void api.openPanelOverlay(
      'browser-menu',
      {
        x,
        y: Math.round(rect.bottom + 8),
        width,
        height: Math.min(estimatedHeight, maxHeight)
      },
      null
    );
  };

  const toolbarClasses = [
    'toolbar',
    sidebarMode ? 'toolbar--sidebar drag-region' : '',
    sidebarMode ? `toolbar--${platform}` : '',
    sidebarMode && isFullScreen ? 'toolbar--fullscreen' : ''
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={toolbarClasses}>
      {sidebarMode && (
        <div className="nori-brand drag-region" title="Nori">
          <span className="nori-brand__dot" />
          <span className="nori-brand__name">Nori</span>
          {isIncognito && <span className="incognito-badge">Инкогнито</span>}
        </div>
      )}

      <div className="toolbar__nav no-drag">
        <IconButton
          icon="arrow_back"
          title="Назад (Alt+←)"
          aria-label="Назад"
          disabled={!activeTab?.canGoBack}
          onClick={() => void window.noriShell?.goBack()}
        />
        <IconButton
          icon="arrow_forward"
          title="Вперёд (Alt+→)"
          aria-label="Вперёд"
          disabled={!activeTab?.canGoForward}
          onClick={() => void window.noriShell?.goForward()}
        />
        <IconButton
          icon={activeTab?.isLoading ? 'close' : 'refresh'}
          title={activeTab?.isLoading ? 'Остановить' : 'Обновить (Ctrl+R)'}
          aria-label={activeTab?.isLoading ? 'Остановить' : 'Обновить'}
          onClick={() =>
            activeTab?.isLoading
              ? void window.noriShell?.stop()
              : void window.noriShell?.reload()
          }
        />
        <IconButton
          icon="home"
          title="Домашняя страница"
          aria-label="Домой"
          onClick={() => void window.noriShell?.goHome()}
        />
      </div>

      <Omnibox activeTab={activeTab} isBookmarked={isBookmarked} />

      <div className="toolbar__actions no-drag">
        <ExtensionBar extensionsState={extensionsState} isIncognito={isIncognito} />

        {hasActiveDownload && (
          <IconButton
            icon="download"
            active
            title="Загрузки (идёт скачивание)"
            aria-label="Загрузки"
            onClick={(e) => handleOpenDownloads(e.currentTarget)}
          />
        )}

        <IconButton
          icon="more_vert"
          title="Меню Nori"
          aria-label="Меню Nori"
          onClick={(e) => handleOpenMenu(e.currentTarget)}
        />
      </div>

      {sidebarMode && platform === 'linux' && (
        <div className="tabstrip__win-controls no-drag">
          <IconButton
            icon="remove"
            size={28}
            iconSize={16}
            title="Свернуть"
            onClick={() => void window.noriShell?.minimizeWindow()}
          />
          <IconButton
            icon={isMaximized ? 'filter_none' : 'crop_square'}
            size={28}
            iconSize={14}
            title={isMaximized ? 'Восстановить' : 'Развернуть'}
            onClick={() => void window.noriShell?.toggleMaximizeWindow()}
          />
          <IconButton
            icon="close"
            size={28}
            iconSize={16}
            className="tabstrip__win-close"
            title="Закрыть"
            onClick={() => void window.noriShell?.closeWindow()}
          />
        </div>
      )}
    </div>
  );
}
