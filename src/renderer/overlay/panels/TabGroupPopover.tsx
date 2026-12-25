import { useEffect, useState } from 'react';
import type { TabGroupOverlayPayload } from '@shared/types/overlay';
import { TAB_GROUP_COLORS, type TabGroup, type TabGroupColor } from '@shared/types/tab';
import { Button } from '../../design-system/Button';

interface TabGroupPopoverProps {
  payload: TabGroupOverlayPayload;
}

export function TabGroupPopover({ payload }: TabGroupPopoverProps) {
  const [group, setGroup] = useState<TabGroup | null>(null);
  const [title, setTitle] = useState('');

  useEffect(() => {
    const api = window.noriShell;
    if (!api) return;
    void api.getWindowSnapshot().then((snap) => {
      const found = snap.groups.find((g) => g.id === payload.groupId) ?? null;
      setGroup(found);
      if (found) setTitle(found.title);
    });
  }, [payload.groupId]);

  if (!group) return null;

  const handleSaveTitle = (next: string): void => {
    setTitle(next);
    void window.noriShell?.updateTabGroup(group.id, { title: next });
  };

  const handleColor = (color: TabGroupColor): void => {
    setGroup({ ...group, color });
    void window.noriShell?.updateTabGroup(group.id, { color });
  };

  return (
    <div className="panel-popover">
      <div className="panel-popover__header">
        <span>Группа вкладок</span>
      </div>
      <div className="site-info-body">
        <input
          type="text"
          className="tg-input"
          value={title}
          placeholder="Название группы"
          autoFocus
          onChange={(e) => handleSaveTitle(e.target.value)}
        />

        <div className="tg-colors">
          {TAB_GROUP_COLORS.map((c) => (
            <button
              key={c.id}
              type="button"
              className={`tg-color-dot ${group.color === c.id ? 'tg-color-dot--active' : ''}`}
              style={{ backgroundColor: c.hex }}
              title={c.label}
              onClick={() => handleColor(c.id)}
            />
          ))}
        </div>

        <div className="tg-actions">
          <Button
            variant="tonal"
            style={{ height: 34, fontSize: 12.5, padding: '0 12px', flex: 1 }}
            onClick={() => {
              void window.noriShell?.updateTabGroup(group.id, { collapsed: !group.collapsed });
              void window.noriShell?.closeOverlay();
            }}
          >
            {group.collapsed ? 'Развернуть' : 'Свернуть'}
          </Button>
          <Button
            variant="text"
            style={{
              height: 34,
              fontSize: 12.5,
              padding: '0 12px',
              color: 'var(--md-sys-color-error)'
            }}
            onClick={() => {
              void window.noriShell?.deleteTabGroup(group.id);
              void window.noriShell?.closeOverlay();
            }}
          >
            Разгруппировать
          </Button>
        </div>
      </div>
    </div>
  );
}
