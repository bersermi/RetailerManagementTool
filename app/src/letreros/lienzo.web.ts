// ============================================================================
// THE SHEETS OF SIGNS IN A BROWSER: on the screen, in a PDF and to the printer, all drawn by
// `@/letreros/hoja` on a canvas. Its other half is `lienzo.ts`.
//
// ⚠️ WHAT IS PRINTED IS PICTURES OF THE SHEETS and not the app's screen, in a page of its own
// (`shareHtmlAsPdf`). 300 dots to the inch, so a shelf's small sign prints with a clean edge.
// ============================================================================

import { Asset } from 'expo-asset';
import { loadAsync } from 'expo-font';

import { shareHtmlAsPdf } from '@/export/share';
import { FAMILIA_A_MANO, cuantasHojas, dibujaHoja, type ComoSale, type Letrero, type Papel } from '@/letreros/hoja';
import { pdfDe } from '@/letreros/pdf';
import { FAMILIA_NUMERO, FAMILIA_TITULO } from '@/theme/letra';
import { HOJA_LETRERO } from '@/theme/palette';

export type Salida = 'lista' | 'fallo';

const ANCHO = 2550;
const ALTO = 3300;
const CALIDAD = 0.92;
/** A picture as large as its page: no size a person picks (`R6`). */
const ENTERA = '100%';
const ENTERA_DE_ALTO = '100vh';
const NADA = '0';
/** Long enough for any browser to have read the file it was handed. */
const SOLTAR_MS = 60_000;

let vaca: HTMLCanvasElement | null = null;
let preparando: Promise<void> | null = null;

export function prepararLetras(): Promise<void> {
  preparando ??= Promise.all([
    loadAsync({ [FAMILIA_A_MANO]: require('@/letreros/letras/Mansalva-Regular.ttf') as number }),
    traerVaca(),
    // ⚠️ Loaded by the app, but a browser reads a face only once something is written in it, and a canvas does not ask twice.
    ...[FAMILIA_TITULO, FAMILIA_NUMERO].map((familia) => document.fonts.load(`10px "${familia}"`)),
  ]).then(
    () => undefined,
    () => {
      // ⚠️ Without them a sign still says its price, in the browser's own letters. Tried again next time.
      preparando = null;
    },
  );
  return preparando;
}

/** The cow in the sign's black ink. */
async function traerVaca(): Promise<void> {
  const imagen = new Image();
  imagen.src = Asset.fromModule(require('@/marca/vaca-oxido.png') as number).uri;
  await imagen.decode();
  const lienzo = document.createElement('canvas');
  lienzo.width = imagen.naturalWidth;
  lienzo.height = imagen.naturalHeight;
  const c = lienzo.getContext('2d');
  if (c === null) return;
  c.drawImage(imagen, 0, 0);
  c.globalCompositeOperation = 'source-in';
  c.fillStyle = HOJA_LETRERO.tinta;
  c.fillRect(0, 0, lienzo.width, lienzo.height);
  vaca = lienzo;
}

export function pintarHoja(lienzo: HTMLCanvasElement | null, letreros: readonly Letrero[], hoja: number, como: ComoSale, papel: Papel): void {
  const c = lienzo?.getContext('2d');
  if (lienzo === null || c === null || c === undefined) return;
  const { tinta, corte, papeles } = HOJA_LETRERO;
  dibujaHoja(c, lienzo.width, lienzo.height, letreros, hoja, como, { tinta, corte, papel: papeles[papel] }, vaca);
}

async function enImagenes(letreros: readonly Letrero[], como: ComoSale): Promise<readonly Blob[]> {
  await prepararLetras();
  const lienzo = document.createElement('canvas');
  lienzo.width = ANCHO;
  lienzo.height = ALTO;
  const hojas: Blob[] = [];
  for (let i = 0; i < cuantasHojas(letreros.length, como.tamano); i += 1) {
    pintarHoja(lienzo, letreros, i, como, 'blanco');
    const imagen = await new Promise<Blob | null>((listo) => lienzo.toBlob(listo, 'image/jpeg', CALIDAD));
    if (imagen === null) throw new Error('no picture of the sheet');
    hojas.push(imagen);
  }
  return hojas;
}

export async function guardarPdf(letreros: readonly Letrero[], como: ComoSale, archivo: string): Promise<Salida> {
  try {
    const hojas = await enImagenes(letreros, como);
    const imagenes = await Promise.all(hojas.map(async (hoja) => ({ bytes: new Uint8Array(await hoja.arrayBuffer()), ancho: ANCHO, alto: ALTO })));
    const uri = URL.createObjectURL(new Blob([pdfDe(imagenes)], { type: 'application/pdf' }));
    const liga = document.createElement('a');
    liga.href = uri;
    liga.download = archivo;
    liga.click();
    setTimeout(() => URL.revokeObjectURL(uri), SOLTAR_MS);
    return 'lista';
  } catch {
    return 'fallo';
  }
}

export async function imprimirHojas(letreros: readonly Letrero[], como: ComoSale, titulo: string): Promise<Salida> {
  try {
    const uris = (await enImagenes(letreros, como)).map((hoja) => URL.createObjectURL(hoja));
    const html =
      `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${titulo}</title>` +
      `<style>@page{size:letter;margin:${NADA}}html,body{margin:${NADA}}img{display:block;width:${ENTERA};height:${ENTERA_DE_ALTO};object-fit:contain;break-after:page}img:last-child{break-after:auto}</style>` +
      `</head><body>${uris.map((uri) => `<img src="${uri}">`).join('')}</body></html>`;
    const salida = await shareHtmlAsPdf(html, titulo);
    setTimeout(() => uris.forEach((uri) => URL.revokeObjectURL(uri)), SOLTAR_MS);
    return salida === 'shared' ? 'lista' : 'fallo';
  } catch {
    return 'fallo';
  }
}
