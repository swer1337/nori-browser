import type { ExtensionsState } from '@shared/types/extension';
import { IconButton } from '../../design-system/Button';
import { Icon } from '../../design-system/Icon';

interface ExtensionBarProps {
  extensionsState: ExtensionsState;
  isIncognito: boolean;
}

export function ExtensionBar({ extensionsState, isIncognito }: ExtensionBarProps) {
  const pinnedActive = isIncognito
    ? []
    : extensionsState.items.filter((item) => item.enabled && item.pinned);

  const handleOpenPopup = (extId: string, el: HTMLButtonElement): void => {
    const rect = el.getBoundingClientRect();
    void window.noriShell?.openExtensionPopup(extId, {
      x: Math.round(rect.left),
      y: Math.round(rect.top),
      width: Math.round(rect.width),
      height: Math.round(rect.height)
    });
  };

  const handleOpenMenu = (el: HTMLButtonElement): void => {
    const api = window.noriShell;
    if (!api) return;
    const rect = el.getBoundingClientRect();
    const width = 324;
    const x = Math.max(8, Math.min(window.innerWidth - width - 10, Math.round(rect.right - width)));
    const count = isIncognito ? 1 : Math.max(1, extensionsState.items.length);
    const height = Math.min(400, count * 48 + 92);
    void api.openPanelOverlay(
      'extensions',
      {
        x,
        y: Math.round(rect.bottom + 8),
        width,
        height
      },
      null
    );
  };

  return (
    <div className="ext-bar">
      {pinnedActive.map((ext) => (
        <button
          key={ext.id}
          type="button"
          className="ext-icon-btn"
          title={ext.name}
          aria-label={ext.name}
          onClick={(e) => handleOpenPopup(ext.id, e.currentTarget)}
        >
          {ext.iconDataUrl ? (
            <img src={ext.iconDataUrl} alt="" className="ext-icon-btn__img" />
          ) : (
            <Icon name="extension" size={17} />
          )}
        </button>
      ))}

      <IconButton
        icon="extension"
        title={isIncognito ? 'Расширения (недоступны в инкогнито)' : 'Расширения'}
        aria-label="Расширения"
        onClick={(e) => handleOpenMenu(e.currentTarget)}
      />
    </div>
  );
}
