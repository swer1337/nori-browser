import { useEffect, useRef, type PointerEvent } from 'react';
import type { SplitViewState } from '@shared/types/tab';

interface ViewportSlotProps {
  splitView: SplitViewState;
}

export function ViewportSlot({ splitView }: ViewportSlotProps) {
  const ref = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);

  useEffect(() => {
    const el = ref.current;
    const api = window.noriShell;
    if (!el || !api) return;

    const sendBounds = (): void => {
      const rect = el.getBoundingClientRect();
      void api.setViewportBounds({
        x: Math.max(0, Math.round(rect.left)),
        y: Math.max(0, Math.round(rect.top)),
        width: Math.max(0, Math.round(rect.width)),
        height: Math.max(0, Math.round(rect.height))
      });
    };

    sendBounds();
    const observer = new ResizeObserver(sendBounds);
    observer.observe(el);
    window.addEventListener('resize', sendBounds);

    return () => {
      observer.disconnect();
      window.removeEventListener('resize', sendBounds);
    };
  }, []);

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>): void => {
    draggingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>): void => {
    if (!draggingRef.current || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    if (rect.width <= 0) return;
    const ratio = (e.clientX - rect.left) / rect.width;
    const clamped = Math.max(0.2, Math.min(0.8, ratio));
    void window.noriShell?.setSplitRatio(clamped);
  };

  const handlePointerUp = (e: PointerEvent<HTMLDivElement>): void => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    e.currentTarget.releasePointerCapture(e.pointerId);
  };

  return (
    <main ref={ref} className="viewport-slot" aria-label="Содержимое страницы">
      {splitView.enabled && (
        <div
          className="split-divider"
          role="separator"
          aria-orientation="vertical"
          title="Перетащите, чтобы изменить размер панелей"
          style={{ left: `calc(${splitView.ratio * 100}% - 3px)` }}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
        >
          <span className="split-divider__pill" />
        </div>
      )}
    </main>
  );
}
