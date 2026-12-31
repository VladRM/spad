import { defineConfig } from 'vite';
const port = Number(process.env.PORT) || 5230; // 5200 belongs to ROBOLT
export default defineConfig({
  base: './',
  cacheDir: process.env.VITE_CACHE || 'node_modules/.vite',
  server: { port, host: '127.0.0.1', strictPort: true, hmr: process.env.NO_HMR ? false : undefined },
  preview: { port, host: '127.0.0.1', strictPort: true },
  build: { target: 'es2022', chunkSizeWarningLimit: 1500, rolldownOptions: { input: ['index.html', 'joc.html'] } },
  optimizeDeps: { include: ['@mediapipe/tasks-vision', 'three', 'three/addons/loaders/GLTFLoader.js'] },
  worker: { format: 'es' },
});
