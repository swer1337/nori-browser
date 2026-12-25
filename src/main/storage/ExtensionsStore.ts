import Store from 'electron-store';

export interface StoredExtensionRecord {
  id: string;
  path: string;
  enabled: boolean;
  pinned: boolean;
}

interface ExtensionsStoreSchema {
  developerMode: boolean;
  records: StoredExtensionRecord[];
}

export class ExtensionsStore {
  private readonly store: Store<ExtensionsStoreSchema>;

  constructor() {
    this.store = new Store<ExtensionsStoreSchema>({
      name: 'extensions',
      defaults: {
        developerMode: false,
        records: []
      }
    });
  }

  public getDeveloperMode(): boolean {
    return Boolean(this.store.get('developerMode'));
  }

  public setDeveloperMode(enabled: boolean): void {
    this.store.set('developerMode', enabled);
  }

  public getRecords(): StoredExtensionRecord[] {
    try {
      const raw = this.store.get('records');
      return Array.isArray(raw) ? raw.map((r) => ({ ...r })) : [];
    } catch {
      return [];
    }
  }

  public saveRecords(records: StoredExtensionRecord[]): void {
    this.store.set('records', records);
  }
}
