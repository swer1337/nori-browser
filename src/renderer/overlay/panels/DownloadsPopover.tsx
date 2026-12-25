import { useEffect, useState } from 'react';
import type { DownloadItemRecord } from '@shared/types/download';
import { Icon } from '../../design-system/Icon';

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 Б';
  const units = ['Б', 'КБ', 'МБ', 'ГБ'];
  const i = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  return `${(bytes / Math.pow(1024, i)).toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
}

export function DownloadsPopover() {
  const [items, setItems] = useState<DownloadItemRecord[]>([]);

  useEffect(() => {
    const api = window.noriShell;
    if (!api) return;
    void api.listDownloads().then((list) => setItems(list.slice(0, 6)));
    return api.onDownloadsChanged((list) => setItems(list.slice(0, 6)));
  }, []);

  return (
    <div className="panel-popover">
      <div className="panel-popover__header">
        <span>Загрузки</span>
        <button
          type="button"
          className="panel-link-btn"
          onClick={() => {
            void window.noriShell?.closeOverlay();
            void window.noriShell?.createTab({ url: 'nori://downloads/', active: true });
          }}
        >
          Все загрузки
        </button>
      </div>

      <div className="panel-popover__list">
        {items.length === 0 ? (
          <div className="panel-empty">
            <Icon name="download_done" size={28} />
            <span>Нет загруженных файлов</span>
          </div>
        ) : (
          items.map((item) => {
            const pct =
              item.totalBytes > 0
                ? Math.min(100, Math.round((item.receivedBytes / item.totalBytes) * 100))
                : 0;
            const active = item.state === 'progressing' || item.state === 'paused';

            return (
              <div key={item.id} className="dl-mini-row">
                <div className="dl-mini-row__icon">
                  <Icon
                    name={
                      item.state === 'completed'
                        ? 'description'
                        : item.state === 'cancelled' || item.state === 'interrupted'
                          ? 'error'
                          : 'downloading'
                    }
                    size={18}
                  />
                </div>
                <div className="dl-mini-row__info">
                  <div className="dl-mini-row__name" title={item.filename}>
                    {item.filename}
                  </div>
                  <div className="dl-mini-row__meta">
                    {item.state === 'completed'
                      ? formatBytes(item.totalBytes || item.receivedBytes)
                      : item.state === 'paused'
                        ? `Пауза · ${pct}%`
                        : item.state === 'cancelled'
                          ? 'Отменено'
                          : item.state === 'interrupted'
                            ? 'Прервано'
                            : `${formatBytes(item.receivedBytes)} / ${formatBytes(item.totalBytes)} · ${pct}%`}
                  </div>
                  {active && (
                    <div className="dl-mini-progress">
                      <div style={{ width: `${pct}%` }} />
                    </div>
                  )}
                </div>

                <div className="dl-mini-row__actions">
                  {item.state === 'progressing' && (
                    <button
                      type="button"
                      className="find-bar__btn"
                      title="Пауза"
                      onClick={() => void window.noriShell?.pauseDownload(item.id)}
                    >
                      <Icon name="pause" size={16} />
                    </button>
                  )}
                  {item.state === 'paused' && (
                    <button
                      type="button"
                      className="find-bar__btn"
                      title="Продолжить"
                      onClick={() => void window.noriShell?.resumeDownload(item.id)}
                    >
                      <Icon name="play_arrow" size={16} />
                    </button>
                  )}
                  {active && (
                    <button
                      type="button"
                      className="find-bar__btn"
                      title="Отменить"
                      onClick={() => void window.noriShell?.cancelDownload(item.id)}
                    >
                      <Icon name="close" size={16} />
                    </button>
                  )}
                  {item.state === 'completed' && (
                    <>
                      <button
                        type="button"
                        className="find-bar__btn"
                        title="Открыть файл"
                        onClick={() => void window.noriShell?.openDownload(item.id)}
                      >
                        <Icon name="open_in_new" size={16} />
                      </button>
                      <button
                        type="button"
                        className="find-bar__btn"
                        title="Показать в папке"
                        onClick={() => void window.noriShell?.showDownloadInFolder(item.id)}
                      >
                        <Icon name="folder_open" size={16} />
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
