import { useWindowDimensions } from 'react-native';

/** From here a name beside its price or its switch would break in the middle of a word, and a header and
 *  a foot that stay still would leave one field's room between them. */
const LETRA_GRANDE = 1.4;

/** Does the phone ask for very large letters? What was side by side stacks, and what stood still scrolls. */
export const useLetraGrande = (): boolean => useWindowDimensions().fontScale >= LETRA_GRANDE;

/** The most a title grows with the phone's letters: past this its longest words (*calificaciones*) break
 *  in the middle on a phone 360 wide. Here and not in `letra.ts`, which is Wera's code for code. */
export const TITULO_HASTA = 1.6;
