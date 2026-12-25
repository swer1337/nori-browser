import { isNoriUrl, normalizeNoriUrl } from './urls';

export interface SearchEngine {
  id: string;
  name: string;
  urlTemplate: string;
  shortName: string;
}

export interface CustomSearchConfig {
  name?: string;
  urlTemplate?: string;
}

export const SEARCH_ENGINES: SearchEngine[] = [
  {
    id: 'google',
    name: 'Google',
    shortName: 'Google',
    urlTemplate: 'https://www.google.com/search?q=%s'
  },
  {
    id: 'duckduckgo',
    name: 'DuckDuckGo',
    shortName: 'DuckDuckGo',
    urlTemplate: 'https://duckduckgo.com/?q=%s'
  },
  {
    id: 'yandex',
    name: 'Яндекс',
    shortName: 'Яндекс',
    urlTemplate: 'https://yandex.ru/search/?text=%s'
  },
  {
    id: 'bing',
    name: 'Bing',
    shortName: 'Bing',
    urlTemplate: 'https://www.bing.com/search?q=%s'
  }
];

export const DEFAULT_SEARCH_ENGINE_ID = 'google';

export function getSearchEngine(
  engineId?: string,
  custom?: CustomSearchConfig
): SearchEngine {
  if (engineId === 'custom' && custom?.urlTemplate?.includes('%s')) {
    const trimmedName = custom.name?.trim() || 'Мой поиск';
    return {
      id: 'custom',
      name: trimmedName,
      shortName: trimmedName,
      urlTemplate: custom.urlTemplate.trim()
    };
  }
  return SEARCH_ENGINES.find((e) => e.id === engineId) ?? SEARCH_ENGINES[0];
}

export function buildSearchUrl(
  query: string,
  engineId?: string,
  custom?: CustomSearchConfig
): string {
  const engine = getSearchEngine(engineId, custom);
  return engine.urlTemplate.replace('%s', encodeURIComponent(query.trim()));
}

const IPV4_REGEX = /^(?:\d{1,3}\.){3}\d{1,3}(?::\d{1,5})?(?:[/?#].*)?$/;
const LOCALHOST_REGEX = /^localhost(?::\d{1,5})?(?:[/?#].*)?$/i;
const DOMAIN_REGEX =
  /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}(?::\d{1,5})?(?:[/?#].*)?$/i;

export function looksLikeUrl(raw: string): boolean {
  const value = raw.trim();
  if (!value || /\s/.test(value)) return false;
  if (isNoriUrl(value)) return true;
  if (/^https?:\/\//i.test(value)) return true;
  if (LOCALHOST_REGEX.test(value)) return true;
  if (IPV4_REGEX.test(value)) return true;
  if (DOMAIN_REGEX.test(value)) return true;
  return false;
}

export function resolveOmniboxInput(
  raw: string,
  searchEngineId?: string,
  custom?: CustomSearchConfig
): string {
  const value = raw.trim();
  if (!value) return 'nori://newtab/';

  if (isNoriUrl(value)) {
    return normalizeNoriUrl(value);
  }

  if (/^https?:\/\//i.test(value)) {
    return value;
  }

  if (/\s/.test(value)) {
    return buildSearchUrl(value, searchEngineId, custom);
  }

  if (LOCALHOST_REGEX.test(value) || IPV4_REGEX.test(value)) {
    return `http://${value}`;
  }

  if (DOMAIN_REGEX.test(value)) {
    return `https://${value}`;
  }

  return buildSearchUrl(value, searchEngineId, custom);
}
