import type { ThemeConfig, ThemePreset } from '../types/theme';

export const THEME_PRESETS: ThemePreset[] = [
  {
    id: 'nori',
    name: 'Nori',
    seedHex: '#4F7A5A',
    variant: 'tonalSpot',
    description: 'Спокойный зелёно-матча и морская водоросль'
  },
  {
    id: 'ocean',
    name: 'Ocean Blue',
    seedHex: '#2B6CB0',
    variant: 'tonalSpot',
    description: 'Чистый глубокий синий'
  },
  {
    id: 'sakura',
    name: 'Sakura Pink',
    seedHex: '#C85A82',
    variant: 'tonalSpot',
    description: 'Мягкий оттенок сакуры'
  },
  {
    id: 'sunset',
    name: 'Sunset Amber',
    seedHex: '#C46D2D',
    variant: 'tonalSpot',
    description: 'Тёплый янтарно-терракотовый'
  },
  {
    id: 'lavender',
    name: 'Lavender',
    seedHex: '#6E56A8',
    variant: 'tonalSpot',
    description: 'Приглушённый лавандовый'
  },
  {
    id: 'monochrome',
    name: 'Monochrome',
    seedHex: '#5C6066',
    variant: 'monochrome',
    description: 'Нейтральный графитовый монохром'
  }
];

export const DEFAULT_THEME_CONFIG: ThemeConfig = {
  mode: 'system',
  presetId: 'nori',
  seedHex: '#4F7A5A',
  variant: 'tonalSpot',
  density: 'comfortable',
  autoAccentFromWallpaper: false
};

export function getThemePreset(presetId: string): ThemePreset {
  return THEME_PRESETS.find((preset) => preset.id === presetId) ?? THEME_PRESETS[0];
}
