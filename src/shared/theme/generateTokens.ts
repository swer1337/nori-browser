import {
  argbFromHex,
  Hct,
  hexFromArgb,
  SchemeMonochrome,
  SchemeTonalSpot
} from '@material/material-color-utilities';
import type { M3ColorTokens, ResolvedTheme, ThemeConfig } from '../types/theme';

const HEX_REGEX = /^#(?:[0-9a-fA-F]{6})$/;

export function normalizeHex(hex: string, fallback = '#4F7A5A'): string {
  const trimmed = hex.trim();
  if (HEX_REGEX.test(trimmed)) return trimmed.toUpperCase();
  if (/^[0-9a-fA-F]{6}$/.test(trimmed)) return `#${trimmed.toUpperCase()}`;
  return fallback;
}

export function generateM3Tokens(
  seedHex: string,
  isDark: boolean,
  variant: ThemeConfig['variant'] = 'tonalSpot',
  contrastLevel = 0.0
): M3ColorTokens {
  const safeHex = normalizeHex(seedHex);
  const hct = Hct.fromInt(argbFromHex(safeHex));
  const scheme =
    variant === 'monochrome'
      ? new SchemeMonochrome(hct, isDark, contrastLevel)
      : new SchemeTonalSpot(hct, isDark, contrastLevel);

  return {
    primary: hexFromArgb(scheme.primary),
    onPrimary: hexFromArgb(scheme.onPrimary),
    primaryContainer: hexFromArgb(scheme.primaryContainer),
    onPrimaryContainer: hexFromArgb(scheme.onPrimaryContainer),
    secondary: hexFromArgb(scheme.secondary),
    onSecondary: hexFromArgb(scheme.onSecondary),
    secondaryContainer: hexFromArgb(scheme.secondaryContainer),
    onSecondaryContainer: hexFromArgb(scheme.onSecondaryContainer),
    tertiary: hexFromArgb(scheme.tertiary),
    onTertiary: hexFromArgb(scheme.onTertiary),
    tertiaryContainer: hexFromArgb(scheme.tertiaryContainer),
    onTertiaryContainer: hexFromArgb(scheme.onTertiaryContainer),
    error: hexFromArgb(scheme.error),
    onError: hexFromArgb(scheme.onError),
    errorContainer: hexFromArgb(scheme.errorContainer),
    onErrorContainer: hexFromArgb(scheme.onErrorContainer),
    background: hexFromArgb(scheme.background),
    onBackground: hexFromArgb(scheme.onBackground),
    surface: hexFromArgb(scheme.surface),
    onSurface: hexFromArgb(scheme.onSurface),
    surfaceVariant: hexFromArgb(scheme.surfaceVariant),
    onSurfaceVariant: hexFromArgb(scheme.onSurfaceVariant),
    surfaceDim: hexFromArgb(scheme.surfaceDim),
    surfaceBright: hexFromArgb(scheme.surfaceBright),
    surfaceContainerLowest: hexFromArgb(scheme.surfaceContainerLowest),
    surfaceContainerLow: hexFromArgb(scheme.surfaceContainerLow),
    surfaceContainer: hexFromArgb(scheme.surfaceContainer),
    surfaceContainerHigh: hexFromArgb(scheme.surfaceContainerHigh),
    surfaceContainerHighest: hexFromArgb(scheme.surfaceContainerHighest),
    outline: hexFromArgb(scheme.outline),
    outlineVariant: hexFromArgb(scheme.outlineVariant),
    inverseSurface: hexFromArgb(scheme.inverseSurface),
    inverseOnSurface: hexFromArgb(scheme.inverseOnSurface),
    inversePrimary: hexFromArgb(scheme.inversePrimary),
    shadow: hexFromArgb(scheme.shadow),
    scrim: hexFromArgb(scheme.scrim)
  };
}

export function resolveTheme(config: ThemeConfig, systemIsDark: boolean): ResolvedTheme {
  const isDark = config.mode === 'system' ? systemIsDark : config.mode === 'dark';
  const tokens = generateM3Tokens(config.seedHex, isDark, config.variant);
  return { config, isDark, tokens };
}
