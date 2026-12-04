import { createApp } from 'vue'
import { App } from '@/aplicacion'
import { arrancar } from '@/aplicacion/arranque'
import { enrutador } from '@/aplicacion/enrutador'
import { registrarServiceWorker } from '@/aplicacion/pwa'
import { pinia } from '@/aplicacion/proveedores/pinia'
import '@/aplicacion/estilos/principal.css'

// Antes de la sesión: no depende de ella. En la reversión no se registra (si no, se reinstalaría en bucle).
if (import.meta.env.PROD && __REGISTRAR_SW__ && 'serviceWorker' in navigator) registrarServiceWorker()
const app = createApp(App).use(pinia)
await arrancar(enrutador) // primero la sesión, para que la guardia no rebote al recargar una ruta privada
app.use(enrutador).mount('#app')
