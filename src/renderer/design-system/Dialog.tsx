import { useEffect, type ReactNode } from 'react';
import './Dialog.css';

interface DialogProps {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  actions?: ReactNode;
  maxWidth?: number;
}

export function Dialog({
  open,
  title,
  onClose,
  children,
  actions,
  maxWidth = 440
}: DialogProps) {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="md-dialog-scrim"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="md-dialog"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        style={{ maxWidth: `${maxWidth}px` }}
      >
        <h2 className="md-dialog__title">{title}</h2>
        <div className="md-dialog__body">{children}</div>
        {actions ? <div className="md-dialog__actions">{actions}</div> : null}
      </div>
    </div>
  );
}
