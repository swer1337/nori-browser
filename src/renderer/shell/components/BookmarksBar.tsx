import { BOOKMARK_ROOT_BAR, type BookmarkNode } from '@shared/types/bookmark';
import { Icon } from '../../design-system/Icon';

interface BookmarksBarProps {
  nodes: BookmarkNode[];
}

export function BookmarksBar({ nodes }: BookmarksBarProps) {
  const rootItems = nodes.filter((n) => n.parentId === BOOKMARK_ROOT_BAR);

  const handleOpenFolder = (node: BookmarkNode, el: HTMLButtonElement): void => {
    const api = window.noriShell;
    if (!api) return;
    const rect = el.getBoundingClientRect();
    const childrenCount = nodes.filter((n) => n.parentId === node.id).length;
    const height = Math.max(84, Math.min(360, childrenCount * 40 + 24));
    void api.openPanelOverlay(
      'bookmark-folder',
      {
        x: Math.max(8, Math.round(rect.left)),
        y: Math.round(rect.bottom + 4),
        width: 264,
        height
      },
      { folderId: node.id, folderTitle: node.title }
    );
  };

  return (
    <div
      className="bookmarks-bar"
      role="navigation"
      aria-label="Панель закладок"
      onContextMenu={(e) => {
        e.preventDefault();
        void window.noriShell?.showBookmarkContextMenu({ parentId: BOOKMARK_ROOT_BAR });
      }}
    >
      <div className="bookmarks-bar__list">
        {rootItems.map((node) => {
          if (node.type === 'folder') {
            return (
              <button
                key={node.id}
                type="button"
                className="bookmark-item"
                onClick={(e) => handleOpenFolder(node, e.currentTarget)}
                onContextMenu={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  void window.noriShell?.showBookmarkContextMenu({ nodeId: node.id });
                }}
              >
                <Icon name="folder" size={15} filled />
                <span>{node.title}</span>
              </button>
            );
          }
          return (
            <button
              key={node.id}
              type="button"
              className="bookmark-item"
              title={node.url}
              onClick={() => {
                if (node.url) void window.noriShell?.navigate(node.url);
              }}
              onAuxClick={(e) => {
                if (e.button === 1 && node.url) {
                  void window.noriShell?.createTab({ url: node.url, active: false });
                }
              }}
              onContextMenu={(e) => {
                e.preventDefault();
                e.stopPropagation();
                void window.noriShell?.showBookmarkContextMenu({ nodeId: node.id });
              }}
            >
              {node.favicon ? (
                <img src={node.favicon} alt="" className="bookmark-item__favicon" />
              ) : (
                <Icon name="public" size={14} />
              )}
              <span>{node.title}</span>
            </button>
          );
        })}

        {rootItems.length === 0 && (
          <span className="bookmarks-bar__empty">
            Нажмите ★ в адресной строке, чтобы добавить закладку
          </span>
        )}
      </div>

      <button
        type="button"
        className="bookmark-item bookmark-item--manage"
        title="Менеджер закладок"
        onClick={() => void window.noriShell?.navigate('nori://bookmarks/')}
      >
        <Icon name="bookmarks" size={14} />
        <span>Все</span>
      </button>
    </div>
  );
}
