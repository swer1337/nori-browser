import { randomUUID } from 'node:crypto';
import { shell, type DownloadItem, type Session } from 'electron';
import type { DownloadItemRecord } from '@shared/types/download';
import { DownloadsStore } from '../storage/DownloadsStore';

export class DownloadManager {
  private readonly store = new DownloadsStore();
  private readonly activeItems = new Map<string, DownloadItem>();
  private records: DownloadItemRecord[];
  private attachedSessions = new WeakSet<Session>();
  private notifyTimer: NodeJS.Timeout | null = null;

  constructor(private readonly onChange: () => void) {
    this.records = this.store.load();
  }

  public attachToSession(ses: Session, isIncognito: boolean): void {
    if (this.attachedSessions.has(ses)) return;
    this.attachedSessions.add(ses);

    ses.on('will-download', (_event, item) => {
      const id = randomUUID();
      const record: DownloadItemRecord = {
        id,
        filename: item.getFilename(),
        url: item.getURL(),
        savePath: item.getSavePath(),
        totalBytes: item.getTotalBytes(),
        receivedBytes: item.getReceivedBytes(),
        state: 'progressing',
        startedAt: Date.now(),
        completedAt: null,
        isIncognito
      };

      this.records.unshift(record);
      this.activeItems.set(id, item);
      this.emitChange(true);

      item.on('updated', (_e, state) => {
        record.filename = item.getFilename();
        record.savePath = item.getSavePath();
        record.totalBytes = item.getTotalBytes();
        record.receivedBytes = item.getReceivedBytes();
        if (item.isPaused()) {
          record.state = 'paused';
        } else if (state === 'progressing') {
          record.state = 'progressing';
        } else {
          record.state = 'interrupted';
        }
        this.emitChange(false);
      });

      item.once('done', (_e, state) => {
        this.activeItems.delete(id);
        record.savePath = item.getSavePath();
        record.totalBytes = item.getTotalBytes() || record.receivedBytes;
        record.receivedBytes = item.getReceivedBytes();
        record.completedAt = Date.now();
        if (state === 'completed') {
          record.state = 'completed';
        } else if (state === 'cancelled') {
          record.state = 'cancelled';
        } else {
          record.state = 'interrupted';
        }
        this.persist();
        this.emitChange(true);
      });
    });
  }

  public list(includeIncognito: boolean): DownloadItemRecord[] {
    return this.records
      .filter((r) => includeIncognito || !r.isIncognito)
      .map((r) => ({ ...r }));
  }

  public pause(id: string): void {
    const item = this.activeItems.get(id);
    if (item && !item.isPaused()) {
      item.pause();
      const record = this.records.find((r) => r.id === id);
      if (record) record.state = 'paused';
      this.emitChange(true);
    }
  }

  public resume(id: string): void {
    const item = this.activeItems.get(id);
    if (item && item.canResume()) {
      item.resume();
      const record = this.records.find((r) => r.id === id);
      if (record) record.state = 'progressing';
      this.emitChange(true);
    }
  }

  public cancel(id: string): void {
    const item = this.activeItems.get(id);
    if (item) {
      item.cancel();
    }
  }

  public async openFile(id: string): Promise<void> {
    const record = this.records.find((r) => r.id === id);
    if (record?.savePath) {
      await shell.openPath(record.savePath);
    }
  }

  public showInFolder(id: string): void {
    const record = this.records.find((r) => r.id === id);
    if (record?.savePath) {
      shell.showItemInFolder(record.savePath);
    }
  }

  public removeItem(id: string): void {
    const active = this.activeItems.get(id);
    if (active) {
      active.cancel();
    }
    this.activeItems.delete(id);
    this.records = this.records.filter((r) => r.id !== id);
    this.persist();
    this.emitChange(true);
  }

  public clearFinished(includeIncognito: boolean): void {
    this.records = this.records.filter((r) => {
      if (r.state === 'progressing' || r.state === 'paused') return true;
      if (!includeIncognito && r.isIncognito) return true;
      return false;
    });
    this.persist();
    this.emitChange(true);
  }

  public cleanupIncognito(): void {
    const before = this.records.length;
    this.records = this.records.filter((r) => !r.isIncognito);
    if (this.records.length !== before) {
      this.emitChange(true);
    }
  }

  private persist(): void {
    this.store.save(this.records);
  }

  private emitChange(immediate: boolean): void {
    if (immediate) {
      if (this.notifyTimer) {
        clearTimeout(this.notifyTimer);
        this.notifyTimer = null;
      }
      this.onChange();
      return;
    }

    if (this.notifyTimer) return;
    this.notifyTimer = setTimeout(() => {
      this.notifyTimer = null;
      this.onChange();
    }, 150);
  }
}
