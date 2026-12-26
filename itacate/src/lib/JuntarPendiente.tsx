import { router, usePathname } from 'expo-router';

import { useJuntarPendiente } from '@/api/hooks';
import { useAlAbrir } from '@/lib/useAlAbrir';
import { useSenal } from '@/lib/useSenal';

// `10.9p-ii-b`: draws nothing. A join that lost its answer (`@/lib/union`) is asked again each time the app opens or
// the signal comes back, until the database has answered it. ⚠️ An answer that says no is said to her, once, on the
// screen that already has the words (`/guardar`), unless that screen is the one asking. Mounted with the tabs.
export function JuntarPendiente() {
  const senal = useSenal();
  const pathname = usePathname();
  useJuntarPendiente(useAlAbrir(), senal !== false, () => {
    if (pathname !== '/guardar') router.push({ pathname: '/guardar', params: { modo: 'sinjuntar' } });
  });
  return null;
}
