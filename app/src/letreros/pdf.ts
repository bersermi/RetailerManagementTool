// ============================================================================
// A PDF OF WHOLE-PAGE PICTURES, one letter sheet each: the file she takes to the stationer's. Written
// here and not with a library, because it is a page and its picture and nothing else. Pure:
// `test/letreros.test.ts` reads it.
// ============================================================================

/** A letter sheet in points. */
const HOJA = { ancho: 612, alto: 792 } as const;

export interface Imagen {
  /** A JPEG, whole. */
  readonly bytes: Uint8Array;
  readonly ancho: number;
  readonly alto: number;
}

export function pdfDe(hojas: readonly Imagen[]): Uint8Array<ArrayBuffer> {
  const texto = new TextEncoder();
  const partes: Uint8Array[] = [];
  const lugares: number[] = [];
  let largo = 0;
  const pon = (parte: string | Uint8Array) => {
    const bytes = typeof parte === 'string' ? texto.encode(parte) : parte;
    partes.push(bytes);
    largo += bytes.length;
  };
  const objeto = (n: number, ...cuerpo: readonly (string | Uint8Array)[]) => {
    lugares[n] = largo;
    pon(`${n} 0 obj\n`);
    cuerpo.forEach(pon);
    pon('\nendobj\n');
  };
  const paginaDe = (i: number) => 3 + i * 3;
  pon('%PDF-1.4\n');
  objeto(1, '<</Type/Catalog/Pages 2 0 R>>');
  objeto(2, `<</Type/Pages/Count ${hojas.length}/Kids[${hojas.map((_una, i) => `${paginaDe(i)} 0 R`).join(' ')}]>>`);
  hojas.forEach(({ bytes, ancho, alto }, i) => {
    const n = paginaDe(i);
    const pinta = `q ${HOJA.ancho} 0 0 ${HOJA.alto} 0 0 cm /I Do Q`;
    objeto(n, `<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${HOJA.ancho} ${HOJA.alto}]/Resources<</XObject<</I ${n + 2} 0 R>>>>/Contents ${n + 1} 0 R>>`);
    objeto(n + 1, `<</Length ${pinta.length}>>stream\n${pinta}\nendstream`);
    objeto(
      n + 2,
      `<</Type/XObject/Subtype/Image/Width ${ancho}/Height ${alto}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${bytes.length}>>stream\n`,
      bytes,
      '\nendstream',
    );
  });
  const cuantos = paginaDe(hojas.length);
  const tabla = largo;
  const entradas = lugares.slice(1).map((lugar) => `${String(lugar).padStart(10, '0')} 00000 n \n`);
  pon(`xref\n0 ${cuantos}\n0000000000 65535 f \n${entradas.join('')}trailer<</Size ${cuantos}/Root 1 0 R>>\nstartxref\n${tabla}\n%%EOF`);
  const todo = new Uint8Array(largo);
  let en = 0;
  for (const parte of partes) {
    todo.set(parte, en);
    en += parte.length;
  }
  return todo;
}
