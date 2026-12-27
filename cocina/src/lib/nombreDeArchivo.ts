/** A name a phone and whoever receives it can keep: what no file system takes is left out. */
export function nombreDeArchivo(nombre: string, tipo: 'pdf' | 'png' | 'xlsx'): string {
  const limpio = nombre.replace(/[\\/:*?"<>|\p{Cc}]+/gu, ' ').replace(/\s+/g, ' ').trim();
  return `${limpio === '' ? 'Wera Cocina' : limpio}.${tipo}`;
}
