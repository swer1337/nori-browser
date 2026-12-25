import type { SecurityState } from './tab';

export type SitePermissionKind = 'media' | 'notifications' | 'geolocation';

export type PermissionDecision = 'ask' | 'allow' | 'block';

export interface SiteInfo {
  origin: string;
  hostname: string;
  url: string;
  security: SecurityState;
  blockedCount: number;
  shieldEnabledForSite: boolean;
  permissions: Record<SitePermissionKind, PermissionDecision>;
}
