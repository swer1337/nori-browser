import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'electron-vite';
import react from '@vitejs/plugin-react';
import type { Plugin } from 'vite';

function isolatePreloadSharedPlugin(): Plugin {
  return {
    name: 'isolate-preload-shared',
    enforce: 'pre',
    async resolveId(source, importer, options) {
      if (!importer || source === 'electron' || source.includes('?preload=')) return null;
      const resolved = await this.resolve(source, importer, { ...options, skipSelf: true });
      if (!resolved || resolved.external) return resolved;
      const normalized = resolved.id.replace(/\\/g, '/');
      if (!normalized.includes('/src/shared/')) return resolved;
      return `${resolved.id}?preload=${encodeURIComponent(importer)}`;
    },
    load(id) {
      const idx = id.indexOf('?preload=');
      if (idx === -1) return null;
      return readFileSync(id.slice(0, idx), 'utf-8');
    }
  };
}

export default defineConfig({
  main: {
    resolve: {
      alias: {
        '@shared': resolve(__dirname, 'src/shared')
      }
    },
    build: {
      externalizeDeps: {
        exclude: ['electron-store', '@material/material-color-utilities']
      }
    }
  },
  preload: {
    plugins: [isolatePreloadSharedPlugin()],
    resolve: {
      alias: {
        '@shared': resolve(__dirname, 'src/shared')
      }
    },
    build: {
      externalizeDeps: false,
      rollupOptions: {
        input: {
          shell: resolve(__dirname, 'src/preload/shell.ts'),
          internal: resolve(__dirname, 'src/preload/internal.ts')
        }
      }
    }
  },
  renderer: {
    root: resolve(__dirname, 'src/renderer'),
    resolve: {
      alias: {
        '@shared': resolve(__dirname, 'src/shared'),
        '@renderer': resolve(__dirname, 'src/renderer')
      }
    },
    plugins: [react()],
    build: {
      rollupOptions: {
        input: {
          shell: resolve(__dirname, 'src/renderer/shell/index.html'),
          overlay: resolve(__dirname, 'src/renderer/overlay/index.html'),
          internal: resolve(__dirname, 'src/renderer/internal/index.html')
        }
      }
    }
  }
});
