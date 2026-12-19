import { defineConfig } from 'vite'
import { svelte } from '@sveltejs/vite-plugin-svelte'
import { VitePWA } from 'vite-plugin-pwa'
import { resolve } from 'path'

export default defineConfig({
  base: './',
  server: {
    port: 5173,
    host: true,
  },
  build: {
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        v1: resolve(import.meta.dirname, 'v1/index.html'),
        v2: resolve(import.meta.dirname, 'v2/index.html'),
        v3: resolve(import.meta.dirname, 'v3/index.html'),
        develop: resolve(import.meta.dirname, 'develop/index.html')
      }
    }
  },
  plugins: [
    svelte(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: [
        'favicon.svg',
        'apple-touch-icon.png',
        'pwa-192x192.png',
        'pwa-512x512.png',
        'manifest-penguin.webmanifest',
        'manifest-otter.webmanifest',
        'manifest-owl.webmanifest',
        'manifest-rocket.webmanifest',
        'manifest-fox.webmanifest',
        'pwa/penguin-180.png',
        'pwa/penguin-192.png',
        'pwa/penguin-512.png',
        'pwa/otter-180.png',
        'pwa/otter-192.png',
        'pwa/otter-512.png',
        'pwa/owl-180.png',
        'pwa/owl-192.png',
        'pwa/owl-512.png',
        'pwa/rocket-180.png',
        'pwa/rocket-192.png',
        'pwa/rocket-512.png',
        'pwa/fox-180.png',
        'pwa/fox-192.png',
        'pwa/fox-512.png',
        'audio/milestone-zahlenheld.mp3',
        'audio/milestone-1x1.mp3',
        'audio/derive-help-intro.mp3',
        'audio/derive-help-step1.mp3',
        'audio/derive-help-step2.mp3',
        'audio/derive-help-step3.mp3'
      ],
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,webmanifest,mp3}'],
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true
      },
      manifest: false
    })
  ]
})

