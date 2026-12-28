// ============================================================================
// The computer's half of `fuente.ts`.
// ============================================================================

import * as ImagePicker from 'expo-image-picker';

/** A picture chosen from the computer's files: a counter's computer often has no camera. */
export async function pedirFoto(): Promise<ImagePicker.ImagePickerResult | null> {
  return ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: false, quality: 1, exif: false });
}

export async function bytesDeFoto(uri: string): Promise<Uint8Array> {
  return new Uint8Array(await (await fetch(uri)).arrayBuffer());
}
