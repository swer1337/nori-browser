import { useState } from 'react';
import type { SiteInfoOverlayPayload } from '@shared/types/overlay';
import type {
  PermissionDecision,
  SiteInfo,
  SitePermissionKind
} from '@shared/types/permission';
import { Icon } from '../../design-system/Icon';
import { Switch } from '../../design-system/Switch';

interface SiteInfoPopoverProps {
  payload: SiteInfoOverlayPayload;
}

const PERMISSION_ITEMS: Array<{ kind: SitePermissionKind; label: string; icon: string }> = [
  { kind: 'media', label: 'Камера и микрофон', icon: 'videocam' },
  { kind: 'notifications', label: 'Уведомления', icon: 'notifications' },
  { kind: 'geolocation', label: 'Геолокация', icon: 'location_on' }
];

export function SiteInfoPopover({ payload }: SiteInfoPopoverProps) {
  const [info, setInfo] = useState<SiteInfo>(payload.siteInfo);

  const handleToggleShield = async (): Promise<void> => {
    const updated = await window.noriShell?.toggleShieldForSite(info.hostname);
    if (updated) setInfo(updated);
  };

  const handlePermissionChange = async (
    kind: SitePermissionKind,
    decision: PermissionDecision
  ): Promise<void> => {
    const updated = await window.noriShell?.setSitePermission(info.origin, kind, decision);
    if (updated) setInfo(updated);
  };

  const isSecure = info.security === 'secure';

  return (
    <div className="panel-popover">
      <div className="panel-popover__header">
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
          <Icon
            name={isSecure ? 'lock' : 'warning'}
            size={16}
            style={{
              color: isSecure ? 'var(--md-sys-color-primary)' : 'var(--md-sys-color-error)'
            }}
          />
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {info.hostname || info.origin}
          </span>
        </span>
      </div>

      <div className="site-info-body">
        <div className="site-info-status">
          {isSecure ? 'Защищённое соединение (HTTPS)' : 'Незащищённое соединение (HTTP)'}
        </div>

        <div className="site-info-row">
          <div>
            <div className="site-info-row__title">Защита от трекеров</div>
            <div className="site-info-row__sub">
              Заблокировано на странице: {info.blockedCount}
            </div>
          </div>
          <Switch
            checked={info.shieldEnabledForSite}
            onChange={() => void handleToggleShield()}
            ariaLabel="Защита от трекеров для этого сайта"
          />
        </div>

        <div className="site-info-divider" />

        <div className="site-info-perms">
          {PERMISSION_ITEMS.map((item) => (
            <div key={item.kind} className="site-perm-row">
              <span className="site-perm-row__label">
                <Icon name={item.icon} size={16} />
                <span>{item.label}</span>
              </span>
              <select
                className="site-perm-select"
                value={info.permissions[item.kind]}
                onChange={(e) =>
                  void handlePermissionChange(item.kind, e.target.value as PermissionDecision)
                }
              >
                <option value="ask">Спрашивать</option>
                <option value="allow">Разрешить</option>
                <option value="block">Блокировать</option>
              </select>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
