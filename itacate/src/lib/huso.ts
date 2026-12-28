// ============================================================================
// IS THIS PHONE'S CLOCK ONE OF MEXICO'S? Read by *Cerca* alone, to offer somebody
// abroad *Ver cocinas en Ciudad de México* (`@/lib/ubicacion`'s `ofreceMuestra`).
//
// ⚠️ WERA COCINA'S FILE, COPIED (`cocina/src/lib/huso.ts`, which says why the zones
// are these): everything below is that file's, and `test/donde.test.ts` holds it so.
// Read on her phone and sent nowhere.
// ============================================================================

/** Mexico's zones, by their current names (the IANA time zone database). */
export const HUSOS_DE_MEXICO: readonly string[] = [
  'America/Mexico_City',
  'America/Monterrey',
  'America/Merida',
  'America/Matamoros',
  'America/Chihuahua',
  'America/Ojinaga',
  'America/Ciudad_Juarez',
  'America/Bahia_Banderas',
  'America/Mazatlan',
  'America/Hermosillo',
  'America/Tijuana',
  'America/Cancun',
];

/** The names some phones still report, and the zone each is now. */
const ALIAS: Readonly<Record<string, string>> = {
  'Mexico/General': 'America/Mexico_City',
  'Mexico/BajaNorte': 'America/Tijuana',
  'Mexico/BajaSur': 'America/Mazatlan',
  'America/Ensenada': 'America/Tijuana',
  'America/Santa_Isabel': 'America/Tijuana',
};

/** One of Mexico's zones from what the phone reports, or `null`. */
export function husoDe(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const nombre = ALIAS[raw] ?? raw;
  return HUSOS_DE_MEXICO.includes(nombre) ? nombre : null;
}

/** This phone's zone, when it is one of Mexico's; `null` otherwise, or when the phone says none. */
export function husoDelTelefono(): string | null {
  try {
    return husoDe(Intl.DateTimeFormat().resolvedOptions().timeZone);
  } catch {
    return null;
  }
}
