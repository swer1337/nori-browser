import { Icon } from './Icon';
import './SegmentedButton.css';

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  icon?: string;
}

interface SegmentedButtonProps<T extends string> {
  options: Array<SegmentedOption<T>>;
  value: T;
  onChange: (value: T) => void;
  ariaLabel?: string;
}

export function SegmentedButton<T extends string>({
  options,
  value,
  onChange,
  ariaLabel
}: SegmentedButtonProps<T>) {
  return (
    <div className="md-segmented" role="radiogroup" aria-label={ariaLabel}>
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={active}
            className={`md-segmented__item ${active ? 'md-segmented__item--active' : ''}`}
            onClick={() => onChange(opt.value)}
          >
            {active ? (
              <Icon name="check" size={16} weight={600} />
            ) : opt.icon ? (
              <Icon name={opt.icon} size={16} />
            ) : null}
            <span>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}
