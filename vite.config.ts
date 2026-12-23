/// <reference types="vitest/config" />
import path from 'node:path';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

function supabasePreconnectPlugin(supabaseUrl: string | undefined): Plugin {
  let origin: string | null = null;
  if (supabaseUrl) {
    try {
      const parsed = new URL(supabaseUrl.trim());
      if (parsed.protocol === 'https:') {
        origin = parsed.origin;
      }
    } catch {
      origin = null;
    }
  }

  return {
    name: 'selah-supabase-preconnect',
    transformIndexHtml(html) {
      if (!origin) {
        return html;
      }
      const tags = [
        `    <link rel="preconnect" href="${origin}" crossorigin />`,
        `    <link rel="dns-prefetch" href="${origin}" />`,
      ].join('\n');
      return html.replace('</head>', `${tags}\n  </head>`);
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');

  return {
    plugins: [
      react(),
      tailwindcss(),
      supabasePreconnectPlugin(env.VITE_SUPABASE_URL),
    ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) {
            return undefined;
          }
          if (id.includes('@supabase')) {
            return 'vendor-supabase';
          }
          if (
            id.includes('/three/') ||
            id.includes('\\three\\') ||
            id.includes('/gsap/') ||
            id.includes('\\gsap\\')
          ) {
            return 'vendor-three';
          }
          if (id.includes('/motion/') || id.includes('\\motion\\') || id.includes('framer-motion')) {
            return 'vendor-motion';
          }
          if (id.includes('@radix-ui')) {
            return 'vendor-radix';
          }
          if (
            id.includes('react-hook-form') ||
            id.includes('@hookform') ||
            id.includes('/zod/') ||
            id.includes('\\zod\\')
          ) {
            return 'vendor-forms';
          }
          if (
            id.includes('lucide-react') ||
            id.includes('date-fns') ||
            id.includes('sonner') ||
            id.includes('class-variance-authority') ||
            id.includes('clsx') ||
            id.includes('tailwind-merge')
          ) {
            return 'vendor-ui';
          }
          if (
            id.includes('react-dom') ||
            id.includes('react-router') ||
            id.includes('/react/') ||
            id.includes('\\react\\')
          ) {
            return 'vendor-react';
          }
          return undefined;
        },
      },
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: './src/test/setup.ts',
    globals: false,
    css: false,
  },
  };
});
