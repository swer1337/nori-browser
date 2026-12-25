export const IPC_CHANNELS = {
  // Window controls
  WINDOW_MINIMIZE: 'window:minimize',
  WINDOW_TOGGLE_MAXIMIZE: 'window:toggle-maximize',
  WINDOW_CLOSE: 'window:close',
  WINDOW_GET_SNAPSHOT: 'window:get-snapshot',
  WINDOW_NEW: 'window:new',
  WINDOW_NEW_INCOGNITO: 'window:new-incognito',
  WINDOW_IS_INCOGNITO: 'window:is-incognito',

  // Layout
  LAYOUT_SET_VIEWPORT: 'layout:set-viewport',

  // Tabs
  TABS_CREATE: 'tabs:create',
  TABS_ACTIVATE: 'tabs:activate',
  TABS_CLOSE: 'tabs:close',
  TABS_DUPLICATE: 'tabs:duplicate',
  TABS_REOPEN_CLOSED: 'tabs:reopen-closed',
  TABS_UPDATE: 'tabs:update',
  TABS_REORDER: 'tabs:reorder',
  TABS_CONTEXT_MENU: 'tabs:context-menu',
  TABS_DISCARD: 'tabs:discard',
  TABS_DISCARD_INACTIVE: 'tabs:discard-inactive',

  // Tab Groups
  TABS_GROUP_CREATE: 'tabs:group-create',
  TABS_GROUP_UPDATE: 'tabs:group-update',
  TABS_GROUP_DELETE: 'tabs:group-delete',
  TABS_SET_GROUP: 'tabs:set-group',

  // Split View
  TABS_SPLIT_TOGGLE: 'tabs:split-toggle',
  TABS_SPLIT_SET_RATIO: 'tabs:split-set-ratio',
  TABS_SPLIT_SWAP: 'tabs:split-swap',
  TABS_SPLIT_SET_ACTIVE_PANE: 'tabs:split-set-active-pane',

  // Navigation & Page actions
  NAV_GO: 'nav:go',
  NAV_BACK: 'nav:back',
  NAV_FORWARD: 'nav:forward',
  NAV_RELOAD: 'nav:reload',
  NAV_STOP: 'nav:stop',
  NAV_HOME: 'nav:home',
  PAGE_ZOOM: 'page:zoom',
  PAGE_DEVTOOLS: 'page:devtools',
  PAGE_PIP: 'page:pip',
  PAGE_FIND: 'page:find',
  PAGE_FIND_STOP: 'page:find-stop',

  // Omnibox & Overlay
  OMNIBOX_SUGGEST: 'omnibox:suggest',
  OMNIBOX_SUBMIT_SUGGESTION: 'omnibox:submit-suggestion',
  OVERLAY_OPEN_OMNIBOX: 'overlay:open-omnibox',
  OVERLAY_UPDATE_OMNIBOX: 'overlay:update-omnibox',
  OVERLAY_OPEN_PANEL: 'overlay:open-panel',
  OVERLAY_OPEN_FIND: 'overlay:open-find',
  OVERLAY_OPEN_COMMAND_PALETTE: 'overlay:open-command-palette',
  OVERLAY_CLOSE: 'overlay:close',
  OVERLAY_GET_STATE: 'overlay:get-state',

  // Theme & Settings
  THEME_GET: 'theme:get',
  THEME_SET_MODE: 'theme:set-mode',
  SETTINGS_GET: 'settings:get',
  SETTINGS_UPDATE: 'settings:update',
  SETTINGS_RESET: 'settings:reset',
  WALLPAPER_PICK: 'wallpaper:pick',
  WALLPAPER_CLEAR: 'wallpaper:clear',

  // Bookmarks
  BOOKMARKS_LIST: 'bookmarks:list',
  BOOKMARKS_CREATE: 'bookmarks:create',
  BOOKMARKS_UPDATE: 'bookmarks:update',
  BOOKMARKS_DELETE: 'bookmarks:delete',
  BOOKMARKS_TOGGLE_CURRENT: 'bookmarks:toggle-current',
  BOOKMARKS_CONTEXT_MENU: 'bookmarks:context-menu',

  // History
  HISTORY_QUERY: 'history:query',
  HISTORY_DELETE_ITEM: 'history:delete-item',
  HISTORY_CLEAR: 'history:clear',

  // Downloads
  DOWNLOADS_LIST: 'downloads:list',
  DOWNLOADS_PAUSE: 'downloads:pause',
  DOWNLOADS_RESUME: 'downloads:resume',
  DOWNLOADS_CANCEL: 'downloads:cancel',
  DOWNLOADS_OPEN: 'downloads:open',
  DOWNLOADS_SHOW_IN_FOLDER: 'downloads:show-in-folder',
  DOWNLOADS_REMOVE: 'downloads:remove',
  DOWNLOADS_CLEAR_FINISHED: 'downloads:clear-finished',

  // Privacy & Permissions
  PRIVACY_CLEAR_DATA: 'privacy:clear-data',
  PRIVACY_GET_SITE_INFO: 'privacy:get-site-info',
  PRIVACY_SET_PERMISSION: 'privacy:set-permission',
  PRIVACY_TOGGLE_SHIELD_SITE: 'privacy:toggle-shield-site',

  // Extensions
  EXTENSIONS_GET_STATE: 'extensions:get-state',
  EXTENSIONS_LOAD_UNPACKED: 'extensions:load-unpacked',
  EXTENSIONS_TOGGLE: 'extensions:toggle',
  EXTENSIONS_RELOAD: 'extensions:reload',
  EXTENSIONS_REMOVE: 'extensions:remove',
  EXTENSIONS_SET_PINNED: 'extensions:set-pinned',
  EXTENSIONS_SET_DEV_MODE: 'extensions:set-dev-mode',
  EXTENSIONS_OPEN_POPUP: 'extensions:open-popup',
  EXTENSIONS_CLOSE_POPUP: 'extensions:close-popup',
  EXTENSIONS_OPEN_OPTIONS: 'extensions:open-options',

  // App info
  APP_GET_INFO: 'app:get-info',
  APP_OPEN_USER_DATA: 'app:open-user-data',
  APP_GET_MEMORY_STATS: 'app:get-memory-stats',

  // Events (Main -> Renderer)
  EVENT_WINDOW_STATE: 'event:window-state',
  EVENT_TAB_UPDATED: 'event:tab-updated',
  EVENT_THEME_CHANGED: 'event:theme-changed',
  EVENT_SETTINGS_CHANGED: 'event:settings-changed',
  EVENT_BOOKMARKS_CHANGED: 'event:bookmarks-changed',
  EVENT_DOWNLOADS_CHANGED: 'event:downloads-changed',
  EVENT_EXTENSIONS_CHANGED: 'event:extensions-changed',
  EVENT_FIND_RESULT: 'event:find-result',
  EVENT_OVERLAY_STATE: 'event:overlay-state',
  EVENT_FOCUS_OMNIBOX: 'event:focus-omnibox'
} as const;
