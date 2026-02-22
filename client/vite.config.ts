import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@secret-hitler/shared': path.resolve(__dirname, '../shared/src/types/game'),
    },
  },
  server: {
    port: 5173,
  },
});
