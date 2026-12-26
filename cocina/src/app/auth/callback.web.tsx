import { router } from 'expo-router';
import { useEffect } from 'react';

import { useAuth } from '@/auth/AuthProvider';

/**
 * Where Google returns to on a computer. ⚠️ IT WAITS FOR `ready`, unlike the phone's: the
 * client reads the one-time code from this page's address as it starts, and leaving first
 * would take the code away with it. Then the root's guard says where she goes.
 */
export default function OAuthCallback() {
  const { ready } = useAuth();
  useEffect(() => {
    if (ready) router.replace('/');
  }, [ready]);

  return null;
}
