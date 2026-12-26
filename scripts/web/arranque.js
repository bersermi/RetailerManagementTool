// ============================================================================
// RUNS BEFORE THE APP, from the page's head. The browser offers to install only once and early,
// sooner than the app is drawn, so the offer is kept here for `@/lib/instalar.web`.
// ============================================================================
window.addEventListener('beforeinstallprompt', (oferta) => {
  oferta.preventDefault();
  window.weraInstalar = oferta;
  window.dispatchEvent(new Event('wera-instalar'));
});
window.addEventListener('appinstalled', () => {
  window.weraInstalar = undefined;
  window.dispatchEvent(new Event('wera-instalar'));
});
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).catch(() => {}));
}

// ⚠️ A ROW THAT IS SWIPED ON A PHONE IS PULLED WITH THE MOUSE HERE: a mouse has no swipe and its wheel goes
// up and down, so the cards past the edge could not be reached. One rule for every row of both apps.
(() => {
  let fila = null;
  let desde = 0;
  let antes = 0;
  let movida = false;
  const filaDe = (nodo) => {
    for (let uno = nodo; uno instanceof Element; uno = uno.parentElement) {
      if (uno.scrollWidth > uno.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(uno).overflowX)) return uno;
    }
    return null;
  };
  window.addEventListener('mousedown', (evento) => {
    movida = false;
    fila = evento.button === 0 && !evento.target.closest?.('input, textarea') ? filaDe(evento.target) : null;
    desde = evento.clientX;
    antes = fila?.scrollLeft ?? 0;
  }, true);
  window.addEventListener('mousemove', (evento) => {
    if (fila === null) return;
    if (evento.buttons === 0) { fila = null; return; }
    if (!movida && Math.abs(evento.clientX - desde) < 6) return;
    movida = true;
    fila.scrollLeft = antes - (evento.clientX - desde);
    evento.preventDefault();
  });
  window.addEventListener('mouseup', () => { fila = null; }, true);
  // Letting go is not a tap on the card under the pointer.
  window.addEventListener('click', (evento) => {
    if (!movida) return;
    movida = false;
    evento.preventDefault();
    evento.stopPropagation();
  }, true);
  window.addEventListener('dragstart', (evento) => { if (filaDe(evento.target) !== null) evento.preventDefault(); });
})();
