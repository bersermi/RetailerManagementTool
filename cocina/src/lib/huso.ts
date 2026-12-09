// ============================================================================
// HER KITCHEN'S TIME ZONE — HER PHONE'S OWN. Plan task `10.5b-vi-h`, found by
// `10.5b-vi-g` (the owner's word of 2026-12-08: Wera Cocina anywhere in Mexico).
//
// ⚠️ WHY IT IS WRITTEN AT ALL: every place is born with Mexico City's zone
// (`location.timezone`'s default, `0012`), and the database words her day and her
// hours in it — a push's *hoy a las 14:00* (`servicio.push_when`, `0092`), *suele
// publicar a las…* on her page in Wera (`0078`'s door), the day a stamp or a rating
// counts for (`servicio.kitchen_zone`, `0085`). In Tijuana, Hermosillo, Mazatlán or
// Cancún that is one to three hours off.
//
// ⚠️ THE PHONE'S ZONE IS HER KITCHEN'S: she makes her kitchen and saves its address
// standing in it, and the phone keeps its zone from the network. Only Mexico's
// zones are written — a phone abroad leaves her kitchen's as it was — and a legacy
// alias some phones still report is written as its current name.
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
