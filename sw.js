/*
 * Trabaja entre la página y la red. Hace dos cosas:
 * 1. Agrega a cada respuesta tres cabeceras que GitHub Pages no permite configurar:
 *    - Aislamiento (COOP y COEP): habilita varios hilos de CPU para los modelos.
 *    - Política de contenido: la página y sus Web Workers solo pueden hablar con este sitio.
 * 2. Guarda la app en el teléfono para abrirla sin internet. Los modelos los guarda src/motor/descargas.ts.
 * No guarda videos ni intercepta otros sitios.
 * Al compilar, vite.config.ts completa lo que está entre signos %.
 */
const POLITICA_CSP = "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self' blob:; connect-src 'self' blob: data:; img-src 'self' blob: data:; media-src 'self' blob:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'self'; form-action 'none'"
/** Cambia con cada versión de la app. */
const CAJON = 'app-05e9ddf0'
const ARCHIVOS = 'icono.svg manifest.webmanifest assets/App-T9WltL9_.js assets/App-Yj6Lk_U1.css assets/App-h_7fb0v_.js assets/equipo-BlSiZCj4.js assets/index-Cm7xvufy.js assets/index-nLoYA6W3.css assets/mediapipe-JjLhkyuM.js assets/ort-wasm-simd-threaded-DN_1uOdW.mjs assets/ort-wasm-simd-threaded.asyncify-C87S2c-s.mjs assets/ort.wasm.min-BefDoAlA.js assets/ort.wasm.min-CF30JKB8.js assets/ort.webgpu.min-BvD_GAOh.js assets/ort.webgpu.min-C35pToWI.js assets/rolldown-runtime-I1t7kcUN.js assets/rtmpose-DHEYiR2S.js assets/trabajador-sywkbIp6.js assets/trabajadorBalon-sv4jLhly.js assets/trabajadorJugador-Wt8rxA6R.js assets/trabajadorModelos-CHRKmEUR.js assets/vision_wasm_module_internal-DI2zOdOZ.js'.split(' ')
const PORTADA = '<!doctype html>\n<html lang="es-CL">\n  <head>\n    <meta http-equiv="Content-Security-Policy" content="default-src &#39;self&#39;; script-src &#39;self&#39; &#39;wasm-unsafe-eval&#39;; worker-src &#39;self&#39; blob:; connect-src &#39;self&#39; blob: data:; img-src &#39;self&#39; blob: data:; media-src &#39;self&#39; blob:; style-src &#39;self&#39; &#39;unsafe-inline&#39;; object-src &#39;none&#39;; base-uri &#39;self&#39;; form-action &#39;none&#39;">\n\n    <meta charset="UTF-8" />\n    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />\n    <meta name="theme-color" content="#0E1116" />\n    <meta name="color-scheme" content="dark" />\n    <meta name="robots" content="noindex" />\n    <link rel="icon" href="./icono.svg" type="image/svg+xml" />\n    <title>Fitgram</title>\n    <script type="module" crossorigin src="./assets/index-Cm7xvufy.js"></script>\n    <link rel="stylesheet" crossorigin href="./assets/index-nLoYA6W3.css">\n    <link rel="manifest" href="./manifest.webmanifest">\n  </head>\n  <body>\n    <div id="raiz"></div>\n  </body>\n</html>\n'
/** Con mala señal no se espera más que esto: se abre la portada guardada. */
const ESPERA_MS = 3000

self.addEventListener('install', (evento) => {
  self.skipWaiting()
  // La primera visita no espera a guardar: se hace después, con la app ya abierta. Una versión nueva
  // reemplaza a la anterior solo cuando está completa: si se corta internet, sigue sirviendo la vieja.
  if (self.registration.active) evento.waitUntil(guardar())
})

self.addEventListener('activate', (evento) => evento.waitUntil(borrarViejas().then(() => self.clients.claim())))

self.addEventListener('fetch', (evento) => {
  const pedido = evento.request
  if (new URL(pedido.url).origin !== self.location.origin) return
  if (pedido.cache === 'only-if-cached' && pedido.mode !== 'same-origin') return
  if (esPortada(pedido)) {
    evento.waitUntil(guardar().catch(() => {})) // Sin internet se completa en otra visita.
    evento.respondWith(abrirPortada(pedido).then(conCabeceras))
  } else evento.respondWith(deLaApp(pedido).then(conCabeceras))
})

/** Baja lo que falte. Si ya está todo, no hace nada. */
async function guardar() {
  const cajon = await caches.open(CAJON)
  const guardados = new Set((await cajon.keys()).map((p) => p.url))
  await cajon.addAll(ARCHIVOS.filter((a) => !guardados.has(new URL(a, self.registration.scope).href)))
}

async function borrarViejas() {
  const viejas = (await caches.keys()).filter((nombre) => nombre.startsWith('app-') && nombre !== CAJON)
  await Promise.all(viejas.map((nombre) => caches.delete(nombre)))
}

function esPortada({ mode, url }) {
  const base = new URL(self.registration.scope).pathname
  return mode === 'navigate' && [base, `${base}index.html`].includes(new URL(url).pathname)
}

/** Primero la red, para abrir siempre la última versión. Sin señal, la guardada. */
async function abrirPortada(pedido) {
  // 'no-cache': GitHub Pages pide recordar la portada 10 minutos, y una versión recién publicada no se vería.
  const red = fetch(pedido.url, { cache: 'no-cache' }).then((r) => (r.ok ? r : null), () => null)
  const espera = new Promise((seguir) => setTimeout(seguir, ESPERA_MS, null))
  return (await Promise.race([red, espera])) ?? new Response(PORTADA, { headers: { 'Content-Type': 'text/html; charset=utf-8' } })
}

/** El nombre de estos archivos cambia si cambia su contenido: si está guardado, sirve. */
async function deLaApp(pedido) {
  return (await caches.match(pedido, { cacheName: CAJON, ignoreVary: true })) ?? fetch(pedido)
}

function conCabeceras(respuesta) {
  if (respuesta.type === 'opaque' || respuesta.type === 'opaqueredirect') return respuesta
  const cabeceras = new Headers(respuesta.headers)
  cabeceras.set('Cross-Origin-Opener-Policy', 'same-origin')
  cabeceras.set('Cross-Origin-Embedder-Policy', 'require-corp')
  cabeceras.set('Cross-Origin-Resource-Policy', 'same-origin')
  cabeceras.set('Content-Security-Policy', POLITICA_CSP)
  const sinCuerpo = [101, 204, 205, 304].includes(respuesta.status)
  return new Response(sinCuerpo ? null : respuesta.body, {
    status: respuesta.status,
    statusText: respuesta.statusText,
    headers: cabeceras,
  })
}
