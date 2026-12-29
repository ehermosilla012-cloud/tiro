/*
 * Agrega a cada respuesta tres cabeceras que GitHub Pages no permite configurar:
 * - Aislamiento (COOP y COEP): habilita varios hilos de CPU para los modelos.
 * - Política de contenido: la página y sus Web Workers solo pueden hablar con este sitio.
 * No guarda videos ni intercepta otros sitios.
 */
const POLITICA_CSP = "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self' blob:; connect-src 'self' blob: data:; img-src 'self' blob: data:; media-src 'self' blob:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'self'; form-action 'none'"

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (evento) => evento.waitUntil(self.clients.claim()))

self.addEventListener('fetch', (evento) => {
  const pedido = evento.request
  if (new URL(pedido.url).origin !== self.location.origin) return
  if (pedido.cache === 'only-if-cached' && pedido.mode !== 'same-origin') return
  evento.respondWith(conCabeceras(pedido))
})

async function conCabeceras(pedido) {
  const respuesta = await fetch(pedido)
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
