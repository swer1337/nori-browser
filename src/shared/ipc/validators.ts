import { z } from 'zod';

export const rectSchema = z.object({
  x: z.number().finite().min(0),
  y: z.number().finite().min(0),
  width: z.number().finite().min(0),
  height: z.number().finite().min(0)
});

export const tabIdSchema = z.string().min(1).max(128);
export const nodeIdSchema = z.string().min(1).max(128);

export const createTabSchema = z
  .object({
    url: z.string().max(4096).optional(),
    active: z.boolean().optional(),
    index: z.number().int().min(0).optional()
  })
  .optional();

export const updateTabSchema = z.object({
  tabId: tabIdSchema,
  pinned: z.boolean().optional(),
  muted: z.boolean().optional()
});

export const reorderTabSchema = z.object({
  tabId: tabIdSchema,
  newIndex: z.number().int().min(0)
});

export const tabGroupColorSchema = z.enum(['nori', 'blue', 'pink', 'amber', 'purple', 'teal']);

export const createTabGroupSchema = z.object({
  tabId: tabIdSchema,
  title: z.string().max(64).optional(),
  color: tabGroupColorSchema.optional()
});

export const updateTabGroupSchema = z.object({
  groupId: nodeIdSchema,
  title: z.string().max(64).optional(),
  color: tabGroupColorSchema.optional(),
  collapsed: z.boolean().optional()
});

export const setTabGroupSchema = z.object({
  tabId: tabIdSchema,
  groupId: z.string().max(128).nullable()
});

export const splitRatioSchema = z.number().finite().min(0.2).max(0.8);
export const splitPaneSchema = z.enum(['primary', 'secondary']);

export const navGoSchema = z.object({
  input: z.string().max(4096),
  tabId: tabIdSchema.optional()
});

export const zoomActionSchema = z.object({
  action: z.enum(['in', 'out', 'reset', 'set']),
  factor: z.number().finite().min(0.25).max(5).optional()
});

export const findInPageSchema = z.object({
  text: z.string().max(512),
  forward: z.boolean().optional(),
  findNext: z.boolean().optional(),
  matchCase: z.boolean().optional()
});

export const omniboxQuerySchema = z.string().max(2048);

export const omniboxSuggestionSchema = z.object({
  id: z.string().min(1).max(256),
  kind: z.enum(['search', 'url', 'tab', 'bookmark', 'history', 'internal']),
  title: z.string().max(512),
  subtitle: z.string().max(2048),
  target: z.string().max(4096),
  tabId: z.string().max(128).optional(),
  favicon: z.string().max(4096).nullable().optional(),
  icon: z.string().max(64).optional()
});

export const openOmniboxOverlaySchema = z.object({
  bounds: rectSchema,
  query: z.string().max(2048),
  suggestions: z.array(omniboxSuggestionSchema).max(20),
  selectedIndex: z.number().int().min(-1).max(19)
});

export const openPanelOverlaySchema = z.object({
  kind: z.enum([
    'find',
    'downloads',
    'bookmark-folder',
    'bookmark-edit',
    'site-info',
    'extensions',
    'tab-group',
    'command-palette',
    'browser-menu'
  ]),
  bounds: rectSchema,
  payload: z.unknown().optional()
});

export const themeModeSchema = z.enum(['light', 'dark', 'system']);

export const themePresetIdSchema = z.enum([
  'nori',
  'ocean',
  'sakura',
  'sunset',
  'lavender',
  'monochrome',
  'custom'
]);

export const shortcutSchema = z.object({
  id: z.string().min(1).max(128),
  title: z.string().min(1).max(64),
  url: z.string().min(1).max(2048),
  icon: z.string().min(1).max(64)
});

export const settingsPatchSchema = z.object({
  theme: z
    .object({
      mode: themeModeSchema.optional(),
      presetId: themePresetIdSchema.optional(),
      seedHex: z.string().max(16).optional(),
      variant: z.enum(['tonalSpot', 'monochrome']).optional(),
      density: z.enum(['comfortable', 'compact']).optional(),
      autoAccentFromWallpaper: z.boolean().optional()
    })
    .optional(),
  tabLayout: z.enum(['top', 'left']).optional(),
  search: z
    .object({
      defaultEngineId: z.string().min(1).max(64).optional(),
      customEngineName: z.string().max(64).optional(),
      customEngineUrl: z.string().max(2048).optional()
    })
    .optional(),
  startup: z
    .object({
      behavior: z.enum(['restore', 'newtab', 'custom']).optional(),
      customUrls: z.array(z.string().max(2048)).max(20).optional(),
      homeUrl: z.string().max(2048).optional()
    })
    .optional(),
  newTab: z
    .object({
      showClock: z.boolean().optional(),
      showGreeting: z.boolean().optional(),
      showShortcuts: z.boolean().optional(),
      wallpaperType: z.enum(['gradient', 'preset', 'custom']).optional(),
      wallpaperPresetId: z.string().min(1).max(64).optional(),
      customWallpaperUrl: z.string().max(2048).nullable().optional(),
      shortcuts: z.array(shortcutSchema).max(24).optional()
    })
    .optional(),
  privacy: z
    .object({
      blockTrackers: z.boolean().optional(),
      doNotTrack: z.boolean().optional(),
      clearOnExit: z.boolean().optional()
    })
    .optional(),
  performance: z
    .object({
      memorySaverEnabled: z.boolean().optional(),
      sleepAfterMinutes: z.number().int().min(1).max(120).optional(),
      maxAwakeTabs: z.number().int().min(0).max(20).optional(),
      lazyRestoreTabs: z.boolean().optional(),
      sleepPinnedTabs: z.boolean().optional()
    })
    .optional(),
  bookmarksBarVisible: z.boolean().optional(),
  sidebarCollapsed: z.boolean().optional()
});

export const createBookmarkSchema = z.object({
  type: z.enum(['bookmark', 'folder']),
  title: z.string().min(1).max(200),
  url: z.string().max(4096).optional(),
  favicon: z.string().max(4096).nullable().optional(),
  parentId: z.string().min(1).max(128).optional()
});

export const updateBookmarkSchema = z.object({
  id: nodeIdSchema,
  title: z.string().min(1).max(200).optional(),
  url: z.string().max(4096).optional(),
  parentId: z.string().min(1).max(128).optional()
});

export const bookmarkContextMenuSchema = z
  .object({
    nodeId: nodeIdSchema.optional(),
    parentId: z.string().min(1).max(128).optional()
  })
  .optional();

export const historyQuerySchema = z
  .object({
    search: z.string().max(512).optional(),
    dateFilter: z.enum(['all', 'today', 'yesterday', 'week', 'month']).optional(),
    limit: z.number().int().min(1).max(2000).optional()
  })
  .optional();

export const historyClearRangeSchema = z.enum(['hour', 'day', 'all']);

export const clearDataSchema = z.object({
  cache: z.boolean(),
  cookies: z.boolean(),
  storage: z.boolean()
});

export const setPermissionSchema = z.object({
  origin: z.string().min(1).max(512),
  kind: z.enum(['media', 'notifications', 'geolocation']),
  decision: z.enum(['ask', 'allow', 'block'])
});

export const toggleShieldSiteSchema = z.object({
  hostname: z.string().min(1).max(255)
});

export const extensionToggleSchema = z.object({
  id: nodeIdSchema,
  enabled: z.boolean()
});

export const extensionPinSchema = z.object({
  id: nodeIdSchema,
  pinned: z.boolean()
});

export const extensionPopupSchema = z.object({
  id: nodeIdSchema,
  anchor: rectSchema
});
