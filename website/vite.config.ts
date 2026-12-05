import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  base: '/BashaCare/',
  build: {
    outDir: '../docs',
    emptyOutDir: true,
  },
});
