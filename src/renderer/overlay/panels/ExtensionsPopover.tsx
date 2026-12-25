import { useEffect, useState } from 'react';
import type { ExtensionsState } from '@shared/types/extension';
import { Icon } from '../../design-system/Icon';

export function ExtensionsPopover() {
  const [state, setState] = useState<ExtensionsState>({ developerMode: false, items: [] });
  const [isIncognito, setIsIncognito] = useState(false);

  useEffect(() => {
    const api = window.noriShell;
    if (!api) return;
    void api.getWindowSnapshot().then((s) => setIsIncognito(s.isIncognito));
    void api.getExtensionsState().then((st) => setState(st));
    return api.onExtensionsChanged((st) => setState(st));
  }, []);

  return (
    <div className="panel-popover">
      <div className="panel-popover__header">
        <span>Расширения</span>
        <button
          type="button"
          className="panel-link-btn"
          onClick={() => {
            void window.noriShell?.closeOverlay();
            void window.noriShell?.createTab({ url: 'nori://extensions/', active: true });
          }}
        >
          Управление
        </button>
      </div>

      <div className="panel-popover__list">
        {isIncognito ? (
          <div className="panel-empty">
            <Icon name="visibility_off" size={28} />
            <span>В режиме инкогнито расширения отключены движком Electron</span>
          </div>
        ) : state.items.length === 0 ? (
          <div className="panel-empty">
            <Icon name="extension" size={28} />
            <span>Нет установленных расширений</span>
          </div>
        ) : (
          state.items.map((ext) => (
            <div key={ext.id} className="dl-mini-row">
              <div className="dl-mini-row__icon">
                {ext.iconDataUrl ? (
                  <img
                    src={ext.iconDataUrl}
                    alt=""
                    style={{ width: 20, height: 20, borderRadius: 4, objectFit: 'contain' }}
                  />
                ) : (
                  <Icon name="extension" size={18} />
                )}
              </div>

              <button
                type="button"
                style={{
                  flex: 1,
                  minWidth: 0,
                  border: 'none',
                  background: 'transparent',
                  textAlign: 'left',
                  padding: 0,
                  opacity: ext.enabled ? 1 : 0.55
                }}
                disabled={!ext.enabled}
                onClick={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  void window.noriShell?.openExtensionPopup(ext.id, {
                    x: Math.round(rect.left),
                    y: Math.round(rect.top),
                    width: Math.round(rect.width),
                    height: Math.round(rect.height)
                  });
                }}
              >
                <div className="dl-mini-row__name">{ext.name}</div>
                <div className="dl-mini-row__meta">
                  {ext.enabled ? `v${ext.version}` : 'Отключено'}
                </div>
              </button>

              <button
                type="button"
                className="find-bar__btn"
                title={ext.pinned ? 'Открепить с панели' : 'Закрепить в панели'}
                style={ext.pinned ? { color: 'var(--md-sys-color-primary)' } : undefined}
                onClick={() => void window.noriShell?.setExtensionPinned(ext.id, !ext.pinned)}
              >
                <Icon name="push_pin" size={16} filled={ext.pinned} />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
