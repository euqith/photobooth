import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
  plugins: [react()],
  root: path.resolve(__dirname, 'src/renderer'),
  base: process.env.VITE_APP_MODE === 'cloud' ? '/' : './',
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
    },
  },
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      '/api': {
        target: 'http://localhost:4000',
        changeOrigin: true,
      },
      '/output': {
        target: 'http://localhost:4000',
        changeOrigin: true,
      },
      '/shooote-assets': {
        target: 'http://localhost:4000',
        changeOrigin: true,
      },
      '/template': {
        target: 'http://localhost:4000',
        changeOrigin: true,
      },
      '/socket.io': {
        target: 'http://localhost:4000',
        ws: true,
      },
    },
  },
  build: {
    outDir: path.resolve(
      __dirname,
      process.env.VITE_APP_MODE === 'cloud' ? 'dist/cloud-renderer' : 'dist/renderer'
    ),
    emptyOutDir: true,
  },
});
