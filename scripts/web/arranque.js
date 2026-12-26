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
