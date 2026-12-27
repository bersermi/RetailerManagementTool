import { describe, expect, it } from 'vitest';

import { apiErrorKey } from '@/api/errors';
import { authErrorKey } from '@/auth/errors';
import { esSinSenal } from '@/lib/sinSenal';

const PERDIDAS = [
  'Network request failed',
  'fetch failed',
  'Failed to fetch',
  'NetworkError when attempting to fetch resource.',
  'Load failed',
  'The Internet connection appears to be offline.',
  'The network connection was lost.',
];

describe('a lost link, in the words of each phone and browser', () => {
  it.each(PERDIDAS)('%s', (message) => {
    for (const error of [new TypeError(message), { message: `TypeError: ${message}`, code: '' }]) {
      expect(esSinSenal(error.message)).toBe(true);
      expect(apiErrorKey(error)).toBe('offline');
      expect(authErrorKey(error)).toBe('offline');
    }
  });
  it('and nothing else is one', () => {
    for (const otra of ['permission denied for table sale', 'Invalid login credentials', '', null, undefined, 7]) expect(esSinSenal(otra)).toBe(false);
  });
});
