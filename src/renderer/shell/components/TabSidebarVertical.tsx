import { useRef, type ReactNode } from 'react';
import {
  TAB_GROUP_COLORS,
  type SplitViewState,
  type TabGroup,
  type TabState
} from '@shared/types/tab';
import { IconButton } from '../../design-system/Button';
import { TabItem } from './TabItem';

interface TabSidebarVerticalProps {
  tabs: TabState[];
  groups: TabGroup[];
  activeTabId: string | null;
  splitView: SplitViewState;
  collapsed: boolean;
  onToggleCollapsed: () => void;
  onSwitchToTop: () => void;
}

export function TabSidebarVertical({
  tabs,
  groups,
  activeTabId,
  splitView,
  collapsed,
  onToggleCollapsed,
  onSwitchToTop
}: TabSidebarVerticalProps) {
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

  const pinnedTabs = tabs
    .map((tab, index) => ({ tab, index }))
    .filter(({ tab }) => tab.pinned);

  const regularTabs = tabs
    .map((tab, index) => ({ tab, index }))
    .filter(({ tab }) => !tab.pinned);

  const groupMap = new Map(groups.map((g) => [g.id, g]));
  const renderedGroups = new Set<string>();
  const regularNodes: ReactNode[] = [];

  for (const { tab, index } of regularTabs) {
    const group = tab.groupId ? groupMap.get(tab.groupId) ?? null : null;
    if (group && !renderedGroups.has(group.id) && !collapsed) {
      renderedGroups.add(group.id);
      const hex = TAB_GROUP_COLORS.find((c) => c.id === group.color)?.hex ?? '#4F7A5A';
      regularNodes.push(
        <button
          key={`sg-${group.id}`}
          type="button"
          className="sidebar-group-chip"
          onClick={() =>
            void window.noriShell?.updateTabGroup(group.id, { collapsed: !group.collapsed })
          }
          onContextMenu={(e) => {
            e.preventDefault();
            const rect = e.currentTarget.getBoundingClientRect();
            void window.noriShell?.openPanelOverlay(
              'tab-group',
              {
                x: Math.round(rect.right + 6),
                y: Math.max(8, Math.round(rect.top)),
                width: 280,
                height: 224
              },
              { groupId: group.id }
            );
          }}
        >
          <span className="sidebar-group-chip__dot" style={{ backgroundColor: hex }} />
          <span>{group.title}</span>
        </button>
      );
    }

    if (group?.collapsed && tab.id !== activeTabId && tab.id !== splitView.secondaryTabId) {
      continue;
    }

    regularNodes.push(
      <TabItem
        key={tab.id}
        tab={tab}
        index={index}
        active={tab.id === activeTabId}
        secondaryActive={splitView.enabled && tab.id === splitView.secondaryTabId}
        compactRail={collapsed}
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
    <aside
      className={`tab-sidebar ${collapsed ? 'tab-sidebar--collapsed' : ''}`}
      aria-label="Вертикальная панель вкладок"
    >
      <div className="tab-sidebar__header">
        {!collapsed && <span className="tab-sidebar__title">Вкладки</span>}
        <div className="tab-sidebar__header-actions">
          <IconButton
            icon={collapsed ? 'left_panel_open' : 'left_panel_close'}
            size={28}
            iconSize={16}
            title={collapsed ? 'Развернуть панель' : 'Свернуть панель'}
            aria-label="Свернуть или развернуть панель"
            onClick={onToggleCollapsed}
          />
          {!collapsed && (
            <IconButton
              icon="view_agenda"
              size={28}
              iconSize={16}
              title="Переместить вкладки наверх"
              aria-label="Переместить вкладки наверх"
              onClick={onSwitchToTop}
            />
          )}
          {!collapsed && (
            <IconButton
              icon="add"
              size={28}
              iconSize={18}
              title="Новая вкладка (Ctrl+T)"
              aria-label="Новая вкладка"
              onClick={() => void window.noriShell?.createTab({ active: true })}
            />
          )}
        </div>
      </div>

      {collapsed && (
        <div style={{ display: 'flex', justifyContent: 'center' }}>
          <IconButton
            icon="add"
            size={32}
            iconSize={18}
            title="Новая вкладка (Ctrl+T)"
            onClick={() => void window.noriShell?.createTab({ active: true })}
          />
        </div>
      )}

      {pinnedTabs.length > 0 && (
        <div className="tab-sidebar__pinned">
          {pinnedTabs.map(({ tab, index }) => (
            <TabItem
              key={tab.id}
              tab={tab}
              index={index}
              active={tab.id === activeTabId}
              secondaryActive={splitView.enabled && tab.id === splitView.secondaryTabId}
              compactRail
              onActivate={(id) => void window.noriShell?.activateTab(id)}
              onClose={(id) => void window.noriShell?.closeTab(id)}
              onToggleMute={(id, muted) =>
                void window.noriShell?.updateTab({ tabId: id, muted })
              }
              onContextMenu={(id) => void window.noriShell?.showTabContextMenu(id)}
              onDragStart={handleDragStart}
              onDropOn={handleDropOn}
            />
          ))}
        </div>
      )}

      <div className="tab-sidebar__list" role="tablist" aria-orientation="vertical">
        {regularNodes}
      </div>
    </aside>
  );
}
