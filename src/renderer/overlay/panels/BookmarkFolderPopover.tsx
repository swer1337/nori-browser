import { useEffect, useState } from 'react';
import type { BookmarkNode } from '@shared/types/bookmark';
import type { BookmarkFolderOverlayPayload } from '@shared/types/overlay';
import { Icon } from '../../design-system/Icon';

interface BookmarkFolderPopoverProps {
  payload: BookmarkFolderOverlayPayload;
}

export function BookmarkFolderPopover({ payload }: BookmarkFolderPopoverProps) {
  const [nodes, setNodes] = useState<BookmarkNode[]>([]);
  const [stack, setStack] = useState<Array<{ id: string; title: string }>>([
    { id: payload.folderId, title: payload.folderTitle }
  ]);

  useEffect(() => {
    setStack([{ id: payload.folderId, title: payload.folderTitle }]);
  }, [payload.folderId, payload.folderTitle]);

  useEffect(() => {
    const api = window.noriShell;
    if (!api) return;
    void api.listBookmarks().then((all) => setNodes(all));
    return api.onBookmarksChanged((all) => setNodes(all));
  }, []);

  const current = stack[stack.length - 1] ?? {
    id: payload.folderId,
    title: payload.folderTitle
  };
  const currentTitle = nodes.find((n) => n.id === current.id)?.title ?? current.title;
  const children = nodes.filter((n) => n.parentId === current.id);

  return (
    <div
      className="panel-popover"
      onContextMenu={(e) => {
        e.preventDefault();
        void window.noriShell?.showBookmarkContextMenu({ parentId: current.id });
      }}
    >
      <div className="panel-popover__header">
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
          {stack.length > 1 && (
            <button
              type="button"
              className="bm-back-btn"
              title="Назад"
              onClick={() => setStack((prev) => prev.slice(0, -1))}
            >
              <Icon name="arrow_back" size={16} />
            </button>
          )}
          <Icon name="folder" size={16} filled />
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {currentTitle}
          </span>
        </span>
      </div>
      <div className="panel-popover__list">
        {children.length === 0 ? (
          <div className="panel-empty">
            <span>Папка пуста</span>
          </div>
        ) : (
          children.map((node) => (
            <button
              key={node.id}
              type="button"
              className="suggestion-row"
              style={{ minHeight: 38 }}
              onClick={() => {
                if (node.type === 'folder') {
                  setStack((prev) => [...prev, { id: node.id, title: node.title }]);
                } else if (node.url) {
                  void window.noriShell?.closeOverlay();
                  void window.noriShell?.navigate(node.url);
                }
              }}
              onContextMenu={(e) => {
                e.preventDefault();
                e.stopPropagation();
                void window.noriShell?.showBookmarkContextMenu({ nodeId: node.id });
              }}
            >
              <span className="suggestion-row__icon" style={{ width: 22, height: 22 }}>
                {node.favicon ? (
                  <img src={node.favicon} alt="" className="suggestion-row__favicon" />
                ) : (
                  <Icon
                    name={node.type === 'folder' ? 'folder' : 'public'}
                    size={14}
                    filled={node.type === 'folder'}
                  />
                )}
              </span>
              <span className="suggestion-row__title">{node.title}</span>
              {node.type === 'folder' && <Icon name="chevron_right" size={16} />}
            </button>
          ))
        )}
      </div>
    </div>
  );
}
