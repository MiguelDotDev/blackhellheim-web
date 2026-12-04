import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { runInNewContext } from 'node:vm'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

// La variante de reversión también debe pasar el CI: las pruebas se adaptan al interruptor.
const revertido = /^const REVERTIR_SW = true\b/m.test(readFileSync('vite.config.ts', 'utf8'))
const salida = mkdtempSync(join(tmpdir(), 'bhh-sw-'))
let sw = ''
beforeAll(() => {
  execFileSync(process.execPath, ['node_modules/vite/bin/vite.js', 'build', '--outDir', salida, '--emptyOutDir'], {
    env: { ...process.env, NODE_ENV: 'production' },
  })
  sw = readFileSync(join(salida, 'sw.js'), 'utf8')
}, 60_000)
afterAll(() => rmSync(salida, { recursive: true, force: true }))

/** Ejecuta el sw.js real con un entorno mínimo para ver qué peticiones intercepta. */
function ejecutar() {
  const origen = 'https://tienda.test'
  const oyentes: Record<string, ((e: unknown) => void)[]> = {}
  class FetchEvent {}
  class Peticion extends Request {
    constructor(url: string | Request, o?: RequestInit) {
      super(typeof url === 'string' ? new URL(url, origen) : url, o)
    }
  }
  const almacen = { match: async () => new Response(), keys: async () => [], delete: async () => true, put: async () => {} }
  const propio = {
    addEventListener: (t: string, f: (e: unknown) => void) => (oyentes[t] ??= []).push(f),
    skipWaiting: vi.fn(),
    clients: { claim: vi.fn() },
    registration: { scope: `${origen}/` },
    caches: { open: async () => almacen, keys: async () => [], match: async () => new Response(), delete: async () => true },
    location: new URL(`${origen}/sw.js`),
  }
  runInNewContext(sw, { ...propio, self: propio, URL, Request: Peticion, Response, Headers, FetchEvent, console })
  const emitir = (t: string, e: object) => oyentes[t]?.forEach((f) => f({ waitUntil: (p: Promise<unknown>) => p.catch(() => {}), ...e }))
  const intercepta = (ruta: string, mode: string, method = 'GET') => {
    const respondWith = vi.fn((p: Promise<unknown>) => void p.catch(() => {}))
    emitir('fetch', Object.assign(new FetchEvent(), { request: { url: new URL(ruta, origen).href, method, mode }, respondWith, waitUntil: () => {} }))
    return respondWith.mock.calls.length > 0
  }
  return { propio, emitir, intercepta }
}

const precache = () => [...sw.matchAll(/url:"([^"]+)"/g)].map((m) => m[1]!)

describe('service worker generado', () => {
  it('el interruptor de reversión existe', () => {
    expect(readFileSync('vite.config.ts', 'utf8')).toMatch(/^const REVERTIR_SW = (true|false)\b/m)
  })
  it('es un solo archivo sw.js en la raíz (cubierto por la regla no-cache de nginx)', () => {
    expect(readdirSync(salida).filter((f) => f.endsWith('.js'))).toEqual(['sw.js'])
  })
  it('no usa el manifiesto del plugin: queda el estático', () => {
    expect(readFileSync(join(salida, 'manifest.webmanifest'), 'utf8')).toBe(readFileSync('public/manifest.webmanifest', 'utf8'))
    expect(readFileSync(join(salida, 'index.html'), 'utf8').match(/rel="manifest"/g)).toHaveLength(1)
  })
  it.runIf(!revertido)('precachea solo la interfaz: nada de /api, otros orígenes ni imágenes de catálogo', () => {
    const urls = precache()
    expect(urls).toContain('index.html')
    expect(urls.some((u) => /^assets\/index-.+\.js$/.test(u))).toBe(true)
    expect(urls.some((u) => /^assets\/inter-latin-wght.+\.woff2$/.test(u))).toBe(true)
    for (const u of urls) expect(u).toMatch(/^(index\.html|manifest\.webmanifest|favicon\.svg|iconos\/[\w-]+\.png|assets\/[\w-]+\.(js|css)|assets\/[\w-]*latin[\w-]*\.woff2)$/)
  })
  it.runIf(!revertido)('respaldo de navegación: las rutas de la app sí; /api nunca, ni navegando', () => {
    const { intercepta } = ejecutar()
    for (const ruta of ['/', '/catalogo/una-playera', '/checkout', '/pedidos/1', '/apis']) expect(intercepta(ruta, 'navigate'), ruta).toBe(true)
    for (const ruta of ['/api', '/api/', '/api?x=1', '/api/salud', '/api/auth/renovar', '/api/pedidos/1', '/api/admin/pedidos', '/api/index.html']) {
      expect(intercepta(ruta, 'navigate'), ruta).toBe(false)
      expect(intercepta(ruta, 'cors'), ruta).toBe(false)
      expect(intercepta(ruta, 'cors', 'POST'), ruta).toBe(false)
    }
  })
  it.runIf(!revertido)('sin cachés en ejecución: solo responde lo precacheado', () => {
    const { intercepta } = ejecutar()
    expect(intercepta('/favicon.svg', 'cors')).toBe(true)
    expect(intercepta('/otro.json', 'cors')).toBe(false)
    expect(intercepta('https://cuenta.blob.core.windows.net/arte/x.png', 'no-cors')).toBe(false)
  })
  it.runIf(!revertido)('no toma el control sin permiso: skipWaiting solo por mensaje y sin clients.claim', () => {
    const { emitir, propio } = ejecutar()
    emitir('activate', {})
    expect(propio.skipWaiting).not.toHaveBeenCalled()
    expect(propio.clients.claim).not.toHaveBeenCalled()
    emitir('message', { data: { type: 'SKIP_WAITING' } })
    expect(propio.skipWaiting).toHaveBeenCalledOnce()
  })
  it.runIf(revertido)('la variante de reversión se desregistra y borra las cachés', () => {
    expect(sw).toContain('self.registration.unregister()')
    expect(sw).toContain('self.caches.delete')
  })
})
