import { randomUUID } from 'node:crypto';
import Store from 'electron-store';
import {
  BOOKMARK_ROOT_BAR,
  BOOKMARK_ROOT_OTHER,
  type BookmarkNode,
  type CreateBookmarkInput,
  type UpdateBookmarkInput
} from '@shared/types/bookmark';

interface BookmarksSchema {
  nodes: BookmarkNode[];
}

const DEFAULT_BOOKMARKS: BookmarkNode[] = [];

function normalizeUrlForCompare(raw: string): string {
  try {
    const u = new URL(raw);
    return u.href.replace(/\/+$/, '').toLowerCase();
  } catch {
    return raw.trim().replace(/\/+$/, '').toLowerCase();
  }
}

export class BookmarksStore {
  private readonly store: Store<BookmarksSchema>;
  private nodes: BookmarkNode[];

  constructor() {
    this.store = new Store<BookmarksSchema>({
      name: 'bookmarks',
      defaults: { nodes: DEFAULT_BOOKMARKS.map((n) => ({ ...n })) }
    });
    this.nodes = this.loadNodes();
  }

  public list(): BookmarkNode[] {
    return this.nodes.map((n) => ({ ...n }));
  }

  public findByUrl(url: string): BookmarkNode | null {
    const target = normalizeUrlForCompare(url);
    const match = this.nodes.find(
      (n) => n.type === 'bookmark' && n.url && normalizeUrlForCompare(n.url) === target
    );
    return match ? { ...match } : null;
  }

  public create(input: CreateBookmarkInput): BookmarkNode {
    const parentId =
      input.parentId === BOOKMARK_ROOT_OTHER ||
      this.nodes.some((n) => n.type === 'folder' && n.id === input.parentId)
        ? (input.parentId as string)
        : BOOKMARK_ROOT_BAR;

    const node: BookmarkNode = {
      id: randomUUID(),
      type: input.type,
      title: input.title.trim() || (input.type === 'folder' ? 'Новая папка' : 'Закладка'),
      ...(input.type === 'bookmark'
        ? { url: input.url?.trim() || 'https://example.com/', favicon: input.favicon ?? null }
        : {}),
      parentId,
      createdAt: Date.now()
    };

    this.nodes.push(node);
    this.persist();
    return { ...node };
  }

  public update(input: UpdateBookmarkInput): BookmarkNode | null {
    const target = this.nodes.find((n) => n.id === input.id);
    if (!target) return null;

    if (typeof input.title === 'string') {
      target.title = input.title.trim() || target.title;
    }
    if (target.type === 'bookmark' && typeof input.url === 'string' && input.url.trim()) {
      target.url = input.url.trim();
    }
    if (
      typeof input.parentId === 'string' &&
      input.parentId !== target.id &&
      !(target.type === 'folder' && this.isDescendant(input.parentId, target.id))
    ) {
      target.parentId = input.parentId;
    }

    this.persist();
    return { ...target };
  }

  private isDescendant(candidateParentId: string, ancestorId: string): boolean {
    const byId = new Map(this.nodes.map((n) => [n.id, n]));
    let currentId: string | undefined = candidateParentId;
    const visited = new Set<string>();
    while (currentId && !visited.has(currentId)) {
      if (currentId === ancestorId) return true;
      visited.add(currentId);
      currentId = byId.get(currentId)?.parentId;
    }
    return false;
  }

  public delete(id: string): void {
    const toDelete = new Set<string>([id]);
    let added = true;
    while (added) {
      added = false;
      for (const node of this.nodes) {
        if (!toDelete.has(node.id) && toDelete.has(node.parentId)) {
          toDelete.add(node.id);
          added = true;
        }
      }
    }
    this.nodes = this.nodes.filter((n) => !toDelete.has(n.id));
    this.persist();
  }

  public toggleUrl(params: { url: string; title: string; favicon?: string | null }): boolean {
    const existing = this.findByUrl(params.url);
    if (existing) {
      this.delete(existing.id);
      return false;
    }
    this.create({
      type: 'bookmark',
      title: params.title.trim() || params.url,
      url: params.url,
      favicon: params.favicon ?? null,
      parentId: BOOKMARK_ROOT_BAR
    });
    return true;
  }

  public search(query: string, limit = 5): BookmarkNode[] {
    const lowered = query.trim().toLowerCase();
    if (!lowered) return [];
    return this.nodes
      .filter(
        (n) =>
          n.type === 'bookmark' &&
          (n.title.toLowerCase().includes(lowered) ||
            (n.url?.toLowerCase().includes(lowered) ?? false))
      )
      .slice(0, limit)
      .map((n) => ({ ...n }));
  }

  private loadNodes(): BookmarkNode[] {
    try {
      const raw = this.store.get('nodes');
      return Array.isArray(raw) ? raw : [];
    } catch {
      return [];
    }
  }

  private persist(): void {
    this.store.set('nodes', this.nodes);
  }
}
