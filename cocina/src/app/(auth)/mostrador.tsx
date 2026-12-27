import { Redirect } from 'expo-router';

/** The counter's computer is a browser's (`mostrador.web.tsx`): a phone that lands here signs in as always. */
export default function Mostrador() {
  return <Redirect href="/entrar" />;
}
