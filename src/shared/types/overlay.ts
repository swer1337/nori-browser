import type { SiteInfo } from './permission';

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export type OmniboxSuggestionKind =
  | 'search'
  | 'url'
  | 'tab'
  | 'bookmark'
  | 'history'
  | 'internal';

export interface OmniboxSuggestion {
  id: string;
  kind: OmniboxSuggestionKind;
  title: string;
  subtitle: string;
  target: string;
  tabId?: string;
  favicon?: string | null;
  icon?: string;
}

export interface FindResult {
  activeMatchOrdinal: number;
  matches: number;
  finalUpdate: boolean;
}

export type OverlayKind =
  | 'none'
  | 'omnibox'
  | 'find'
  | 'downloads'
  | 'bookmark-folder'
  | 'bookmark-edit'
  | 'site-info'
  | 'extensions'
  | 'tab-group'
  | 'command-palette'
  | 'browser-menu';

export interface OmniboxOverlayPayload {
  query: string;
  suggestions: OmniboxSuggestion[];
  selectedIndex: number;
}

export interface FindOverlayPayload {
  initialQuery?: string;
}

export interface BookmarkFolderOverlayPayload {
  folderId: string;
  folderTitle: string;
}

export interface BookmarkEditOverlayPayload {
  mode: 'edit' | 'create-bookmark' | 'create-folder';
  nodeId?: string;
  parentId?: string;
}

export interface SiteInfoOverlayPayload {
  siteInfo: SiteInfo;
}

export interface TabGroupOverlayPayload {
  groupId: string;
}

export type OverlayPayload =
  | OmniboxOverlayPayload
  | FindOverlayPayload
  | BookmarkFolderOverlayPayload
  | BookmarkEditOverlayPayload
  | SiteInfoOverlayPayload
  | TabGroupOverlayPayload
  | null;

export interface OverlayState {
  kind: OverlayKind;
  bounds: Rect | null;
  payload: OverlayPayload;
}
