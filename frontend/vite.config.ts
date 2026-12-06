import path from 'path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import basicSsl from '@vitejs/plugin-basic-ssl';

const useHttps = process.env.VITE_HTTPS === 'true';

// MindAR 1.2.5 references Three.js's deprecated sRGBEncoding export (replaced by SRGBColorSpace in Three >= r162)
function mindarThreeCompatPlugin(): Plugin {
  return {
    name: 'mindar-three-compat',
    enforce: 'pre',
    transform(code, id) {
      if (id.includes('mind-ar') && code.includes('sRGBEncoding')) {
        return {
          code: code
            .replace(/\bsRGBEncoding\b/g, 'SRGBColorSpace')
            .replace(/\.outputEncoding\b/g, '.outputColorSpace'),
          map: null,
        };
      }
      return null;
    },
  };
}

export default defineConfig({
  plugins: [mindarThreeCompatPlugin(), react(), ...(useHttps ? [basicSsl()] : [])],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    host: true,
    port: 5173,
    proxy: {
      '/api': {
        target: process.env.VITE_BACKEND_URL || 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
    },
  },
  optimizeDeps: {
    exclude: ['mind-ar'],
  },
});
