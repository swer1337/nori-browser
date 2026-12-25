export const NORI_SCHEME = 'nori';

export const NORI_URLS = {
  newtab: 'nori://newtab/',
  settings: 'nori://settings/',
  history: 'nori://history/',
  bookmarks: 'nori://bookmarks/',
  downloads: 'nori://downloads/',
  extensions: 'nori://extensions/'
} as const;

export type NoriPageKey = keyof typeof NORI_URLS;

export interface NoriPageMeta {
  key: NoriPageKey;
  url: string;
  title: string;
  description: string;
  icon: string;
}

export const NORI_PAGES: NoriPageMeta[] = [
  {
    key: 'newtab',
    url: NORI_URLS.newtab,
    title: 'Новая вкладка',
    description: 'Стартовая страница Nori',
    icon: 'home'
  },
  {
    key: 'settings',
    url: NORI_URLS.settings,
    title: 'Настройки',
    description: 'Темы, поиск, приватность и параметры браузера',
    icon: 'settings'
  },
  {
    key: 'history',
    url: NORI_URLS.history,
    title: 'История',
    description: 'Посещённые страницы и поиск по истории',
    icon: 'history'
  },
  {
    key: 'bookmarks',
    url: NORI_URLS.bookmarks,
    title: 'Закладки',
    description: 'Сохранённые страницы и папки',
    icon: 'bookmarks'
  },
  {
    key: 'downloads',
    url: NORI_URLS.downloads,
    title: 'Загрузки',
    description: 'История загрузок и файлы',
    icon: 'download'
  },
  {
    key: 'extensions',
    url: NORI_URLS.extensions,
    title: 'Расширения',
    description: 'Управление распакованными расширениями Chromium',
    icon: 'extension'
  }
];

export function isNoriUrl(rawUrl: string): boolean {
  if (!rawUrl) return false;
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === `${NORI_SCHEME}:`;
  } catch {
    return rawUrl.toLowerCase().startsWith(`${NORI_SCHEME}://`);
  }
}

export function getNoriPageKey(rawUrl: string): NoriPageKey {
  try {
    const parsed = new URL(rawUrl);
    const host = parsed.hostname.toLowerCase();
    if (host in NORI_URLS) {
      return host as NoriPageKey;
    }
  } catch {
    // ignore malformed URL
  }
  return 'newtab';
}

export function getNoriPageTitle(rawUrl: string): string {
  const key = getNoriPageKey(rawUrl);
  return NORI_PAGES.find((p) => p.key === key)?.title ?? 'Nori';
}

export function normalizeNoriUrl(rawUrl: string): string {
  const key = getNoriPageKey(rawUrl);
  return NORI_URLS[key];
}

export function formatUrlForDisplay(rawUrl: string): string {
  if (!rawUrl) return '';
  if (isNoriUrl(rawUrl)) {
    const key = getNoriPageKey(rawUrl);
    return key === 'newtab' ? '' : `${NORI_SCHEME}://${key}`;
  }
  return rawUrl;
}
