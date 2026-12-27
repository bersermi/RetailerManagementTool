import { File, Paths } from 'expo-file-system';

import { nombreDeArchivo } from '@/lib/nombreDeArchivo';

/**
 * The file a phone's share sheet shows, by a name that says what it is: `expo-print` and the manipulator name theirs at random.
 * ⚠️ If it cannot be copied it is sent as it was. ⚠️ `expo-file-system` adds nothing native: `expo` itself brings it, in every build.
 */
export function conNombre(uri: string, nombre: string, tipo: 'pdf' | 'png'): string {
  try {
    const suyo = new File(Paths.cache, nombreDeArchivo(nombre, tipo));
    if (suyo.exists) suyo.delete();
    new File(uri).copySync(suyo);
    return suyo.uri;
  } catch {
    return uri;
  }
}
