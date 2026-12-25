import type {
  BrowserSettings,
  NewTabShortcut,
  WallpaperPreset
} from '../types/settings';
import { DEFAULT_THEME_CONFIG } from '../theme/presets';
import { DEFAULT_SEARCH_ENGINE_ID } from './searchEngines';
import { NORI_URLS } from './urls';

export const WALLPAPER_PRESETS: WallpaperPreset[] = [
  {
    id: 'matcha-mist',
    name: 'Matcha Mist',
    seedHex: '#4F7A5A',
    gradientCss:
      'radial-gradient(900px 540px at 18% 12%, rgba(164, 212, 174, 0.72), transparent 64%), radial-gradient(760px 480px at 84% 24%, rgba(122, 176, 152, 0.56), transparent 62%), radial-gradient(860px 600px at 56% 92%, rgba(74, 122, 92, 0.52), transparent 68%), linear-gradient(145deg, #dcece0 0%, #c6ddd0 48%, #a7c5b4 100%)'
  },
  {
    id: 'kyoto-dusk',
    name: 'Kyoto Dusk',
    seedHex: '#6E56A8',
    gradientCss:
      'radial-gradient(820px 520px at 22% 18%, rgba(182, 158, 232, 0.65), transparent 64%), radial-gradient(760px 500px at 82% 28%, rgba(224, 154, 188, 0.45), transparent 62%), radial-gradient(900px 560px at 50% 96%, rgba(84, 72, 146, 0.55), transparent 66%), linear-gradient(155deg, #221d38 0%, #342952 52%, #4a3562 100%)'
  },
  {
    id: 'ocean-tide',
    name: 'Ocean Tide',
    seedHex: '#2B6CB0',
    gradientCss:
      'radial-gradient(880px 560px at 16% 16%, rgba(126, 198, 240, 0.65), transparent 62%), radial-gradient(720px 500px at 86% 30%, rgba(92, 158, 218, 0.55), transparent 64%), radial-gradient(860px 540px at 52% 96%, rgba(36, 98, 162, 0.6), transparent 68%), linear-gradient(160deg, #16324f 0%, #1e4b73 50%, #2a6e9b 100%)'
  },
  {
    id: 'sakura-breeze',
    name: 'Sakura Breeze',
    seedHex: '#C85A82',
    gradientCss:
      'radial-gradient(860px 520px at 20% 15%, rgba(252, 210, 224, 0.85), transparent 62%), radial-gradient(760px 500px at 82% 22%, rgba(238, 168, 198, 0.62), transparent 60%), radial-gradient(880px 560px at 50% 95%, rgba(208, 128, 160, 0.52), transparent 68%), linear-gradient(150deg, #fae7ee 0%, #f1cfdd 52%, #e4b6c9 100%)'
  },
  {
    id: 'alpine-dawn',
    name: 'Alpine Dawn',
    seedHex: '#C46D2D',
    gradientCss:
      'radial-gradient(820px 520px at 18% 18%, rgba(252, 208, 162, 0.72), transparent 62%), radial-gradient(760px 520px at 86% 24%, rgba(234, 156, 118, 0.58), transparent 62%), radial-gradient(920px 580px at 52% 95%, rgba(152, 92, 68, 0.55), transparent 68%), linear-gradient(155deg, #f8e5d2 0%, #e9c2a4 48%, #c98e6e 100%)'
  },
  {
    id: 'obsidian-waves',
    name: 'Obsidian Waves',
    seedHex: '#5C6066',
    gradientCss:
      'radial-gradient(880px 520px at 24% 12%, rgba(132, 140, 152, 0.28), transparent 62%), radial-gradient(780px 500px at 82% 32%, rgba(92, 102, 114, 0.24), transparent 64%), radial-gradient(860px 540px at 50% 96%, rgba(62, 68, 76, 0.38), transparent 68%), linear-gradient(160deg, #14171a 0%, #1d2126 52%, #292e34 100%)'
  }
];

export const DEFAULT_NEW_TAB_SHORTCUTS: NewTabShortcut[] = [
  { id: 'github', title: 'GitHub', url: 'https://github.com', icon: 'code' },
  { id: 'youtube', title: 'YouTube', url: 'https://www.youtube.com', icon: 'play_circle' },
  { id: 'wikipedia', title: 'Wikipedia', url: 'https://ru.wikipedia.org', icon: 'menu_book' },
  { id: 'mdn', title: 'MDN Docs', url: 'https://developer.mozilla.org', icon: 'description' },
  { id: 'm3', title: 'Material 3', url: 'https://m3.material.io', icon: 'palette' },
  { id: 'habr', title: 'Habr', url: 'https://habr.com', icon: 'article' }
];

export const SHORTCUT_ICON_OPTIONS = [
  'public',
  'code',
  'play_circle',
  'menu_book',
  'description',
  'palette',
  'article',
  'forum',
  'mail',
  'music_note',
  'cloud',
  'star',
  'terminal',
  'sports_esports',
  'shopping_bag',
  'newspaper'
] as const;

export const DEFAULT_BROWSER_SETTINGS: BrowserSettings = {
  theme: { ...DEFAULT_THEME_CONFIG },
  tabLayout: 'top',
  search: {
    defaultEngineId: DEFAULT_SEARCH_ENGINE_ID,
    customEngineName: 'Мой поиск',
    customEngineUrl: ''
  },
  startup: {
    behavior: 'restore',
    customUrls: [NORI_URLS.newtab],
    homeUrl: NORI_URLS.newtab
  },
  newTab: {
    showClock: true,
    showGreeting: true,
    showShortcuts: true,
    wallpaperType: 'gradient',
    wallpaperPresetId: WALLPAPER_PRESETS[0].id,
    customWallpaperUrl: null,
    shortcuts: DEFAULT_NEW_TAB_SHORTCUTS.map((item) => ({ ...item }))
  },
  privacy: {
    blockTrackers: true,
    doNotTrack: true,
    clearOnExit: false
  },
  performance: {
    memorySaverEnabled: true,
    sleepAfterMinutes: 3,
    maxAwakeTabs: 2,
    lazyRestoreTabs: true,
    sleepPinnedTabs: false
  },
  bookmarksBarVisible: true,
  sidebarCollapsed: false
};

export function getWallpaperPreset(presetId: string): WallpaperPreset {
  return WALLPAPER_PRESETS.find((p) => p.id === presetId) ?? WALLPAPER_PRESETS[0];
}
