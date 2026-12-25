export type ThemeMode = 'light' | 'dark' | 'system';

export type ThemePresetId =
  | 'nori'
  | 'ocean'
  | 'sakura'
  | 'sunset'
  | 'lavender'
  | 'monochrome'
  | 'custom';

export type DensityMode = 'comfortable' | 'compact';

export type TabLayoutMode = 'top' | 'left';

export type SchemeVariant = 'tonalSpot' | 'monochrome';

export interface ThemePreset {
  id: Exclude<ThemePresetId, 'custom'>;
  name: string;
  seedHex: string;
  variant: SchemeVariant;
  description: string;
}

export interface ThemeConfig {
  mode: ThemeMode;
  presetId: ThemePresetId;
  seedHex: string;
  variant: SchemeVariant;
  density: DensityMode;
  autoAccentFromWallpaper: boolean;
}

export interface M3ColorTokens {
  primary: string;
  onPrimary: string;
  primaryContainer: string;
  onPrimaryContainer: string;
  secondary: string;
  onSecondary: string;
  secondaryContainer: string;
  onSecondaryContainer: string;
  tertiary: string;
  onTertiary: string;
  tertiaryContainer: string;
  onTertiaryContainer: string;
  error: string;
  onError: string;
  errorContainer: string;
  onErrorContainer: string;
  background: string;
  onBackground: string;
  surface: string;
  onSurface: string;
  surfaceVariant: string;
  onSurfaceVariant: string;
  surfaceDim: string;
  surfaceBright: string;
  surfaceContainerLowest: string;
  surfaceContainerLow: string;
  surfaceContainer: string;
  surfaceContainerHigh: string;
  surfaceContainerHighest: string;
  outline: string;
  outlineVariant: string;
  inverseSurface: string;
  inverseOnSurface: string;
  inversePrimary: string;
  shadow: string;
  scrim: string;
}

export interface ResolvedTheme {
  config: ThemeConfig;
  isDark: boolean;
  tokens: M3ColorTokens;
}
