import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import type { FindResult } from '@shared/types/overlay';
import { Icon } from '../../design-system/Icon';

export function FindInPageBar() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [result, setResult] = useState<FindResult>({
    activeMatchOrdinal: 0,
    matches: 0,
    finalUpdate: true
  });

  useEffect(() => {
    inputRef.current?.focus();
    inputRef.current?.select();

    const api = window.noriShell;
    if (!api) return;
    return api.onFindResult((next) => setResult(next));
  }, []);

  const handleChange = (next: string): void => {
    setQuery(next);
    if (!next) {
      setResult({ activeMatchOrdinal: 0, matches: 0, finalUpdate: true });
    }
    void window.noriShell?.findInPage(next, { forward: true, findNext: false });
  };

  const step = (forward: boolean): void => {
    if (!query) return;
    void window.noriShell?.findInPage(query, { forward, findNext: true });
  };

  const close = (): void => {
    void window.noriShell?.closeOverlay();
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>): void => {
    if (e.key === 'Escape') {
      e.preventDefault();
      close();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      step(!e.shiftKey);
    }
  };

  return (
    <div className="find-bar" role="search" aria-label="Поиск по странице">
      <Icon name="search" size={17} style={{ color: 'var(--md-sys-color-on-surface-variant)' }} />
      <input
        ref={inputRef}
        type="text"
        className="find-bar__input"
        placeholder="Найти на странице..."
        value={query}
        onChange={(e) => handleChange(e.target.value)}
        onKeyDown={handleKeyDown}
      />

      {query && (
        <span className={`find-bar__count ${result.matches === 0 ? 'find-bar__count--zero' : ''}`}>
          {result.matches > 0 ? `${result.activeMatchOrdinal}/${result.matches}` : '0/0'}
        </span>
      )}

      <button
        type="button"
        className="find-bar__btn"
        title="Предыдущее (Shift+Enter)"
        disabled={!query || result.matches === 0}
        onClick={() => step(false)}
      >
        <Icon name="keyboard_arrow_up" size={18} />
      </button>
      <button
        type="button"
        className="find-bar__btn"
        title="Следующее (Enter)"
        disabled={!query || result.matches === 0}
        onClick={() => step(true)}
      >
        <Icon name="keyboard_arrow_down" size={18} />
      </button>
      <button type="button" className="find-bar__btn" title="Закрыть (Esc)" onClick={close}>
        <Icon name="close" size={17} />
      </button>
    </div>
  );
}
