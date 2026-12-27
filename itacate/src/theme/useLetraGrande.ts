import { useWindowDimensions } from 'react-native';

// Wera Cocina's `theme/useLetraGrande.ts`, copied: the same two numbers, so both apps change at the same size.

/** From here what stands side by side would break in the middle of a word. */
const LETRA_GRANDE = 1.4;

/** Does the phone ask for very large letters? What was side by side stacks. */
export const useLetraGrande = (): boolean => useWindowDimensions().fontScale >= LETRA_GRANDE;

/** The most a sheet's title grows with the phone's letters: past this it takes the room of what it names. */
export const TITULO_HASTA = 1.6;
