import { session, type Session } from 'electron';
import { setupNoriProtocolHandler } from '../protocol/noriProtocol';

export const DEFAULT_PARTITION = 'persist:nori-default';

export class SessionManager {
  private defaultSession: Session | null = null;

  public getDefaultSession(): Session {
    if (this.defaultSession) return this.defaultSession;

    const ses = session.fromPartition(DEFAULT_PARTITION);
    this.configureUserAgent(ses);
    setupNoriProtocolHandler(ses);
    this.defaultSession = ses;
    return ses;
  }

  public createIncognitoSession(windowId: string | number): Session {
    // No "persist:" prefix guarantees strictly in-memory ephemeral storage
    const ses = session.fromPartition(`nori-incognito-${windowId}`);
    this.configureUserAgent(ses);
    setupNoriProtocolHandler(ses);
    return ses;
  }

  public async destroyIncognitoSession(ses: Session): Promise<void> {
    try {
      await Promise.all([
        ses.clearCache(),
        ses.clearStorageData({
          storages: [
            'cookies',
            'filesystem',
            'indexdb',
            'localstorage',
            'shadercache',
            'serviceworkers',
            'cachestorage'
          ]
        })
      ]);
    } catch {
      // session may already be torn down
    }
  }

  private configureUserAgent(ses: Session): void {
    const rawUa = ses.getUserAgent();
    const cleaned = rawUa
      .replace(/\sElectron\/[\d.]+/i, '')
      .replace(/\snori-browser\/[\d.]+/i, '')
      .replace(/\sNori\/[\d.]+/i, '');
    ses.setUserAgent(cleaned);
  }
}
