import type { ResultadoDeDestino } from '@/lib/google';

/** What a browser asks Google its own way (`googleEnNavegador.web`); on a phone, nothing: `@/lib/useGoogle` asks over HTTP. */
export interface GeocodingDelNavegador {
  readonly direccion: (pregunta: string, signal?: AbortSignal) => Promise<ResultadoDeDestino>;
  readonly calle: (punto: { latitude: number; longitude: number }, signal?: AbortSignal) => Promise<string | null>;
}

/** The browser's key: no phone has one. */
export const CLAVE_DEL_NAVEGADOR: unknown = null;

export const DEL_NAVEGADOR: GeocodingDelNavegador | null = null;
