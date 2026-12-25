import Store from 'electron-store';
import { DEFAULT_BROWSER_SETTINGS } from '@shared/constants/wallpapers';
import { normalizeHex } from '@shared/theme/generateTokens';
import { getThemePreset } from '@shared/theme/presets';
import type { BrowserSettings, BrowserSettingsPatch } from '@shared/types/settings';

function cloneDefaults(): BrowserSettings {
  return structuredClone(DEFAULT_BROWSER_SETTINGS);
}

function mergeSettings(base: BrowserSettings, patch: BrowserSettingsPatch): BrowserSettings {
  const next: BrowserSettings = {
    theme: { ...base.theme, ...(patch.theme ?? {}) },
    tabLayout: patch.tabLayout ?? base.tabLayout,
    search: { ...base.search, ...(patch.search ?? {}) },
    startup: { ...base.startup, ...(patch.startup ?? {}) },
    newTab: { ...base.newTab, ...(patch.newTab ?? {}) },
    privacy: { ...base.privacy, ...(patch.privacy ?? {}) },
    performance: { ...base.performance, ...(patch.performance ?? {}) },
    bookmarksBarVisible: patch.bookmarksBarVisible ?? base.bookmarksBarVisible,
    sidebarCollapsed: patch.sidebarCollapsed ?? base.sidebarCollapsed
  };

  next.performance.sleepAfterMinutes = Math.max(
    1,
    Math.min(120, Math.round(next.performance.sleepAfterMinutes || 3))
  );
  next.performance.maxAwakeTabs = Math.max(
    0,
    Math.min(20, Math.round(next.performance.maxAwakeTabs ?? 2))
  );

  if (patch.theme?.presetId && patch.theme.presetId !== 'custom') {
    const preset = getThemePreset(patch.theme.presetId);
    next.theme.seedHex = preset.seedHex;
    next.theme.variant = preset.variant;
  } else {
    next.theme.seedHex = normalizeHex(next.theme.seedHex, base.theme.seedHex);
  }

  if (patch.startup?.customUrls) {
    next.startup.customUrls = patch.startup.customUrls
      .map((u) => u.trim())
      .filter((u) => u.length > 0);
  }

  if (patch.newTab?.shortcuts) {
    next.newTab.shortcuts = patch.newTab.shortcuts.map((s) => ({ ...s }));
  }

  return next;
}

export class SettingsStore {
  private readonly store: Store<BrowserSettings>;
  private cache: BrowserSettings;

  constructor() {
    this.store = new Store<BrowserSettings>({
      name: 'settings',
      defaults: cloneDefaults()
    });
    this.cache = this.loadAndNormalize();
  }

  public get(): BrowserSettings {
    return structuredClone(this.cache);
  }

  public update(patch: BrowserSettingsPatch): BrowserSettings {
    this.cache = mergeSettings(this.cache, patch);
    this.store.set(this.cache);
    return structuredClone(this.cache);
  }

  public reset(): BrowserSettings {
    this.cache = cloneDefaults();
    this.store.clear();
    this.store.set(this.cache);
    return structuredClone(this.cache);
  }

  private loadAndNormalize(): BrowserSettings {
    try {
      const raw = this.store.store as Partial<BrowserSettings>;
      return mergeSettings(cloneDefaults(), raw);
    } catch {
      return cloneDefaults();
    }
  }
}
