import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { applyM3ThemeToDocument } from '@shared/theme/cssVars';
import { DEFAULT_THEME_CONFIG } from '@shared/theme/presets';
import { resolveTheme } from '@shared/theme/generateTokens';
import type { ResolvedTheme, ThemeMode } from '@shared/types/theme';

interface ThemeContextValue {
  theme: ResolvedTheme;
  setThemeMode: (mode: ThemeMode) => Promise<void>;
}

const initialTheme = resolveTheme(DEFAULT_THEME_CONFIG, false);
const ThemeContext = createContext<ThemeContextValue>({
  theme: initialTheme,
  setThemeMode: async () => undefined
});

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<ResolvedTheme>(initialTheme);

  useEffect(() => {
    const bridge = window.noriShell ?? window.noriInternal;
    let active = true;

    const apply = (next: ResolvedTheme): void => {
      if (!active) return;
      setTheme(next);
      applyM3ThemeToDocument(next);
    };

    if (bridge) {
      void bridge.getTheme().then(apply);
      const unsubscribe = bridge.onThemeChanged(apply);
      return () => {
        active = false;
        unsubscribe();
      };
    }

    const fallback = resolveTheme(
      DEFAULT_THEME_CONFIG,
      window.matchMedia('(prefers-color-scheme: dark)').matches
    );
    apply(fallback);
    return () => {
      active = false;
    };
  }, []);

  const setThemeMode = async (mode: ThemeMode): Promise<void> => {
    const bridge = window.noriShell ?? window.noriInternal;
    if (!bridge) return;
    const next = await bridge.setThemeMode(mode);
    setTheme(next);
    applyM3ThemeToDocument(next);
  };

  return (
    <ThemeContext.Provider value={{ theme, setThemeMode }}>{children}</ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}
