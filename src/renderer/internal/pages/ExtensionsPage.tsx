import { useEffect, useMemo, useState } from 'react';
import { NORI_PAGES } from '@shared/constants/urls';
import type { ExtensionInfo, ExtensionsState } from '@shared/types/extension';
import { Button, IconButton } from '../../design-system/Button';
import { Dialog } from '../../design-system/Dialog';
import { Icon } from '../../design-system/Icon';
import { Switch } from '../../design-system/Switch';

export function ExtensionsPage() {
  const [state, setState] = useState<ExtensionsState>({ developerMode: false, items: [] });
  const [search, setSearch] = useState('');
  const [isIncognito, setIsIncognito] = useState(false);
  const [removeTarget, setRemoveTarget] = useState<ExtensionInfo | null>(null);

  useEffect(() => {
    const api = window.noriInternal;
    if (!api) return;
    void api.isIncognitoWindow().then((flag) => setIsIncognito(Boolean(flag)));
    void api.getExtensionsState().then((st) => setState(st));
    return api.onExtensionsChanged((st) => setState(st));
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return state.items;
    return state.items.filter(
      (ext) =>
        ext.name.toLowerCase().includes(q) ||
        ext.description.toLowerCase().includes(q) ||
        ext.id.toLowerCase().includes(q)
    );
  }, [state.items, search]);

  return (
    <div className="internal-layout">
      <aside className="internal-sidebar">
        <div className="internal-sidebar__brand">
          <span className="internal-sidebar__dot" />
          <span>Расширения</span>
        </div>

        <nav className="internal-sidebar__nav">
          <div className="setting-row setting-row--compact" style={{ padding: '8px 12px' }}>
            <span style={{ fontSize: 13.5, fontWeight: 500 }}>Режим разработчика</span>
            <Switch
              checked={state.developerMode}
              onChange={(enabled) => void window.noriInternal?.setExtensionDevMode(enabled)}
              ariaLabel="Режим разработчика"
            />
          </div>
        </nav>

        <div className="internal-sidebar__footer">
          {NORI_PAGES.filter((p) => p.key !== 'extensions').map((page) => (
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
        <div className="settings-container" style={{ maxWidth: 900 }}>
          <div className="page-header-row">
            <h1 className="settings-title">Расширения</h1>
            <Button
              variant="filled"
              icon="folder_open"
              disabled={isIncognito}
              onClick={() => void window.noriInternal?.loadUnpackedExtension()}
            >
              Загрузить распакованное
            </Button>
          </div>

          {isIncognito && (
            <div className="settings-card">
              <div className="setting-row__title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Icon name="visibility_off" size={18} />
                <span>Режим инкогнито</span>
              </div>
              <div className="setting-row__desc">
                Движок Electron разрешает загрузку расширений только в постоянной (persistent) сессии. Откройте обычное окно Nori для управления расширениями.
              </div>
            </div>
          )}

          <div className="settings-card">
            <div className="search-bar-inline">
              <Icon name="search" size={18} />
              <input
                type="text"
                placeholder="Поиск по расширениям..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              {search && (
                <IconButton icon="close" size={28} iconSize={16} onClick={() => setSearch('')} />
              )}
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="settings-card">
              <div className="empty-state">
                <Icon name="extension" size={40} />
                <p>
                  {search
                    ? 'Расширения не найдены'
                    : 'Установленных расширений пока нет. Нажмите «Загрузить распакованное» и выберите папку с manifest.json.'}
                </p>
              </div>
            </div>
          ) : (
            <div className="ext-grid">
              {filtered.map((ext) => (
                <article
                  key={ext.id}
                  className={`ext-card ${ext.enabled ? '' : 'ext-card--disabled'}`}
                >
                  <div className="ext-card__top">
                    <div className="ext-card__icon">
                      {ext.iconDataUrl ? (
                        <img src={ext.iconDataUrl} alt="" />
                      ) : (
                        <Icon name="extension" size={24} />
                      )}
                    </div>

                    <div className="ext-card__head">
                      <div className="ext-card__title-row">
                        <h2 className="ext-card__name">{ext.name}</h2>
                        <span className="ext-badge">MV{ext.manifestVersion}</span>
                      </div>
                      <div className="ext-card__version">Версия {ext.version}</div>
                    </div>

                    <Switch
                      checked={ext.enabled}
                      onChange={(enabled) =>
                        void window.noriInternal?.toggleExtension(ext.id, enabled)
                      }
                      ariaLabel={`Включить ${ext.name}`}
                    />
                  </div>

                  {ext.description && <p className="ext-card__desc">{ext.description}</p>}

                  {ext.error && (
                    <div className="ext-card__error">
                      <Icon name="error" size={16} />
                      <span>{ext.error}</span>
                    </div>
                  )}

                  {ext.permissions.length > 0 && (
                    <div className="ext-perms">
                      {ext.permissions.slice(0, 6).map((perm) => (
                        <span key={perm} className="ext-perm-chip">
                          {perm}
                        </span>
                      ))}
                      {ext.permissions.length > 6 && (
                        <span className="ext-perm-chip">+{ext.permissions.length - 6}</span>
                      )}
                    </div>
                  )}

                  {state.developerMode && (
                    <div className="ext-dev-meta">
                      <div>
                        <strong>ID:</strong> {ext.runtimeId ?? 'не загружено'}
                      </div>
                      <div className="about-path">
                        <strong>Путь:</strong> {ext.path}
                      </div>
                    </div>
                  )}

                  <div className="ext-card__actions">
                    <Button
                      variant={ext.pinned ? 'tonal' : 'text'}
                      icon="push_pin"
                      style={{ height: 34, padding: '0 12px', fontSize: 12.5 }}
                      onClick={() =>
                        void window.noriInternal?.setExtensionPinned(ext.id, !ext.pinned)
                      }
                    >
                      {ext.pinned ? 'Закреплено' : 'Закрепить'}
                    </Button>

                    {ext.enabled && (
                      <Button
                        variant="text"
                        icon="refresh"
                        style={{ height: 34, padding: '0 12px', fontSize: 12.5 }}
                        onClick={() => void window.noriInternal?.reloadExtension(ext.id)}
                      >
                        Обновить
                      </Button>
                    )}

                    {ext.enabled && ext.optionsPath && (
                      <Button
                        variant="text"
                        icon="settings"
                        style={{ height: 34, padding: '0 12px', fontSize: 12.5 }}
                        onClick={() => void window.noriInternal?.openExtensionOptions(ext.id)}
                      >
                        Параметры
                      </Button>
                    )}

                    <Button
                      variant="text"
                      icon="delete"
                      style={{
                        height: 34,
                        padding: '0 12px',
                        fontSize: 12.5,
                        marginLeft: 'auto',
                        color: 'var(--md-sys-color-error)'
                      }}
                      onClick={() => setRemoveTarget(ext)}
                    >
                      Удалить
                    </Button>
                  </div>
                </article>
              ))}
            </div>
          )}

          <div className="settings-card">
            <h2 className="settings-card__heading">Совместимость расширений в Electron</h2>
            <p className="setting-row__desc" style={{ margin: 0, lineHeight: 1.55 }}>
              Nori использует нативный API <code>session.extensions.loadExtension</code> (Chromium Manifest V3):
              поддерживаются распакованные расширения, content scripts, Service Workers, <code>chrome.storage.local</code>,{' '}
              <code>chrome.runtime</code>, <code>chrome.alarms</code>, DevTools-панели и popup-окна.
              Прямая установка из Chrome Web Store (<code>.crx</code>), синхронизация Google (<code>chrome.storage.sync</code>),{' '}
              <code>chrome.sidePanel</code> и работа в окне инкогнито ограничены самим движком Electron.
            </p>
          </div>
        </div>
      </main>

      <Dialog
        open={removeTarget !== null}
        title="Удалить расширение?"
        onClose={() => setRemoveTarget(null)}
        actions={
          <>
            <Button variant="text" onClick={() => setRemoveTarget(null)}>
              Отмена
            </Button>
            <Button
              variant="filled"
              style={{
                backgroundColor: 'var(--md-sys-color-error)',
                color: 'var(--md-sys-color-on-error)'
              }}
              onClick={async () => {
                if (removeTarget) {
                  await window.noriInternal?.removeExtension(removeTarget.id);
                }
                setRemoveTarget(null);
              }}
            >
              Удалить
            </Button>
          </>
        }
      >
        <p style={{ margin: 0 }}>
          Расширение <strong>{removeTarget?.name}</strong> будет выгружено и удалено из списка Nori.
          Файлы на диске не затрагиваются.
        </p>
      </Dialog>
    </div>
  );
}
