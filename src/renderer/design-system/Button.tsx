import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Icon } from './Icon';
import './Button.css';

export type ButtonVariant = 'filled' | 'tonal' | 'outlined' | 'text';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  icon?: string;
  children: ReactNode;
}

export function Button({
  variant = 'tonal',
  icon,
  children,
  className = '',
  type = 'button',
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={`md-btn md-btn--${variant} ${className}`.trim()}
      {...rest}
    >
      {icon ? <Icon name={icon} size={18} /> : null}
      <span>{children}</span>
    </button>
  );
}

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon: string;
  size?: number;
  iconSize?: number;
  filled?: boolean;
  active?: boolean;
}

export function IconButton({
  icon,
  size,
  iconSize = 19,
  filled = false,
  active = false,
  className = '',
  style,
  type = 'button',
  ...rest
}: IconButtonProps) {
  return (
    <button
      type={type}
      className={`md-icon-btn ${active ? 'md-icon-btn--active' : ''} ${className}`.trim()}
      style={{
        ...(size ? { width: `${size}px`, height: `${size}px` } : {}),
        ...style
      }}
      {...rest}
    >
      <Icon name={icon} size={iconSize} filled={filled} />
    </button>
  );
}
