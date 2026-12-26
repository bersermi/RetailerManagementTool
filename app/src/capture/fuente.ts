// ============================================================================
// The computer's half of `fuente.ts`.
// ============================================================================

import { File } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';

/** The phone's camera, or `null` when she said no to it. `fuente.web.ts` is the computer's half. */
export async function pedirFoto(): Promise<ImagePicker.ImagePickerResult | null> {
  const permission = await ImagePicker.requestCameraPermissionsAsync();
  if (!permission.granted) return null;
  return ImagePicker.launchCameraAsync({
    mediaTypes: ['images'],
    allowsEditing: false,
    quality: 1,
    exif: false,
  });
}

/** A made photo's bytes, for the upload. */
export function bytesDeFoto(uri: string): Promise<Uint8Array> {
  return new File(uri).bytes();
}
