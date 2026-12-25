import { randomUUID } from 'node:crypto';
import Store from 'electron-store';
import { isNoriUrl } from '@shared/constants/urls';
import type {
  HistoryClearRange,
  HistoryEntry,
  HistoryQuery
} from '@shared/types/history';

interface HistorySchema {
  entries: HistoryEntry[];
}

const MAX_HISTORY_ENTRIES = 3000;

function startOfDay(date: Date): number {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  return copy.getTime();
}

export class HistoryStore {
  private readonly store: Store<HistorySchema>;
  private entries: HistoryEntry[];
  private saveTimer: NodeJS.Timeout | null = null;

  constructor() {
    this.store = new Store<HistorySchema>({
      name: 'history',
      defaults: { entries: [] }
    });
    this.entries = this.loadEntries();
  }

  public recordVisit(params: { url: string; title?: string; favicon?: string | null }): void {
    const url = params.url.trim();
    if (!url || isNoriUrl(url) || url.startsWith('about:') || url.startsWith('data:')) {
      return;
    }

    const now = Date.now();
    const existingIdx = this.entries.findIndex((e) => e.url === url);

    if (existingIdx !== -1) {
      const existing = this.entries[existingIdx];
      existing.visitedAt = now;
      existing.visitCount += 1;
      if (params.title && params.title.trim()) {
        existing.title = params.title.trim();
      }
      if (params.favicon) {
        existing.favicon = params.favicon;
      }
      // Move to front
      this.entries.splice(existingIdx, 1);
      this.entries.unshift(existing);
    } else {
      this.entries.unshift({
        id: randomUUID(),
        url,
        title: params.title?.trim() || url,
        favicon: params.favicon ?? null,
        visitedAt: now,
        visitCount: 1
      });
      if (this.entries.length > MAX_HISTORY_ENTRIES) {
        this.entries.length = MAX_HISTORY_ENTRIES;
      }
    }

    this.schedulePersist();
  }

  public updateMetadata(params: { url: string; title?: string; favicon?: string | null }): void {
    const entry = this.entries.find((e) => e.url === params.url);
    if (!entry) return;
    let changed = false;
    if (params.title && params.title.trim() && entry.title !== params.title.trim()) {
      entry.title = params.title.trim();
      changed = true;
    }
    if (params.favicon && entry.favicon !== params.favicon) {
      entry.favicon = params.favicon;
      changed = true;
    }
    if (changed) {
      this.schedulePersist();
    }
  }

  public query(options?: HistoryQuery): HistoryEntry[] {
    const search = options?.search?.trim().toLowerCase() ?? '';
    const dateFilter = options?.dateFilter ?? 'all';
    const limit = options?.limit ?? 500;

    const todayStart = startOfDay(new Date());
    const yesterdayStart = todayStart - 24 * 60 * 60 * 1000;
    const weekStart = todayStart - 7 * 24 * 60 * 60 * 1000;
    const monthStart = todayStart - 30 * 24 * 60 * 60 * 1000;

    const result: HistoryEntry[] = [];
    for (const entry of this.entries) {
      if (dateFilter === 'today' && entry.visitedAt < todayStart) continue;
      if (
        dateFilter === 'yesterday' &&
        (entry.visitedAt < yesterdayStart || entry.visitedAt >= todayStart)
      ) {
        continue;
      }
      if (dateFilter === 'week' && entry.visitedAt < weekStart) continue;
      if (dateFilter === 'month' && entry.visitedAt < monthStart) continue;

      if (search) {
        const hit =
          entry.title.toLowerCase().includes(search) ||
          entry.url.toLowerCase().includes(search);
        if (!hit) continue;
      }

      result.push({ ...entry });
      if (result.length >= limit) break;
    }

    return result;
  }

  public searchForOmnibox(query: string, limit = 5): HistoryEntry[] {
    const lowered = query.trim().toLowerCase();
    if (!lowered) return [];
    return this.entries
      .filter(
        (e) =>
          e.title.toLowerCase().includes(lowered) || e.url.toLowerCase().includes(lowered)
      )
      .slice(0, limit)
      .map((e) => ({ ...e }));
  }

  public deleteItem(id: string): void {
    this.entries = this.entries.filter((e) => e.id !== id);
    this.persistNow();
  }

  public clearRange(range: HistoryClearRange): void {
    const now = Date.now();
    if (range === 'all') {
      this.entries = [];
    } else if (range === 'hour') {
      const cutoff = now - 60 * 60 * 1000;
      this.entries = this.entries.filter((e) => e.visitedAt < cutoff);
    } else if (range === 'day') {
      const cutoff = now - 24 * 60 * 60 * 1000;
      this.entries = this.entries.filter((e) => e.visitedAt < cutoff);
    }
    this.persistNow();
  }

  public flush(): void {
    if (this.saveTimer) {
      clearTimeout(this.saveTimer);
      this.saveTimer = null;
      this.store.set('entries', this.entries);
    }
  }

  private loadEntries(): HistoryEntry[] {
    try {
      const raw = this.store.get('entries');
      return Array.isArray(raw) ? raw : [];
    } catch {
      return [];
    }
  }

  private schedulePersist(): void {
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => {
      this.saveTimer = null;
      this.store.set('entries', this.entries);
    }, 800);
  }

  private persistNow(): void {
    if (this.saveTimer) {
      clearTimeout(this.saveTimer);
      this.saveTimer = null;
    }
    this.store.set('entries', this.entries);
  }
}
