import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const port = Number(env.PORT || env.VITE_PORT || 3000);
  const host = env.HOST || env.VITE_HOST || '0.0.0.0';
  const proxyTarget = env.VITE_API_PROXY_TARGET || env.VITE_API_URL || 'http://localhost:5000';

  return {
    plugins: [react()],
    define: {
      'import.meta.env.ENABLE_IPO_PREMIUM_FEATURES': JSON.stringify(
        env.ENABLE_IPO_PREMIUM_FEATURES ??
          env.VITE_ENABLE_IPO_PREMIUM_FEATURES ??
          'false',
      ),
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
      },
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks: {
            'vendor-react': ['react', 'react-dom', 'react-router-dom'],
            'vendor-icons': ['lucide-react'],
            'vendor-network': ['axios'],
          },
        },
      },
    },
    server: {
      host,
      port,
      open: false,
      proxy: {
        '/api': {
          target: proxyTarget,
          changeOrigin: true,
          secure: false,
        },
      },
    },
    preview: {
      host,
      port: Number(env.PREVIEW_PORT || port),
    },
  };
});
