import * as ImagePicker from 'expo-image-picker';

/** The camera, or `null` when she has not let the app use it. `camara.web.ts` is the computer's half. */
export async function camara(): Promise<ImagePicker.ImagePickerResult | null> {
  const permission = await ImagePicker.requestCameraPermissionsAsync();
  if (!permission.granted) return null;
  return ImagePicker.launchCameraAsync({ mediaTypes: ['images'], allowsEditing: false, quality: 1, exif: false });
}
