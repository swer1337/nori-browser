import type { TabLayoutMode, ThemeConfig } from './theme';

export interface NewTabShortcut {
  id: string;
  title: string;
  url: string;
  icon: string;
}

export type WallpaperType = 'gradient' | 'preset' | 'custom';

export interface WallpaperPreset {
  id: string;
  name: string;
  gradientCss: string;
  seedHex: string;
}

export type StartupBehavior = 'restore' | 'newtab' | 'custom';

export interface SearchSettings {
  defaultEngineId: string;
  customEngineName: string;
  customEngineUrl: string;
}

export interface StartupSettings {
  behavior: StartupBehavior;
  customUrls: string[];
  homeUrl: string;
}

export interface NewTabSettings {
  showClock: boolean;
  showGreeting: boolean;
  showShortcuts: boolean;
  wallpaperType: WallpaperType;
  wallpaperPresetId: string;
  customWallpaperUrl: string | null;
  shortcuts: NewTabShortcut[];
}

export interface PrivacySettings {
  blockTrackers: boolean;
  doNotTrack: boolean;
  clearOnExit: boolean;
}

export interface PerformanceSettings {
  memorySaverEnabled: boolean;
  sleepAfterMinutes: number;
  maxAwakeTabs: number;
  lazyRestoreTabs: boolean;
  sleepPinnedTabs: boolean;
}

export interface MemoryStats {
  totalMB: number;
  browserMB: number;
  gpuMB: number;
  rendererMB: number;
  otherMB: number;
  processCount: number;
  totalTabs: number;
  awakeTabs: number;
  sleepingTabs: number;
}

export interface BrowserSettings {
  theme: ThemeConfig;
  tabLayout: TabLayoutMode;
  search: SearchSettings;
  startup: StartupSettings;
  newTab: NewTabSettings;
  privacy: PrivacySettings;
  performance: PerformanceSettings;
  bookmarksBarVisible: boolean;
  sidebarCollapsed: boolean;
}

export interface BrowserSettingsPatch {
  theme?: Partial<ThemeConfig>;
  tabLayout?: TabLayoutMode;
  search?: Partial<SearchSettings>;
  startup?: Partial<StartupSettings>;
  newTab?: Partial<NewTabSettings>;
  privacy?: Partial<PrivacySettings>;
  performance?: Partial<PerformanceSettings>;
  bookmarksBarVisible?: boolean;
  sidebarCollapsed?: boolean;
}

export interface ClearDataOptions {
  cache: boolean;
  cookies: boolean;
  storage: boolean;
}

export interface AppInfo {
  name: string;
  version: string;
  electronVersion: string;
  chromeVersion: string;
  nodeVersion: string;
  v8Version: string;
  platform: string;
  arch: string;
  userDataPath: string;
}

export interface SavedTabEntry {
  url: string;
  title: string;
  pinned: boolean;
  muted: boolean;
}

export interface SavedTabSession {
  tabs: SavedTabEntry[];
  activeIndex: number;
  savedAt: number;
}
