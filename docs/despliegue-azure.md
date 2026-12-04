# Despliegue de la web en Azure (HU-25, parte web)

Flujo: push a `main` → CI (las cuatro verificaciones) → `docker build` → push a GHCR (`ghcr.io/<dueño en minúsculas>/blackhellheim-web:<sha>`) → `az containerapp update --image` → comprobación de `/`, del tipo de contenido de `/manifest.webmanifest` y del tipo y la caché de `/sw.js`. Sin ACR, sin secretos: Azure por OIDC y GHCR con `github.token`.

## Imagen

- `Dockerfile` multietapa: `node:24-alpine` (misma versión mayor que `.nvmrc`) compila con `VITE_API_URL=/api`; `nginxinc/nginx-unprivileged` sirve en el puerto **8080** como usuario `nginx`.
- `nginx/default.conf.template`: `/api/` → `${API_URL}/` (se quita el prefijo `/api`: el backend publica `/salud`, no `/api/salud`), respaldo SPA, `/assets/` inmutable, `sw.js`/`index.html`/`manifest.webmanifest` con `no-cache`, `Set-Cookie` sin filtrar.
- `API_URL` es **obligatoria**, sin barra final (`http://api:8080`). Sin ella el contenedor no arranca y lo dice en español. nginx resuelve el nombre al arrancar: la API debe ser alcanzable entonces.
- Licencias: nginx y nginx-unprivileged BSD-2-Clause, Node MIT, `azure/login` MIT, `actions/checkout` MIT, Azure CLI MIT, GHCR servicio gratuito.

nginx comprime con gzip el HTML, JS, CSS, JSON, manifiesto y SVG que sirve él (no imágenes ni fuentes). `/api/` no se comprime aquí.

Probar en local:

```bash
docker build -t bhh-web:local .
MOCK_PUERTO=4011 npm run mock &
docker run --rm --network host -e API_URL=http://127.0.0.1:4011 bhh-web:local
curl http://127.0.0.1:8080/api/salud    # {"estado":"ok"}
```

## Service worker (HU-39, etapa 2)

`vite-plugin-pwa` genera un único `sw.js` que precachea solo la interfaz (HTML, JS, CSS, fuentes latinas, manifiesto e iconos). Las navegaciones de la app responden con `index.html`; **`/api/` está excluido**. La única caché en ejecución es `imagenes-catalogo`: imágenes de `*.blob.core.windows.net/arte/`, `StaleWhileRevalidate`, 30 entradas, 30 días, se purga si falta cuota. El Blob no envía CORS, así que son respuestas opacas: un error del Blob también se guarda y se corrige en la siguiente visita con red; Chrome cuenta varios MB de cuota por cada una. El catálogo visto vive en IndexedDB (`bhh-sin-conexion`), escrito por la app; sus peticiones usan `cache: 'no-cache'` para que la caché HTTP (`max-age=60` del API) no haga pasar por actual un dato sin red.

**Actualización** (sin `skipWaiting` automático ni `clientsClaim`): la versión nueva se instala y espera. La web muestra «Hay una versión nueva» y solo al pulsar «Actualizar» se activa y recarga esa pestaña; las demás muestran el aviso y no se recargan solas. En el checkout y en el formulario de diseños no se ofrece actualizar. Motivo: una recarga no pedida pierde lo que está en memoria (checkout, formularios). Si no se pulsa, la versión nueva entra cuando se cierran todas las pestañas o la app instalada.

### Reversión: quitar el service worker de los dispositivos

Volver a una imagen anterior **no sirve**: un `sw.js` con 404 no desinstala el ya registrado.

1. En una rama desde `developer` (o en `sprint/NN`), en `vite.config.ts` cambiar `const REVERTIR_SW = false` por `true`. Nada más; no renombrar ni borrar `sw.js`.
2. `npm run lint && npm run type-check && npm run test && npm run build`. Las pruebas se adaptan al interruptor. `dist/sw.js` debe contener `self.registration.unregister()`.
3. Publicar por la cadena normal: PR → `developer` → `release` → `main`, y esperar el despliegue.
4. Comprobar: `curl -s https://<FQDN>/sw.js` muestra `unregister`; con `-I`, 200, `application/javascript` y `no-cache`.
5. En un dispositivo afectado: abrir la tienda con red. Se desregistra, borra Cache Storage (incluidas las imágenes) y recarga sola. No toca IndexedDB (el carrito y el catálogo guardado se conservan).
6. Mantener `true` hasta que los dispositivos hayan vuelto a abrir la tienda (se sugiere al menos una semana): quien no la abra mientras tanto conserva el worker viejo.

**Cuánto tarda en llegar a un teléfono**
- Publicar: la cadena de tres PR tardó unos 13 minutos el 2026-12-04 sin contar la preparación del cambio (despliegue solo: unos 4 minutos).
- Teléfono que abre o recarga la tienda con red: el navegador vuelve a pedir `sw.js` al navegar; se aplica en esa misma visita, tras unos segundos.
- App abierta en segundo plano: al volver a ella se busca versión nueva.
- App en primer plano sin navegar: hasta la siguiente navegación o vuelta a la app (el navegador además revisa como máximo cada 24 h cuando el worker recibe eventos).
- Sin red o sin abrir la tienda: no llega hasta que ocurra.

La recarga de la reversión **no pide permiso**: puede interrumpir un checkout.

**Para volver a activar**: `REVERTIR_SW = false` y publicar.

**Ensayo (2026-12-04, Firefox contra la imagen Docker local)**: con el worker instalado y una playera en el carrito, se publicó la variante revertida; quedaron 0 registros y 0 cachés, el carrito intacto y sin bucle de recargas; al volver a `false` se registró de nuevo. Repetido con la etapa 2b: 0 registros y 0 cachés (precaché e imágenes), carrito intacto. No ensayado en Chrome para Android.

## Recursos de Azure (scripts en `scripts/azure/`)

Orden de ejecución (con `az login` hecho; los scripts son idempotentes):

1. **Primero el API**: `crear-recursos.sh` del backend (grupo `bhh-prod-rg`, entorno `bhh-prod-env`, app `bhh-api`). El web se crea **después**: `crear-web.sh` falla si `bhh-api` no existe.
2. `scripts/azure/crear-web.sh`: Container App `bhh-web` en el mismo grupo y entorno (región leída del entorno), ingreso externo HTTPS, puerto 8080, 0.25 vCPU / 0.5 Gi, 0–1 réplicas, una sola revisión, `API_URL=https://<FQDN de bhh-api>` (leído de Azure, sin barra final; el tráfico entre apps del mismo entorno no sale de él). El script no modifica una app web que ya exista: para cambiar su dirección, `az containerapp update -n bhh-web -g bhh-prod-rg --set-env-vars API_URL=https://<FQDN de bhh-api>`. Arranca con la imagen de ejemplo de Microsoft; el puerto 8080 ya queda fijado porque el workflow solo ejecuta `az containerapp update --image` y no cambia puerto ni variables. Hasta el primer despliegue la URL dará error: es esperado.
3. `scripts/azure/configurar-oidc-web.sh`: app de Entra ID con credencial federada `repo:MiguelDotDev/blackhellheim-web:environment:produccion` y Contributor solo sobre la Container App `bhh-web`. Imprime las cinco variables de GitHub.
4. Crear en GitHub el entorno `produccion` y las variables (sección siguiente), y hacer push a `main`.
5. Tras la primera publicación, volver público el paquete `blackhellheim-web` en GHCR para que Azure lo descargue sin credenciales.

Sin sondeo de salud: `az containerapp create` no tiene opciones para sondeos (solo YAML), así que no se configura; el workflow comprueba `/` tras desplegar.

### Riesgos conocidos

- **504 por arranque en frío**: el API (min-replicas 0) y la base serverless (autopausa) tardan en despertar y el `proxy_read_timeout` por defecto de nginx es 60 s. La primera petición a `/api/` tras inactividad puede dar 504; reintentar suele bastar. Si molesta, subir `proxy_read_timeout` en `nginx/default.conf.template` o dar `min-replicas 1` al API.
- **Orden de creación**: nginx resuelve `API_URL` al arrancar; si el API no existe el contenedor no arranca. Crear siempre el API antes que el web.

## Variables de GitHub (no secretas; Settings → Secrets and variables → Actions → Variables)

`AZURE_CLIENT_ID`, `AZURE_TENANT_ID`, `AZURE_SUBSCRIPTION_ID`, `AZURE_RESOURCE_GROUP`, `APP_WEB`. Crear también el entorno `produccion` (conviene exigir aprobación).

## Reversión

```bash
az containerapp revision list -n <APP_WEB> -g <GRUPO> -o table
az containerapp update -n <APP_WEB> -g <GRUPO> --image ghcr.io/<dueño>/blackhellheim-web:<sha-anterior>
```

Cada imagen está etiquetada con el SHA del commit, así que volver atrás es apuntar a un SHA anterior.
