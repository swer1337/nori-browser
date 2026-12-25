import Store from 'electron-store';
import type { DownloadItemRecord } from '@shared/types/download';

interface DownloadsSchema {
  items: DownloadItemRecord[];
}

const MAX_DOWNLOADS = 300;

export class DownloadsStore {
  private readonly store: Store<DownloadsSchema>;

  constructor() {
    this.store = new Store<DownloadsSchema>({
      name: 'downloads',
      defaults: { items: [] }
    });
  }

  public load(): DownloadItemRecord[] {
    try {
      const raw = this.store.get('items');
      if (!Array.isArray(raw)) return [];
      return raw.map((item) => ({
        ...item,
        state:
          item.state === 'progressing' || item.state === 'paused'
            ? 'interrupted'
            : item.state
      }));
    } catch {
      return [];
    }
  }

  public save(items: DownloadItemRecord[]): void {
    const persistent = items.filter((i) => !i.isIncognito).slice(0, MAX_DOWNLOADS);
    this.store.set('items', persistent);
  }
}
