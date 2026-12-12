import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

const artifact = process.env.VITE_TARGET === 'artifact'

// Für das Claude-Artefakt: keine config.js, kein Service Worker, Such-Beschreibung ergänzen
const artifactHtml: Plugin = {
  name: 'artifact-html',
  transformIndexHtml(html) {
    return html
      .replace('    <script src="./config.js"></script>\n', '')
      .replace(/ *<link rel="icon"[^>]*>\n/, '')
      .replace(/ *<link rel="apple-touch-icon"[^>]*>\n/, '')
      .replace(
        '<title>Fuck the Pouch</title>',
        '<title>Fuck the Pouch</title>\n    <meta name="claude:search" content="Fuck the Pouch: Tracker für zwei Freunde, die ihren Snus-Konsum schrittweise reduzieren. Jeder Snus wird per Knopfdruck erfasst; die App zeigt Stufenziele, Wochenduell mit Punkten, gespartes Geld und belegte Gesundheitsmeilensteine. Dunkles, futuristisches App-Design mit Ring-Anzeige, Diagrammen und Zeitleiste; ähnlich einer Rauchstopp- oder Habit-Tracker-App." />',
      )
  },
}

export default defineConfig({
  base: artifact ? './' : process.env.VITE_BASE || '/',
  publicDir: artifact ? false : 'public',
  build: { outDir: artifact ? 'dist-artifact' : 'dist' },
  plugins: artifact
    ? [react(), artifactHtml]
    : [
        react(),
        VitePWA({
          registerType: 'autoUpdate',
          includeAssets: ['icon.svg', 'apple-touch-icon.png'],
          workbox: {
            globPatterns: ['**/*.{js,css,html,svg,png}'],
            globIgnores: ['config.js'],
            runtimeCaching: [{ urlPattern: /\/config\.js$/, handler: 'NetworkFirst', options: { cacheName: 'config' } }],
          },
          manifest: {
            name: 'Fuck the Pouch',
            short_name: 'Fuck the Pouch',
            description: 'Snus reduzieren oder aufhören – Geld, Gesundheit und Fortschritt im Blick.',
            lang: 'de',
            start_url: './',
            scope: './',
            display: 'standalone',
            orientation: 'portrait',
            background_color: '#05070d',
            theme_color: '#05070d',
            icons: [
              { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
              { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
              { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
            ],
          },
        }),
      ],
})
