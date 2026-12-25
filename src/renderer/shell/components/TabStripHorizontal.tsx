import { useRef, type ReactNode } from 'react';
import {
  TAB_GROUP_COLORS,
  type SplitViewState,
  type TabGroup,
  type TabState
} from '@shared/types/tab';
import { IconButton } from '../../design-system/Button';
import { TabItem } from './TabItem';

interface TabStripHorizontalProps {
  tabs: TabState[];
  groups: TabGroup[];
  activeTabId: string | null;
  splitView: SplitViewState;
  platform: 'win32' | 'darwin' | 'linux';
  isMaximized: boolean;
  isFullScreen: boolean;
  isIncognito: boolean;
}

export function TabStripHorizontal({
  tabs,
  groups,
  activeTabId,
  splitView,
  platform,
  isMaximized,
  isFullScreen,
  isIncognito
}: TabStripHorizontalProps) {
  const draggedTabIdRef = useRef<string | null>(null);

  const handleDragStart = (tabId: string): void => {
    draggedTabIdRef.current = tabId;
  };

  const handleDropOn = (targetIndex: number): void => {
    const draggedId = draggedTabIdRef.current;
    draggedTabIdRef.current = null;
    if (!draggedId || !window.noriShell) return;
    void window.noriShell.reorderTab(draggedId, targetIndex);
  };

  const openGroupEditor = (group: TabGroup, el: HTMLButtonElement): void => {
    const rect = el.getBoundingClientRect();
    void window.noriShell?.openPanelOverlay(
      'tab-group',
      {
        x: Math.max(8, Math.round(rect.left)),
        y: Math.round(rect.bottom + 6),
        width: 280,
        height: 224
      },
      { groupId: group.id }
    );
  };

  const classes = [
    'tabstrip',
    'drag-region',
    `tabstrip--${platform}`,
    isFullScreen ? 'tabstrip--fullscreen' : ''
  ]
    .filter(Boolean)
    .join(' ');

  const groupMap = new Map(groups.map((g) => [g.id, g]));
  const renderedGroups = new Set<string>();
  const elements: ReactNode[] = [];

  for (let index = 0; index < tabs.length; index += 1) {
    const tab = tabs[index];
    const group = tab.groupId ? groupMap.get(tab.groupId) ?? null : null;

    if (group && !renderedGroups.has(group.id)) {
      renderedGroups.add(group.id);
      const hex = TAB_GROUP_COLORS.find((c) => c.id === group.color)?.hex ?? '#4F7A5A';
      elements.push(
        <button
          key={`group-${group.id}`}
          type="button"
          className="tab-group-chip no-drag"
          style={{ backgroundColor: hex }}
          title="ЛКМ — свернуть/развернуть группу, ПКМ — настроить"
          onClick={() =>
            void window.noriShell?.updateTabGroup(group.id, { collapsed: !group.collapsed })
          }
          onContextMenu={(e) => {
            e.preventDefault();
            openGroupEditor(group, e.currentTarget);
          }}
        >
          <span>{group.title}</span>
        </button>
      );
    }

    if (group?.collapsed && tab.id !== activeTabId && tab.id !== splitView.secondaryTabId) {
      continue;
    }

    elements.push(
      <TabItem
        key={tab.id}
        tab={tab}
        index={index}
        active={tab.id === activeTabId}
        secondaryActive={splitView.enabled && tab.id === splitView.secondaryTabId}
        groupColor={group?.color ?? null}
        onActivate={(id) => void window.noriShell?.activateTab(id)}
        onClose={(id) => void window.noriShell?.closeTab(id)}
        onToggleMute={(id, muted) =>
          void window.noriShell?.updateTab({ tabId: id, muted })
        }
        onContextMenu={(id) => void window.noriShell?.showTabContextMenu(id)}
        onDragStart={handleDragStart}
        onDropOn={handleDropOn}
      />
    );
  }

  return (
    <div className={classes}>
      <div className="nori-brand drag-region" title="Nori">
        <span className="nori-brand__dot" />
        <span className="nori-brand__name">Nori</span>
        {isIncognito && <span className="incognito-badge">Инкогнито</span>}
      </div>

      <div className="tabstrip__list" role="tablist" aria-label="Вкладки браузера">
        {elements}

        <IconButton
          icon="add"
          size={30}
          iconSize={18}
          className="tabstrip__new-btn no-drag"
          title="Новая вкладка (Ctrl+T)"
          aria-label="Новая вкладка"
          onClick={() => void window.noriShell?.createTab({ active: true })}
        />
      </div>

      <div className="tabstrip__spacer drag-region" />

      {platform === 'linux' && (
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
