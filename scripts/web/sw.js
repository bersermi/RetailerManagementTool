// ============================================================================
// OPENS THE APP WITH NO INTERNET. `instalable.cjs` fills in the two values below.
//
// ⚠️ ONLY THIS SITE'S OWN FILES: the database's address is another one, so no answer of it is
// ever kept or repeated here. What a person did is `@/lib/gaveta`'s.
//
// ⚠️ ONE VERSION IS ONE SET OF FILES, and a new one waits until every window of the old one is
// closed (no `skipWaiting`): a window never gets half of each in the middle of a sale. Online,
// the page itself comes from the network, so opening it again is already the newest.
// ============================================================================
const VERSION = '__VERSION__';
const ARCHIVOS = /* __ARCHIVOS__ */ [];
const CAJA = `wera-${VERSION}`;
const PAGINA = '/index.html';
const ESPERA_MS = 4000;

/** ⚠️ The host answers a file it no longer has with the page itself: kept as a script, the app would never open again. */
async function guardar(caja, ruta) {
  const respuesta = await fetch(ruta === PAGINA ? '/' : ruta, { cache: 'reload' });
  const esPagina = (respuesta.headers.get('content-type') ?? '').includes('text/html');
  if (!respuesta.ok || esPagina !== (ruta === PAGINA)) throw new Error(`sw: ${ruta}`);
  // A redirected answer is refused for a page, so only its body and headers are kept.
  await caja.put(ruta, new Response(await respuesta.blob(), { headers: respuesta.headers }));
}

self.addEventListener('install', (evento) => {
  evento.waitUntil(caches.open(CAJA).then((caja) => Promise.all(ARCHIVOS.map((ruta) => guardar(caja, ruta)))));
});

self.addEventListener('activate', (evento) => {
  evento.waitUntil(
    caches
      .keys()
      .then((cajas) => Promise.all(cajas.filter((una) => una.startsWith('wera-') && una !== CAJA).map((una) => caches.delete(una))))
      .then(() => self.clients.claim()),
  );
});

/** The newest page while there is internet; the kept one when there is none, or it takes too long. */
async function pagina(peticion) {
  const guardada = await caches.match(PAGINA, { cacheName: CAJA });
  if (guardada === undefined) return fetch(peticion);
  const corte = new AbortController();
  const reloj = setTimeout(() => corte.abort(), ESPERA_MS);
  try {
    const nueva = await fetch(peticion, { signal: corte.signal });
    return nueva.ok || nueva.type === 'opaqueredirect' ? nueva : guardada;
  } catch {
    return guardada;
  } finally {
    clearTimeout(reloj);
  }
}

self.addEventListener('fetch', (evento) => {
  const { request } = evento;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (request.mode === 'navigate') evento.respondWith(pagina(request));
  else evento.respondWith(caches.match(url.pathname, { cacheName: CAJA }).then((guardado) => guardado ?? fetch(request)));
});
