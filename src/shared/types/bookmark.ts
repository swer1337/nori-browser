export const BOOKMARK_ROOT_BAR = 'bar';
export const BOOKMARK_ROOT_OTHER = 'other';

export type BookmarkNodeType = 'bookmark' | 'folder';

export interface BookmarkNode {
  id: string;
  type: BookmarkNodeType;
  title: string;
  url?: string;
  favicon?: string | null;
  parentId: string;
  createdAt: number;
}

export interface CreateBookmarkInput {
  type: BookmarkNodeType;
  title: string;
  url?: string;
  favicon?: string | null;
  parentId?: string;
}

export interface UpdateBookmarkInput {
  id: string;
  title?: string;
  url?: string;
  parentId?: string;
}
