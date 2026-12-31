import localizeJsx from './scripts/localize-jsx.mjs';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

function gulyaiBridgeDevPlugin() {
  const attach = (middlewares: any) => {
    middlewares.use(async (req: any, res: any, next: any) => {
      const url = req.url || '/';
      if (url.startsWith('/api/bridge') || url === '/go' || url.startsWith('/go?') || url.startsWith('/bridge-preview/')) {
        // @ts-expect-error plain ESM serverless handler outside tsconfig include
        const mod = await import('./api/bridge.js');
        const cleanUrl = url.startsWith('/bridge-preview/') ? url.replace('/bridge-preview', '') : url;
        req.url = cleanUrl;
        return mod.default(req, res);
      }
      next();
    });
  };
  return {
    name: 'gulyai-bridge-dev',
    configureServer(server: any) {
      attach(server.middlewares);
    },
    configurePreviewServer(server: any) {
      attach(server.middlewares);
    }
  };
}

export default defineConfig({
  plugins: [react({ babel: { plugins: [localizeJsx] } }), gulyaiBridgeDevPlugin()],
  build: {
    rollupOptions: {
      output: {
        // Объединяем мелкие общие модули, когда это позволяет граф зависимостей.
        experimentalMinChunkSize: 2000,
        manualChunks(id) {
          if (id.includes('node_modules/react/') || id.includes('node_modules/react-dom/') || id.includes('node_modules/scheduler/')) {
            return 'vendor-react';
          }
          if (id.includes('node_modules/framer-motion/')) {
            return 'vendor-motion';
          }
        }
      }
    }
  },
  server: {
    port: 3000,
    host: true
  }
});
