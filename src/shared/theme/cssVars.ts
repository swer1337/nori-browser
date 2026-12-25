import type { M3ColorTokens, ResolvedTheme } from '../types/theme';

const TOKEN_TO_CSS_VAR: Record<keyof M3ColorTokens, string> = {
  primary: '--md-sys-color-primary',
  onPrimary: '--md-sys-color-on-primary',
  primaryContainer: '--md-sys-color-primary-container',
  onPrimaryContainer: '--md-sys-color-on-primary-container',
  secondary: '--md-sys-color-secondary',
  onSecondary: '--md-sys-color-on-secondary',
  secondaryContainer: '--md-sys-color-secondary-container',
  onSecondaryContainer: '--md-sys-color-on-secondary-container',
  tertiary: '--md-sys-color-tertiary',
  onTertiary: '--md-sys-color-on-tertiary',
  tertiaryContainer: '--md-sys-color-tertiary-container',
  onTertiaryContainer: '--md-sys-color-on-tertiary-container',
  error: '--md-sys-color-error',
  onError: '--md-sys-color-on-error',
  errorContainer: '--md-sys-color-error-container',
  onErrorContainer: '--md-sys-color-on-error-container',
  background: '--md-sys-color-background',
  onBackground: '--md-sys-color-on-background',
  surface: '--md-sys-color-surface',
  onSurface: '--md-sys-color-on-surface',
  surfaceVariant: '--md-sys-color-surface-variant',
  onSurfaceVariant: '--md-sys-color-on-surface-variant',
  surfaceDim: '--md-sys-color-surface-dim',
  surfaceBright: '--md-sys-color-surface-bright',
  surfaceContainerLowest: '--md-sys-color-surface-container-lowest',
  surfaceContainerLow: '--md-sys-color-surface-container-low',
  surfaceContainer: '--md-sys-color-surface-container',
  surfaceContainerHigh: '--md-sys-color-surface-container-high',
  surfaceContainerHighest: '--md-sys-color-surface-container-highest',
  outline: '--md-sys-color-outline',
  outlineVariant: '--md-sys-color-outline-variant',
  inverseSurface: '--md-sys-color-inverse-surface',
  inverseOnSurface: '--md-sys-color-inverse-on-surface',
  inversePrimary: '--md-sys-color-inverse-primary',
  shadow: '--md-sys-color-shadow',
  scrim: '--md-sys-color-scrim'
};

export function applyM3ThemeToDocument(resolved: ResolvedTheme): void {
  const root = document.documentElement;
  const { tokens, isDark, config } = resolved;

  for (const key of Object.keys(TOKEN_TO_CSS_VAR) as Array<keyof M3ColorTokens>) {
    root.style.setProperty(TOKEN_TO_CSS_VAR[key], tokens[key]);
  }

  root.dataset.theme = isDark ? 'dark' : 'light';
  root.dataset.density = config.density;
  root.style.colorScheme = isDark ? 'dark' : 'light';
}
