import { readFile } from 'node:fs/promises';
import { extname, join, normalize, resolve } from 'node:path';
import { app, net, protocol, type Session } from 'electron';
import { pathToFileURL } from 'node:url';
import { NORI_SCHEME } from '@shared/constants/urls';

const MIME_BY_EXT: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.avif': 'image/avif'
};

export function getWallpapersDir(): string {
  return join(app.getPath('userData'), 'wallpapers');
}

export function registerNoriPrivilegedScheme(): void {
  protocol.registerSchemesAsPrivileged([
    {
      scheme: NORI_SCHEME,
      privileges: {
        standard: true,
        secure: true,
        supportFetchAPI: true,
        corsEnabled: true,
        stream: false
      }
    }
  ]);
}

export function setupNoriProtocolHandler(ses: Session): void {
  const rendererRoot = resolve(__dirname, '../renderer');

  ses.protocol.handle(NORI_SCHEME, async (request) => {
    const devServerUrl = process.env['ELECTRON_RENDERER_URL'];
    let parsed: URL;
    try {
      parsed = new URL(request.url);
    } catch {
      return new Response('Invalid nori:// URL', { status: 400 });
    }

    // Serve user wallpapers before dev/prod renderer routing
    if (parsed.hostname.toLowerCase() === 'wallpaper') {
      const wallpapersRoot = resolve(getWallpapersDir());
      const fileName = decodeURIComponent(parsed.pathname).replace(/^\/+/, '');
      if (!fileName || fileName.includes('..') || fileName.includes('/') || fileName.includes('\\')) {
        return new Response('Forbidden', { status: 403 });
      }
      const targetPath = resolve(wallpapersRoot, fileName);
      if (!targetPath.startsWith(wallpapersRoot)) {
        return new Response('Forbidden', { status: 403 });
      }
      try {
        const buffer = await readFile(targetPath);
        const contentType = MIME_BY_EXT[extname(targetPath).toLowerCase()] ?? 'application/octet-stream';
        return new Response(buffer, {
          status: 200,
          headers: {
            'Content-Type': contentType,
            'Cache-Control': 'no-store'
          }
        });
      } catch {
        return new Response('Wallpaper not found', { status: 404 });
      }
    }

    const pathname = parsed.pathname || '/';
    const isDocumentRoot = pathname === '/' || pathname === '' || pathname === '/index.html';

    if (devServerUrl) {
      const base = devServerUrl.replace(/\/$/, '');
      const targetUrl = isDocumentRoot
        ? `${base}/internal/index.html`
        : `${base}${pathname}${parsed.search}`;
      return net.fetch(targetUrl);
    }

    const relativePath = isDocumentRoot
      ? join('internal', 'index.html')
      : normalize(pathname.replace(/^\/+/, ''));

    const candidatePath = resolve(rendererRoot, relativePath);
    if (!candidatePath.startsWith(rendererRoot)) {
      return new Response('Forbidden', { status: 403 });
    }

    try {
      return await net.fetch(pathToFileURL(candidatePath).toString());
    } catch {
      return new Response('Not found', { status: 404 });
    }
  });
}
