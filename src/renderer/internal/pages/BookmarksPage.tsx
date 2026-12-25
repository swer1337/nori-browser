import { useEffect, useMemo, useState, type MouseEvent } from 'react';
import { NORI_PAGES } from '@shared/constants/urls';
import {
  BOOKMARK_ROOT_BAR,
  BOOKMARK_ROOT_OTHER,
  type BookmarkNode
} from '@shared/types/bookmark';
import type { BrowserSettings, BrowserSettingsPatch } from '@shared/types/settings';
import { Button, IconButton } from '../../design-system/Button';
import { Dialog } from '../../design-system/Dialog';
import { Icon } from '../../design-system/Icon';
import { Switch } from '../../design-system/Switch';

interface BookmarksPageProps {
  settings: BrowserSettings;
  onUpdateSettings: (patch: BrowserSettingsPatch) => Promise<void>;
}

function isDescendant(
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

export function BookmarksPage({ settings, onUpdateSettings }: BookmarksPageProps) {
  const [nodes, setNodes] = useState<BookmarkNode[]>([]);
  const [selectedFolder, setSelectedFolder] = useState<string>(BOOKMARK_ROOT_BAR);
  const [search, setSearch] = useState('');
  const [contextMenu, setContextMenu] = useState<{
    node: BookmarkNode;
    x: number;
    y: number;
  } | null>(null);

  // Dialog states
  const [dialogMode, setDialogMode] = useState<'create-bookmark' | 'create-folder' | 'edit' | null>(
    null
  );
  const [editingNode, setEditingNode] = useState<BookmarkNode | null>(null);
  const [titleInput, setTitleInput] = useState('');
  const [urlInput, setUrlInput] = useState('');
  const [parentInput, setParentInput] = useState<string>(BOOKMARK_ROOT_BAR);

  useEffect(() => {
    const api = window.noriInternal;
    if (!api) return;
    void api.listBookmarks().then((all) => setNodes(all));
    return api.onBookmarksChanged((all) => setNodes(all));
  }, []);

  useEffect(() => {
    if (!contextMenu) return;
    const close = (): void => setContextMenu(null);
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
  }, [contextMenu]);

  const openContextMenu = (e: MouseEvent, node: BookmarkNode): void => {
    e.preventDefault();
    e.stopPropagation();
    const menuWidth = 224;
    const menuHeight = node.type === 'bookmark' ? 148 : 104;
    const x = Math.max(8, Math.min(e.clientX, window.innerWidth - menuWidth - 8));
    const y = Math.max(8, Math.min(e.clientY, window.innerHeight - menuHeight - 8));
    setContextMenu({ node, x, y });
  };

  const folders = useMemo(
    () => nodes.filter((n) => n.type === 'folder'),
    [nodes]
  );

  const visibleItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (q) {
      return nodes.filter(
        (n) =>
          n.title.toLowerCase().includes(q) ||
          (n.url?.toLowerCase().includes(q) ?? false)
      );
    }
    return nodes.filter((n) => n.parentId === selectedFolder);
  }, [nodes, search, selectedFolder]);

  const openCreateBookmark = (): void => {
    setEditingNode(null);
    setTitleInput('');
    setUrlInput('');
    setParentInput(selectedFolder);
    setDialogMode('create-bookmark');
  };

  const openCreateFolder = (): void => {
    setEditingNode(null);
    setTitleInput('');
    setUrlInput('');
    setParentInput(selectedFolder);
    setDialogMode('create-folder');
  };

  const openEdit = (node: BookmarkNode): void => {
    setEditingNode(node);
    setTitleInput(node.title);
    setUrlInput(node.url ?? '');
    setParentInput(node.parentId);
    setDialogMode('edit');
  };

  const handleSave = async (): Promise<void> => {
    const api = window.noriInternal;
    const title = titleInput.trim();
    if (!api || !title) return;

    if (dialogMode === 'create-folder') {
      await api.createBookmark({ type: 'folder', title, parentId: parentInput });
    } else if (dialogMode === 'create-bookmark') {
      const rawUrl = urlInput.trim();
      if (!rawUrl) return;
      const url = /^(https?|nori):\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
      await api.createBookmark({ type: 'bookmark', title, url, parentId: parentInput });
    } else if (dialogMode === 'edit' && editingNode) {
      const rawUrl = urlInput.trim();
      const url =
        editingNode.type === 'bookmark' && rawUrl
          ? /^(https?|nori):\/\//i.test(rawUrl)
            ? rawUrl
            : `https://${rawUrl}`
          : undefined;
      await api.updateBookmark({ id: editingNode.id, title, url, parentId: parentInput });
    }
    setDialogMode(null);
  };

  const handleDelete = async (id: string): Promise<void> => {
    await window.noriInternal?.deleteBookmark(id);
    if (selectedFolder === id) {
      setSelectedFolder(BOOKMARK_ROOT_BAR);
    }
  };

  const currentFolderTitle =
    selectedFolder === BOOKMARK_ROOT_BAR
      ? 'Панель закладок'
      : selectedFolder === BOOKMARK_ROOT_OTHER
        ? 'Другие закладки'
        : folders.find((f) => f.id === selectedFolder)?.title ?? 'Закладки';

  return (
    <div className="internal-layout">
      <aside className="internal-sidebar">
        <div className="internal-sidebar__brand">
          <span className="internal-sidebar__dot" />
          <span>Закладки</span>
        </div>

        <nav className="internal-sidebar__nav">
          <button
            type="button"
            className={`internal-nav-item ${
              selectedFolder === BOOKMARK_ROOT_BAR && !search ? 'internal-nav-item--active' : ''
            }`}
            onClick={() => {
              setSearch('');
              setSelectedFolder(BOOKMARK_ROOT_BAR);
            }}
          >
            <Icon name="bookmarks" size={18} filled={selectedFolder === BOOKMARK_ROOT_BAR} />
            <span>Панель закладок</span>
          </button>

          <button
            type="button"
            className={`internal-nav-item ${
              selectedFolder === BOOKMARK_ROOT_OTHER && !search ? 'internal-nav-item--active' : ''
            }`}
            onClick={() => {
              setSearch('');
              setSelectedFolder(BOOKMARK_ROOT_OTHER);
            }}
          >
            <Icon name="folder_special" size={18} filled={selectedFolder === BOOKMARK_ROOT_OTHER} />
            <span>Другие закладки</span>
          </button>

          {folders.length > 0 && <div className="sidebar-section-label">Папки</div>}

          {folders.map((folder) => (
            <button
              key={folder.id}
              type="button"
              className={`internal-nav-item ${
                selectedFolder === folder.id && !search ? 'internal-nav-item--active' : ''
              }`}
              onClick={() => {
                setSearch('');
                setSelectedFolder(folder.id);
              }}
              onContextMenu={(e) => openContextMenu(e, folder)}
            >
              <Icon name="folder" size={18} filled={selectedFolder === folder.id} />
              <span className="truncate">{folder.title}</span>
            </button>
          ))}
        </nav>

        <div className="internal-sidebar__footer">
          {NORI_PAGES.filter((p) => p.key !== 'bookmarks').map((page) => (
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
          <div className="page-header-row">
            <h1 className="settings-title">{search ? 'Результаты поиска' : currentFolderTitle}</h1>
            <div className="page-header-actions">
              <Button variant="outlined" icon="create_new_folder" onClick={openCreateFolder}>
                Папка
              </Button>
              <Button variant="filled" icon="bookmark_add" onClick={openCreateBookmark}>
                Добавить
              </Button>
            </div>
          </div>

          <div className="settings-card">
            <div className="search-bar-inline">
              <Icon name="search" size={18} />
              <input
                type="text"
                placeholder="Поиск по закладкам..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              {search && (
                <IconButton icon="close" size={28} iconSize={16} onClick={() => setSearch('')} />
              )}
            </div>

            <div className="setting-row setting-row--compact">
              <div className="setting-row__info">
                <div className="setting-row__title">Показывать панель закладок</div>
                <div className="setting-row__desc">Быстрый доступ под адресной строкой (Ctrl+Shift+B)</div>
              </div>
              <Switch
                checked={settings.bookmarksBarVisible}
                onChange={(bookmarksBarVisible) => void onUpdateSettings({ bookmarksBarVisible })}
              />
            </div>
          </div>

          <div className="settings-card">
            {visibleItems.length === 0 ? (
              <div className="empty-state">
                <Icon name="bookmark_border" size={38} />
                <p>{search ? 'Ничего не найдено' : 'В этой папке пока нет закладок'}</p>
              </div>
            ) : (
              <div className="list-rows">
                {visibleItems.map((node) => (
                  <div
                    key={node.id}
                    className="list-row"
                    onContextMenu={(e) => openContextMenu(e, node)}
                  >
                    <button
                      type="button"
                      className="list-row__main"
                      onClick={() => {
                        if (node.type === 'folder') {
                          setSearch('');
                          setSelectedFolder(node.id);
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
                        onClick={() => openEdit(node)}
                      />
                      <IconButton
                        icon="delete"
                        size={30}
                        iconSize={16}
                        title="Удалить"
                        onClick={() => void handleDelete(node.id)}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </main>

      <Dialog
        open={dialogMode !== null}
        title={
          dialogMode === 'create-folder'
            ? 'Новая папка'
            : dialogMode === 'create-bookmark'
              ? 'Добавить закладку'
              : editingNode?.type === 'folder'
                ? 'Изменить папку'
                : 'Изменить закладку'
        }
        onClose={() => setDialogMode(null)}
        actions={
          <>
            <Button variant="text" onClick={() => setDialogMode(null)}>
              Отмена
            </Button>
            <Button
              variant="filled"
              disabled={
                !titleInput.trim() ||
                ((dialogMode === 'create-bookmark' ||
                  (dialogMode === 'edit' && editingNode?.type === 'bookmark')) &&
                  !urlInput.trim())
              }
              onClick={() => void handleSave()}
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
            value={titleInput}
            onChange={(e) => setTitleInput(e.target.value)}
          />
        </label>

        {(dialogMode === 'create-bookmark' ||
          (dialogMode === 'edit' && editingNode?.type === 'bookmark')) && (
          <label className="field">
            <span className="field__label">Адрес (URL)</span>
            <input
              type="text"
              className="field__input"
              placeholder="https://example.com"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
            />
          </label>
        )}

        <label className="field">
          <span className="field__label">Расположение</span>
          <select
            className="field__input"
            value={parentInput}
            onChange={(e) => setParentInput(e.target.value)}
          >
            <option value={BOOKMARK_ROOT_BAR}>Панель закладок</option>
            <option value={BOOKMARK_ROOT_OTHER}>Другие закладки</option>
            {folders
              .filter(
                (f) =>
                  f.id !== editingNode?.id &&
                  !(editingNode?.type === 'folder' && isDescendant(nodes, f.id, editingNode.id))
              )
              .map((folder) => (
                <option key={folder.id} value={folder.id}>
                  {folder.title}
                </option>
              ))}
          </select>
        </label>
      </Dialog>

      {contextMenu && (
        <div
          className="context-menu"
          role="menu"
          style={{ left: contextMenu.x, top: contextMenu.y }}
          onClick={(e) => e.stopPropagation()}
          onContextMenu={(e) => e.preventDefault()}
        >
          {contextMenu.node.type === 'bookmark' && contextMenu.node.url && (
            <>
              <button
                type="button"
                className="context-menu__item"
                role="menuitem"
                onClick={() => {
                  const targetUrl = contextMenu.node.url;
                  setContextMenu(null);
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
              const node = contextMenu.node;
              setContextMenu(null);
              openEdit(node);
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
              const id = contextMenu.node.id;
              setContextMenu(null);
              void handleDelete(id);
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
