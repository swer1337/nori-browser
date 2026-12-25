import { useCallback, useEffect, useMemo, useState } from 'react';
import { NORI_PAGES } from '@shared/constants/urls';
import type {
  HistoryClearRange,
  HistoryDateFilter,
  HistoryEntry
} from '@shared/types/history';
import { Button, IconButton } from '../../design-system/Button';
import { Dialog } from '../../design-system/Dialog';
import { Icon } from '../../design-system/Icon';

const DATE_FILTERS: Array<{ id: HistoryDateFilter; label: string }> = [
  { id: 'all', label: 'Все' },
  { id: 'today', label: 'Сегодня' },
  { id: 'yesterday', label: 'Вчера' },
  { id: 'week', label: 'За неделю' },
  { id: 'month', label: 'За месяц' }
];

function formatDayGroup(ts: number): string {
  const date = new Date(ts);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);

  if (ts >= today.getTime()) return 'Сегодня';
  if (ts >= yesterday.getTime()) return 'Вчера';

  return date.toLocaleDateString('ru-RU', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: date.getFullYear() === today.getFullYear() ? undefined : 'numeric'
  });
}

export function HistoryPage() {
  const [entries, setEntries] = useState<HistoryEntry[]>([]);
  const [search, setSearch] = useState('');
  const [dateFilter, setDateFilter] = useState<HistoryDateFilter>('all');
  const [clearOpen, setClearOpen] = useState(false);
  const [clearRange, setClearRange] = useState<HistoryClearRange>('hour');

  const loadHistory = useCallback(async (): Promise<void> => {
    const api = window.noriInternal;
    if (!api) return;
    const rows = await api.queryHistory({ search, dateFilter, limit: 500 });
    setEntries(rows);
  }, [search, dateFilter]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadHistory();
    }, 120);
    return () => window.clearTimeout(timer);
  }, [loadHistory]);

  const grouped = useMemo(() => {
    const map = new Map<string, HistoryEntry[]>();
    for (const entry of entries) {
      const label = formatDayGroup(entry.visitedAt);
      const bucket = map.get(label);
      if (bucket) {
        bucket.push(entry);
      } else {
        map.set(label, [entry]);
      }
    }
    return Array.from(map.entries());
  }, [entries]);

  const handleDelete = async (id: string): Promise<void> => {
    await window.noriInternal?.deleteHistoryItem(id);
    setEntries((prev) => prev.filter((e) => e.id !== id));
  };

  const handleClear = async (): Promise<void> => {
    await window.noriInternal?.clearHistory(clearRange);
    setClearOpen(false);
    void loadHistory();
  };

  return (
    <div className="internal-layout">
      <aside className="internal-sidebar">
        <div className="internal-sidebar__brand">
          <span className="internal-sidebar__dot" />
          <span>История</span>
        </div>

        <nav className="internal-sidebar__nav">
          {DATE_FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              className={`internal-nav-item ${
                dateFilter === f.id ? 'internal-nav-item--active' : ''
              }`}
              onClick={() => setDateFilter(f.id)}
            >
              <Icon name="schedule" size={18} filled={dateFilter === f.id} />
              <span>{f.label}</span>
            </button>
          ))}
        </nav>

        <div className="internal-sidebar__footer">
          {NORI_PAGES.filter((p) => p.key !== 'history').map((page) => (
            <button
              key={page.key}
              type="button"
              className="internal-nav-item internal-nav-item--subtle"
              onClick={() => void window.noriInternal?.navigate(page.url)}
            >
              <Icon name={page.icon} size={16} />
              <span>{page.title}</span>
            </button>
          ))}
        </div>
      </aside>

      <main className="settings-main">
        <div className="settings-container">
          <div className="page-header-row">
            <h1 className="settings-title">История</h1>
            <Button
              variant="tonal"
              icon="delete_sweep"
              onClick={() => setClearOpen(true)}
            >
              Очистить историю
            </Button>
          </div>

          <div className="settings-card">
            <div className="search-bar-inline">
              <Icon name="search" size={18} />
              <input
                type="text"
                placeholder="Поиск по истории..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              {search && (
                <IconButton icon="close" size={28} iconSize={16} onClick={() => setSearch('')} />
              )}
            </div>
          </div>

          {grouped.length === 0 ? (
            <div className="settings-card">
              <div className="empty-state">
                <Icon name="history" size={38} />
                <p>{search ? 'Совпадений не найдено' : 'История посещений пока пуста'}</p>
              </div>
            </div>
          ) : (
            grouped.map(([dayLabel, items]) => (
              <div key={dayLabel} className="settings-card">
                <h2 className="settings-card__heading" style={{ textTransform: 'capitalize' }}>
                  {dayLabel}
                </h2>
                <div className="list-rows">
                  {items.map((entry) => {
                    const timeStr = new Date(entry.visitedAt).toLocaleTimeString('ru-RU', {
                      hour: '2-digit',
                      minute: '2-digit'
                    });
                    return (
                      <div key={entry.id} className="list-row">
                        <span className="history-time">{timeStr}</span>
                        <button
                          type="button"
                          className="list-row__main"
                          onClick={() => void window.noriInternal?.navigate(entry.url)}
                        >
                          <span className="list-row__icon">
                            {entry.favicon ? (
                              <img src={entry.favicon} alt="" className="list-row__favicon" />
                            ) : (
                              <Icon name="public" size={16} />
                            )}
                          </span>
                          <span className="list-row__text">
                            <span className="list-row__title">{entry.title}</span>
                            <span className="list-row__sub">{entry.url}</span>
                          </span>
                        </button>
                        <div className="list-row__actions">
                          <IconButton
                            icon="delete"
                            size={30}
                            iconSize={16}
                            title="Удалить из истории"
                            onClick={() => void handleDelete(entry.id)}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>
      </main>

      <Dialog
        open={clearOpen}
        title="Очистка истории"
        onClose={() => setClearOpen(false)}
        actions={
          <>
            <Button variant="text" onClick={() => setClearOpen(false)}>
              Отмена
            </Button>
            <Button variant="filled" onClick={() => void handleClear()}>
              Очистить
            </Button>
          </>
        }
      >
        <div className="radio-list">
          {(
            [
              { value: 'hour', label: 'За последний час' },
              { value: 'day', label: 'За последние 24 часа' },
              { value: 'all', label: 'За всё время' }
            ] as Array<{ value: HistoryClearRange; label: string }>
          ).map((opt) => (
            <label key={opt.value} className="radio-row">
              <input
                type="radio"
                name="clear-range"
                checked={clearRange === opt.value}
                onChange={() => setClearRange(opt.value)}
              />
              <span className="radio-row__title">{opt.label}</span>
            </label>
          ))}
        </div>
      </Dialog>
    </div>
  );
}
