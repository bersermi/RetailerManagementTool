import * as ImagePicker from 'expo-image-picker';

/** A picture from the computer's files: a counter's computer often has no camera. */
export async function camara(): Promise<ImagePicker.ImagePickerResult | null> {
  return ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: false, quality: 1, exif: false });
}
