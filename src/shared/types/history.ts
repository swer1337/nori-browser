export interface HistoryEntry {
  id: string;
  url: string;
  title: string;
  favicon: string | null;
  visitedAt: number;
  visitCount: number;
}

export type HistoryDateFilter = 'all' | 'today' | 'yesterday' | 'week' | 'month';

export type HistoryClearRange = 'hour' | 'day' | 'all';

export interface HistoryQuery {
  search?: string;
  dateFilter?: HistoryDateFilter;
  limit?: number;
}
