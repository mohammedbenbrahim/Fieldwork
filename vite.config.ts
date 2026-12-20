import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

// Refuse private keys before Vite can inline them in browser assets.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', 'VITE_')
  for (const [name, value] of Object.entries(env)) {
    if (!value) continue
    let role = ''
    try {
      role = JSON.parse(atob(value.split('.')[1]?.replace(/-/g, '+').replace(/_/g, '/'))).role
    } catch { /* Not a legacy JWT. */ }
    if (/SERVICE_ROLE|SECRET_KEY/.test(name) || value.startsWith('sb_secret_') || role === 'service_role' ||
      (name === 'VITE_SUPABASE_ANON_KEY' && !value.startsWith('sb_publishable_') && role !== 'anon')) {
      throw new Error('Use only a Supabase publishable or legacy anon key in browser configuration.')
    }
  }
  return {
    build: {
      rollupOptions: {
        output: { manualChunks: { gsap: ['gsap'] } },
      },
    },
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        strategies: 'injectManifest',
        srcDir: 'src',
        filename: 'sw.js',
        injectManifest: {
          globPatterns: ['**/*.{js,css,html,svg,png,woff,woff2,webmanifest}'],
        },
        manifest: {
          id: '/',
          name: 'Fieldwork Task Workspace',
          short_name: 'Fieldwork',
          description: 'Plan projects and manage tasks online or offline.',
          start_url: '/',
          scope: '/',
          display: 'standalone',
          theme_color: '#111615',
          background_color: '#0b0f0e',
          icons: [
            { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
            { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
            { src: '/icon-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
        },
      }),
    ],
  }
})
