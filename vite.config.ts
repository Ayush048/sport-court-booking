import { defineConfig } from 'vite';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  plugins: [tailwindcss()],
  server: {
    fs: {
      strict: true,
      allow: ['src', 'public', 'node_modules'],
      deny: ['**/data/**', '**/.env', '**/.env.*', '**/*.{crt,pem}', '**/.git/**']
    }
  },
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  build: {
    modulePreload: false,
    rollupOptions: { output: { entryFileNames: 'app.js', assetFileNames: asset =>
      asset.names.includes('index.css') ? 'app.css' : 'assets/[name]-[hash][extname]' } }
  }
});
