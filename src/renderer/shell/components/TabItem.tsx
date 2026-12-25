import { useState, type DragEvent, type MouseEvent } from 'react';
import { TAB_GROUP_COLORS, type TabGroupColor, type TabState } from '@shared/types/tab';
import { Icon } from '../../design-system/Icon';

interface TabItemProps {
  tab: TabState;
  index: number;
  active: boolean;
  secondaryActive?: boolean;
  compactRail?: boolean;
  groupColor?: TabGroupColor | null;
  onActivate: (tabId: string) => void;
  onClose: (tabId: string) => void;
  onToggleMute: (tabId: string, muted: boolean) => void;
  onContextMenu: (tabId: string) => void;
  onDragStart: (tabId: string, index: number) => void;
  onDropOn: (targetIndex: number) => void;
}

export function TabItem({
  tab,
  index,
  active,
  secondaryActive = false,
  compactRail = false,
  groupColor = null,
  onActivate,
  onClose,
  onToggleMute,
  onContextMenu,
  onDragStart,
  onDropOn
}: TabItemProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [isDropTarget, setIsDropTarget] = useState(false);

  const colorHex = groupColor
    ? TAB_GROUP_COLORS.find((c) => c.id === groupColor)?.hex ?? null
    : null;

  const handleAuxClick = (e: MouseEvent<HTMLDivElement>): void => {
    if (e.button === 1) {
      e.preventDefault();
      onClose(tab.id);
    }
  };

  const handleDragStart = (e: DragEvent<HTMLDivElement>): void => {
    setIsDragging(true);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', tab.id);
    onDragStart(tab.id, index);
  };

  const handleDragEnd = (): void => {
    setIsDragging(false);
    setIsDropTarget(false);
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>): void => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (!isDropTarget) setIsDropTarget(true);
  };

  const handleDragLeave = (): void => {
    setIsDropTarget(false);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>): void => {
    e.preventDefault();
    setIsDropTarget(false);
    onDropOn(index);
  };

  const iconOnly = tab.pinned || compactRail;

  return (
    <div
      role="tab"
      aria-selected={active || secondaryActive}
      title={tab.discarded ? `${tab.title || tab.url} (спящая вкладка)` : tab.title || tab.url}
      draggable
      className={[
        'tab',
        'no-drag',
        active ? 'tab--active' : '',
        secondaryActive ? 'tab--split-secondary' : '',
        tab.discarded ? 'tab--discarded' : '',
        iconOnly ? 'tab--pinned' : '',
        isDragging ? 'tab--dragging' : '',
        isDropTarget ? 'tab--drop-target' : ''
      ]
        .filter(Boolean)
        .join(' ')}
      style={colorHex ? { boxShadow: active ? `var(--md-sys-elevation-1), inset 0 -2px 0 ${colorHex}` : `inset 0 -2px 0 ${colorHex}` } : undefined}
      onClick={() => onActivate(tab.id)}
      onAuxClick={handleAuxClick}
      onContextMenu={(e) => {
        e.preventDefault();
        onContextMenu(tab.id);
      }}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <span className="tab__icon">
        {tab.isLoading ? (
          <span className="tab__spinner" />
        ) : tab.favicon ? (
          <img src={tab.favicon} alt="" className="tab__favicon" draggable={false} />
        ) : (
          <Icon
            name={tab.isInternal ? 'eco' : tab.errorMessage ? 'error' : 'public'}
            size={16}
            filled={tab.isInternal}
          />
        )}
      </span>

      {!iconOnly && (
        <>
          <span className="tab__title">{tab.title || 'Новая вкладка'}</span>

          {(tab.audible || tab.muted) && (
            <button
              type="button"
              className="tab__audio-btn"
              title={tab.muted ? 'Включить звук' : 'Отключить звук'}
              onClick={(e) => {
                e.stopPropagation();
                onToggleMute(tab.id, !tab.muted);
              }}
            >
              <Icon name={tab.muted ? 'volume_off' : 'volume_up'} size={14} />
            </button>
          )}

          <button
            type="button"
            className="tab__close-btn"
            title="Закрыть вкладку"
            onClick={(e) => {
              e.stopPropagation();
              onClose(tab.id);
            }}
          >
            <Icon name="close" size={14} />
          </button>
        </>
      )}
    </div>
  );
}
