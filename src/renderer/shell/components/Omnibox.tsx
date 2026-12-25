import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent
} from 'react';
import { formatUrlForDisplay } from '@shared/constants/urls';
import type { OmniboxSuggestion, Rect } from '@shared/types/overlay';
import type { TabState } from '@shared/types/tab';
import { Icon } from '../../design-system/Icon';

interface OmniboxProps {
  activeTab: TabState | null;
  isBookmarked: boolean;
}

const SUGGESTION_ROW_HEIGHT = 46;
const OVERLAY_VERTICAL_PADDING = 16;

export function Omnibox({ activeTab, isBookmarked }: OmniboxProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const requestIdRef = useRef(0);

  const [focused, setFocused] = useState(false);
  const [value, setValue] = useState('');
  const [suggestions, setSuggestions] = useState<OmniboxSuggestion[]>([]);
  const [selectedIndex, setSelectedIndex] = useState(-1);

  const displayValue = activeTab ? formatUrlForDisplay(activeTab.url) : '';

  useEffect(() => {
    if (!focused) {
      setValue(displayValue);
    }
  }, [displayValue, activeTab?.id, focused]);

  const computeOverlayBounds = useCallback((count: number): Rect | null => {
    const el = containerRef.current;
    if (!el || count <= 0) return null;
    const rect = el.getBoundingClientRect();
    const height = count * SUGGESTION_ROW_HEIGHT + OVERLAY_VERTICAL_PADDING;
    return {
      x: Math.max(8, Math.round(rect.left)),
      y: Math.round(rect.bottom + 6),
      width: Math.round(rect.width),
      height: Math.round(Math.min(height, window.innerHeight - rect.bottom - 16))
    };
  }, []);

  const fetchAndSyncOverlay = useCallback(
    async (query: string, initialSelected: number, mode: 'open' | 'update'): Promise<void> => {
      const api = window.noriShell;
      if (!api) return;
      const reqId = ++requestIdRef.current;
      const nextSuggestions = await api.suggestOmnibox(query);
      if (reqId !== requestIdRef.current) return;

      setSuggestions(nextSuggestions);
      setSelectedIndex(initialSelected);

      const bounds = computeOverlayBounds(nextSuggestions.length);
      if (!bounds || nextSuggestions.length === 0) {
        await api.closeOverlay();
        return;
      }

      if (mode === 'open') {
        await api.openOmniboxOverlay(bounds, query, nextSuggestions, initialSelected);
      } else {
        await api.updateOmniboxOverlay(bounds, query, nextSuggestions, initialSelected);
      }
    },
    [computeOverlayBounds]
  );

  useEffect(() => {
    const api = window.noriShell;
    if (!api) return;
    return api.onFocusOmnibox(() => {
      const input = inputRef.current;
      if (!input) return;
      input.focus();
      input.select();
    });
  }, []);

  useEffect(() => {
    const api = window.noriShell;
    if (!api) return;
    return api.onOverlayState((state) => {
      if (state.kind === 'none' && focused) {
        setSuggestions([]);
        setSelectedIndex(-1);
      }
    });
  }, [focused]);

  const handleFocus = (e: FocusEvent<HTMLInputElement>): void => {
    setFocused(true);
    setValue(displayValue);
    e.currentTarget.select();
    void fetchAndSyncOverlay(displayValue, -1, 'open');
  };

  const handleBlur = (): void => {
    setFocused(false);
    setSelectedIndex(-1);
    setTimeout(() => {
      void window.noriShell?.closeOverlay();
    }, 150);
  };

  const handleChange = (next: string): void => {
    setValue(next);
    void fetchAndSyncOverlay(next, 0, 'update');
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>): void => {
    const api = window.noriShell;
    if (!api) return;

    if (e.key === 'Escape') {
      e.preventDefault();
      setValue(displayValue);
      void api.closeOverlay();
      inputRef.current?.blur();
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (suggestions.length === 0) return;
      const nextIdx = selectedIndex < suggestions.length - 1 ? selectedIndex + 1 : 0;
      setSelectedIndex(nextIdx);
      const bounds = computeOverlayBounds(suggestions.length);
      if (bounds) {
        void api.updateOmniboxOverlay(bounds, value, suggestions, nextIdx);
      }
      return;
    }

    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (suggestions.length === 0) return;
      const nextIdx = selectedIndex > 0 ? selectedIndex - 1 : suggestions.length - 1;
      setSelectedIndex(nextIdx);
      const bounds = computeOverlayBounds(suggestions.length);
      if (bounds) {
        void api.updateOmniboxOverlay(bounds, value, suggestions, nextIdx);
      }
      return;
    }

    if (e.key === 'Enter') {
      e.preventDefault();
      const picked =
        selectedIndex >= 0 && selectedIndex < suggestions.length
          ? suggestions[selectedIndex]
          : null;

      void api.closeOverlay();
      if (picked) {
        void api.submitOmniboxSuggestion(picked);
      } else if (value.trim()) {
        void api.navigate(value.trim());
      }
      inputRef.current?.blur();
    }
  };

  const handleOpenSiteInfo = async (): Promise<void> => {
    const api = window.noriShell;
    const el = containerRef.current;
    if (!api || !el || !activeTab || activeTab.isInternal) return;
    const siteInfo = await api.getSiteInfo();
    if (!siteInfo) return;
    const rect = el.getBoundingClientRect();
    await api.openPanelOverlay(
      'site-info',
      {
        x: Math.max(8, Math.round(rect.left)),
        y: Math.round(rect.bottom + 6),
        width: 332,
        height: 318
      },
      { siteInfo }
    );
  };

  const security = activeTab?.security ?? 'internal';
  const leadingIcon =
    security === 'secure'
      ? 'lock'
      : security === 'insecure'
        ? 'warning'
        : security === 'internal'
          ? 'eco'
          : 'search';

  const zoomPercent = Math.round((activeTab?.zoomFactor ?? 1) * 100);
  const blockedCount = activeTab?.blockedCount ?? 0;

  return (
    <div
      ref={containerRef}
      className={`omnibox no-drag ${focused ? 'omnibox--focused' : ''}`}
    >
      <button
        type="button"
        className={`omnibox__leading omnibox__leading--${security}`}
        disabled={!activeTab || activeTab.isInternal}
        title={
          security === 'secure'
            ? 'Защищённое соединение (HTTPS) — нажмите для настроек сайта'
            : security === 'insecure'
              ? 'Незащищённое соединение (HTTP) — нажмите для настроек сайта'
              : 'Страница Nori'
        }
        onClick={() => void handleOpenSiteInfo()}
      >
        <Icon name={leadingIcon} size={16} filled={security === 'internal'} />
      </button>

      {!focused && blockedCount > 0 && (
        <button
          type="button"
          className="omnibox__shield-chip"
          title={`Заблокировано трекеров: ${blockedCount}`}
          onClick={() => void handleOpenSiteInfo()}
        >
          <Icon name="shield" size={13} filled />
          <span>{blockedCount}</span>
        </button>
      )}

      <input
        ref={inputRef}
        type="text"
        className="omnibox__input"
        value={value}
        placeholder="Поиск или ввод адреса..."
        spellCheck={false}
        aria-label="Адресная строка"
        onFocus={handleFocus}
        onBlur={handleBlur}
        onChange={(e) => handleChange(e.target.value)}
        onKeyDown={handleKeyDown}
      />

      {zoomPercent !== 100 && (
        <button
          type="button"
          className="omnibox__zoom-chip"
          title="Сбросить масштаб до 100% (Ctrl+0)"
          onClick={() => void window.noriShell?.zoom('reset')}
        >
          {zoomPercent}%
        </button>
      )}

      {activeTab && !activeTab.isInternal && (
        <button
          type="button"
          className={`omnibox__action-btn ${isBookmarked ? 'omnibox__action-btn--active' : ''}`}
          title={isBookmarked ? 'Удалить из закладок' : 'Добавить в закладки'}
          aria-label="Закладка"
          onClick={() => void window.noriShell?.toggleCurrentBookmark()}
        >
          <Icon name="star" size={17} filled={isBookmarked} />
        </button>
      )}
    </div>
  );
}
