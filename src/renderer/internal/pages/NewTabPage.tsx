import { useEffect, useState, type CSSProperties, type FormEvent } from 'react';
import { getSearchEngine } from '@shared/constants/searchEngines';
import { NORI_PAGES } from '@shared/constants/urls';
import {
  getWallpaperPreset,
  SHORTCUT_ICON_OPTIONS,
  WALLPAPER_PRESETS
} from '@shared/constants/wallpapers';
import type { BrowserSettings, BrowserSettingsPatch, NewTabShortcut } from '@shared/types/settings';
import { Button, IconButton } from '../../design-system/Button';
import { Dialog } from '../../design-system/Dialog';
import { extractAccentFromImage } from '../../design-system/extractAccent';
import { Icon } from '../../design-system/Icon';
import { SegmentedButton } from '../../design-system/SegmentedButton';
import { Switch } from '../../design-system/Switch';
import { useTheme } from '../../design-system/ThemeProvider';

interface NewTabPageProps {
  settings: BrowserSettings;
  onUpdateSettings: (patch: BrowserSettingsPatch) => Promise<void>;
}

function getGreeting(hour: number): string {
  if (hour >= 5 && hour < 12) return 'Доброе утро';
  if (hour >= 12 && hour < 18) return 'Добрый день';
  if (hour >= 18 && hour < 23) return 'Добрый вечер';
  return 'Доброй ночи';
}

function normalizeShortcutUrl(raw: string): string {
  const value = raw.trim();
  if (!value) return '';
  if (/^(https?|nori):\/\//i.test(value)) return value;
  return `https://${value}`;
}

export function NewTabPage({ settings, onUpdateSettings }: NewTabPageProps) {
  const { theme, setThemeMode } = useTheme();
  const [now, setNow] = useState(() => new Date());
  const [query, setQuery] = useState('');
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [isIncognito, setIsIncognito] = useState(false);

  useEffect(() => {
    void window.noriInternal?.isIncognitoWindow().then((flag) => setIsIncognito(Boolean(flag)));
  }, []);

  // Shortcut editor state
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingShortcut, setEditingShortcut] = useState<NewTabShortcut | null>(null);
  const [shortcutTitle, setShortcutTitle] = useState('');
  const [shortcutUrl, setShortcutUrl] = useState('');
  const [shortcutIcon, setShortcutIcon] = useState<string>('public');

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 10_000);
    return () => window.clearInterval(timer);
  }, []);

  const searchEngine = getSearchEngine(settings.search.defaultEngineId, {
    name: settings.search.customEngineName,
    urlTemplate: settings.search.customEngineUrl
  });

  const timeString = now.toLocaleTimeString('ru-RU', {
    hour: '2-digit',
    minute: '2-digit'
  });

  const dateString = now.toLocaleDateString('ru-RU', {
    weekday: 'long',
    day: 'numeric',
    month: 'long'
  });

  const { newTab } = settings;
  const activePreset = getWallpaperPreset(newTab.wallpaperPresetId);
  const hasPhotoOrPresetBg =
    newTab.wallpaperType === 'preset' ||
    (newTab.wallpaperType === 'custom' && Boolean(newTab.customWallpaperUrl));

  const bgStyle: CSSProperties | undefined =
    newTab.wallpaperType === 'custom' && newTab.customWallpaperUrl
      ? {
          backgroundImage: `url("${newTab.customWallpaperUrl}")`,
          backgroundSize: 'cover',
          backgroundPosition: 'center'
        }
      : newTab.wallpaperType === 'preset'
        ? { backgroundImage: activePreset.gradientCss }
        : undefined;

  const handleSubmitSearch = (e: FormEvent): void => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;
    void window.noriInternal?.navigate(trimmed);
  };

  const applyAccentForWallpaper = async (
    type: BrowserSettings['newTab']['wallpaperType'],
    presetId: string,
    customUrl: string | null
  ): Promise<void> => {
    if (type === 'preset') {
      const preset = getWallpaperPreset(presetId);
      await onUpdateSettings({
        theme: { presetId: 'custom', seedHex: preset.seedHex, variant: 'tonalSpot' }
      });
    } else if (type === 'custom' && customUrl) {
      const extracted = await extractAccentFromImage(customUrl);
      if (extracted) {
        await onUpdateSettings({
          theme: { presetId: 'custom', seedHex: extracted, variant: 'tonalSpot' }
        });
      }
    }
  };

  const handleSelectWallpaperPreset = async (presetId: string): Promise<void> => {
    await onUpdateSettings({
      newTab: { wallpaperType: 'preset', wallpaperPresetId: presetId }
    });
    if (settings.theme.autoAccentFromWallpaper) {
      await applyAccentForWallpaper('preset', presetId, newTab.customWallpaperUrl);
    }
  };

  const handlePickCustomWallpaper = async (): Promise<void> => {
    const pickedUrl = await window.noriInternal?.pickWallpaper();
    if (!pickedUrl) return;
    if (settings.theme.autoAccentFromWallpaper) {
      const extracted = await extractAccentFromImage(pickedUrl);
      if (extracted) {
        await onUpdateSettings({
          theme: { presetId: 'custom', seedHex: extracted, variant: 'tonalSpot' }
        });
      }
    }
  };

  const handleToggleAutoAccent = async (checked: boolean): Promise<void> => {
    await onUpdateSettings({ theme: { autoAccentFromWallpaper: checked } });
    if (checked) {
      await applyAccentForWallpaper(
        newTab.wallpaperType,
        newTab.wallpaperPresetId,
        newTab.customWallpaperUrl
      );
    }
  };

  const openAddShortcut = (): void => {
    setEditingShortcut(null);
    setShortcutTitle('');
    setShortcutUrl('');
    setShortcutIcon('public');
    setEditorOpen(true);
  };

  const openEditShortcut = (item: NewTabShortcut): void => {
    setEditingShortcut(item);
    setShortcutTitle(item.title);
    setShortcutUrl(item.url);
    setShortcutIcon(item.icon);
    setEditorOpen(true);
  };

  const saveShortcut = async (): Promise<void> => {
    const title = shortcutTitle.trim();
    const url = normalizeShortcutUrl(shortcutUrl);
    if (!title || !url) return;

    const current = newTab.shortcuts;
    const updated = editingShortcut
      ? current.map((s) =>
          s.id === editingShortcut.id ? { ...s, title, url, icon: shortcutIcon } : s
        )
      : [
          ...current,
          { id: `sc-${Date.now()}`, title, url, icon: shortcutIcon }
        ];

    await onUpdateSettings({ newTab: { shortcuts: updated } });
    setEditorOpen(false);
  };

  const deleteShortcut = async (id: string): Promise<void> => {
    const updated = newTab.shortcuts.filter((s) => s.id !== id);
    await onUpdateSettings({ newTab: { shortcuts: updated } });
    setEditorOpen(false);
  };

  return (
    <div
      className={`newtab ${hasPhotoOrPresetBg ? 'newtab--with-wallpaper' : ''}`}
      style={bgStyle}
    >
      {hasPhotoOrPresetBg && <div className="newtab__scrim" aria-hidden="true" />}

      <div className="newtab__top-actions">
        <IconButton
          icon={theme.isDark ? 'light_mode' : 'dark_mode'}
          title={theme.isDark ? 'Светлая тема' : 'Тёмная тема'}
          onClick={() => void setThemeMode(theme.isDark ? 'light' : 'dark')}
        />
        <IconButton
          icon="settings"
          title="Настройки"
          onClick={() => void window.noriInternal?.navigate('nori://settings/')}
        />
      </div>

      <main className="newtab__center">
        {(newTab.showClock || newTab.showGreeting) && (
          <div className="newtab__hero">
            {isIncognito && (
              <div className="internal-pill" style={{ marginBottom: 8 }}>
                <Icon name="visibility_off" size={16} />
                <span>Режим инкогнито — история и cookies не сохраняются</span>
              </div>
            )}
            {newTab.showClock && (
              <>
                <div className="newtab__clock">{timeString}</div>
                <div className="newtab__date">{dateString}</div>
              </>
            )}
            {newTab.showGreeting && (
              <h1 className="newtab__greeting">{getGreeting(now.getHours())}</h1>
            )}
          </div>
        )}

        <form className="newtab__search" onSubmit={handleSubmitSearch}>
          <Icon name="search" size={20} className="newtab__search-icon" />
          <input
            type="text"
            className="newtab__search-input"
            value={query}
            placeholder={`Поиск в ${searchEngine.name} или адрес сайта...`}
            aria-label="Поиск"
            autoFocus
            onChange={(e) => setQuery(e.target.value)}
          />
          {query.trim() && (
            <button type="submit" className="newtab__search-submit" title="Перейти">
              <Icon name="arrow_forward" size={18} />
            </button>
          )}
        </form>

        {newTab.showShortcuts && (
          <section className="newtab__grid" aria-label="Быстрый доступ">
            {newTab.shortcuts.map((item) => (
              <div key={item.id} className="shortcut-tile-wrap">
                <button
                  type="button"
                  className="shortcut-tile"
                  onClick={() => void window.noriInternal?.navigate(item.url)}
                >
                  <span className="shortcut-tile__icon">
                    <Icon name={item.icon} size={22} />
                  </span>
                  <span className="shortcut-tile__title">{item.title}</span>
                </button>
                <button
                  type="button"
                  className="shortcut-tile__edit"
                  title="Изменить плитку"
                  aria-label={`Изменить ${item.title}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    openEditShortcut(item);
                  }}
                >
                  <Icon name="more_vert" size={14} />
                </button>
              </div>
            ))}

            {newTab.shortcuts.length < 16 && (
              <button
                type="button"
                className="shortcut-tile shortcut-tile--add"
                onClick={openAddShortcut}
              >
                <span className="shortcut-tile__icon shortcut-tile__icon--add">
                  <Icon name="add" size={22} />
                </span>
                <span className="shortcut-tile__title">Добавить</span>
              </button>
            )}
          </section>
        )}

        <nav className="newtab__pills" aria-label="Разделы Nori">
          {NORI_PAGES.filter((p) => p.key !== 'newtab').map((page) => (
            <button
              key={page.key}
              type="button"
              className="internal-pill"
              onClick={() => void window.noriInternal?.navigate(page.url)}
            >
              <Icon name={page.icon} size={16} />
              <span>{page.title}</span>
            </button>
          ))}
        </nav>
      </main>

      <button
        type="button"
        className="newtab__customize-fab"
        onClick={() => setCustomizeOpen(true)}
      >
        <Icon name="tune" size={18} />
        <span>Настроить</span>
      </button>

      {/* Customize New Tab Dialog */}
      <Dialog
        open={customizeOpen}
        title="Настройка новой вкладки"
        onClose={() => setCustomizeOpen(false)}
        maxWidth={540}
        actions={
          <Button variant="filled" onClick={() => setCustomizeOpen(false)}>
            Готово
          </Button>
        }
      >
        <div className="nt-custom-section">
          <div className="nt-custom-label">Тип фона</div>
          <SegmentedButton
            value={newTab.wallpaperType}
            onChange={(type) => {
              void onUpdateSettings({ newTab: { wallpaperType: type } });
              if (settings.theme.autoAccentFromWallpaper && type !== 'gradient') {
                void applyAccentForWallpaper(
                  type,
                  newTab.wallpaperPresetId,
                  newTab.customWallpaperUrl
                );
              }
            }}
            options={[
              { value: 'gradient', label: 'M3-фон', icon: 'auto_awesome' },
              { value: 'preset', label: 'Пресеты', icon: 'gradient' },
              { value: 'custom', label: 'Свои обои', icon: 'image' }
            ]}
          />
        </div>

        {newTab.wallpaperType === 'preset' && (
          <div className="nt-custom-section">
            <div className="nt-custom-label">Встроенные обои</div>
            <div className="wallpaper-grid">
              {WALLPAPER_PRESETS.map((preset) => {
                const selected = newTab.wallpaperPresetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    className={`wallpaper-card ${selected ? 'wallpaper-card--active' : ''}`}
                    style={{ backgroundImage: preset.gradientCss }}
                    onClick={() => void handleSelectWallpaperPreset(preset.id)}
                  >
                    <span className="wallpaper-card__label">{preset.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {newTab.wallpaperType === 'custom' && (
          <div className="nt-custom-section">
            <div className="nt-custom-label">Пользовательское изображение</div>
            <div className="nt-custom-row">
              <Button variant="tonal" icon="upload" onClick={() => void handlePickCustomWallpaper()}>
                Выбрать файл
              </Button>
              {newTab.customWallpaperUrl && (
                <Button
                  variant="text"
                  icon="delete"
                  onClick={() => void window.noriInternal?.clearWallpaper()}
                >
                  Убрать обои
                </Button>
              )}
            </div>
          </div>
        )}

        <div className="setting-row setting-row--compact">
          <div className="setting-row__info">
            <div className="setting-row__title">Подбирать акцент по обоям</div>
            <div className="setting-row__desc">
              Автоматически извлекает seed-цвет M3 из выбранного фона
            </div>
          </div>
          <Switch
            checked={settings.theme.autoAccentFromWallpaper}
            onChange={(checked) => void handleToggleAutoAccent(checked)}
            ariaLabel="Подбирать акцент по обоям"
          />
        </div>

        <div className="nt-custom-divider" />

        <div className="setting-row setting-row--compact">
          <div className="setting-row__info">
            <div className="setting-row__title">Показывать часы и дату</div>
          </div>
          <Switch
            checked={newTab.showClock}
            onChange={(checked) => void onUpdateSettings({ newTab: { showClock: checked } })}
          />
        </div>

        <div className="setting-row setting-row--compact">
          <div className="setting-row__info">
            <div className="setting-row__title">Показывать приветствие</div>
          </div>
          <Switch
            checked={newTab.showGreeting}
            onChange={(checked) => void onUpdateSettings({ newTab: { showGreeting: checked } })}
          />
        </div>

        <div className="setting-row setting-row--compact">
          <div className="setting-row__info">
            <div className="setting-row__title">Показывать плитки быстрого доступа</div>
          </div>
          <Switch
            checked={newTab.showShortcuts}
            onChange={(checked) => void onUpdateSettings({ newTab: { showShortcuts: checked } })}
          />
        </div>
      </Dialog>

      {/* Add/Edit Shortcut Dialog */}
      <Dialog
        open={editorOpen}
        title={editingShortcut ? 'Изменить плитку' : 'Добавить плитку'}
        onClose={() => setEditorOpen(false)}
        actions={
          <>
            {editingShortcut && (
              <Button
                variant="text"
                icon="delete"
                style={{ marginRight: 'auto', color: 'var(--md-sys-color-error)' }}
                onClick={() => void deleteShortcut(editingShortcut.id)}
              >
                Удалить
              </Button>
            )}
            <Button variant="text" onClick={() => setEditorOpen(false)}>
              Отмена
            </Button>
            <Button
              variant="filled"
              disabled={!shortcutTitle.trim() || !shortcutUrl.trim()}
              onClick={() => void saveShortcut()}
            >
              Сохранить
            </Button>
          </>
        }
      >
        <label className="field">
          <span className="field__label">Название</span>
          <input
            type="text"
            className="field__input"
            placeholder="Например, GitHub"
            value={shortcutTitle}
            onChange={(e) => setShortcutTitle(e.target.value)}
          />
        </label>

        <label className="field">
          <span className="field__label">Адрес (URL)</span>
          <input
            type="text"
            className="field__input"
            placeholder="https://example.com"
            value={shortcutUrl}
            onChange={(e) => setShortcutUrl(e.target.value)}
          />
        </label>

        <div className="field">
          <span className="field__label">Иконка</span>
          <div className="icon-picker">
            {SHORTCUT_ICON_OPTIONS.map((iconName) => (
              <button
                key={iconName}
                type="button"
                className={`icon-picker__item ${
                  shortcutIcon === iconName ? 'icon-picker__item--active' : ''
                }`}
                onClick={() => setShortcutIcon(iconName)}
                aria-label={iconName}
              >
                <Icon name={iconName} size={20} />
              </button>
            ))}
          </div>
        </div>
      </Dialog>
    </div>
  );
}
