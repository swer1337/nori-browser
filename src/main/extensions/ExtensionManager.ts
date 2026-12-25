import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';
import { dialog, type BaseWindow, type Session } from 'electron';
import type { ExtensionInfo, ExtensionsState } from '@shared/types/extension';
import { ExtensionsStore, type StoredExtensionRecord } from '../storage/ExtensionsStore';

interface RawManifest {
  name?: string;
  version?: string;
  description?: string;
  manifest_version?: number;
  permissions?: string[];
  host_permissions?: string[];
  icons?: Record<string, string>;
  action?: {
    default_popup?: string;
    default_icon?: string | Record<string, string>;
  };
  browser_action?: {
    default_popup?: string;
    default_icon?: string | Record<string, string>;
  };
  options_page?: string;
  options_ui?: {
    page?: string;
  };
}

const MIME_BY_EXT: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon'
};

async function readIconAsDataUrl(extDir: string, manifest: RawManifest): Promise<string | null> {
  const candidates: Array<string | undefined> = [];

  if (manifest.icons) {
    candidates.push(
      manifest.icons['128'],
      manifest.icons['96'],
      manifest.icons['64'],
      manifest.icons['48'],
      manifest.icons['32'],
      manifest.icons['16'],
      Object.values(manifest.icons)[0]
    );
  }

  const actionIcon = manifest.action?.default_icon ?? manifest.browser_action?.default_icon;
  if (typeof actionIcon === 'string') {
    candidates.push(actionIcon);
  } else if (actionIcon && typeof actionIcon === 'object') {
    candidates.push(actionIcon['32'], actionIcon['48'], Object.values(actionIcon)[0]);
  }

  const root = resolve(extDir);
  for (const rel of candidates) {
    if (!rel) continue;
    const fullPath = resolve(root, rel.replace(/^\/+/, ''));
    if (!fullPath.startsWith(root) || !existsSync(fullPath)) continue;
    try {
      const buf = await readFile(fullPath);
      const mime = MIME_BY_EXT[extname(fullPath).toLowerCase()] ?? 'image/png';
      return `data:${mime};base64,${buf.toString('base64')}`;
    } catch {
      continue;
    }
  }

  return null;
}

async function readManifestInfo(
  record: StoredExtensionRecord,
  runtimeId: string | null,
  error: string | null
): Promise<ExtensionInfo> {
  const manifestPath = join(record.path, 'manifest.json');
  let manifest: RawManifest = {};
  let finalError = error;

  try {
    const raw = await readFile(manifestPath, 'utf-8');
    manifest = JSON.parse(raw) as RawManifest;
  } catch (err) {
    finalError =
      finalError ??
      `Не удалось прочитать manifest.json: ${err instanceof Error ? err.message : String(err)}`;
  }

  const iconDataUrl = await readIconAsDataUrl(record.path, manifest);
  const perms = new Set<string>();
  if (Array.isArray(manifest.permissions)) {
    for (const p of manifest.permissions) {
      if (typeof p === 'string') perms.add(p);
    }
  }
  if (Array.isArray(manifest.host_permissions)) {
    for (const p of manifest.host_permissions) {
      if (typeof p === 'string') perms.add(p);
    }
  }

  const popupPath =
    manifest.action?.default_popup ?? manifest.browser_action?.default_popup ?? null;
  const optionsPath = manifest.options_page ?? manifest.options_ui?.page ?? null;

  return {
    id: record.id,
    runtimeId,
    path: record.path,
    name: manifest.name || 'Без названия',
    version: manifest.version || '0.0.0',
    description: manifest.description || '',
    manifestVersion: manifest.manifest_version ?? 3,
    iconDataUrl,
    permissions: Array.from(perms),
    popupPath,
    optionsPath,
    enabled: record.enabled,
    pinned: record.pinned,
    error: finalError
  };
}

export class ExtensionManager {
  private readonly store = new ExtensionsStore();
  private readonly items = new Map<string, ExtensionInfo>();
  private records: StoredExtensionRecord[] = [];
  private ses: Session | null = null;
  private developerMode = false;

  constructor(private readonly onChange: (state: ExtensionsState) => void) {
    this.developerMode = this.store.getDeveloperMode();
    this.records = this.store.getRecords();
  }

  public async init(ses: Session): Promise<void> {
    this.ses = ses;
    for (const record of this.records) {
      await this.syncRecord(record);
    }
    this.emitChange();
  }

  public getState(): ExtensionsState {
    return {
      developerMode: this.developerMode,
      items: Array.from(this.items.values()).map((item) => ({ ...item }))
    };
  }

  public async loadUnpacked(ownerWindow: BaseWindow): Promise<ExtensionsState> {
    const result = await dialog.showOpenDialog(ownerWindow, {
      title: 'Выбрать папку распакованного расширения',
      properties: ['openDirectory']
    });

    if (result.canceled || result.filePaths.length === 0) {
      return this.getState();
    }

    const dirPath = resolve(result.filePaths[0]);
    const manifestPath = join(dirPath, 'manifest.json');
    if (!existsSync(manifestPath)) {
      await dialog.showMessageBox(ownerWindow, {
        type: 'warning',
        title: 'Nori — Расширения',
        message: 'В выбранной папке отсутствует manifest.json',
        detail: 'Выберите распакованную папку расширения Chromium (Manifest V3).'
      });
      return this.getState();
    }

    const existing = this.records.find((r) => resolve(r.path) === dirPath);
    if (existing) {
      existing.enabled = true;
      this.store.saveRecords(this.records);
      await this.syncRecord(existing);
      this.emitChange();
      return this.getState();
    }

    const record: StoredExtensionRecord = {
      id: randomUUID(),
      path: dirPath,
      enabled: true,
      pinned: true
    };
    this.records.push(record);
    this.store.saveRecords(this.records);
    await this.syncRecord(record);
    this.emitChange();
    return this.getState();
  }

  public async toggle(id: string, enabled: boolean): Promise<ExtensionsState> {
    const record = this.records.find((r) => r.id === id);
    if (!record) return this.getState();

    record.enabled = enabled;
    this.store.saveRecords(this.records);

    const prev = this.items.get(id);
    if (!enabled && prev?.runtimeId && this.ses) {
      try {
        this.ses.extensions.removeExtension(prev.runtimeId);
      } catch {
        // ignore if already unloaded
      }
      this.items.set(id, await readManifestInfo(record, null, null));
    } else {
      await this.syncRecord(record);
    }

    this.emitChange();
    return this.getState();
  }

  public async reload(id: string): Promise<ExtensionsState> {
    const record = this.records.find((r) => r.id === id);
    if (!record) return this.getState();

    const prev = this.items.get(id);
    if (prev?.runtimeId && this.ses) {
      try {
        this.ses.extensions.removeExtension(prev.runtimeId);
      } catch {
        // ignore
      }
    }

    await this.syncRecord(record);
    this.emitChange();
    return this.getState();
  }

  public remove(id: string): ExtensionsState {
    const prev = this.items.get(id);
    if (prev?.runtimeId && this.ses) {
      try {
        this.ses.extensions.removeExtension(prev.runtimeId);
      } catch {
        // ignore
      }
    }
    this.items.delete(id);
    this.records = this.records.filter((r) => r.id !== id);
    this.store.saveRecords(this.records);
    this.emitChange();
    return this.getState();
  }

  public setPinned(id: string, pinned: boolean): ExtensionsState {
    const record = this.records.find((r) => r.id === id);
    if (!record) return this.getState();
    record.pinned = pinned;
    this.store.saveRecords(this.records);

    const item = this.items.get(id);
    if (item) {
      this.items.set(id, { ...item, pinned });
    }
    this.emitChange();
    return this.getState();
  }

  public setDeveloperMode(enabled: boolean): ExtensionsState {
    this.developerMode = enabled;
    this.store.setDeveloperMode(enabled);
    this.emitChange();
    return this.getState();
  }

  public getPopupUrl(id: string): string | null {
    const item = this.items.get(id);
    if (!item || !item.enabled || !item.runtimeId || !item.popupPath) return null;
    const cleanPath = item.popupPath.replace(/^\/+/, '');
    return `chrome-extension://${item.runtimeId}/${cleanPath}`;
  }

  public getOptionsUrl(id: string): string | null {
    const item = this.items.get(id);
    if (!item || !item.enabled || !item.runtimeId || !item.optionsPath) return null;
    const cleanPath = item.optionsPath.replace(/^\/+/, '');
    return `chrome-extension://${item.runtimeId}/${cleanPath}`;
  }

  private async syncRecord(record: StoredExtensionRecord): Promise<void> {
    if (!record.enabled || !this.ses) {
      this.items.set(record.id, await readManifestInfo(record, null, null));
      return;
    }

    if (!existsSync(join(record.path, 'manifest.json'))) {
      this.items.set(
        record.id,
        await readManifestInfo(record, null, 'Папка или manifest.json не найдены на диске.')
      );
      return;
    }

    try {
      const loaded = await this.ses.extensions.loadExtension(record.path, {
        allowFileAccess: true
      });
      this.items.set(record.id, await readManifestInfo(record, loaded.id, null));
    } catch (err) {
      this.items.set(
        record.id,
        await readManifestInfo(
          record,
          null,
          err instanceof Error ? err.message : String(err)
        )
      );
    }
  }

  private emitChange(): void {
    this.onChange(this.getState());
  }
}
