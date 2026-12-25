import type { OmniboxOverlayPayload, OmniboxSuggestion } from '@shared/types/overlay';
import { Icon } from '../../design-system/Icon';

interface OmniboxDropdownProps {
  payload: OmniboxOverlayPayload;
}

const KIND_LABELS: Record<OmniboxSuggestion['kind'], string> = {
  search: 'Поиск',
  url: 'Переход',
  tab: 'Открыта',
  bookmark: 'Закладка',
  history: 'История',
  internal: 'Nori'
};

export function OmniboxDropdown({ payload }: OmniboxDropdownProps) {
  const { suggestions, selectedIndex } = payload;

  const handlePick = (suggestion: OmniboxSuggestion): void => {
    void window.noriShell?.submitOmniboxSuggestion(suggestion);
  };

  return (
    <div className="omnibox-dropdown" role="listbox" aria-label="Подсказки адресной строки">
      {suggestions.map((item, idx) => {
        const selected = idx === selectedIndex;
        return (
          <button
            key={item.id}
            type="button"
            role="option"
            aria-selected={selected}
            className={`suggestion-row ${selected ? 'suggestion-row--selected' : ''}`}
            onMouseDown={(e) => {
              e.preventDefault();
              handlePick(item);
            }}
          >
            <span className="suggestion-row__icon">
              {item.favicon ? (
                <img src={item.favicon} alt="" className="suggestion-row__favicon" />
              ) : (
                <Icon name={item.icon ?? 'search'} size={16} />
              )}
            </span>

            <span className="suggestion-row__text">
              <span className="suggestion-row__title">{item.title}</span>
              <span className="suggestion-row__subtitle">{item.subtitle}</span>
            </span>

            <span className="suggestion-row__badge">{KIND_LABELS[item.kind]}</span>
          </button>
        );
      })}
    </div>
  );
}
