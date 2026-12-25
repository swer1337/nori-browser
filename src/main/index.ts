import { app } from 'electron';
import { registerIpcHandlers } from './ipc/registerIpc';
import { registerNoriPrivilegedScheme } from './protocol/noriProtocol';
import { SessionManager } from './sessions/SessionManager';
import { WindowManager } from './windows/WindowManager';

registerNoriPrivilegedScheme();

// Memory & background-process optimization flags
app.commandLine.appendSwitch(
  'disable-features',
  'BackForwardCache,SpareRendererForSitePerProcess,MediaRouter'
);
app.commandLine.appendSwitch('enable-features', 'QuickIntensiveWakeUpThrottlingAfterLoading');
app.commandLine.appendSwitch('enable-low-end-device-mode');
app.commandLine.appendSwitch('num-raster-threads', '1');
app.commandLine.appendSwitch('force-gpu-mem-available-mb', '128');
app.commandLine.appendSwitch('disable-gpu-shader-disk-cache');
app.commandLine.appendSwitch('disable-site-isolation-trials');
app.commandLine.appendSwitch('process-per-site');
app.commandLine.appendSwitch('renderer-process-limit', '3');
app.commandLine.appendSwitch('js-flags', '--max-semi-space-size=4 --optimize-for-size');
app.commandLine.appendSwitch('disk-cache-size', String(50 * 1024 * 1024));
app.commandLine.appendSwitch('media-cache-size', String(25 * 1024 * 1024));
app.commandLine.appendSwitch('disable-background-networking');
app.commandLine.appendSwitch('disable-component-update');
app.commandLine.appendSwitch('disable-default-apps');
app.commandLine.appendSwitch('disable-sync');
app.commandLine.appendSwitch('disable-domain-reliability');

const gotSingleInstanceLock = app.requestSingleInstanceLock();

if (!gotSingleInstanceLock) {
  app.quit();
} else {
  const sessionManager = new SessionManager();
  const windowManager = new WindowManager(sessionManager);

  app.on('second-instance', () => {
    const existing = windowManager.getFirstWindow();
    if (existing) {
      if (existing.win.isMinimized()) existing.win.restore();
      existing.win.focus();
    } else {
      windowManager.createInitialWindow();
    }
  });

  app.whenReady().then(async () => {
    registerIpcHandlers(windowManager);
    await windowManager.initExtensions();
    windowManager.createInitialWindow();

    app.on('activate', () => {
      if (windowManager.getCount() === 0) {
        windowManager.createInitialWindow();
      }
    });
  });

  app.on('before-quit', () => {
    windowManager.handleBeforeQuit();
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });
}
