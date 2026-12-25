import type { NoriInternalAPI, NoriShellAPI } from '@shared/ipc/contracts';

declare global {
  interface Window {
    noriShell?: NoriShellAPI;
    noriInternal?: NoriInternalAPI;
  }
}

export {};
