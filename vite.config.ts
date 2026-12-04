import { fileURLToPath, URL } from 'node:url'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'

// Interruptor de reversión (docs/despliegue-azure.md): con `true` se publica un sw.js que se desinstala solo.
const REVERTIR_SW = false

export default defineConfig({
  // Principio IX: solo variables VITE_* llegan al código; nunca secretos.
  envPrefix: 'VITE_',
  define: { __REGISTRAR_SW__: JSON.stringify(!REVERTIR_SW) },
  plugins: [
    vue(),
    tailwindcss(),
    // HU-39 etapa 2a: solo la interfaz. Sin cachés en ejecución: ninguna petición a /api pasa por aquí.
    VitePWA({
      filename: 'sw.js',
      manifest: false, // el estático de public/
      injectRegister: false, // registro propio en src/aplicacion/pwa.ts
      registerType: 'prompt', // la versión nueva espera a que la usuaria acepte
      selfDestroying: REVERTIR_SW,
      includeAssets: [],
      workbox: {
        globPatterns: ['index.html', 'manifest.webmanifest', 'favicon.svg', 'iconos/*.png', 'assets/*.{js,css}', 'assets/*latin*.woff2'],
        navigateFallback: 'index.html',
        navigateFallbackDenylist: [/^\/api(\/|\?|$)/],
        cleanupOutdatedCaches: true,
        inlineWorkboxRuntime: true, // un solo archivo: sw.js
        sourcemap: false,
      },
    }),
  ],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.ts', 'tests/**/*.test.ts'],
  },
})
