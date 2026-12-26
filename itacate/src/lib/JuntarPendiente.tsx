import { useJuntarPendiente } from '@/api/hooks';
import { useAlAbrir } from '@/lib/useAlAbrir';
import { useSenal } from '@/lib/useSenal';

// `10.9p-ii-b`: draws nothing. A join that lost its answer (`@/lib/union`) is asked again each time the app opens or
// the signal comes back, until the database has answered it. Mounted with the tabs.
export function JuntarPendiente() {
  const senal = useSenal();
  useJuntarPendiente(useAlAbrir(), senal !== false);
  return null;
}
