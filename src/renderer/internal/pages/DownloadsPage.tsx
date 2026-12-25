import { useEffect, useMemo, useState } from 'react';
import { NORI_PAGES } from '@shared/constants/urls';
import type { DownloadItemRecord } from '@shared/types/download';
import { Button, IconButton } from '../../design-system/Button';
import { Icon } from '../../design-system/Icon';

type DownloadFilter = 'all' | 'active' | 'completed';

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 Б';
  const units = ['Б', 'КБ', 'МБ', 'ГБ'];
  const i = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  return `${(bytes / Math.pow(1024, i)).toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
}

export function DownloadsPage() {
  const [items, setItems] = useState<DownloadItemRecord[]>([]);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<DownloadFilter>('all');

  useEffect(() => {
    const api = window.noriInternal;
    if (!api) return;
    void api.listDownloads().then((list) => setItems(list));
    return api.onDownloadsChanged((list) => setItems(list));
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (filter === 'active' && item.state !== 'progressing' && item.state !== 'paused') {
        return false;
      }
      if (filter === 'completed' && item.state !== 'completed') return false;
      if (q) {
        return (
          item.filename.toLowerCase().includes(q) || item.url.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [items, search, filter]);

  return (
    <div className="internal-layout">
      <aside className="internal-sidebar">
        <div className="internal-sidebar__brand">
          <span className="internal-sidebar__dot" />
          <span>Загрузки</span>
        </div>

        <nav className="internal-sidebar__nav">
          {(
            [
              { id: 'all', label: 'Все файлы', icon: 'download' },
              { id: 'active', label: 'Активные', icon: 'downloading' },
              { id: 'completed', label: 'Завершённые', icon: 'download_done' }
            ] as Array<{ id: DownloadFilter; label: string; icon: string }>
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={`internal-nav-item ${
                filter === tab.id ? 'internal-nav-item--active' : ''
              }`}
              onClick={() => setFilter(tab.id)}
            >
              <Icon name={tab.icon} size={18} filled={filter === tab.id} />
              <span>{tab.label}</span>
            </button>
          ))}
        </nav>

        <div className="internal-sidebar__footer">
          {NORI_PAGES.filter((p) => p.key !== 'downloads').map((page) => (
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
            <h1 className="settings-title">Загрузки</h1>
            <Button
              variant="tonal"
              icon="clear_all"
              onClick={() => void window.noriInternal?.clearFinishedDownloads()}
            >
              Очистить завершённые
            </Button>
          </div>

          <div className="settings-card">
            <div className="search-bar-inline">
              <Icon name="search" size={18} />
              <input
                type="text"
                placeholder="Поиск по загрузкам..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              {search && (
                <IconButton icon="close" size={28} iconSize={16} onClick={() => setSearch('')} />
              )}
            </div>
          </div>

          <div className="settings-card">
            {filtered.length === 0 ? (
              <div className="empty-state">
                <Icon name="download_done" size={38} />
                <p>{search ? 'Файлы не найдены' : 'Список загрузок пуст'}</p>
              </div>
            ) : (
              <div className="list-rows">
                {filtered.map((item) => {
                  const pct =
                    item.totalBytes > 0
                      ? Math.min(100, Math.round((item.receivedBytes / item.totalBytes) * 100))
                      : 0;
                  const active = item.state === 'progressing' || item.state === 'paused';

                  return (
                    <div key={item.id} className="download-card-row">
                      <div className="list-row__icon">
                        <Icon
                          name={
                            item.state === 'completed'
                              ? 'description'
                              : item.state === 'cancelled' || item.state === 'interrupted'
                                ? 'error'
                                : 'downloading'
                          }
                          size={20}
                        />
                      </div>

                      <div className="list-row__text">
                        <div className="list-row__title">{item.filename}</div>
                        <div className="list-row__sub">
                          {item.state === 'completed'
                            ? `${formatBytes(item.totalBytes || item.receivedBytes)} · Завершено`
                            : item.state === 'paused'
                              ? `Пауза · ${pct}%`
                              : item.state === 'cancelled'
                                ? 'Отменено'
                                : item.state === 'interrupted'
                                  ? 'Прервано'
                                  : `${formatBytes(item.receivedBytes)} / ${formatBytes(item.totalBytes)} · ${pct}%`}
                        </div>
                        {active && (
                          <div className="dl-progress-bar">
                            <div style={{ width: `${pct}%` }} />
                          </div>
                        )}
                      </div>

                      <div className="list-row__actions">
                        {item.state === 'progressing' && (
                          <IconButton
                            icon="pause"
                            size={30}
                            iconSize={18}
                            title="Пауза"
                            onClick={() => void window.noriInternal?.pauseDownload(item.id)}
                          />
                        )}
                        {item.state === 'paused' && (
                          <IconButton
                            icon="play_arrow"
                            size={30}
                            iconSize={18}
                            title="Продолжить"
                            onClick={() => void window.noriInternal?.resumeDownload(item.id)}
                          />
                        )}
                        {active && (
                          <IconButton
                            icon="close"
                            size={30}
                            iconSize={18}
                            title="Отменить"
                            onClick={() => void window.noriInternal?.cancelDownload(item.id)}
                          />
                        )}
                        {item.state === 'completed' && (
                          <>
                            <IconButton
                              icon="open_in_new"
                              size={30}
                              iconSize={17}
                              title="Открыть файл"
                              onClick={() => void window.noriInternal?.openDownload(item.id)}
                            />
                            <IconButton
                              icon="folder_open"
                              size={30}
                              iconSize={17}
                              title="Показать в папке"
                              onClick={() =>
                                void window.noriInternal?.showDownloadInFolder(item.id)
                              }
                            />
                          </>
                        )}
                        <IconButton
                          icon="delete"
                          size={30}
                          iconSize={17}
                          title="Удалить из списка"
                          onClick={() => void window.noriInternal?.removeDownload(item.id)}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
