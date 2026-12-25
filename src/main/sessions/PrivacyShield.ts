import Store from 'electron-store';
import type { Session, WebContents } from 'electron';

interface PrivacySchema {
  allowlist: string[];
}

const TRACKER_DOMAINS = [
  'doubleclick.net',
  'googlesyndication.com',
  'googleadservices.com',
  'google-analytics.com',
  'googletagmanager.com',
  'googletagservices.com',
  'adservice.google.com',
  'pagead2.googlesyndication.com',
  'analytics.google.com',
  'connect.facebook.net',
  'facebook.com/tr',
  'an.facebook.com',
  'pixel.facebook.com',
  'mc.yandex.ru',
  'an.yandex.ru',
  'bs.yandex.ru',
  'awaps.yandex.ru',
  'top-fwz1.mail.ru',
  'counter.yadro.ru',
  'hotjar.com',
  'static.hotjar.com',
  'mixpanel.com',
  'api.mixpanel.com',
  'segment.io',
  'api.segment.io',
  'cdn.segment.com',
  'amplitude.com',
  'api.amplitude.com',
  'taboola.com',
  'outbrain.com',
  'criteo.com',
  'criteo.net',
  'adnxs.com',
  'pubmatic.com',
  'rubiconproject.com',
  'openx.net',
  'casalemedia.com',
  'adsrvr.org',
  'amazon-adsystem.com',
  'scorecardresearch.com',
  'quantserve.com',
  'bluekai.com',
  'demdex.net',
  'krxd.net',
  'chartbeat.com',
  'crazyegg.com',
  'mouseflow.com',
  'fullstory.com',
  'clarity.ms',
  'bat.bing.com',
  'analytics.tiktok.com',
  'ads-twitter.com',
  'static.ads-twitter.com',
  'snap.licdn.com',
  'px.ads.linkedin.com',
  'appsflyer.com',
  'adjust.com',
  'branch.io',
  'bugsnag.com',
  'sentry.io',
  'adform.net',
  'smartadserver.com',
  'zedo.com',
  'moatads.com',
  'serving-sys.com',
  'media.net',
  'revcontent.com',
  'mgid.com',
  'popads.net',
  'propellerads.com'
];

interface ShieldCallbacks {
  isBlockEnabled: () => boolean;
  isDntEnabled: () => boolean;
  onBlocked: (wc: WebContents) => void;
}

const TRACKER_HOST_SET = new Set<string>(TRACKER_DOMAINS.filter((r) => !r.includes('/')));
const TRACKER_PATH_RULES = TRACKER_DOMAINS.filter((r) => r.includes('/'));

function getHostname(rawUrl: string): string | null {
  try {
    return new URL(rawUrl).hostname.toLowerCase();
  } catch {
    return null;
  }
}

function matchesTrackerDomain(url: string, hostname: string): boolean {
  let candidate = hostname;
  while (true) {
    if (TRACKER_HOST_SET.has(candidate)) return true;
    const dotIdx = candidate.indexOf('.');
    if (dotIdx === -1) break;
    candidate = candidate.slice(dotIdx + 1);
  }
  if (TRACKER_PATH_RULES.length > 0) {
    const lowerUrl = url.toLowerCase();
    for (const rule of TRACKER_PATH_RULES) {
      if (lowerUrl.includes(rule)) return true;
    }
  }
  return false;
}

export class PrivacyShield {
  private readonly store: Store<PrivacySchema>;
  private readonly allowlist = new Set<string>();
  private readonly attached = new WeakSet<Session>();

  constructor() {
    this.store = new Store<PrivacySchema>({
      name: 'privacy',
      defaults: { allowlist: [] }
    });
    const saved = this.store.get('allowlist');
    if (Array.isArray(saved)) {
      for (const host of saved) {
        if (typeof host === 'string' && host.trim()) {
          this.allowlist.add(host.toLowerCase());
        }
      }
    }
  }

  public isSiteShieldEnabled(hostname: string): boolean {
    if (!hostname) return true;
    return !this.allowlist.has(hostname.toLowerCase());
  }

  public toggleSiteShield(hostname: string): boolean {
    const normalized = hostname.trim().toLowerCase();
    if (!normalized) return true;
    if (this.allowlist.has(normalized)) {
      this.allowlist.delete(normalized);
      this.persist();
      return true;
    }
    this.allowlist.add(normalized);
    this.persist();
    return false;
  }

  public attachToSession(ses: Session, callbacks: ShieldCallbacks): void {
    if (this.attached.has(ses)) return;
    this.attached.add(ses);

    ses.webRequest.onBeforeRequest((details, callback) => {
      if (!callbacks.isBlockEnabled() || details.resourceType === 'mainFrame') {
        callback({ cancel: false });
        return;
      }

      const url = details.url;
      if (!url.startsWith('http://') && !url.startsWith('https://')) {
        callback({ cancel: false });
        return;
      }

      const wc = details.webContents;
      const pageHost = wc && !wc.isDestroyed() ? getHostname(wc.getURL()) : null;
      if (pageHost && this.allowlist.has(pageHost)) {
        callback({ cancel: false });
        return;
      }

      const targetHost = getHostname(url);
      if (!targetHost) {
        callback({ cancel: false });
        return;
      }

      // Skip same-domain requests
      if (pageHost && (targetHost === pageHost || targetHost.endsWith(`.${pageHost}`))) {
        callback({ cancel: false });
        return;
      }

      if (matchesTrackerDomain(url, targetHost)) {
        if (wc && !wc.isDestroyed()) {
          callbacks.onBlocked(wc);
        }
        callback({ cancel: true });
        return;
      }

      callback({ cancel: false });
    });

    ses.webRequest.onBeforeSendHeaders((details, callback) => {
      if (callbacks.isDntEnabled()) {
        details.requestHeaders['DNT'] = '1';
      }
      callback({ requestHeaders: details.requestHeaders });
    });
  }

  private persist(): void {
    this.store.set('allowlist', Array.from(this.allowlist));
  }
}
