/// <reference types="vite/client" />

declare module '*.vue' {
  import type { DefineComponent } from 'vue'
  const componente: DefineComponent<object, object, unknown>
  export default componente
}

/** Falso cuando se publica la reversión del service worker (vite.config.ts). */
declare const __REGISTRAR_SW__: boolean

interface ImportMetaEnv {
  readonly VITE_API_URL: string
}
