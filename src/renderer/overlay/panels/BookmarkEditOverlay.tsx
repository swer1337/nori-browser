import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  BOOKMARK_ROOT_BAR,
  BOOKMARK_ROOT_OTHER,
  type BookmarkNode
} from '@shared/types/bookmark';
import type { BookmarkEditOverlayPayload } from '@shared/types/overlay';
import { Button } from '../../design-system/Button';

interface BookmarkEditOverlayProps {
  payload: BookmarkEditOverlayPayload;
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

function normalizeBookmarkUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  return /^(https?|nori):\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

export function BookmarkEditOverlay({ payload }: BookmarkEditOverlayProps) {
  const [nodes, setNodes] = useState<BookmarkNode[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [parentId, setParentId] = useState<string>(payload.parentId ?? BOOKMARK_ROOT_BAR);

  useEffect(() => {
    let active = true;
    setLoaded(false);
    void window.noriShell?.listBookmarks().then((all) => {
      if (!active) return;
      setNodes(all);
      if (payload.mode === 'edit' && payload.nodeId) {
        const target = all.find((n) => n.id === payload.nodeId);
        if (target) {
          setTitle(target.title);
          setUrl(target.url ?? '');
          setParentId(target.parentId);
        }
      } else {
        setTitle('');
        setUrl('');
        setParentId(payload.parentId ?? BOOKMARK_ROOT_BAR);
      }
      setLoaded(true);
    });
    return () => {
      active = false;
    };
  }, [payload]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') {
        e.preventDefault();
        void window.noriShell?.closeOverlay();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const targetNode = useMemo(() => {
    if (payload.mode !== 'edit' || !payload.nodeId) return null;
    return nodes.find((n) => n.id === payload.nodeId) ?? null;
  }, [nodes, payload]);

  const isFolderMode =
    payload.mode === 'create-folder' ||
    (payload.mode === 'edit' && targetNode?.type === 'folder');

  const folderOptions = useMemo(() => {
    return nodes.filter((n) => {
      if (n.type !== 'folder') return false;
      if (targetNode && targetNode.type === 'folder') {
        if (n.id === targetNode.id) return false;
        if (isDescendant(nodes, n.id, targetNode.id)) return false;
      }
      return true;
    });
  }, [nodes, targetNode]);

  const heading =
    payload.mode === 'create-folder'
      ? 'Новая папка'
      : payload.mode === 'create-bookmark'
        ? 'Добавить закладку'
        : isFolderMode
          ? 'Изменить папку'
          : 'Изменить закладку';

  const canSave =
    loaded &&
    (payload.mode !== 'edit' || targetNode !== null) &&
    title.trim().length > 0 &&
    (isFolderMode || url.trim().length > 0);

  const handleSubmit = async (e: FormEvent): Promise<void> => {
    e.preventDefault();
    const api = window.noriShell;
    if (!api || !canSave) return;

    const cleanTitle = title.trim();
    if (payload.mode === 'create-folder') {
      await api.createBookmark({ type: 'folder', title: cleanTitle, parentId });
    } else if (payload.mode === 'create-bookmark') {
      await api.createBookmark({
        type: 'bookmark',
        title: cleanTitle,
        url: normalizeBookmarkUrl(url),
        parentId
      });
    } else if (payload.mode === 'edit' && targetNode) {
      await api.updateBookmark({
        id: targetNode.id,
        title: cleanTitle,
        ...(targetNode.type === 'bookmark' ? { url: normalizeBookmarkUrl(url) } : {}),
        parentId
      });
    }
    await api.closeOverlay();
  };

  const handleDelete = async (): Promise<void> => {
    const api = window.noriShell;
    if (!api || !targetNode) return;
    await api.deleteBookmark(targetNode.id);
    await api.closeOverlay();
  };

  return (
    <div
      className="bm-edit-scrim"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          void window.noriShell?.closeOverlay();
        }
      }}
    >
      <form
        className="bm-edit-card"
        role="dialog"
        aria-modal="true"
        aria-label={heading}
        onSubmit={(e) => void handleSubmit(e)}
      >
        <div className="bm-edit-header">{heading}</div>

        <div className="bm-edit-body">
          <label className="bm-edit-field">
            <span className="bm-edit-label">Название</span>
            <input
              type="text"
              className="bm-edit-input"
              value={title}
              autoFocus
              placeholder={isFolderMode ? 'Например, Работа' : 'Название сайта'}
              onChange={(e) => setTitle(e.target.value)}
            />
          </label>

          {!isFolderMode && (
            <label className="bm-edit-field">
              <span className="bm-edit-label">Адрес (URL)</span>
              <input
                type="text"
                className="bm-edit-input"
                value={url}
                placeholder="https://example.com"
                onChange={(e) => setUrl(e.target.value)}
              />
            </label>
          )}

          <label className="bm-edit-field">
            <span className="bm-edit-label">Расположение</span>
            <select
              className="bm-edit-input"
              value={parentId}
              onChange={(e) => setParentId(e.target.value)}
            >
              <option value={BOOKMARK_ROOT_BAR}>Панель закладок</option>
              <option value={BOOKMARK_ROOT_OTHER}>Другие закладки</option>
              {folderOptions.map((folder) => (
                <option key={folder.id} value={folder.id}>
                  {folder.title}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="bm-edit-actions">
          {payload.mode === 'edit' && targetNode && (
            <Button
              variant="text"
              style={{ marginRight: 'auto', color: 'var(--md-sys-color-error)' }}
              onClick={() => void handleDelete()}
            >
              Удалить
            </Button>
          )}
          <Button variant="text" onClick={() => void window.noriShell?.closeOverlay()}>
            Отмена
          </Button>
          <Button type="submit" variant="filled" disabled={!canSave}>
            Сохранить
          </Button>
        </div>
      </form>
    </div>
  );
}
