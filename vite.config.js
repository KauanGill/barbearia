import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// Build gera UM único dist/index.html (JS + CSS embutidos),
// que abre até com duplo clique, sem servidor.
export default defineConfig({
  base: './',
  plugins: [viteSingleFile()],
  build: { chunkSizeWarningLimit: 2000 },
  server: { port: 5173 },
});
