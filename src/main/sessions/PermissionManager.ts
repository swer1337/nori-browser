import { dialog, type BaseWindow, type Session } from 'electron';
import Store from 'electron-store';
import type { PermissionDecision, SitePermissionKind } from '@shared/types/permission';

type PermissionRecord = Partial<Record<SitePermissionKind, PermissionDecision>>;

interface PermissionsSchema {
  origins: Record<string, PermissionRecord>;
}

const PERMISSION_LABELS: Record<SitePermissionKind, string> = {
  media: 'камеру и микрофон',
  notifications: 'уведомления',
  geolocation: 'геолокацию'
};

function mapElectronPermission(permission: string): SitePermissionKind | null {
  if (permission === 'media' || permission === 'videoCapture' || permission === 'audioCapture') {
    return 'media';
  }
  if (permission === 'notifications') return 'notifications';
  if (permission === 'geolocation') return 'geolocation';
  return null;
}

function normalizeOrigin(raw: string): string {
  try {
    return new URL(raw).origin;
  } catch {
    return raw;
  }
}

export class PermissionManager {
  private readonly store: Store<PermissionsSchema>;
  private readonly persistentOrigins: Record<string, PermissionRecord>;
  private readonly incognitoOrigins = new Map<string, PermissionRecord>();
  private readonly attached = new WeakSet<Session>();

  constructor() {
    this.store = new Store<PermissionsSchema>({
      name: 'permissions',
      defaults: { origins: {} }
    });
    const raw = this.store.get('origins');
    this.persistentOrigins = raw && typeof raw === 'object' ? { ...raw } : {};
  }

  public getPermissionsForOrigin(
    origin: string,
    isIncognito: boolean
  ): Record<SitePermissionKind, PermissionDecision> {
    const key = normalizeOrigin(origin);
    const rec = isIncognito ? this.incognitoOrigins.get(key) : this.persistentOrigins[key];
    return {
      media: rec?.media ?? 'ask',
      notifications: rec?.notifications ?? 'ask',
      geolocation: rec?.geolocation ?? 'ask'
    };
  }

  public setPermission(
    origin: string,
    kind: SitePermissionKind,
    decision: PermissionDecision,
    isIncognito: boolean
  ): Record<SitePermissionKind, PermissionDecision> {
    const key = normalizeOrigin(origin);
    if (isIncognito) {
      const current = this.incognitoOrigins.get(key) ?? {};
      this.incognitoOrigins.set(key, { ...current, [kind]: decision });
    } else {
      const current = this.persistentOrigins[key] ?? {};
      this.persistentOrigins[key] = { ...current, [kind]: decision };
      this.store.set('origins', this.persistentOrigins);
    }
    return this.getPermissionsForOrigin(key, isIncognito);
  }

  public attachToSession(
    ses: Session,
    isIncognito: boolean,
    getOwnerWindow: () => BaseWindow | null
  ): void {
    if (this.attached.has(ses)) return;
    this.attached.add(ses);

    ses.setPermissionCheckHandler((_wc, permission, requestingOrigin) => {
      const kind = mapElectronPermission(permission);
      if (!kind) return true;
      const decision = this.getPermissionsForOrigin(requestingOrigin, isIncognito)[kind];
      return decision === 'allow';
    });

    ses.setPermissionRequestHandler(async (_wc, permission, callback, details) => {
      const kind = mapElectronPermission(permission);
      if (!kind) {
        callback(true);
        return;
      }

      const origin = normalizeOrigin(details.requestingUrl || '');
      const current = this.getPermissionsForOrigin(origin, isIncognito)[kind];

      if (current === 'allow') {
        callback(true);
        return;
      }
      if (current === 'block') {
        callback(false);
        return;
      }

      const owner = getOwnerWindow();
      const label = PERMISSION_LABELS[kind];
      const options = {
        type: 'question' as const,
        buttons: ['Разрешить', 'Заблокировать'],
        defaultId: 1,
        cancelId: 1,
        title: 'Запрос разрешения — Nori',
        message: `${origin} запрашивает доступ к: ${label}`,
        detail: isIncognito
          ? 'Выбор будет действовать только в этом окне инкогнито.'
          : 'Вы можете изменить это решение позже, нажав на иконку замка в адресной строке.'
      };

      const response = owner
        ? await dialog.showMessageBox(owner, options)
        : await dialog.showMessageBox(options);

      const allowed = response.response === 0;
      this.setPermission(origin, kind, allowed ? 'allow' : 'block', isIncognito);
      callback(allowed);
    });
  }
}
