export type SecurityState = 'secure' | 'insecure' | 'internal' | 'unknown';

export type TabGroupColor = 'nori' | 'blue' | 'pink' | 'amber' | 'purple' | 'teal';

export interface TabGroup {
  id: string;
  title: string;
  color: TabGroupColor;
  collapsed: boolean;
}

export interface SplitViewState {
  enabled: boolean;
  secondaryTabId: string | null;
  ratio: number;
  activePane: 'primary' | 'secondary';
}

export const TAB_GROUP_COLORS: Array<{ id: TabGroupColor; label: string; hex: string }> = [
  { id: 'nori', label: 'Nori', hex: '#4F7A5A' },
  { id: 'blue', label: 'Синий', hex: '#2B6CB0' },
  { id: 'pink', label: 'Розовый', hex: '#C85A82' },
  { id: 'amber', label: 'Янтарь', hex: '#C46D2D' },
  { id: 'purple', label: 'Лаванда', hex: '#6E56A8' },
  { id: 'teal', label: 'Бирюза', hex: '#1F7A8C' }
];

export interface TabState {
  id: string;
  url: string;
  title: string;
  favicon: string | null;
  isLoading: boolean;
  canGoBack: boolean;
  canGoForward: boolean;
  pinned: boolean;
  muted: boolean;
  audible: boolean;
  security: SecurityState;
  zoomFactor: number;
  errorMessage: string | null;
  isInternal: boolean;
  blockedCount: number;
  groupId: string | null;
  discarded: boolean;
}

export interface WindowSnapshot {
  windowId: number;
  tabs: TabState[];
  groups: TabGroup[];
  activeTabId: string | null;
  splitView: SplitViewState;
  isMaximized: boolean;
  isFullScreen: boolean;
  isFocused: boolean;
  isIncognito: boolean;
  platform: 'win32' | 'darwin' | 'linux';
  searchEngineId: string;
}
