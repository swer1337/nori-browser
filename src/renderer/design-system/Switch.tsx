import { Icon } from './Icon';
import './Switch.css';

interface SwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  ariaLabel?: string;
}

export function Switch({ checked, onChange, disabled = false, ariaLabel }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      disabled={disabled}
      className={`md-switch ${checked ? 'md-switch--checked' : ''}`}
      onClick={() => onChange(!checked)}
    >
      <span className="md-switch__thumb">
        <Icon name={checked ? 'check' : 'close'} size={14} weight={600} />
      </span>
    </button>
  );
}
