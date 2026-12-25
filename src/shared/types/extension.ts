export interface ExtensionInfo {
  id: string;
  runtimeId: string | null;
  path: string;
  name: string;
  version: string;
  description: string;
  manifestVersion: number;
  iconDataUrl: string | null;
  permissions: string[];
  popupPath: string | null;
  optionsPath: string | null;
  enabled: boolean;
  pinned: boolean;
  error: string | null;
}

export interface ExtensionsState {
  developerMode: boolean;
  items: ExtensionInfo[];
}
