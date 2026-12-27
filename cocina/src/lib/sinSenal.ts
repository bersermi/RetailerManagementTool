// ============================================================================
// HOW A LOST LINK SAYS ITS NAME. Nothing gives it a code: each phone and each browser has its own words, and
// every place that tells *no signal* from *something broke* asks here.
//
// ⚠️ THE WORDS ARE ENGLISH IN EVERY LANGUAGE, and supabase-js may put `TypeError: ` before them, so they are
// looked for anywhere in the message. Chrome's was read off Chromium on 2026-12-27; Firefox's and Safari's
// are the list `is-network-error` keeps.
// ============================================================================

const PALABRAS: readonly string[] = [
  'network request failed', // React Native, and `plazo.ts` for a request over its limit
  'fetch failed', // Node, in the suites
  'failed to fetch', // Chrome and Edge
  'networkerror when attempting to fetch', // Firefox
  'load failed', // Safari
  'internet connection appears to be offline', // Safari 16 and before
  'network connection was lost', // Safari, a link cut half way
];

/** Is this message a lost link's? Takes `unknown`: what is thrown need not carry one. */
export function esSinSenal(message: unknown): boolean {
  if (typeof message !== 'string') return false;
  const dicho = message.toLowerCase();
  return PALABRAS.some((palabra) => dicho.includes(palabra));
}
