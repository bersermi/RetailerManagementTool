import { Redirect } from 'expo-router';

/** The customers' window is a computer's (`./para-tus-clientes.web`): on a phone there is nothing to turn round. */
export default function ParaTusClientes() {
  return <Redirect href="/" />;
}
