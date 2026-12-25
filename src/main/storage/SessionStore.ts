import Store from 'electron-store';
import type { SavedTabSession } from '@shared/types/settings';

const DEFAULT_SESSION: SavedTabSession = {
  tabs: [],
  activeIndex: 0,
  savedAt: 0
};

export class SessionStore {
  private readonly store: Store<SavedTabSession>;
  private pending: SavedTabSession | null = null;
  private timer: NodeJS.Timeout | null = null;

  constructor() {
    this.store = new Store<SavedTabSession>({
      name: 'session',
      defaults: { ...DEFAULT_SESSION, tabs: [] }
    });
  }

  public load(): SavedTabSession {
    try {
      const raw = this.store.store;
      if (!raw || !Array.isArray(raw.tabs)) {
        return { ...DEFAULT_SESSION, tabs: [] };
      }
      const tabs = raw.tabs
        .filter((t) => typeof t?.url === 'string' && t.url.trim().length > 0)
        .map((t) => ({
          url: t.url,
          title: typeof t.title === 'string' ? t.title : t.url,
          pinned: Boolean(t.pinned),
          muted: Boolean(t.muted)
        }));
      const activeIndex =
        typeof raw.activeIndex === 'number'
          ? Math.max(0, Math.min(Math.max(0, tabs.length - 1), raw.activeIndex))
          : 0;
      return {
        tabs,
        activeIndex,
        savedAt: typeof raw.savedAt === 'number' ? raw.savedAt : 0
      };
    } catch {
      return { ...DEFAULT_SESSION, tabs: [] };
    }
  }

  public scheduleSave(session: SavedTabSession): void {
    this.pending = session;
    if (this.timer) {
      clearTimeout(this.timer);
    }
    this.timer = setTimeout(() => {
      this.flush();
    }, 500);
  }

  public saveNow(session: SavedTabSession): void {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    this.pending = null;
    this.store.set(session);
  }

  public flush(): void {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    if (this.pending) {
      this.store.set(this.pending);
      this.pending = null;
    }
  }

  public clear(): void {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    this.pending = null;
    this.store.set({ ...DEFAULT_SESSION, tabs: [] });
  }
}
