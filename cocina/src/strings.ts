// ============================================================================
// EVERY WORD WERA COCINA SHOWS, IN ONE FILE (ADR-035 §2.11). Plan tasks `10.2a`
// (the skeleton), `10.4b-iii-a` (signing in), `10.4b-iii-b` (her kitchen),
// `10.4b-iii-c` (her way out), `10.4b-iv-a` (what she publishes) and `10.5-ii`
// (her page in Itacate, and a photo per dish).
//
// ⚠️ WHERE A SCREEN HERE DOES WHAT ONE OF WERA'S DOES, ITS WORDS ARE WERA'S
// (`app/src/strings.ts`, `ES.auth`). One person can use both apps with one
// login, so the same refusal reads the same in each; a sentence changed there
// is changed here too. The reasons behind each sentence live beside Wera's copy.
// ============================================================================

// ⚠️ NOT `@/`: Wera (vecinos)' tests read this file, and there `@/` is its own `src/`.
import { EN_NAVEGADOR } from './lib/navegador';

/** The device in her hands, for what it keeps until there is signal. */
const AQUI = EN_NAVEGADOR ? 'esta computadora' : 'este teléfono';

/**
 * ⚠️ `10.9k`: HOW LONG HER STAMPS WAIT, AS THE WHEEL SAYS IT (the owner's rulings of 2026-11-19 and, since `10.9o`,
 * 2026-12-12) — whole months of 30 days, else whole weeks up to twelve, else days; 30 is *un mes* and 365 *un año* (one,
 * so *pasa*).
 * Itacate's copy is held to this one by its `test/gemelos.test.ts`.
 */
function siPasan(dias: number): { readonly pasa: string; readonly cuanto: string } {
  if (dias === 30) return { pasa: 'pasa', cuanto: 'un mes' };
  if (dias === 365) return { pasa: 'pasa', cuanto: 'un año' };
  if (dias % 30 === 0) return { pasa: 'pasan', cuanto: `${dias / 30} meses` };
  return { pasa: 'pasan', cuanto: dias % 7 === 0 && dias <= 84 ? `${dias / 7} semanas` : `${dias} días` };
}

/** *Pedido 38*, or *Pedido* while the database has not numbered it. */
const unPedido = (folio: string): string => `Pedido ${folio}`.trim();
/** *de el pedido* is *del pedido*. */
const conDe = (que: string): string => `de ${que}`.replace(/^de el /, 'del ');

export const ES = {
  nombre: 'Wera Cocina',
  /** The menu at the left of a computer's screen: its rows take each screen's own title but this one. */
  menu: { tuPagina: 'Tu página' },
  /** What only a computer says: why nothing may be recorded on it now (`@/lib/useDetenida`). */
  computadora: {
    sinInternet: {
      titulo: 'Sin internet',
      texto: 'Aquí no se registra nada hasta que vuelva. Lo que estabas haciendo sigue como lo dejaste, y todo continúa solo.',
    },
    noGuarda: {
      titulo: 'Esta computadora no está guardando',
      texto: 'No hay espacio o el navegador no lo permite. Usa tu teléfono mientras lo revisas, para no perder nada.',
    },
    otraVentana: {
      titulo: 'Wera Cocina ya está abierta',
      texto: 'Está en otra ventana de esta computadora. Úsala ahí; si la cierras, esta continúa sola.',
    },
    porEnviar: (n: number) => (n === 1 ? 'Falta enviar 1 registro. No cierres esta ventana.' : `Faltan por enviar ${n} registros. No cierres esta ventana.`),
    reintentar: 'Intentar de nuevo',
    instalar: 'Instalar en esta computadora',
  },
  /**
   * The counter's computer (`0139`, card wera-mx/pendientes#52): Wera Tienda's screens, which the owner
   * approved on 2026-12-26, in this app's words. First what the computer says, then what the owner's phone does.
   */
  mostrador: {
    /** The kitchen's own device, said on itself. */
    computadora: {
      nombre: 'Computadora del mostrador',
      puerta: 'Es la computadora del mostrador',
      titulo: 'La computadora del mostrador',
      cerrada: 'Esta computadora está cerrada',
    },
    aparato: {
      nombre: 'Aparato del local',
      puerta: 'Es el aparato del local',
      titulo: 'El aparato del local',
      cerrada: 'Este aparato está cerrado',
    },
    tuya: 'Tu computadora',
    tuyaTexto: 'Entra con tu cuenta, como en tu teléfono.',
    conCorreo: 'Entrar con tu correo',
    texto: 'Para que atienda quien esté, sin la cuenta de nadie. Escribe este número en tu teléfono:',
    antes: 'Para que atienda quien esté, sin la cuenta de nadie. Se abre con un número que escribes en tu teléfono.',
    mostrar: 'Mostrar el número',
    dura: 'Sirve 10 minutos y una sola vez.',
    donde: 'En Wera Cocina: Mi cocina, Abrir una computadora o tableta.',
    cerradaTexto: 'Para volver a atender aquí, escribe este número en tu teléfono:',
    sinEnviar: (n: number) =>
      n === 1
        ? 'Hay 1 registro sin enviar. Sigue guardado aquí y se envía cuando la abras otra vez.'
        : `Hay ${n} registros sin enviar. Siguen guardados aquí y se envían cuando la abras otra vez.`,
    abrio: (nombre: string | null, hora: string) => (nombre === null ? `Se abrió a las ${hora}` : `Lo abrió ${nombre} a las ${hora}`),
    aNombre: 'Lo que se hace aquí queda a nombre de quien lo abrió.',
    seCierra: 'Se cierra desde el teléfono de quien lleva la cocina, en Mi cocina.',
  },
  /** Card 151: who is at the kitchen's own device. */
  quienEres: {
    titulo: '¿Quién eres?',
    toca: 'Toca tu nombre.',
    noEstas: '¿No estás aquí? Quien lleva la cocina te pone un PIN en Mi cocina › Equipo.',
    hola: (nombre: string) => `Hola, ${nombre}`,
    pon: 'Escribe tu PIN.',
    entrar: 'Entrar',
    entrando: 'Revisando…',
    otra: 'Soy otra persona',
    sinSenal: 'No se pudo revisar tu PIN sin internet. Puedes entrar con tu nombre y seguir; lo que pide permiso espera a que vuelva.',
    entrarSinRevisar: 'Entrar con mi nombre',
    aSuNombre: 'Lo que hagas queda a tu nombre.',
    sinRevisar: 'Entraste sin internet: tu PIN no se ha revisado.',
    sinRevisarCorto: 'PIN sin revisar',
    cambiar: 'Cambiar de persona',
  },
  computadoras: {
    abrir: 'Abrir una computadora o tableta',
    abrirDetalle: 'La del local, con el número que muestra',
    texto: 'En una computadora, abre Wera Cocina y elige «Es la computadora del mostrador». En una tableta o un teléfono: «Ya tengo cuenta» y «Es el aparato del local».',
    nombre: 'Computadora o tableta del local',
    numero: 'Escribe el número que ves en ella',
    boton: 'Abrir',
    cancelar: 'Cancelar',
    abierta: 'Listo: ya se puede atender ahí',
    noValido: 'Ese número no abre ninguna. Revisa el que se ve ahora en ella.',
    noPuedes: 'Solo quien lleva la cocina puede abrir una computadora o tableta.',
    esperar: 'Van muchos números equivocados. Espera diez minutos.',
    abrio: (nombre: string | null, cuando: string) => (nombre === null ? `Abierta ${cuando}` : `La abrió ${nombre} ${cuando}`),
    entrego: (cuando: string) => `Lo último que llegó: ${cuando}`,
    sinEntregas: 'Todavía no llega nada',
    hoy: 'hoy',
    ayer: 'ayer',
    elDia: (fecha: string) => `el ${fecha}`,
    aLas: (dia: string, hora: string) => `${dia} a las ${hora}`,
    cerrarTitulo: '¿Cerrar la computadora o tableta del local?',
    cerrarTexto: 'Deja de funcionar en ese momento. Si tiene algo sin mandar, se queda en ella hasta que la vuelvas a abrir. Ciérrala cuando ya haya mandado todo.',
    cerrar: 'Cerrarla',
    cerrando: 'Cerrando…',
    dejar: 'Dejarla abierta',
    cerrada: 'La cerraste: ya no puede atender',
  },
  /**
   * ⚠️ `10.5-v-a`: THE APP'S LINE, where it first greets her — under the band of
   * the way in — and in its store text (the owner's ruling of 2026-11-05, the
   * family-shell page's call 10). The neighbours' app's is *Descubre los sabores,
   * a mejor precio* (his ruling of 2026-12-02).
   */
  lema: 'Vende hasta el último plato',

  /**
   * ⚠️ `10.5-v-d`: THE FIRST SCREEN (`(auth)/hola`), the family-shell page's first run — the
   * cow's opening, the app's name and its line, and the two ways into an account. *Crear
   * cuenta* is Wera's word (`auth.signUp`); *Ya tengo cuenta* opens the way in on *Entrar*.
   * `misma` sits where the way in showed the line until this row: the account is one
   * login across Wera, Wera Cocina and Itacate.
   */
  hola: {
    crear: 'Crear cuenta',
    tengo: 'Ya tengo cuenta',
    misma: 'Tu cuenta es la misma en Wera Tienda, Wera Cocina y Wera.',
    volver: 'Volver',
  },

  auth: {
    emailLabel: 'Correo',
    passwordLabel: 'Contraseña',
    showPassword: 'Mostrar contraseña',
    hidePassword: 'Ocultar contraseña',
    nameLabel: 'Nombre',
    surnameLabel: 'Apellido',
    signIn: 'Entrar',
    signUp: 'Crear cuenta',
    /** *Continuar*, Apple's own word beside it: the button makes the account or comes back to it. */
    google: 'Continuar con Google',
    titleSignUp: 'Tu cuenta',
    titleSignIn: 'Entrar',
    toSignUp: '¿No tienes cuenta? Crear una',
    yaTengo: '¿Ya tienes cuenta? ',
    entrar: 'Entrar',
    orEmail: 'o con tu correo',
    aviso: 'Aviso de privacidad',
    avisoAcceptLead: 'Acepto el ',
    avisoGoogleLead: 'Al continuar, aceptas el ',
    /**
     * ⚠️ `10.4b-iv-b`, WERA'S `5R-h`: THE LINK OPENS WHATSAPP TO THE OWNER, who
     * resets the password by hand (his ruling of 2026-10-09). On *Entrar* only, and
     * only on a build that carries his number (`@/auth/support`). The label is
     * Wera's word for word; the two messages are what lands in his chat, and they
     * name this app, so he knows a fonda is asking.
     */
    forgotPassword: '¿Olvidaste tu contraseña?',
    forgotMessage: 'Hola, olvidé mi contraseña de Wera Cocina.',
    forgotMessageWithEmail: (email: string) =>
      `Hola, olvidé mi contraseña de Wera Cocina. Mi correo es ${email}`,
    signOut: 'Cerrar sesión',
    working: 'Un momento…',
    errors: {
      /** Wrong password, or no such account — one message, as Wera's (`5a-iii-a`). */
      badCredentials: 'El correo o la contraseña no son correctos.',
      emailTaken: 'Ese correo ya tiene una cuenta. Entra con tu contraseña.',
      emailInvalid: 'Ese correo no se ve bien. Revísalo.',
      emailMissing: 'Escribe tu correo.',
      passwordMissing: 'Escribe tu contraseña.',
      passwordShort: 'La contraseña necesita al menos 6 letras o números.',
      nameMissing: 'Escribe tu nombre.',
      surnameMissing: 'Escribe tu apellido.',
      avisoMissing: 'Para crear tu cuenta, acepta el Aviso de privacidad.',
      notConfirmed: 'Todavía falta confirmar tu correo.',
      tooMany: 'Demasiados intentos. Espera un minuto y vuelve a intentar.',
      offline: 'Sin conexión a internet. Intenta de nuevo en un momento.',
      /** The counter's computer, while the project does not allow it. */
      counterOff: 'Todavía no se puede abrir así. Entra con tu cuenta.',
      googleFailed: 'No se pudo entrar con Google. Intenta de nuevo, o entra con tu correo.',
      appleFailed: 'No se pudo entrar con Apple. Intenta de nuevo, o entra con tu correo.',
      unknown: 'Algo salió mal. Intenta de nuevo.',
    },
  },

  /**
   * ⚠️ `10.4b-iii-b`: WHERE A LOGIN WITH NO KITCHEN LANDS, AND MAKES ONE — every
   * first sign-in, and a shop's owner who opens this app with her Wera login (her
   * shop is Wera's, `0072`). Two screens since `10.4h` (the owner's ruling of
   * 2026-11-03, address first): her kitchen's name and trade, then her address
   * on a screen of its own (`direccion`).
   */
  registro: {
    antetitulo: 'Wera Cocina',
    titulo: 'Registra tu cocina',
    /**
     * ⚠️ `10.9a-ii`: her kitchen, her address, and — while this build carries a feature to pick —
     * *¿Qué más quieres usar?* (`@/lib/loQueUsas`' `pasos`, the build's). *¿Qué ofreces hoy?* was the
     * third step from `10.5-v-d` until the owner's ruling of 2026-11-17 (G32: no first offer inside it).
     */
    paso: (n: number, de: number) => `Paso ${n} de ${de}`,
    quien: (who: string) => `Entraste como ${who}.`,
    nombre: 'Nombre de tu cocina',
    /** A hint in muted ink, never a value: she types her own. */
    nombreEjemplo: 'Fonda Doña Lupe',
    giro: '¿Qué es tu cocina?',
    giroLeyendo: 'Buscando la lista…',
    giroSinLeer: 'No pudimos leer la lista. Revisa tu conexión a internet.',
    donde: '¿Dónde está tu cocina?',
    /** A computer's one screen (card wera-mx/pendientes#59): her kitchen at the left, her card at the right. */
    juntos: {
      titulo: 'Registra tu cocina y abre tu tarjeta de lealtad',
      cocina: 'Tu cocina',
      registrar: 'Registrar mi cocina',
      sinTarjeta: 'Dejar la tarjeta para después',
      noQuedo: 'Tu cocina ya está. La tarjeta no se guardó: ábrela en Tarjeta de lealtad.',
    },
    siguiente: 'Siguiente: tu dirección',
    /** `10.9b-iii`: back to the fork, *¿Qué quieres hacer?*. */
    volver: 'Volver',
    errores: {
      nombre: 'Escribe el nombre de tu cocina.',
      giro: 'Elige qué es tu cocina.',
    },
  },

  /**
   * ⚠️ WERA'S WORDS (`app/src/strings.ts`, `ES.address`, plan `8k`): the same five
   * boxes, the same refusals, the same one line — `test/place.test.ts` holds
   * them to Wera's file. One person may give an address in both apps.
   */
  address: {
    street: 'Calle',
    number: 'Número',
    colonia: 'Colonia (opcional)',
    city: 'Ciudad o alcaldía',
    postalCode: 'Código postal',
    /** The bar above the postal code's number pad on an iPhone. */
    done: 'Listo',
    line: (street: string, number: string, colonia: string, city: string, cp: string) =>
      [`${street} ${number}`, colonia, city, `C.P. ${cp}`].filter((part) => part.trim() !== '').join(', '),
    issues: {
      street: 'Escribe la calle.',
      number: 'Escribe el número.',
      city: 'Escribe la ciudad o alcaldía.',
      postalCode: 'El código postal son cinco números.',
    },
  },

  /**
   * ⚠️ THIS APP'S ALONE, NOT WERA'S (`10.4g-i`, the owner's answer of 2026-11-03): the
   * *Busca tu dirección* box above her five boxes. Its hint asks for the colonia
   * because Google needs it — measured, hers was among the five suggestions for 3
   * to 5 of twenty addresses without it, 11 to 14 with it (`@/lib/google`). A pick
   * fills the boxes; *revisa* says they are a proposal, hers to check. *Buscando…*,
   * ✕'s name and Google's credit are the map's box's (`ES.mapa`).
   */
  buscaDireccion: {
    /** The box's hint, in muted ink — the magnifier says what it is for. */
    hint: 'Busca tu calle, número y colonia',
    etiqueta: 'Busca tu dirección',
    /**
     * Names no place since `10.5b-vi-g` (the owner's word of 2026-12-08): the search covers all
     * of Mexico, so there is nowhere else her kitchen could be. From `10.4f` until then it said
     * *en la Ciudad de México ni en el Estado de México*, so a fonda elsewhere would not read
     * her address as wrong.
     */
    ninguna: 'No encontramos esa dirección. Escríbela de otra forma, o llénala abajo.',
    sinSenal: 'Sin conexión. Llena tu dirección abajo.',
    falla: 'Ahora no podemos buscar. Llena tu dirección abajo.',
    revisa: 'Revisa que tu dirección esté bien. Puedes corregir cualquier dato.',
  },

  /**
   * ⚠️⚠️ HER ADDRESS FIRST (`10.4h`, the owner's ruling of 2026-11-03): *¿Dónde está
   * tu cocina?* — the search, her five boxes, a small map with the pin where Google
   * places her address (looked up live, never kept), her line of directions — in
   * the sign-up and behind *Cambiar dirección*. The words are the proposal's he
   * chose (https://claude.ai/artifact/45eNGq6YLmMrV3DF6Lfa1D), but the small map's
   * sentences when it has no point, and the line about neighbours, which carries
   * the old map screen's warning to the screen she now registers on.
   */
  direccion: {
    titulo: '¿Dónde está tu cocina?',
    volver: 'Volver',
    /** Under the small map, whenever it draws a point: she never has to touch it. */
    tocaElMapa: 'Si el punto no es tu puerta, toca el mapa.',
    /** The tag at the small map's top — at its top, never its foot, where Google's logo is. */
    ajustarEtiqueta: 'Ajustar',
    /** What a screen reader says the small map is. */
    ajustarNombre: 'Ajustar el punto en el mapa',
    /** The small map with no point, and why. */
    sinDireccion: 'Escribe tu dirección para verla en el mapa.',
    buscando: 'Buscando tu dirección…',
    ninguna: 'No encontramos tu dirección en el mapa. Si quieres, toca aquí para poner tu punto.',
    /** Her kitchen's screen: no tap there, *Ajustar punto* is beside it. */
    ningunaFija: 'No encontramos tu dirección en el mapa.',
    sinSenal: 'Sin conexión. El mapa se verá cuando vuelva la señal.',
    falla: 'Ahora no podemos mostrar el mapa.',
    /**
     * ⚠️ SAID BEFORE SHE SAVES, BECAUSE IT IS TRUE: a kitchen's address and its point
     * are shown to signed-in neighbours before they reserve (the owner's ruling 4,
     * 2026-10-28), and nobody has asked whether a fonda is run from a home. Until
     * `10.4h` the map screen said it (*Los vecinos verán este punto exacto*).
     */
    vecinos: 'Los vecinos verán tu dirección y este punto en el mapa.',
    registrar: 'Registrar mi cocina',
    guardar: 'Guardar',
  },

  /**
   * ⚠️ HER OWN POINT, ON THE FLAT STREET MAP — *Ajusta el punto* since `10.4h`, opened
   * only if she wants it (the owner's ruling of 2026-11-03: the pin is a suggestion
   * she never has to touch). The pin stays in the middle and she moves the map
   * under it (`10.4e`); the hint over the map changes with it: too far, close
   * enough, placed (`@/lib/mapa`). The search box only moves the map (`@/lib/google`).
   */
  mapa: {
    titulo: 'Ajusta el punto',
    volver: 'Volver',
    /** On a computer, while its page has no key of its own for the map (`ElMapa.web`): the phone's map library draws on no browser. */
    /** A browser whose map did not come: no signal, or Google refused it. */
    sinMapa: 'Ahora no podemos mostrar el mapa. Puedes seguir sin él.',
    enElTelefono: 'El mapa se ve y se mueve en Wera Cocina de tu teléfono.',
    /** The search box's hint, in muted ink — the magnifier says what the box is for. */
    buscar: 'Busca tu calle y número',
    buscarEtiqueta: 'Buscar tu calle en el mapa',
    borrarBusqueda: 'Borrar la búsqueda',
    buscando: 'Buscando…',
    /**
     * ⚠️ NAMES NO PLACE since `10.5b-vi-g` (the owner's word of 2026-12-08): the search
     * covers all of Mexico (`@/lib/google`'s `ZONA_DE_BUSQUEDA`). From `10.4f` until then it
     * named Mexico City and the State of Mexico, so a fonda elsewhere would not read her
     * address as wrong.
     */
    ninguna: 'No encontramos esa calle. Escríbela de otra forma, o busca tu cocina en el mapa.',
    sinSenal: 'Sin conexión. Busca tu cocina en el mapa.',
    falla: 'Ahora no podemos buscar. Busca tu cocina en el mapa.',
    /**
     * ⚠️ GOOGLE'S CREDIT, AS ITS PLACES POLICIES ASK IT WHERE ITS MAP MAY NOT SHOW
     * (read 2026-11-03): the text *Google Maps*, never translated or wrapped, at
     * the foot of the suggestions' own box — over the map the list can hide the
     * map's logo, and the address form has no map.
     */
    creditoGoogle: 'Google Maps',
    lejos: 'Toca el mapa cerca de tu cocina para acercarte, o busca tu calle arriba.',
    /**
     * ⚠️ `10.4e` (the owner's ruling of 2026-11-02, as Uber does it): the pin stays in
     * the middle and she moves the map under it. Said whenever the map is close but
     * the middle is not hers yet — after a flight to a search's answer, whose point
     * is never stored (`@/lib/mapa`'s `alLlegar`).
     */
    cerca: 'Mueve el mapa hasta que el pin quede justo donde entregas la comida.',
    puesto: 'Tu cocina queda donde está el pin. Si no es el lugar exacto, mueve el mapa.',
    /**
     * ⚠️ THE CARD NAMES HER OWN ADDRESS (`10.4g-i`, the owner's ruling of 2026-11-03),
     * and warns only when Google names another street under her pin — *parece*,
     * because at 1 of the 12 trusted doors measured Google named another street
     * (`@/lib/google`'s `otraCalle`). Google's name is shown, never kept.
     */
    suDireccion: (linea: string) => `Tu dirección: ${linea}`,
    otraVez: 'Si el pin no está justo en tu puerta, mueve el mapa.',
    otraCalle: (deGoogle: string, suya: string) =>
      `El pin parece estar en ${deGoogle}, no en ${suya}. Mueve el mapa hasta tu puerta.`,
    indicaciones: 'Cómo encontrarte (opcional)',
    /** A hint in muted ink, never a value. */
    indicacionesEjemplo: 'Portón verde, junto a la farmacia',
    /** Under *Listo*: what her own point is for — kept, and used by every map. */
    guardado: 'Tu punto queda guardado y lo usan todos los mapas.',
    listo: 'Listo',
  },

  /**
   * Her kitchen, once she has one — and the second door for whatever is missing.
   * Publishing is `publicar`'s. Since `10.4h` her address comes first, the small map
   * under it, and *Cambiar dirección* and *Cambiar giro* are two doors; her own
   * point is never missing — it is hers to set (*Ajustar punto*).
   */
  cocina: {
    antetitulo: 'Tu cocina',
    leyendo: 'Buscando tu cocina…',
    sinLeer: 'No pudimos leer tu cocina. Revisa tu conexión a internet.',
    otraVez: 'Intentar de nuevo',
    donde: 'Dónde entregas',
    /** Her line of directions, read back under the map. */
    indicaciones: (line: string) => `“${line}”`,
    sinGiro: 'Falta qué es tu cocina.',
    sinDireccion: 'Falta tu dirección.',
    cambiarDireccion: 'Cambiar dirección',
    ajustarPunto: 'Ajustar punto',
    cambiarGiro: 'Cambiar giro',
    /** `10.5-ii`: her page's door, under a small picture of it. */
    pagina: 'Tu página en Wera',
    editarPagina: 'Editar tu página',
  },

  /**
   * ⚠️ `10.5-ii`: *TU PÁGINA EN ITACATE* — proposal B as the proposals page drew it
   * (https://claude.ai/artifact/EaiMkYqn2skPXn7MiKeULu), the owner's ruling of
   * 2026-11-01: *Así te ven tus vecinos*, *Foto de portada* with *Tomar foto* and
   * *Elegir*, *Tu color* with the six names, *Una frase sobre tu cocina* with its
   * count, the hint about a home's front, *Guardar*. Her logo and her Google Maps
   * link were not drawn; their words are this row's.
   */
  pagina: {
    titulo: 'Tu página en Wera',
    volver: 'Volver',
    asiTeVen: 'Así te ven tus vecinos',
    portada: 'Foto de portada',
    tomar: 'Tomar foto',
    elegir: 'Elegir',
    /** On a computer, from its files (card wera-mx/pendientes#56). */
    elegirOArrastrar: 'Elige una foto o arrástrala',
    sueltala: 'Suéltala aquí',
    quitar: 'Quitar',
    color: 'Tu color',
    colores: {
      chile: 'Chile',
      mole: 'Mole',
      nopal: 'Nopal',
      talavera: 'Talavera',
      cempasuchil: 'Cempasúchil',
      jamaica: 'Jamaica',
    },
    frase: 'Una frase sobre tu cocina',
    fraseEjemplo: 'Comida casera desde 1998. Menú distinto cada día.',
    /** The sentence's count, as the drawing shows it: `49 / 100`. */
    cuenta: (n: number, max: number) => `${n} / ${max}`,
    logo: 'Tu logo (opcional)',
    sinLogo: 'Sin logo, van tus iniciales.',
    /** Card wera-mx/pendientes#21: she places her logo in its circle; the owner's yes of 2026-12-25. */
    acomodar: {
      boton: 'Acomodar',
      titulo: 'Acomoda tu logo',
      ayuda: 'Muévelo con un dedo. Con dos dedos lo haces más grande o más chico.',
      ayudaMouse: 'Arrástralo a su lugar. Con los botones lo haces más grande o más chico.',
      circulo: 'Tu logo en su círculo',
      masChico: 'Más chico',
      masGrande: 'Más grande',
      fondo: 'Color de atrás',
      fondoN: (n: number, total: number) => `Color ${n} de ${total}`,
      listo: 'Listo',
      cancelar: 'Cancelar',
      fallo: 'No se pudo guardar así. Intenta de nuevo.',
      vaCon: (color: string) => `Tu logo combina con ${color}.`,
      usarColor: 'Usar este color',
    },
    enlace: 'Tu enlace de Google Maps (opcional)',
    enlaceEjemplo: 'https://maps.app.goo.gl/…',
    enlaceComo: 'En Google Maps, busca tu cocina, toca Compartir, copia el enlace y pégalo aquí.',
    /** What Itacate will show for her link — the owner's Google ruling of 2026-11-01. */
    verEnMaps: 'Ver en Google Maps ›',
    aviso: 'Tus vecinos verán estas fotos y esta frase. Si tu cocina está en tu casa, mejor una foto de tu comida que de tu fachada.',
    guardar: 'Guardar',
    leyendo: 'Buscando tu página…',
    errores: {
      sentenceLong: 'La frase es muy larga: hasta 100 letras.',
      link: 'Ese enlace no es de Google Maps. En Google Maps, toca Compartir y copia el enlace.',
    },
  },

  /** Card 75: *Tu menú*, one text as she sends it on WhatsApp, with how neighbours will read it under it. */
  tuMenu: {
    titulo: 'Tu menú',
    volver: 'Volver',
    /** Its row in *Tu página*. */
    sinMenu: 'Lo que vendes siempre, con sus precios',
    caja: 'Escríbelo, o pega el que mandas por WhatsApp',
    ejemplo: '# Desayunos\nChilaquiles - verdes o rojos, con huevo $75\nMolletes $45\n# Bebidas\nAgua de jamaica $20',
    como: 'Un # abre una sección. El precio va al final del renglón. Después de un guion va la descripción.',
    /** What the prices promise, and what the date says. */
    aviso: 'Pon el precio completo que se paga. Tus vecinos ven el día en que lo guardaste: si sigue igual, guárdalo otra vez.',
    cuenta: (n: number, max: number) => `${n} / ${max}`,
    asiSeVe: 'Así lo leen tus vecinos',
    vacio: 'Si lo dejas vacío, tu página no muestra menú.',
    guardar: 'Guardar',
    muyLargo: (max: number) => `Tu menú es muy largo: hasta ${max} letras.`,
  },

  /** Card 128: her written menu read into dishes. ⚠️ *Tamaño* is said only when her menu has one. */
  traerMenu: {
    titulo: 'Traer mi menú escrito',
    volver: 'Volver',
    como: 'Es el texto que ya mandas por WhatsApp. Pégalo aquí: Wera propone los platillos y tú los revisas.',
    caja: 'Tu menú',
    ejemplo: 'Tacos\nPastor $18\nSuadero $20\n\nBebidas\nAgua de jamaica $20',
    leer: 'Ver mis platillos',
    nada: 'No encontramos platillos en ese texto. Escribe uno por renglón, con su precio al final.',
    cambiarTexto: 'Cambiar el texto',
    cuantos: (n: number) => (n === 1 ? '1 platillo' : `${n} platillos`),
    porRevisar: (n: number) => `${n} por revisar. Wera no adivina precios.`,
    completos: 'Todo listo para guardar.',
    yaTodos: 'Todo lo de este texto ya está en tu menú.',
    revisa: 'Revisa estos',
    asiQuedan: 'Así se guardan',
    fuera: 'Esto no se guarda',
    otros: 'Otros',
    siEs: 'Es un platillo',
    siEsAyuda: (que: string) => `${que}: es un platillo`,
    noGuardar: 'No lo guardes',
    nombre: 'Nombre',
    precio: 'Precio',
    precioEjemplo: '$45',
    trae: 'Qué trae',
    precioDe: (tamano: string) => `Precio de ${tamano}`,
    listo: 'Listo',
    cambiar: (que: string) => `Cambiar ${que}`,
    siCuesta: (precio: string) => `Sí, cuesta ${precio}`,
    otroPrecio: 'Otro precio',
    pregunta: {
      sinPrecio: 'Falta el precio',
      precioNoClaro: 'Revisa el precio',
      pareceTamano: '¿Es un tamaño?',
      pareceAviso: '¿Es un platillo?',
      pareceExtra: '¿Se le agrega a otro platillo?',
    },
    esTamanoDe: (platillo: string) => `Sí, de ${platillo}`,
    seAgrega: 'Sí, se agrega',
    eligen: (minimo: number, maximo: number) => (minimo < maximo ? `Eligen hasta ${maximo}` : minimo === 1 ? 'Eligen uno' : `Eligen ${minimo}`),
    loTrae: 'Trae todo esto',
    seElige: '¿Se elige?',
    extras: 'Lo que se agrega',
    enCuales: '¿En qué platillos?',
    todos: 'En todos',
    verTodos: 'Ver todos los platillos',
    eligeUno: (opciones: string) => `Tu cliente elige: ${opciones}`,
    yaEsta: 'Ya está en tu menú',
    falta: {
      espera: 'Falta revisar algo de este platillo',
      nombre: 'Falta el nombre',
      nombreLargo: (max: number) => `El nombre es muy largo: hasta ${max} letras`,
      precio: 'Falta el precio',
      descripcionLarga: (max: number) => `Lo que trae es muy largo: hasta ${max} letras`,
      tamanoLargo: (max: number) => `Un tamaño necesita nombre, de hasta ${max} letras`,
      tamanosRepetidos: 'Dos tamaños se llaman igual',
      muchosTamanos: (max: number) => `Son demasiados tamaños: hasta ${max}`,
    },
    guardar: (n: number) => (n === 1 ? 'Guardar 1 platillo' : `Guardar ${n} platillos`),
    guardarLoDemas: 'Guardar',
    seQuedan: 'Lo que falta por revisar se queda aquí para después.',
    noCabe: 'No caben tantos en un menú: hasta 400 platillos.',
    cambio: 'Tu menú cambió en otro teléfono. Intenta de nuevo.',
    guardados: (n: number, faltan: number) => {
      const nuevos = n === 0 ? 'Tu menú quedó guardado' : n === 1 ? '1 platillo nuevo' : `${n} platillos nuevos`;
      return faltan === 0 ? nuevos : `${nuevos}, ${faltan} por revisar`;
    },
    deshecho: 'Listo: tu menú quedó como estaba.',
    noSeDeshizo: (porque: string) => `No se pudo deshacer. ${porque}`,
    quedaron: (nombres: string) => `Listo. Se quedó lo que alguien cambió después: ${nombres}.`,
  },

  /** `10.5-ii`: what a tap on *Tomar foto* or *Elegir* can come to, besides a photo. */
  foto: {
    denegada: 'Wera Cocina no tiene permiso para usar la cámara. Puedes darlo en los ajustes de tu teléfono.',
    fallo: 'No se pudo usar esa foto. Intenta de nuevo.',
  },

  /**
   * ⚠️ HER WAY OUT, `10.4b-iii-c` — WERA'S WORDS (`app/src/strings.ts`,
   * `ES.account`, plans `5R-c` and `10.4b-i`), held to Wera's file by
   * `test/account.test.ts`: one login in both apps, so deleting it reads the same
   * in each. Two are this app's own: where each business lives, said from here
   * (`businessLine`), and where a shop's records can be downloaded first
   * (`shopRecords`), since this app cannot make that file.
   */
  account: {
    open: 'Eliminar mi cuenta',
    /** Nothing goes but the login. ⚠️ It promises nothing about a name staying. */
    aloneWarning:
      'Se borra tu acceso: tu correo, tu contraseña y tu entrada con Google o con Apple. ' +
      'No se puede deshacer.',
    /** ⚠️ The count is passed in, the grammar lives here. */
    businessesWarning: (count: number) =>
      count === 1
        ? 'Eres la única persona dueña de este negocio. Si eliminas tu cuenta, se borra completo, ' +
          'con todo lo que tiene. No se puede deshacer.'
        : 'Eres la única persona dueña de estos negocios. Si eliminas tu cuenta, se borran ' +
          'completos, con todo lo que tienen. No se puede deshacer.',
    /** This app's own: a kitchen is here; a shop is in Wera (Wera says the mirror). */
    businessLine: (name: string, kind: 'tienda' | 'cocina') =>
      kind === 'cocina' ? `${name}: tu cocina` : `${name}: tu tienda en Wera Tienda`,
    /**
     * This app's own: Wera's Ajustes offers a shop's month as a file before it
     * goes (`5R-c`); Cocina cannot make that file, so it says where it is made.
     */
    shopRecords: 'Antes, puedes descargar las ventas, compras y merma de tu tienda en Wera Tienda: Números → Descargar un mes.',
    typeShopName: (shop: string) => `Para confirmar, escribe el nombre de la tienda: ${shop}`,
    typeKitchenName: (kitchen: string) => `Para confirmar, escribe el nombre de la cocina: ${kitchen}`,
    confirm: 'Eliminar mi cuenta',
    confirmShop: 'Eliminar mi cuenta y la tienda',
    confirmKitchen: 'Eliminar mi cuenta y la cocina',
    confirmBusinesses: 'Eliminar mi cuenta y mis negocios',
    working: 'Eliminando…',
    cancel: 'Cancelar',
    errors: {
      /** `0073`'s refusal: a business the screen did not show. */
      listChanged: 'La lista de tus negocios cambió. Revísala y escribe otra vez cada nombre.',
      /**
       * ⚠️ `10.5b-iv-c`: `0079`'s `TD014` — a neighbour holds a plate at a kitchen that would go with
       * her account (ruled 2026-11-10: refused until each is handed over or its window ends). Said
       * before Apple's sheet opens, from the read that asks first. Itacate's sentence, word for word
       * (`test/account.test.ts`): one login, so one answer in both apps.
       */
      reservaPendiente:
        'Alguien tiene un apartado por recoger en tu cocina. Podrás eliminar tu cuenta cuando se lo entregues o cuando termine su horario.',
    },
  },
  /**
   * ⚠️ *ELIMINAR ESTA COCINA* — this app's own words (`10.5-iii-c`, `0077`, the
   * owner's ruling of 2026-11-04): Wera has no such deletion, so nothing here is
   * held to Wera's file. What goes is the deletion page's list, cut to a screen;
   * what stays is the one login. The box's label, *Eliminando…* and *Cancelar*
   * are `account`'s, Wera's words.
   */
  kitchenDeletion: {
    open: 'Eliminar esta cocina',
    /** What goes. ⚠️ The photos are in "todo lo que tiene"; when they are deleted is the aviso's. */
    warning:
      'Se borra esta cocina completa, con todo lo que tiene: su dirección, su punto en el mapa, ' +
      'su página en Wera y lo que publicó. No se puede deshacer.',
    /** What stays: the login, which is the same in the three apps. */
    keeps: 'Tu cuenta sigue: entras con ella a Wera Cocina, a Wera y a Wera Tienda, y puedes registrar otra cocina.',
    /**
     * ⚠️ `10.9d-ii` (G23): HOW MANY FOLLOW HER — warned, never blocked — and the one thing that stays:
     * her kitchen's name, 30 days, in the *Mis cocinas* of those who followed it (`0084`). From the
     * first follower; with none, nothing stays and nothing is said.
     */
    followers: (n: number) =>
      n === 1
        ? 'Te sigue 1 vecino en Wera. Dejará de ver tu cocina, y durante 30 días su lista dirá que dejó Wera.'
        : `Te siguen ${n} vecinos en Wera. Dejarán de ver tu cocina, y durante 30 días su lista dirá que dejó Wera.`,
    /**
     * ⚠️ `10.9e-ii` (G23): WHO HOLDS HER CARD — warned, never blocked: cards going and rewards still to give
     * go with the kitchen (`0085` cascades). From `kitchen_card`'s counts; with none, nothing is said.
     */
    tarjeta: (tarjetas: number, premios: number) => {
      const partes: string[] = [];
      if (tarjetas > 0) partes.push(tarjetas === 1 ? '1 vecino junta sellos en tu tarjeta' : `${tarjetas} vecinos juntan sellos en tu tarjeta`);
      if (premios > 0) partes.push(premios === 1 ? 'hay 1 premio por entregar' : `hay ${premios} premios por entregar`);
      const lista = partes.join(' y ');
      return `${lista.charAt(0).toUpperCase()}${lista.slice(1)}. Con la cocina se borran sus sellos y sus premios.`;
    },
    confirm: 'Eliminar esta cocina',
    errors: {
      /** `0077`'s `TD007`: the kitchen's name changed after the screen read it. */
      nameChanged: 'El nombre de la cocina cambió. Revísalo y escríbelo otra vez.',
      /** `0077`'s `TD012`: the kitchen is not hers alone, or is gone already. */
      notHersAlone: 'Solo la única persona dueña de esta cocina puede eliminarla.',
      /** ⚠️ `10.5b-iv-c`: `0079`'s `TD014` — a plate still to hand over here. */
      reservaPendiente:
        'Alguien tiene un apartado por recoger en esta cocina. Podrás eliminarla cuando se lo entregues o cuando termine su horario.',
    },
  },

  /**
   * ⚠️ `10.4b-iv-a`: WHAT SHE PUBLISHES — proposal B, his choice of 2026-10-29: one
   * or more lines, each a dish or, with one switch, a surprise bag, whose
   * description asks *¿Qué suele llevar?* and which may say what it is usually
   * worth; then when neighbours may come. Hints are muted ink, never values.
   * ⚠️ `10.5-v-a` (the owner's ruling of 2026-11-05): no word that makes the food
   * sound left over — the button is *Publicar una oferta* and the screen *Tu
   * oferta de hoy* (`test/palabras.test.ts`).
   */
  publicar: {
    abrir: 'Publicar una oferta',
    titulo: 'Tu oferta de hoy',
    repetida: 'Repetir',
    volver: 'Volver',
    que: '¿Qué ofreces?',
    platillo: 'Platillo',
    bolsa: 'Bolsa sorpresa',
    /** Each line's heading — `Platillo 2`, `Bolsa sorpresa 1` — which a problem names. */
    renglon: (surprise: boolean, n: number) => `${surprise ? 'Bolsa sorpresa' : 'Platillo'} ${n}`,
    nombre: 'Nombre',
    nombreEjemplo: { platillo: 'Comida corrida', bolsa: 'Bolsa de pan' },
    descripcion: { platillo: 'Descripción (opcional)', bolsa: '¿Qué suele llevar? (opcional)' },
    descripcionEjemplo: { platillo: 'Sopa, arroz y guisado del día', bolsa: '6 piezas de pan dulce' },
    precio: 'Precio de cada uno',
    cuantos: 'Cuántos hay',
    /** ⚠️ `10.5-v-d`: required on every line (the owner's ruling of 2026-11-06), so no *(opcional)*. */
    vale: 'Lo que vale normalmente',
    /** The drawing's two hints — muted ink in the boxes, and the card's figures until she types hers. */
    precioEjemplo: '60',
    /** How a figure with a comma was read, on its box's label. */
    seLee: (de: string, leido: string) => `${de}${de.endsWith('?') ? '' : ':'} ${leido}`,
    valeEjemplo: '120',
    etiquetas: 'Avisa si pica o si lleva (opcional)',
    etiqueta: {
      pica: 'Pica',
      cerdo: 'Cerdo',
      mariscos: 'Mariscos',
      cacahuate: 'Cacahuate',
      lacteos: 'Lácteos',
      gluten: 'Gluten',
    },
    quitar: 'Quitar',
    /** `10.5-ii`: each line's photo — *Repetir* brings yesterday's back. */
    foto: 'Foto (opcional)',
    sinFoto: 'Sin foto, va el dibujo de tu cocina.',
    otro: 'Otro platillo',
    cuando: '¿Cuándo pueden pasar?',
    /** `10.5-v-d`: over the card at the form's foot — Itacate's own card, filling in as she types. */
    asiLaVeran: 'Así la verán en Wera',
    desde: 'Desde',
    hasta: 'Hasta',
    /** `10.9o`: each row's sheet, its three wheels, and what they say as they turn. */
    desdeQueHora: '¿Desde qué hora?',
    hastaQueHora: '¿Hasta qué hora?',
    dia: 'Día',
    hora: 'Hora',
    minutos: 'Minutos',
    puedenPasar: 'Pueden pasar',
    publicar: 'Publicar',
    /** The bar above the number pads on an iPhone. */
    listo: 'Listo',
    sinLugar: 'No encontramos dónde entregas. Vuelve a tu cocina e intenta de nuevo.',
    /**
     * ⚠️ `10.5b-iv-c`: HOW THIS DISH MAY BE EATEN — asked only when her kitchen offers both ways
     * (*Mi cocina › Cómo se come*), after *Avisa si pica* (the family-shell page: *"The form, after
     * Avisa si pica"*). Both on at first; she switches one off for this offer.
     */
    comoSeCome: 'Cómo se come',
    llevar: 'Para llevar',
    aqui: 'Para comer aquí',
    /** A bag, when her kitchen offers both: the database makes it *para llevar* whatever is sent. */
    bolsaParaLlevar: 'Una bolsa sorpresa siempre es para llevar.',
    errores: {
      /** A problem said with its line's heading in front: `Platillo 2: escribe el precio.` */
      enRenglon: (renglon: string, problema: string) => `${renglon}: ${problema}`,
      linea: {
        name: 'escribe su nombre.',
        nameLong: 'el nombre es muy largo: hasta 80 letras.',
        descriptionLong: 'la descripción es muy larga: hasta 200 letras.',
        price: 'escribe el precio.',
        priceShape: 'el precio no se ve bien. Escríbelo así: 65 o 65.50.',
        count: 'escribe cuántos hay.',
        countShape: 'cuántos hay es un número del 1 al 999.',
        usual: 'escribe lo que vale normalmente, para que tus vecinos vean cuánto ahorran.',
        usualShape: 'lo que vale normalmente no se ve bien. Escríbelo así: 120.',
        usualLow: 'lo que vale normalmente tiene que ser más que el precio.',
        /** `10.5b-iv-c`: her kitchen offers both ways and she switched both off for this dish. */
        comer: 'elige para llevar, para comer aquí o las dos.',
      },
      ventana: {
        backwards: 'La hora de fin tiene que ser después de la de inicio.',
        ended: 'Esa hora ya pasó. Cambia el horario.',
        tooFar: 'Tiene que empezar en menos de 24 horas.',
        tooLong: 'El horario puede durar hasta 12 horas.',
      },
      noLines: 'Agrega lo que ofreces.',
      tooMany: 'Hasta 10 platillos por publicación.',
    },
  },

  /** `10.4b-iv-a`: her list, on her kitchen's screen — what is on offer, then what came before. */
  publicaciones: {
    titulo: 'Lo que publicaste',
    ninguna: 'Todavía no has publicado nada.',
    leyendo: 'Buscando lo que publicaste…',
    sinLeer: 'No pudimos leer lo que publicaste. Revisa tu conexión a internet.',
    estado: { oferta: 'En oferta', terminada: 'Terminó', retirada: 'Retirada' },
    /** One line's figures — `4 a $65` — and, for a bag, what it is usually worth. */
    cantidad: (count: number, price: string) => `${count} a ${price}`,
    vale: (price: string) => `vale ${price}`,
    repetir: 'Repetir',
    retirar: 'Retirar',
    /** ⚠️ Wera's inline question (*¿Cancelarla?*, `8k`), not a dialog. */
    retirarPregunta: '¿Retirarla?',
    retirarSi: 'Sí, retirar',
    retirarNo: 'No',
  },

  /**
   * ⚠️ `10.5-v-c-i`: THE TAB BAR — *Hoy · Apartados · Mi cocina*, the same for every kitchen (his
   * arrangement A, 2026-11-16; *Clientes* left it then, and the data with `10.9a-ii`).
   */
  pestanas: {
    hoy: 'Hoy',
    apartados: 'Apartados',
    miCocina: 'Mi cocina',
  },

  /**
   * ⚠️ `10.5-v-c-i`: *HOY* AS A HUB (his directions of 2026-11-06, the family-shell page's
   * round 6): the day's card — *Hoy en Itacate*, how many are on offer and until when, the
   * time left, each dish on a line — then *Publicar una oferta* with *Repetir*, then the
   * doors. Until her reservations are read the card counts what is on offer; then *Quedan 4
   * de 8* (`10.5b-iv-a`).
   */
  hoy: {
    enItacate: 'Hoy en Wera',
    /** *hasta las 19:00*; a window that ends another day names it: *hasta mañana a las 1:00*. */
    hasta: (dia: string | null, hora: string) => (dia === null ? `hasta las ${hora}` : `hasta ${dia} a las ${hora}`),
    porciones: (n: number) => (n === 1 ? '1 porción en oferta' : `${n} porciones en oferta`),
    enOferta: (n: number) => `${n} en oferta`,
    /** ⚠️ `10.5b-iv-a`: once her reservations are read — what is left of what she offers. */
    quedan: (n: number, de: number) => `Quedan ${n} de ${de}`,
    quedanRenglon: (n: number, de: number) => `quedan ${n} de ${de}`,
    /** *Faltan 1 h 40 min · 1 entregado*. */
    yEntregados: (falta: string, n: number) => (n === 1 ? `${falta} · 1 entregado` : `${falta} · ${n} entregados`),
    terminada: 'Terminada',
    /** Under the card's lines when there are more than it draws. */
    masRenglones: (n: number) => `y ${n} más`,
    faltan: (horas: number, minutos: number) =>
      horas === 0 ? `Faltan ${minutos} min` : minutos === 0 ? `Faltan ${horas} h` : `Faltan ${horas} h ${minutos} min`,
    menosDeUnMinuto: 'Falta menos de un minuto',
    empieza: (dia: string | null, hora: string) => (dia === null ? `Empieza a las ${hora}` : `Empieza ${dia} a las ${hora}`),
    /** The card's door, and what a screen reader says it opens. */
    verOfertas: 'Tus ofertas',
    nada: 'Hoy todavía no has publicado',
    ayer: (hora: string) => `Ayer publicaste a las ${hora}`,
    antes: (dia: string, hora: string) => `Publicaste el ${dia} a las ${hora}`,
    nunca: 'Tu primera oferta aparece aquí, y en Wera para tus vecinos.',
    terminado: 'Por hoy ya se terminó',
    terminadoDetalle: 'Lo que publicaste hoy ya no está en Wera.',
    repetir: 'Repetir:',
    /** A chip: what, how many, the price of one — *Comida corrida · 8 · $65*. */
    chip: (que: string, cuantos: number, precio: string) => `${que} · ${cuantos} · ${precio}`,
    /** What a screen reader says a chip does. */
    chipAyuda: (que: string) => `Repetir ${que}`,
    /** An offer of several dishes, named by its first: *Comida corrida y 2 más*. */
    yMas: (primero: string, otros: number) => `${primero} y ${otros} más`,
    /**
     * ⚠️ `10.9d-ii`: *TE SIGUEN 38 VECINOS* on the day's card (G22, the family-shell page's drawing) — how
     * many, never who; from the first follower (none, no line).
     */
    teSiguen: (n: number) => (n === 1 ? 'Te sigue' : 'Te siguen'),
    vecinos: (n: number) => (n === 1 ? '1 vecino' : `${n} vecinos`),
  },

  /**
   * ⚠️ `10.9a-iii`: THE NUDGES (the owner's rulings of 2026-11-16 and 17, round 6 of the grill: *"attractive but
   * not invasive"*; the family-shell page, round 7). The invitation is his words; the first offer's, the first
   * reservation's, a feature's lines and the photo's line are the page's drawing; her page's other parts and the
   * first handover's, decided in this row (the plan's status entry).
   */
  invitacion: {
    titulo: '¿Tienes alguna oferta?',
    texto: 'Publícala y la verán en Wera.',
  },
  /** One small celebration per first — the toast in the kitchen's green, with the cow. */
  festejo: {
    oferta: '¡Ya te ven en Wera!',
    apartado: '¡Tu primer apartado!',
    entrega: '¡Tu primera entrega!',
    /** `10.9f`: her first handover once she uses her numbers — the page's `firstToast('entrega', …)`. */
    entregaConNumeros: '¡Tu primera entrega! Ya cuenta en tus números',
  },
  /** The one quiet line under the day's card: her page's next missing part, or a feature she did not pick. */
  empujon: {
    pagina: {
      nombreGiro: 'Di qué es tu cocina',
      direccion: 'Completa tu dirección',
      frase: 'Escribe la frase de tu página',
      portada: 'Agrega una foto de tu cocina',
    },
    servicio: {
      tarjeta: '¿Quieres que regresen? Prueba la tarjeta de lealtad',
      promociones: '¿Algo nuevo que contar? Prueba las promociones',
      numeros: '¿Quieres saber cómo te va? Mira tus números',
      pedidos: '¿Te piden varias cosas a la vez? Llévalas en Pedidos',
      caja: '¿Te cuadra el dinero al final del día? Prueba Caja',
      insumos: '¿Se te acaban las cosas sin darte cuenta? Prueba Insumos',
      mesas: '¿Sirves en mesas? Lleva la cuenta de cada una',
      comandas: '¿Alguien más cocina? Que vea los pedidos en su pantalla',
      domicilio: '¿Llevas a domicilio? Di cuánto cobras por el envío',
    },
    /** Its ✕. */
    quitar: 'Quitar de Hoy',
    /** The toast after a feature's ✕, with *Deshacer*. */
    servicioQuitado: 'Lo encuentras en Mi cocina › Lo que usas',
  },
  /** *Hoy*'s tiles, one per feature she uses: a feature not set up yet, in its first-time state. */
  mosaicos: {
    primera: {
      tarjeta: ['Prepara tu tarjeta', 'Tu premio y cuántos sellos'],
      promociones: ['Crea tu primera promoción', 'Algo nuevo, de temporada o tu día'],
      numeros: ['Empiezan con tu primera entrega', 'Se llenan solos'],
      menu: ['Tus platillos, con sus precios', 'Con el nombre y el precio basta'],
      pedidos: ['Tus pedidos, en una lista', 'Lo que falta por entregar, arriba'],
      caja: ['Tu caja, cuadrada', 'Ábrela con el dinero que ya tiene'],
      insumos: ['Haz tu lista de insumos', 'Marca lo que se acaba'],
      mesas: ['Pon tus mesas', 'Dinos cuántas tienes y listo'],
      comandas: ['Lo que hay que preparar', 'En la pantalla de tu cocina'],
    },
    /** What a screen reader says of the dot. */
    porHacer: 'Por hacer',
  },
  /** *Así funciona*, three pictures, the first time she opens a feature (the page's `STRIP`). */
  asiFunciona: {
    titulo: 'Así funciona',
    cerrar: 'Cerrar',
    pasos: {
      tarjeta: ['Eliges tu premio y cuántos sellos', 'Te enseñan su código, o escanean el tuyo', 'Al completarla, le das su premio'],
      promociones: ['Escribes qué ofreces y hasta cuándo', 'Sale en tu página de Wera', 'Tus ofertas de esos días llevan su marca'],
      numeros: ['Cada entrega cuenta', 'Ves tus días y tus horas fuertes', 'Y cuántos vecinos regresan'],
      pedidos: ['Anotas lo que te piden', 'Ves lo que falta por preparar', 'Lo marcas cuando lo entregas'],
      caja: ['La abres con el dinero que ya tiene', 'Anotas lo que metes y lo que sacas', 'Al cerrar cuentas, y ves si cuadra'],
      insumos: ['Escribes lo que usas', 'Tocas lo que ya no hay o queda poco', 'Mandas la lista de lo que falta'],
      mesas: ['Tocas una mesa y dices cuántos son', 'Anotas lo que van pidiendo', 'Les cobras y la mesa queda libre'],
      comandas: ['Cada pedido llega solo a la cocina', 'Ves cuánto lleva esperando', 'Lo tocas cuando está listo'],
      menu: ['Escribes lo que vendes y su precio', 'Queda listo para anotar tus pedidos', 'Marcas lo que hoy ya no hay'],
      equipo: ['Agregas a quien te ayuda, con su PIN', 'Eliges qué hace cada quien', 'Cada quien entra con su PIN'],
      compras: ['Tocas lo que compraste, y cuánto si lo sabes', 'Tu lista de insumos se pone al día sola', 'Así sabes cuánto te cuesta cada platillo'],
      ventas: ['Cobras un pedido y se suma solo', 'Ves cuánto fue, cómo y quién lo cobró', 'Eliges de qué días'],
    },
  },

  /**
   * `10.5-v-c-i`: *TU PÁGINA EN ITACATE* — five things, the page's (`pageCard`). ⚠️ Since `10.9a-iii` no count:
   * *Tu página · N de 5* and every count of what she has not done went (his ruling of 2026-11-17); each part
   * missing is a row in *Mi cocina* with *Falta* (the page's `faltaRows`), and one quiet line on *Hoy*.
   */
  pendientes: {
    item: {
      nombreGiro: 'Nombre y giro',
      direccion: 'Tu dirección',
      frase: 'Tu frase',
      oferta: 'Tu primera oferta',
      portada: 'Foto de portada',
    },
    falta: 'Falta',
    paraTuPagina: 'Para tu página en Wera',
  },

  /**
   * `10.5-v-c-i`: *TUS OFERTAS*, A ROOM OF ITS OWN (his ruling of 2026-11-06): today's
   * offers with *Ya se terminó*, *Publicar una oferta*, then *Anteriores* with *Repetir*.
   * ⚠️ *Ya se terminó* is `withdraw_listing`, asked once inline as Wera asks (`8k`): from
   * `10.5b` it keeps what neighbours reserved.
   */
  ofertas: {
    titulo: 'Tus ofertas',
    /** The room's first line while something is on offer: *Hoy en Itacate · hasta las 19:00*. */
    enItacate: (hasta: string) => `Hoy en Wera · ${hasta}`,
    /** Back to the tab it was opened from. */
    volver: 'Hoy',
    hoy: 'Hoy',
    anteriores: 'Anteriores',
    /** Today's table in a wide window (the page the owner approved on 2026-12-25). */
    tabla: { oferta: 'Oferta', cuando: 'Cuándo pasan', precio: 'Precio', quedan: 'Quedan', apartadas: 'Apartadas' },
    nDe: (quedan: number, de: number) => `${quedan} de ${de}`,
    estado: { oferta: 'En oferta', terminada: 'Terminada' },
    yaSeTermino: 'Ya se terminó',
    pregunta: '¿La quitas de Wera?',
    si: 'Sí, ya se terminó',
    no: 'No',
    /** On a past offer she already published again today, where *Repetir* would be. */
    hoyTag: 'Hoy',
    repetir: 'Repetir',
    nota: 'Repetir la publica otra vez, con las horas de hoy, y la puedes deshacer.',
    ninguna: 'Todavía no has publicado nada.',
    /** With one on offer above. */
    ningunaAntes: 'Aquí van a aparecer las que ya terminaron.',
    /**
     * ⚠️ `10.5b-iv-c`: − AND + (the owner's call 17 of 2026-11-05): how many she offers now, never
     * below what is reserved; the price and the dish never change. What is left reads as *Hoy*
     * says it — `ES.hoy.quedanRenglon` — beside the two buttons.
     */
    menos: (platillo: string) => `${platillo}: uno menos`,
    mas: (platillo: string) => `${platillo}: uno más`,
    /** `set_listing_quantity`'s `TD019`: a neighbour reserved while she tapped −. */
    apartados: 'Alguien acaba de apartar: no puedes dejar menos de lo apartado.',
    /** Its `TD015`: withdrawn, or the window ended. */
    terminada: 'Esta oferta ya terminó.',
  },

  /**
   * ⚠️ `10.5b-iv-a`: *APARTADOS* — SHE SEES AND HANDS OVER. The owner's final design of 2026-11-10
   * (the page *Names, Records and Stars*, version 5): *Hoy* and *Historial*, each order led by its
   * number and what to prepare, the neighbour's name and score second and muted; each state one
   * colour and one action. *Entregar un apartado* and its words are slice 3's (the family-shell
   * page, stage 2, ruled 2026-11-05): the code typed, one big line of what to charge.
   * ⚠️ NO SENTENCE ABOUT PENALTIES (`10.5-v-a`): a reservation is drawn as a handover.
   */
  apartados: {
    titulo: 'Apartados',
    hoy: 'Hoy',
    historial: 'Historial',
    /** Under the switch: *3 por entregar · 1 por calificar*. */
    resumen: (entregar: number, calificar: number) =>
      [entregar > 0 ? `${entregar} por entregar` : null, calificar > 0 ? `${calificar} por calificar` : null]
        .filter((parte): parte is string => parte !== null)
        .join(' · ') || 'Nada por entregar',
    entregarUno: 'Entregar un apartado',
    entregar: 'Entregar',
    calificar: 'Calificar',
    noSePresento: 'No se presentó',
    siPaso: 'Sí pasó',
    /** Card 145: who reserved it is told, a minute later. */
    listo: {
      ya: 'Ya está listo',
      aviso: 'Listo. En un momento le mandamos un aviso.',
      /** On the order opened, with who marked it. */
      desde: (hora: string, quien: string | null) => (quien === null ? `Listo desde las ${hora}` : `Listo desde las ${hora} · ${quien}`),
      deshacer: 'Deshacer',
      deshacerAyuda: 'Deshacer: todavía no está listo',
      yaSalio: 'El aviso ya salió.',
    },
    marcas: {
      porEntregar: 'Por entregar',
      pronto: 'Por entregar',
      porCalificar: 'Por calificar',
      seLibero: 'Se liberó',
      entregado: 'Entregado',
      noSePresento: 'No se presentó',
      liberado: 'Se liberó',
      cancelo: 'Canceló',
      noVa: 'No va',
      canceladoCocina: 'Cancelado por la cocina',
    },
    /** Beside her hour, once it is 15 minutes away or less. */
    en: (minutos: number) => (minutos > 0 ? `en ${minutos} min` : minutos === 0 ? 'es ahora' : `hace ${-minutos} min`),
    /** What to prepare: *1 × Mole con arroz*. */
    platillo: (cuantos: number, nombre: string) => `${cuantos} × ${nombre}`,
    /** How to prepare it, short, on a card. */
    comerCorto: { llevar: 'Empácala', aqui: 'Sírvela' },
    /** What to charge, short, on a card — the final design's. */
    cobraCorto: {
      efectivo: (monto: string) => `Cobra ${monto} en efectivo`,
      tarjeta: (monto: string) => `Cobra ${monto} con tarjeta`,
      transferencia: (monto: string) => `Cobra ${monto} por transferencia`,
    },
    junto: (una: string, otra: string) => `${una} · ${otra}`,
    nueva: 'Cuenta nueva en Wera',
    porcentaje: (n: number) => `👍 ${n}%`,
    sinNombre: 'Sin nombre',
    entregadoA: (hora: string) => `Entregado a las ${hora}`,
    /** A plate that *se liberó*: *Ayer · 15:00 · no pasó por ella*. */
    noPaso: (dia: string, hora: string) => `${dia} · ${hora} · no pasó por ella`,
    /** Until when the clock waits for her thumb. */
    siNoLoCalificas: (cuando: string) => `Si no lo calificas antes de ${cuando}, cuenta como No se presentó.`,
    /** *las 16:00* today, *mañana a las 16:00* another day. */
    cuando: (dia: string | null, hora: string) => (dia === null ? `las ${hora}` : `${dia} a las ${hora}`),
    /** A past order's line: *Ayer · 1 × Mole con arroz · Llegó a tiempo*. */
    fila: (partes: readonly string[]) => partes.join(' · '),
    porCalificarGrupo: (n: number) => `Por calificar · ${n}`,
    anteriores: 'Anteriores',
    vacioHoy: 'Hoy no tienes apartados por entregar.',
    vacioHoyDetalle: 'Cuando un vecino aparte, aparece aquí con su código.',
    vacioHistorial: 'Todavía no hay apartados anteriores.',
    leyendo: 'Leyendo tus apartados…',
    sinLeer: 'No se pudieron leer tus apartados.',
    /** What a screen reader says of the count on the tab and on *Historial*. */
    cuentaAyuda: (n: number) => (n === 1 ? '1 por calificar' : `${n} por calificar`),
    /** What a screen reader says a card opens. */
    abrirAyuda: (codigo: string) => `Abrir el apartado ${codigo}`,
    pulgares: { arriba: '👍', abajo: '👎' },
    /** Why a handover or a thumb did not go through (`@/api/apartados`' `Falla`). */
    fallas: {
      sesion: 'No se pudo guardar: este apartado ya no es de tu cocina, o tu sesión se cerró. Entra de nuevo.',
      cambio: 'Este apartado cambió. Revísalo e intenta de nuevo.',
      yaNoSeCalifica: 'Ya no se puede calificar este apartado.',
      sinSenal: 'Sin conexión a internet. Intenta de nuevo en un momento.',
      otra: 'Algo salió mal. Intenta de nuevo.',
    },
  },

  /** `10.5b-iv-a`: an order opened — the final design's *An order opened*. */
  apartado: {
    volver: 'Apartados',
    pasa: (hora: string) => `Pasa a las ${hora}`,
    /** Her hour on another day — a window that crosses midnight, or tomorrow's offer: *Pasa mañana a las 13:00*. */
    pasaDia: (dia: string, hora: string) => `Pasa ${dia} a las ${hora}`,
    /** What an order that was not handed over came to: *Total $65 · efectivo*. */
    total: (monto: string, pago: string) => `Total ${monto} · ${pago}`,
    comerLargo: { llevar: 'Para llevar · empácala', aqui: 'Para comer aquí · sírvela' },
    conDesechable: (monto: string) => `Con desechable · ${monto}`,
    vecina: 'Quién lo apartó',
    calificaciones: (n: number) => (n === 1 ? '1 calificación' : `${n} calificaciones`),
    aparto: 'Apartó',
    pasaFila: 'Pasa',
    seLibera: 'Se libera si no pasa',
    entregado: 'Entregado',
    huboProblema: 'Hubo un problema',
    /** What lands in the owner's chat: the code and the kitchen, so he knows which order without asking. */
    problemaMensaje: (codigo: string, cocina: string) => `Hola, tuve un problema con el apartado ${codigo} en ${cocina} (Wera Cocina).`,
    yaNoEsta: 'Este apartado ya no está en tu lista.',
  },

  /** `10.5b-iv-a`: *ENTREGAR UN APARTADO* — slice 3's handover (the family-shell page, stage 2). */
  entregar: {
    titulo: 'Entregar un apartado',
    volver: 'Volver',
    escribe: 'Escribe el código del vecino',
    teLoDice: 'Te lo dice o te enseña su teléfono.',
    /** The box always ready beside *Hoy* and *Apartados* on a computer (the page the owner approved on 2026-12-25). */
    caja: { titulo: 'Entregar', escribe: 'Escribe el código del vecino, o escanéalo.' },
    noEsta: 'Ese código no está en tus apartados de hoy. Pídeselo otra vez.',
    borrar: 'Borrar',
    codigo: (codigo: string) => `Código ${codigo}`,
    esDeHoy: 'Es de hoy',
    comerGrande: { llevar: 'Para llevar: empácala', aqui: 'Para comer aquí: sírvela' },
    pago: { efectivo: 'Efectivo', tarjeta: 'Tarjeta', transferencia: 'Transferencia' },
    cobraLargo: {
      efectivo: (monto: string) => `Cobra ${monto} en efectivo`,
      tarjeta: (monto: string) => `Cobra ${monto} con tu terminal`,
      transferencia: (monto: string) => `Dale tus datos y revisa en tu banco que llegó ${monto}`,
    },
    cobraleAqui: 'Cóbrale cuando acostumbres: al servir o al terminar.',
    yaCobre: 'Ya cobré y lo entregué',
    yaLaServi: 'Ya la serví',
    otroCodigo: 'Otro código',
    yaSeEntrego: (hora: string) => `Ya se entregó a las ${hora}.`,
    /** After *Ya cobré y lo entregué* — the final design's *After the handover*: *Cobraste $65 en efectivo · 14:31*. */
    cobraste: {
      efectivo: (monto: string, hora: string) => `Cobraste ${monto} en efectivo · ${hora}`,
      tarjeta: (monto: string, hora: string) => `Cobraste ${monto} con tarjeta · ${hora}`,
      transferencia: (monto: string, hora: string) => `Cobraste ${monto} por transferencia · ${hora}`,
    },
    /** After *Ya la serví*: she charges when she usually does, so nothing says she did. */
    laServiste: (hora: string) => `La serviste a las ${hora}`,
    /** ⚠️ *Entregar* is always recorded (ruled 2026-11-10): she is told, never stopped. */
    cancelado: 'Este apartado se canceló. Si se lo das, queda como entregado.',
    /** ⚠️ She swiped *Ya lo tengo* in Itacate before the counter recorded it: what to charge stays, and the button. */
    yaLoMarco: 'En Wera ya marcó que lo recogió. Si todavía no se lo das, cóbrale y entrégaselo.',
    terminado: 'Su horario ya terminó. Si se lo das, queda como entregado.',
    leyendo: 'Leyendo tus apartados de hoy…',
    /**
     * `10.5b-iv-b`: with no signal a code not on the phone may be a reservation made since the last read —
     * so never *Pídeselo otra vez* alone: *Ese código no está en tus apartados de las 13:05. Sin señal no llegan los nuevos.*
     */
    noEstaSinSenal: (cuando: string) => `Ese código no está en tus apartados de ${cuando}. Sin señal no llegan los nuevos.`,
    /** `10.5b-iv-b`: under *Entregado* while her handover waits on the phone. */
    guardadaAqui: `Guardada en ${AQUI}. Se envía sola cuando vuelve la señal.`,
    /**
     * ⚠️ `10.9j-ii-b` (the owner's J2 and J3 of 2026-11-20, as `10.9j-i`'s drawing words them): HER TICKET'S QR,
     * sealed by the database with her kitchen's secret and checked on THIS phone with no signal — offered on the
     * keypad, always: scanning is quicker than typing, and with no signal it is the only way to check a ticket
     * this phone never read (J3: a typed code it never read is never handed over).
     */
    escanear: {
      ayuda: `Escanea el código de su apartado: ${EN_NAVEGADOR ? 'esta computadora' : 'tu teléfono'} lo revisa sin señal.`,
      escaner: {
        boton: 'Escanear su código',
        apunta: 'Apunta al código de su apartado',
        sinPermiso: 'Sin la cámara no se puede escanear. Escribe su código con el teclado.',
        ajustes: 'Permitir la cámara en Ajustes',
        noEs: 'Ese código no es de un apartado de tu cocina.',
        noAbre: 'La cámara no abrió. Escribe su código con el teclado.',
      },
    },
    /** ⚠️ `10.9j-ii-b`: an order drawn from her ticket's seal — this phone never read it, and checked it itself. */
    revisado: `Revisado en ${AQUI}`,
    /** ⚠️ `10.9j-ii-b`: the seal never carries her name (J2) — it comes with the next read. */
    despues: 'Su nombre y su calificación aparecen cuando vuelva la señal.',
  },

  /**
   * `10.5b-iv-b`: THE HANDOVER WITH NO SIGNAL — what the counter says when the phone is all she has (ADR-035
   * §2.6: reads from the phone with visible staleness, writes queued and said). ⚠️ *Todavía están en este
   * teléfono…* is Wera's sentence for its unsent notes (`app/src/strings.ts`, `unsentNote`), so the family
   * says it one way.
   */
  cola: {
    /** *Sin señal. Lo que ves se leyó a las 13:05.* — or *ayer a las 21:40*. */
    sinSenal: (dia: string | null, hora: string) =>
      dia === null ? `Sin señal. Lo que ves se leyó a las ${hora}.` : `Sin señal. Lo que ves se leyó ${dia} a las ${hora}.`,
    /** With no signal and nothing ever read on this phone. */
    sinDatos: 'Sin señal. Tus apartados aparecen aquí en cuanto vuelva.',
    /** *2 entregas y 1 calificación por enviar* — ⚠️ `10.9e-ii`: and *1 sello*, *1 premio* scanned with no signal. */
    porEnviar: (entregas: number, calificaciones: number, sellos = 0, premios = 0, cambios = 0, pedidos = 0, caja = 0, insumos = 0, mesas = 0, comandas = 0, compras = 0, tiradas = 0) => {
      const partes: string[] = [];
      if (entregas > 0) partes.push(entregas === 1 ? '1 entrega' : `${entregas} entregas`);
      if (calificaciones > 0) partes.push(calificaciones === 1 ? '1 calificación' : `${calificaciones} calificaciones`);
      if (sellos > 0) partes.push(sellos === 1 ? '1 sello' : `${sellos} sellos`);
      if (premios > 0) partes.push(premios === 1 ? '1 premio' : `${premios} premios`);
      if (cambios > 0) partes.push(cambios === 1 ? '1 cambio del menú' : `${cambios} cambios del menú`);
      if (mesas > 0) partes.push(mesas === 1 ? '1 cambio en tus mesas' : `${mesas} cambios en tus mesas`);
      if (comandas > 0) partes.push(comandas === 1 ? '1 cambio en las comandas' : `${comandas} cambios en las comandas`);
      if (pedidos > 0) partes.push(pedidos === 1 ? '1 pedido' : `${pedidos} pedidos`);
      if (caja > 0) partes.push(caja === 1 ? '1 registro de la caja' : `${caja} registros de la caja`);
      if (insumos > 0) partes.push(insumos === 1 ? '1 insumo anotado' : `${insumos} insumos anotados`);
      if (compras > 0) partes.push(compras === 1 ? '1 compra' : `${compras} compras`);
      if (tiradas > 0) partes.push(tiradas === 1 ? '1 cosa que se tiró' : `${tiradas} cosas que se tiraron`);
      const lista = partes.length === 1 ? partes[0] : `${partes.slice(0, -1).join(', ')} y ${partes[partes.length - 1]}`;
      return `${lista} por enviar`;
    },
    /**
     * Wera's sentence, in the singular for one (found on the emulator: *1 entrega por enviar · Todavía están…*).
     * ⚠️ `10.9e-ii`: *sola* agrees with *entrega* and *calificación*; with a stamp or a reward among them, no adjective.
     * ⚠️ `cuantas` is what `porEnviar` counts: an order with its charge is one.
     */
    seEnvian: (cuantas: number, femenino = true) =>
      cuantas === 1
        ? femenino
          ? `Todavía está en ${AQUI}. Se envía sola cuando vuelve la señal.`
          : `Todavía está en ${AQUI}. Se envía cuando vuelve la señal.`
        : femenino
          ? `Todavía están en ${AQUI}. Se envían solas cuando vuelve la señal.`
          : `Todavía están en ${AQUI}. Se envían cuando vuelve la señal.`,
  },

  /**
   * `10.5b-iv-a`: HER THUMB ABOUT THE NEIGHBOUR — the final design's *After the handover*: one
   * tap is enough, his labels after it, *Después* to leave it for later.
   */
  pulgar: {
    pregunta: (nombre: string | null) => (nombre === null ? '¿Cómo te fue?' : `¿Cómo te fue con ${nombre}?`),
    arribaAyuda: 'Bien',
    abajoAyuda: 'Mal',
    etiquetas: {
      a_tiempo: 'Llegó a tiempo',
      amable: 'Persona amable',
      tarde: 'Se presentó tarde',
      pago: 'Problemas con el pago',
      no_se_presento: 'No se presentó',
    },
    listo: 'Listo',
    despues: 'Después',
    /** Under a thumb she may still change. */
    cambiarHasta: (cuando: string) => `Puedes cambiarla hasta ${cuando}.`,
    /** The clock's, never a person's. */
    reloj: 'Nadie lo calificó en 24 horas: cuenta como No se presentó.',
    calificaste: (nombre: string | null) => (nombre === null ? 'Calificación guardada' : `Calificaste a ${nombre}`),
  },

  /**
   * `10.5b-iv-a`: THE TERMS, ONCE, BEFORE HER FIRST THUMB (the final design). Kept on this phone
   * (`@/lib/terminos`) while the owner rules where — the plan's decisions block.
   */
  terminos: {
    titulo: 'Antes de tu primera calificación',
    texto: 'Después de entregar puedes calificar a quien apartó con 👍 o 👎. Tu calificación cuenta en su porcentaje, que ven las cocinas donde aparta.',
    nunca: 'Esa persona ve su porcentaje, nunca qué cocina la calificó. Califica solo lo que pasó.',
    terminos: 'Términos de uso',
    aviso: 'Aviso de privacidad',
    acepto: 'Acepto y sigo',
  },

  /** `10.5b-iv-a`: *LO QUE SIGUE* on *Hoy* — the next handover (the family-shell page's zone 2). */
  loQueSigue: {
    titulo: 'Lo que sigue',
    /** *Mole con arroz para llevar · $60 efectivo*. */
    detalle: (plato: string, comer: string, monto: string, pago: string) => `${plato} ${comer} · ${monto} ${pago}`,
    comer: { llevar: 'para llevar', aqui: 'para comer aquí' },
    pago: { efectivo: 'efectivo', tarjeta: 'tarjeta', transferencia: 'transferencia' },
    mas: (n: number) => (n === 1 ? 'Y 1 apartado más por entregar' : `Y ${n} apartados más por entregar`),
  },

  /**
   * `10.5-v-c-i`: *MI COCINA* — what she sets once (the family-shell page's `cMi`): her page
   * and its checklist, where she hands food over, her trade, help and her account.
   */
  miCocina: {
    titulo: 'Mi cocina',
    giro: 'Qué es tu cocina',
    /**
     * ⚠️ `10.5b-iv-c`: HER SETTINGS, rows among the ones she sets once (`10.5b-ii`'s final design,
     * *Mi cocina*: *Cómo te pagan*, *Cómo se come*, *El desechable*, *Tus calificaciones*,
     * *Ajustes de apartados*), each with what it is set to under it — state first (ADR-035 §2.8).
     */
    cobro: 'Cómo te pagan',
    comer: 'Cómo se come',
    desechable: 'El desechable',
    calificaciones: 'Tus calificaciones',
    ajustesApartados: 'Ajustes de apartados',
    /** Each row's line: what is set. */
    separador: ' · ',
    desechableCobras: (precio: string) => `${precio} por cada plato para llevar`,
    desechableNo: 'No lo cobras',
    calificacionesListas: (promedio: string, n: number) => `★ ${promedio} · ${n} ${n === 1 ? 'calificación' : 'calificaciones'}`,
    calificacionesPocas: 'Todavía sin calificaciones',
    pueden: (quien: string) => `Pueden apartar: ${quien}`,
    /** A setting read that failed: the row still opens its screen, which says so. */
    sinLeer: 'No se pudo leer',
    ayuda: 'Ayuda',
    whatsapp: 'Escríbenos por WhatsApp',
    whatsappDetalle: 'Te contesta una persona',
    /** What lands in the owner's chat — it names this app, as *¿Olvidaste tu contraseña?* does. */
    ayudaMensaje: 'Hola, necesito ayuda con Wera Cocina.',
    ayudaMensajeConCorreo: (email: string) => `Hola, necesito ayuda con Wera Cocina. Mi correo es ${email}`,
    comoSeUsa: 'Cómo se usa',
    comoSeUsaDetalle: 'Tres pasos de cada herramienta que usas',
    aviso: 'Aviso de privacidad',
    cuenta: 'Tu cuenta',
  },

  /**
   * ⚠️ `10.9b-ii`: *QUIÉN TRABAJA AQUÍ* — the owner's list in her *Mi cocina* (the family-shell page,
   * round 7; G18, G19: inviting and removing are hers). Each person by name and role, *Quitar a …*
   * on a helper. *Invitar a alguien* is `10.9b-iii`'s. The role words are the drawing's (*Dueña · tú*,
   * *Ayudante*); `manager` has no drawing — no kitchen has one (G18 left the third role open).
   */
  equipo: {
    seccion: 'Quién trabaja aquí',
    roles: { owner: 'Dueña o dueño', manager: 'Encargada o encargado', staff: 'Ayudante' },
    tu: (rol: string) => `${rol} · tú`,
    sinLeer: 'No se pudo leer quién trabaja aquí.',
    quitarTitulo: (nombre: string) => `¿Quitar a ${nombre} de tu cocina?`,
    /** What happens, true today; the card's code once her kitchen uses the card (`@/lib/ayudante`' `conTarjeta`). */
    quitarTexto: 'Su teléfono deja de ver tu cocina.',
    quitarTextoConTarjeta: 'Su teléfono deja de ver tu cocina, y su código para sellar deja de servir.',
    quitar: (nombre: string) => `Quitar a ${nombre}`,
    quitando: 'Quitando…',
    cancelar: 'Cancelar',
    quitada: (nombre: string) => `Quitaste a ${nombre} de tu cocina`,
    /** After *Deshacer*: she is back — or why not. */
    sigue: (nombre: string) => `Listo: ${nombre} sigue en tu cocina.`,
    noSigue: (porque: string) => `No se pudo deshacer. ${porque}`,
    /** `PGRST116`: the update found no row she may change — she is not the owner. */
    noSePudoQuitar: 'Solo la dueña o el dueño de la cocina puede quitar a alguien.',
    /** `10.9b-iii`: the row that opens *Invitar a alguien* (the drawing's, without the camera until `10.9c`). */
    invitar: 'Invitar a alguien',
    /** The drawing's words, since `10.9c` draws the QR she scans. */
    invitarDetalle: 'Con un código que escanea',
  },
  /**
   * `10.9b-iii` — *Invitar a alguien*, the owner's sheet (the family-shell page's `invitarSheet`): a code for
   * one person, good for 24 hours (his ruling of 2026-11-18). Since `10.9c` a QR of it above the typed code,
   * as the drawing has it (*… y escanee esto*): she scans it, or types it under the QR.
   */
  invitar: {
    titulo: 'Invitar a alguien',
    texto: 'Que abra Wera Cocina en su teléfono, toque Unirme a una cocina y escanee este código.',
    /** The QR, to a screen reader: the code itself is read out under it. */
    qr: 'El código para escanear',
    haciendo: 'Haciendo el código…',
    /** When it stops working: always tomorrow, at this hour. */
    vale: (hora: string) => `Sirve para una persona, hasta mañana a las ${hora}.`,
    /** What she may do there, true today; the card's stamps once her kitchen uses the card (`@/lib/ayudante`' `conTarjeta`). */
    podra: 'Podrá entregar y publicar ofertas.',
    podraConTarjeta: 'Podrá entregar, dar sellos y premios, y publicar ofertas.',
    compartir: 'Compartir el código',
    listo: 'Listo',
    otraVez: 'Intentar de nuevo',
    /** What *Compartir* sends — it names the kitchen, as Wera's invitation names the shop. */
    mensaje: (cocina: string, codigo: string, hora: string) =>
      `Te invito a ayudar en ${cocina}. Abre Wera Cocina, toca «Unirme a una cocina» y escribe este código: ${codigo}. ` +
      `Sirve una sola vez, hasta mañana a las ${hora}.`,
  },
  /**
   * `10.9b-iii` — the first run's fork, after her account (G32's first run: *Registrar mi cocina* /
   * *Unirme a una cocina*), and joining with a code (the drawing's *Unirme a Fonda Doña Mari*).
   */
  empezar: {
    antetitulo: 'Wera Cocina',
    titulo: '¿Qué quieres hacer?',
    registrar: 'Registrar mi cocina',
    registrarDetalle: 'Tu cocina, tu página y tus ofertas',
    unirme: 'Unirme a una cocina',
    unirmeDetalle: 'Con el código que te dio la cocina',
    /**
     * ⚠️ `10.5b-vi-a`: THE TERMS, ACCEPTED BEFORE ANYTHING IS PUBLISHED — Google asks that they are before anyone
     * creates what others see, and a kitchen publishes before its first thumb (`ES.terminos`). Here and not on the
     * sign-up: one login serves the three apps, so whoever made hers in Wera Tienda never meets this app's sign-up —
     * and everyone with no kitchen lands here (`@/auth/guard`), the owner and the helper alike.
     */
    aceptasLead: 'Al registrar tu cocina o unirte a una, aceptas los ',
    terminos: 'Términos de uso',
    /** Accepting is the terms' alone; how her data is used is the aviso's to say (the hostile read, NMX-COE-001 5.2.2). */
    comoUsamos: '. Cómo usamos tus datos está en el ',
    aviso: 'Aviso de privacidad',
    punto: '.',
  },
  unirme: {
    antetitulo: 'Wera Cocina',
    titulo: 'Unirme a una cocina',
    volver: 'Volver',
    texto: 'Pídele a la dueña o al dueño que abra Mi cocina › Invitar a alguien y escanea su código.',
    /**
     * `10.9c` — the camera over the typed box (`@/ui/Escaner`): asked the first time she taps; refused, the
     * typed box is the way.
     */
    escaner: {
      boton: 'Escanear su código',
      apunta: 'Apunta a su código',
      sinPermiso: 'Sin la cámara no se puede escanear. Escribe su código aquí abajo.',
      ajustes: 'Permitir la cámara en Ajustes',
      noEs: 'Ese no es el código para unirte a una cocina.',
      noAbre: 'La cámara no abrió. Escribe su código aquí abajo.',
    },
    codigo: 'O escribe su código',
    /** A hint in muted ink: how many, never a code. */
    codigoEjemplo: '16 letras y números',
    buscando: 'Buscando la cocina…',
    unirme: (cocina: string) => `Unirme a ${cocina}`,
    uniendo: 'Uniéndote…',
    /** `TD005`: none, or someone else used it. */
    noSirve: 'Ese código no sirve: no existe o ya lo usó alguien. Pídele uno nuevo a la dueña o al dueño.',
    /** `TD003`: it expired. */
    vencio: 'Ese código ya venció. Pídele uno nuevo a la dueña o al dueño.',
    otraVez: 'Intentar de nuevo',
    /** The toast on *Hoy*, once she is in. */
    listo: (cocina: string) => `Listo: ya ayudas en ${cocina}.`,
  },

  /**
   * ⚠️ `10.9b-ii`: A HELPER'S OWN WORDS — her *Hoy*'s band and her *Mi cocina* (the family-shell
   * page's *Ayudante*, round 7). ⚠️ *Ayudas aquí* says what is true today (`@/lib/ayudante`): stamps
   * and rewards only once her kitchen uses the card this build carries.
   */
  /** Card 153: the PIN of whoever runs the kitchen, for one thing. */
  /** What the database will not take as it is (`@/ui/NoEntro`). */
  noEntro: {
    cobro: (monto: string, metodo: string, folio: string | null) => `${folio === null ? 'Un cobro' : `Un cobro del pedido ${folio}`} no se guardó: ${monto} · ${metodo}. Revisa las cantidades y cóbralo otra vez.`,
    toma: (folio: string | null) => `${folio === null ? 'Este pedido' : `El pedido ${folio}`} no se guardó, y sus cobros tampoco. Anota lo que lleva, quítalo y tómalo otra vez.`,
    cobrar: 'Cobrar otra vez',
    ver: 'Ver pedido',
    reintentar: 'Intentar de nuevo',
    quitar: 'Quitar pedido',
    quitarSi: 'Sí, quitarlo',
    quitarNo: 'Mejor no',
  },
  permiso: {
    titulo: {
      devolver: (monto: string | null) => (monto === null ? 'Autorizar la cancelación' : `Autorizar devolver ${monto}`),
      descuento: (monto: string | null) => (monto === null ? 'Autorizar el descuento' : `Autorizar ${monto} de descuento`),
      movimiento: (monto: string | null) => (monto === null ? 'Autorizar el movimiento' : `Autorizar mover ${monto} de la caja`),
      cajon: () => 'Autorizar abrir el cajón',
    },
    quien: '¿Quién autoriza? Toca su nombre y que ponga su PIN.',
    pon: (nombre: string) => `Que ${nombre} ponga su PIN aquí. Sirve solo para esto.`,
    puntos: (n: number) => (n === 1 ? '1 número escrito' : `${n} números escritos`),
    autorizar: 'Autorizar',
    autorizando: 'Revisando…',
    cancelar: 'Cancelar',
    otraVez: 'Intentar de nuevo',
    faltaQuien: 'Toca quién autoriza.',
    faltaPin: 'El PIN lleva de 4 a 6 números.',
    pinMal: 'Ese PIN no es. Intenta de nuevo.',
    quedan: (n: number) => (n <= 1 ? 'Ese PIN no es. Queda 1 intento.' : `Ese PIN no es. Quedan ${n} intentos.`),
    /** Closed, what she asked for keeps waiting, with its card. */
    despues: 'Pedirlo después',
    noSePudo: 'No se pudo autorizar. Intenta de nuevo.',
    noPuede: (nombre: string) => `${nombre} ya no puede autorizar esto.`,
    sinPin: (nombre: string) => `${nombre} no tiene PIN. Se le pone en Mi cocina › Equipo.`,
    cerrado: (nombre: string) => `El PIN de ${nombre} está detenido por varios intentos. Prueba en unos minutos.`,
    otraSucursal: (nombre: string) => `${nombre} trabaja en otra sucursal.`,
    nadie: 'Quien lleva la cocina todavía no tiene PIN. Se pone en Mi cocina › Equipo, y luego autoriza aquí.',
    /** What waits for it: `que` is one or more of the five under it. */
    falta: (que: string) => `Falta el PIN de quien lleva la cocina para ${que}. Todavía no se hace.`,
    y: ' y ',
    elPedido: (folio: string | null) => (folio === null ? 'este pedido' : `el pedido ${folio}`),
    delPedido: (folio: string | null) => (folio === null ? 'de este pedido' : `del pedido ${folio}`),
    paraCancelar: (elPedido: string) => `cancelar ${elPedido}`,
    paraQuitar: (delPedido: string) => `quitar algo ${delPedido}`,
    paraDevolver: (monto: string, delPedido: string) => `devolver ${monto} ${delPedido}`,
    paraDescontar: (monto: string, delPedido: string) => `descontar ${monto} ${delPedido}`,
    /** Another phone gave one meanwhile: whoever puts the PIN is told before. */
    yaTiene: (monto: string) => `Este pedido ya tiene ${monto} de descuento. Este se suma.`,
    enLugar: 'Este descuento queda en lugar del que esperaba el PIN.',
    /** On the sheet, for a movement of a till: two of the same amount are told apart. */
    esPara: (que: string) => `Es para ${que}.`,
    paraMeter: (monto: string, porque: string) => `meter ${monto} a la caja (${porque})`,
    paraSacar: (monto: string, porque: string) => `sacar ${monto} de la caja (${porque})`,
    ponerlo: 'Poner el PIN',
    mejorNo: 'Mejor no',
    noEsTuyo: 'Eso no lo hace tu puesto. Pídeselo a quien lleva la cocina.',
  },
  /** Card 150: *Mi cocina* › *Equipo*. */
  /** Card 196: her tables, drawn once. */
  /** Card 197: the tables of the day. */
  comandas: {
    titulo: 'Comandas',
    volver: 'Volver',
    sinDatos: 'Sin señal. Las comandas aparecen aquí en cuanto vuelva.',
    sinLeer: 'No pudimos leer las comandas. Revisa tu conexión a internet.',
    apagado: 'La pantalla de cocina no está disponible por ahora.',
    porHacer: 'Por hacer',
    nada: 'Nada por hacer',
    faltan: (n: number) => `${n} por hacer`,
    enHoy: 'La pantalla de tu cocina',
    listas: 'Listas',
    cuantas: (n: number) => (n === 1 ? '1 comanda' : `${n} comandas`),
    estacion: 'Estación',
    todas: 'Todo',
    ponerEstaciones: 'Poner estaciones',
    cambiarEstaciones: 'Cambiar estaciones',
    agotar: 'Hoy ya no hay',
    nadaPorHacer: 'Nada por hacer. Lo que pidan aparece aquí.',
    nadaListo: 'Aún no terminas ninguna.',
    comer: { aqui: 'Para comer aquí', llevar: 'Para llevar', domicilio: 'A domicilio' },
    app: { web: 'Tu página', uber_eats: 'Uber Eats', rappi: 'Rappi', didi: 'DiDi' },
    prisa: { bien: 'A tiempo', pronto: 'Ya casi', tarde: 'Tarde' },
    paraLas: (hora: string) => `Para las ${hora}`,
    paraElDia: (diaYHora: string) => `Para el ${diaYHora}`,
    elDia: (dia: string, hora: string) => `${dia}, ${hora}`,
    lleva: (tiempo: string) => `Lleva ${tiempo}`,
    acaba: 'Acaba de llegar',
    listo: 'Listo',
    regresar: 'Regresar a la cocina',
    marcada: (quien: string) => `${quien}: listo`,
    regresada: (quien: string) => `${quien}: otra vez por hacer`,
    deshecho: 'Quedó como estaba',
    cancelada: 'Cancelado',
    yaNo: (porque: string | null) => (porque === null ? 'Ya no va' : `Ya no va: ${porque}`),
    nota: (nota: string) => `Nota: ${nota}`,
  },
  /** Card 213: what she charges to deliver. */
  domicilio: {
    titulo: 'A domicilio',
    volver: 'Volver',
    detalle: 'Cuánto cobras por llevar',
    pregunta: '¿Cómo cobras el envío?',
    como: {
      gratis: 'No lo cobro',
      fijo: 'Lo mismo a todos',
      colonia: 'Según la colonia',
      distancia: 'Según la distancia',
      cotizar: 'Lo digo en cada pedido',
    },
    cotizarDetalle: 'Al tomar el pedido escribes cuánto es, o lo dejas pendiente.',
    costo: 'Costo del envío',
    costoCorto: 'Costo',
    ejemplo: 'Ej. 25',
    /** In an empty amount of a list. ⚠️ Never a number: it would read as one she wrote. */
    porVer: 'Por ver',
    lista: {
      colonias: {
        titulo: 'Tus colonias',
        detalle: 'Si dejas el costo vacío, lo dices en cada pedido. Igual si te piden de una que no está aquí.',
        que: 'Colonia',
        queEjemplo: 'Ej. Centro',
        queN: (n: number) => `Colonia ${n}`,
        costoN: (n: number) => `Costo de la colonia ${n}`,
        quitarN: (n: number) => `Quitar la colonia ${n}`,
        agregar: 'Agregar otra colonia',
      },
      distancias: {
        titulo: 'Tus distancias',
        detalle: 'Si dejas el costo vacío, lo dices en cada pedido. Igual si te piden de más lejos.',
        que: 'Hasta (km)',
        queEjemplo: 'Ej. 3',
        queN: (n: number) => `Hasta cuántos kilómetros, distancia ${n}`,
        costoN: (n: number) => `Costo de la distancia ${n}`,
        quitarN: (n: number) => `Quitar la distancia ${n}`,
        agregar: 'Agregar otra distancia',
      },
    },
    hasta: (km: string) => `hasta ${km} km`,
    /** Card 214: in one order. */
    enPedido: {
      linea: 'Envío',
      queColonia: '¿A qué colonia?',
      queTanLejos: '¿Qué tan lejos?',
      buscar: 'Buscar una colonia o distancia',
      otraColonia: 'Otra colonia',
      cualColonia: 'Cuál colonia (si quieres)',
      masLejos: 'Más lejos',
      despues: 'Si lo dejas vacío, lo pones después en el pedido.',
      gratis: (desde: string) => `No se cobra: la compra llega a ${desde}.`,
      minimo: (minimo: string, falta: string) => `Tu compra mínima para llevar es de ${minimo}. Faltan ${falta}.`,
      porVer: 'Falta poner cuánto',
      poner: 'Poner el costo del envío',
      cambiar: 'Cambiar el envío',
      titulo: 'Envío',
      guardar: 'Guardar',
    },
    siQuieres: 'Si quieres',
    minimo: 'Compra mínima para llevar',
    ninguno: 'Sin mínimo',
    gratisDesde: 'Envío gratis en compras desde',
    nunca: 'Nunca',
    sinLeer: 'No pudimos leer cuánto cobras. Revisa tu conexión a internet.',
    apagado: 'El envío a domicilio no está disponible por ahora.',
    noPuedes: 'Solo quien lleva la cocina puede cambiar cuánto se cobra.',
    revisa: 'Algo no se pudo guardar. Revisa los nombres y los costos.',
    falta: {
      como: 'Elige cómo cobras el envío.',
      costo: 'Falta cuánto cuesta el envío.',
      costoRaro: 'Revisa el costo del envío.',
      costoRaroDe: (que: string) => `Revisa el costo de ${que}.`,
      colonia: 'A una colonia le falta su nombre.',
      larga: (n: number) => `El nombre de una colonia es muy largo: hasta ${n} letras.`,
      repetida: (colonia: string) => `${colonia} está dos veces. Quita una.`,
      colonias: 'Escribe al menos una colonia.',
      distancia: 'A una distancia le faltan los kilómetros.',
      distanciaRara: 'Revisa los kilómetros: 3, o 2.5.',
      distanciaRepetida: (km: string) => `Hasta ${km} km está dos veces. Quita una.`,
      distancias: 'Escribe al menos una distancia.',
      muchas: (n: number) => `Son demasiadas: caben hasta ${n}.`,
      minimo: 'Revisa la compra mínima.',
      gratisDesde: 'Revisa desde cuánto es gratis el envío.',
    },
    cambio: 'Alguien más cambió cuánto cobras mientras tanto. Lo tuyo no se ha guardado.',
    verCambio: 'Ver cómo quedó',
    sinSenal: 'Sin internet no se puede guardar. Puedes escribirlo y guardar cuando vuelva.',
    guardar: 'Guardar',
    guardando: 'Guardando…',
    guardaste: 'Guardaste cuánto cobras',
    salirTitulo: '¿Salir sin guardar?',
    salirTexto: 'Se pierde lo que cambiaste.',
    salir: 'Sí, salir',
    seguir: 'Seguir aquí',
  },

  estaciones: {
    titulo: 'Estaciones de cocina',
    volver: 'Volver',
    explica: 'Pon una estación por cada lugar donde se prepara. Cada una ve solo lo suyo.',
    sugeridas: ['Cocina', 'Plancha', 'Barra', 'Postres'],
    nombre: (n: number) => `Estación ${n}`,
    quitar: (nombre: string) => `Quitar ${nombre}`,
    quitarSin: 'Quitar',
    agregar: 'Agregar otra estación',
    queHace: '¿Qué sale de cada una?',
    queHaceDetalle: 'Lo que no pongas en ninguna aparece en todas.',
    sinCategorias: 'Cuando tu menú tenga categorías, aquí eliges cuáles salen de cada estación.',
    enTodas: 'Todas',
    guardar: 'Guardar',
    guardaste: 'Guardaste tus estaciones',
    faltaNombre: 'A una estación le falta su nombre.',
    repetida: 'Hay dos estaciones con el mismo nombre. Cámbiale el nombre a una.',
    noPuedes: 'Solo quien lleva la cocina puede cambiar las estaciones.',
    revisa: 'Algo no se pudo guardar. Revisa los nombres de las estaciones.',
    salirTitulo: '¿Salir sin guardar?',
    salirTexto: 'Se pierde lo que cambiaste de tus estaciones.',
    salir: 'Sí, salir',
    seguir: 'Seguir aquí',
  },
  sala: {
    titulo: 'Mesas',
    volver: 'Volver',
    sinDatos: 'Sin señal. Tus mesas aparecen aquí en cuanto vuelva.',
    ninguna: 'Aún no hay mesas. Dinos cuántas tienes y quedan listas para usarse.',
    ningunaAyudante: 'Aún no hay mesas. Quien lleva la cocina puede ponerlas.',
    ponerlas: 'Poner mis mesas',
    acomodar: 'Cambiar mis mesas',
    resumen: (ocupadas: number, mesas: number) => (ocupadas === 0 ? (mesas === 1 ? 'Tu mesa está libre' : `Las ${mesas} mesas están libres`) : `${ocupadas} de ${mesas} ${ocupadas === 1 ? 'ocupada' : 'ocupadas'}`),
    porCobrar: (monto: string) => `${monto} por cobrar`,
    ahora: 'Ahora',
    minutos: (n: number) => `${n} min`,
    horas: (h: number, m: string) => `${h} h ${m}`,
    hace: (tiempo: string) => `Hace ${tiempo}`,
    acaban: 'Acaban de sentarse',
    desde: (hora: string) => `desde las ${hora}`,
    desdeOtroDia: (dia: string, hora: string) => `desde ${dia.toLocaleLowerCase('es')} a las ${hora}`,
    libre: 'Libre',
    ocupada: 'Ocupada',
    debe: (monto: string) => `Por cobrar: ${monto}`,
    devolver: (monto: string) => `Por devolver: ${monto}`,
    nadaPorCobrar: 'Nada por cobrar',
    sinPedir: 'Aún no piden nada',
    pedidos: (n: number, esperan: number) => {
      const van = n === 1 ? '1 pedido' : `${n} pedidos`;
      return esperan === 0 ? van : `${van}, ${esperan} sin entregar`;
    },
    personas: (n: number) => (n === 1 ? '1 persona' : `${n} personas`),
    cuantas: '¿Cuántas personas son?',
    sonMas: 'Más',
    sinDecir: 'Abrir sin decir cuántas',
    abrir: (n: number) => (n === 1 ? 'Abrir para 1 persona' : `Abrir para ${n} personas`),
    cambiarPersonas: 'Cambiar cuántas son',
    guardarPersonas: 'Guardar',
    abierta: (mesa: string) => `${mesa}: ya está abierta`,
    dosVeces: 'Se abrió desde dos teléfonos. Si son personas distintas, sepáralas.',
    liberar: 'Liberar mesa',
    liberada: (mesa: string) => `${mesa}: quedó libre`,
    liberarTitulo: (mesa: string) => `¿Liberar ${mesa}?`,
    liberarTexto: (monto: string) => `Aún hay ${monto} por cobrar. La cuenta no se pierde: se queda en tus pedidos por cobrar.`,
    siLiberar: 'Sí, liberar',
    noLiberar: 'No, dejarla',
    mover: 'Cambiar de mesa',
    juntar: 'Juntar con otra mesa',
    separar: (mesa: string) => `Separar ${mesa}`,
    separarOtras: (cuantas: string) => `Separar a ${cuantas}`,
    separarSinDecir: 'Separar a los que llegaron después',
    quitarMesa: (mesa: string) => `Ya no usan ${mesa}`,
    aDonde: 'Toca la mesa libre a la que se cambian.',
    conCual: 'Toca la mesa con la que se juntan.',
    aDondeSeparar: 'Toca la mesa libre a la que se van.',
    dejarlas: 'Dejarlas como están',
    pedir: 'Tomar pedido',
    pagado: 'Pagado',
    verPedido: (folio: string) => (folio === '' ? 'Pedido' : `Pedido ${folio}`),
    movidas: (mesa: string) => `Ahora están en ${mesa}`,
    juntas: (mesas: string) => `Quedaron juntas: ${mesas}`,
    separadas: 'Quedaron separadas',
    deshecho: 'Quedó como estaba',
    eligeUna: 'Toca una mesa libre para abrirla, o una ocupada para ver cómo va.',
    sinLugar: 'Su mesa ya no está en tu local',
    noSeHizo: {
      ocupada: 'Lo último no se guardó: otra persona ya había ocupado esa mesa. Revisa cómo quedaron.',
      libre: 'Lo último no se guardó: esa mesa ya se había liberado desde otro teléfono.',
      otro: 'Lo último no se guardó. Revisa cómo quedaron tus mesas.',
    },
    listo: 'Listo',
    y: ' y ',
  },

  plano: {
    titulo: 'Tus mesas',
    volver: 'Volver',
    sinLeer: 'No pudimos leer tus mesas. Revisa tu conexión a internet.',
    apagado: 'Las mesas no están disponibles por ahora.',
    noPuedes: 'Solo quien lleva la cocina puede cambiar las mesas.',
    revisa: 'Algo no se pudo guardar. Revisa los nombres de las mesas.',
    mesa: (numero: string) => `Mesa ${numero}`,
    zonas: ['Salón', 'Terraza', 'Barra', 'Patio', 'Planta alta'],
    zonaN: (n: number) => `Zona ${n}`,
    cuantas: '¿Cuántas mesas tienes?',
    cuantasEn: (zona: string) => `¿Cuántas mesas hay en ${zona}?`,
    luego: 'Quedan numeradas. Después puedes cambiarles el nombre y acomodarlas como están en tu local.',
    ponerlas: (n: number) => (n === 1 ? 'Poner 1 mesa' : `Poner ${n} mesas`),
    menos: (que: string) => `Menos: ${que}`,
    mas: (que: string) => `Más: ${que}`,
    ayuda: 'Toca una mesa para cambiarla, o un cuadro vacío para poner otra.',
    lugares: 'Lugares',
    lugaresDe: (n: number) => (n === 1 ? '1 lugar' : `${n} lugares`),
    cuadro: (fila: number, columna: number) => `Poner una mesa en la fila ${fila}, cuadro ${columna}`,
    aquiVa: (fila: number, columna: number) => `Ponerla en la fila ${fila}, cuadro ${columna}`,
    editar: 'Cambiar mesa',
    nombre: 'Número o nombre',
    nombreEjemplo: '4',
    mover: 'Cambiar de lugar',
    moviendo: (mesa: string) => `Toca dónde va: ${mesa}`,
    dejarla: 'Dejarla donde está',
    quitar: 'Quitar esta mesa',
    listo: 'Listo',
    eligeUna: 'Toca una mesa para cambiar su nombre, sus lugares o dónde está.',
    agregarZona: 'Agregar otra zona',
    agregarZonaDetalle: 'Terraza, barra, planta alta',
    nombreZona: 'Nombre de la zona',
    quitarZona: 'Quitar zona',
    quitarZonaTitulo: (zona: string) => `¿Quitar ${zona}?`,
    quitarZonaTexto: (n: number) => (n === 1 ? 'También se quita su mesa. Los pedidos de antes se quedan guardados.' : `También se quitan sus ${n} mesas. Los pedidos de antes se quedan guardados.`),
    siQuitar: 'Sí, quitar',
    noQuitar: 'No, dejar',
    faltaNombre: 'A una mesa le falta su número o su nombre.',
    faltaZona: 'A una zona le falta su nombre.',
    repetida: (mesa: string) => `Hay dos que se llaman ${mesa} en la misma zona. Cámbiale el nombre a una.`,
    zonaRepetida: (zona: string) => `Hay dos zonas que se llaman ${zona}. Cámbiale el nombre a una.`,
    hayGente: (mesas: readonly string[]) =>
      mesas.length === 1
        ? `Hay gente en ${mesas[0]}. Libérala antes de quitarla.`
        : mesas.length === 0
          ? 'Hay gente en una de las mesas que quitaste. Libérala antes.'
          : `Hay gente en ${mesas.join(', ')}. Libéralas antes de quitarlas.`,
    cambio: 'Alguien más cambió las mesas mientras tanto. Lo tuyo no se ha guardado.',
    verCambio: 'Ver cómo quedaron',
    sinSenal: 'Sin internet no se puede guardar. Puedes acomodarlas y guardar cuando vuelva.',
    guardar: 'Guardar',
    guardando: 'Guardando…',
    guardaste: 'Guardaste tus mesas',
    salirTitulo: '¿Salir sin guardar?',
    salirTexto: 'Se pierde lo que cambiaste de tus mesas.',
    salir: 'Sí, salir',
    seguir: 'Seguir acomodando',
  },
  /** Card 226: a kitchen with more than one place. */
  /** Card 227: what a dish costs at each of her places. */
  preciosDeLugar: {
    titulo: 'Precio en cada sucursal',
    igual: 'El mismo en todas',
    otroEn: (nombres: readonly string[]) => `Otro precio en ${nombres.length > 1 ? `${nombres.slice(0, -1).join(', ')} y ${nombres[nombres.length - 1]}` : nombres[0]}`,
    hayEn: (sucursal: string) => `Lo que marques aquí como que ya no hay es solo de ${sucursal}.`,
    intro: 'Escribe un precio solo donde cuesta distinto. En la que dejes vacía se cobra el del menú. En Wera, los vecinos ven el del menú.',
    elDelMenu: (precio: string) => `${precio}, el del menú`,
    casilla: (sucursal: string, tamano: string | null) => (tamano === null ? `Precio en ${sucursal}` : `Precio de ${tamano} en ${sucursal}`),
    raro: (sucursal: string) => `Revisa el precio de ${sucursal}: escríbelo como 85 o 85.50.`,
    guardaste: (nombre: string) => `Guardaste los precios de ${nombre}`,
    salirTexto: 'Los precios que escribiste no se guardaron.',
    unaSola: 'Esto es para cuando tienes más de una sucursal abierta.',
  },
  /** Card 226: what a phone did with no internet and could not be kept any more. */
  noQuedo: {
    titulo: 'Esto no se guardó',
    texto: 'Lo hiciste en este equipo y, cuando llegó, ya no se pudo guardar. Si todavía hace falta, hazlo de nuevo.',
    mas: (n: number) => (n === 1 ? 'Y una cosa más' : `Y ${n} cosas más`),
    ya: 'Ya lo vi',
    linea: (dia: string, que: string) => `${dia.charAt(0).toUpperCase()}${dia.slice(1)}: ${que}`,
    con: (que: string, monto: string) => `${que}, ${monto}`,
    veces: (linea: string, n: number) => `${linea} (${n} veces)`,
    que: {
      pedido: 'marcar cómo va un pedido',
      toma: 'un pedido',
      cobro: 'un cobro',
      cancela: 'cancelar un pedido',
      cambia: 'cambiar un pedido',
      descuenta: 'un descuento en un pedido',
      devuelve: 'dinero que devolviste',
      abre: 'abrir la caja',
      mueve: 'dinero que entró o salió de la caja',
      cuenta: 'el conteo de la caja',
      insumo: 'lo que anotaste de un insumo',
      compra: 'una compra',
      quita: 'quitar algo que habías anotado',
      mesa: 'un cambio en tus mesas',
      comanda: 'marcar una comanda',
      entrega: 'la entrega de un apartado',
    },
    insumo: (nombre: string) => `lo que anotaste de ${nombre}`,
    seTiro: (nombre: string) => `${nombre}, que se tiró`,
  },
  sucursales: {
    titulo: 'Sucursales',
    volver: 'Volver',
    filaUna: 'Abre otra cuando la tengas',
    fila: (aqui: string | null, n: number) => (aqui === null ? `${n} sucursales` : `Estás en ${aqui}`),
    estasEn: (nombre: string) => `Estás en ${nombre}`,
    cambiar: 'Cambiar',
    /** What a screen reader says of *Cambiar*. */
    cambiarAyuda: 'Cambiar de sucursal',
    ayuda: 'Tu menú, tus recetas, tus promociones y tu tarjeta son de todas. Los pedidos, las mesas, la caja y los insumos son de cada una.',
    aqui: 'Estás aquí',
    cerrada: 'Cerrada',
    sinDireccion: 'Sin dirección',
    abrir: 'Abrir otra sucursal',
    abrirla: 'Abrir sucursal',
    nombre: '¿Cómo se llama?',
    nombreEjemplo: 'Como «Centro» o «Mercado»',
    faltaNombre: 'Escribe cómo se llama.',
    guardar: 'Guardar nombre',
    estoyAqui: 'Estoy en esta sucursal',
    /** On the page of the one it is at. */
    esteTelefono: 'Lo que registres en este equipo se guarda en esta sucursal.',
    ponerDireccion: 'Poner su dirección',
    direccionLuego: 'Para poner su dirección, elígela y luego entra a «Mi cocina».',
    cerrar: 'Cerrar sucursal',
    cerrarTitulo: (nombre: string) => `¿Cerrar ${nombre}?`,
    cerrarTexto: 'Sus ventas se quedan en tus números. Ya no podrás publicar ofertas ahí. Puedes abrirla de nuevo cuando quieras.',
    cerrarSi: 'Cerrar',
    cerrando: 'Cerrando…',
    cerrarNo: 'Mejor no',
    abrirDeNuevo: 'Abrir de nuevo',
    quedoCerrada: (nombre: string) => `Cerraste ${nombre}`,
    quedoAbierta: (nombre: string) => `${nombre} está abierta`,
    guardada: 'Guardado',
    /** A code of another place, typed here. */
    deOtra: (nombre: string) => `Este apartado es de ${nombre}.`,
    /** Whose numbers she reads. */
    deCual: '¿De cuál sucursal?',
    todas: 'Todas',
    /** One this phone has not read yet. */
    otra: 'Otra sucursal',
    enCual: '¿En cuál sucursal estás?',
    enCualTexto: 'Lo que registres en este equipo se guarda ahí. Puedes cambiarla en «Mi cocina».',
    porques: {
      nombre: 'Ya tienes una sucursal con ese nombre.',
      ultima: 'Es la única que tienes abierta.',
      pedidos: 'Todavía hay pedidos sin entregar ahí. Entrégalos o cancélalos y vuelve a intentarlo.',
      mesas: 'Todavía hay mesas ocupadas ahí. Libéralas y vuelve a intentarlo.',
      caja: 'Todavía hay una caja abierta ahí. Ciérrala y vuelve a intentarlo.',
      apartados: 'Todavía hay ofertas o apartados pendientes ahí. Retira las ofertas o espera a que los recojan.',
    },
    apagado: 'Las sucursales no están disponibles por ahora.',
    sinLeer: 'No pudimos leer tus sucursales. Revisa tu conexión a internet.',
    revisa: 'No se pudo guardar. Revisa el nombre y vuelve a intentarlo.',
  },
  personas: {
    titulo: 'Equipo',
    volver: 'Volver',
    cuantos: (n: number) => (n === 1 ? '1 persona' : `${n} personas`),
    filaDetalle: (cuantos: string) => `${cuantos}: sus puestos y sus PIN`,
    sinLeer: 'No pudimos leer tu equipo. Revisa tu conexión a internet.',
    apagado: 'El equipo no está disponible por ahora.',
    noPuedes: 'Solo quien lleva la cocina puede cambiar esto.',
    revisa: 'Algo no se pudo guardar. Revisa el nombre y el PIN.',
    yaNoEsta: 'Esta persona ya no está en tu equipo.',
    agregar: 'Agregar a alguien',
    invitar: 'Invitar con un código',
    invitarDetalle: 'Para quien usará Wera Cocina en su propio teléfono',
    /** At the foot of *Invitar a alguien*, once Wera offers the team. */
    sinTelefono: 'Agregar sin teléfono propio',
    sinTelefonoDetalle: 'Entra con un PIN en el teléfono, tableta o computadora de tu cocina',
    eligeUna: 'Toca a una persona para cambiar sus puestos o su PIN.',
    nueva: 'Persona nueva',
    editar: 'Cambiar persona',
    nombre: 'Nombre',
    nombreEjemplo: 'Lupita',
    conCuenta: 'Entra con su propia cuenta. Su nombre lo cambia ella misma o él mismo.',
    puestosTitulo: '¿Qué hace?',
    puestosDetalle: 'Elige uno o varios. Si no eliges ninguno, hace de todo.',
    puestoHace: (puesto: string, que: string) => `${puesto}: ${que.charAt(0).toLowerCase()}${que.slice(1)}`,
    puestos: {
      caja: { nombre: 'Caja', detalle: 'Toma pedidos, cobra y abre la caja' },
      mesas: { nombre: 'Mesas', detalle: 'Toma pedidos y cobra' },
      cocina: { nombre: 'Cocina', detalle: 'Ve los pedidos y avisa cuando están listos' },
      reparto: { nombre: 'Reparto', detalle: 'Lleva los pedidos y cobra a domicilio' },
      compras: { nombre: 'Compras', detalle: 'Anota lo que se compra' },
      ofertas: { nombre: 'Ofertas', detalle: 'Publica ofertas para los vecinos y las quita' },
    },
    sinPuesto: 'Hace de todo',
    encargada: 'Es la persona encargada',
    encargadaDetalle: 'Hace todos los puestos y autoriza devoluciones y descuentos',
    pin: 'PIN para entrar',
    pinNuevo: 'PIN nuevo',
    pinDetalle: 'De 4 a 6 números. Díselo solo a esta persona.',
    pinOpcional: 'Solo si también usa el teléfono, tableta o computadora de tu cocina. De 4 a 6 números.',
    pinDejar: 'Sin cambiar',
    pinYa: 'Ya tiene PIN. Nadie puede verlo; si se le olvidó, ponle otro.',
    pinTuyo: 'Para entrar en el teléfono, tableta o computadora que comparten en tu cocina.',
    otroPin: 'Dame otro',
    sinPin: 'Le falta su PIN',
    pinCerrado: {
      un_rato: 'Se equivocó varias veces de PIN. Puede intentar en unos minutos, o ponle otro.',
      hasta_cambiarlo: 'Su PIN dejó de servir por tantos intentos. Ponle otro.',
    },
    faltaNombre: 'Escribe su nombre.',
    faltaPin: 'Ponle un PIN de 4 a 6 números.',
    pinMal: 'El PIN lleva de 4 a 6 números.',
    repetido: (nombre: string) => `Ya hay alguien que se llama ${nombre}. Agrega su apellido o su apodo.`,
    sinSenal: 'Sin internet no se puede guardar. Puedes escribirlo y guardarlo cuando vuelva.',
    guardar: 'Guardar',
    guardando: 'Guardando…',
    agregaste: (nombre: string, pin: string) => `Agregaste a ${nombre}. Su PIN es ${pin}`,
    guardaste: (nombre: string) => `Guardaste los cambios de ${nombre}`,
    /** ⚠️ The last time it is shown: nobody reads it back. */
    cambiastePin: (nombre: string, pin: string) => `El PIN de ${nombre} ahora es ${pin}`,
    faltoPin: (nombre: string, porque: string) => `Guardamos a ${nombre}, pero no su PIN. ${porque} Toca Guardar otra vez.`,
    quitar: 'Quitar del equipo',
    quitarTitulo: (nombre: string) => `¿Quitar a ${nombre} del equipo?`,
    /** ⚠️ Who has an account: what her phone has not sent cannot arrive once she is out. */
    quitarConCuenta:
      'Su teléfono deja de ver tu cocina. Si tiene algo sin enviar, como ventas hechas sin internet, se pierde. Antes, pide que abra la app con internet.',
    quitarSinCuenta: 'Su PIN deja de servir. Lo que ya hizo se queda guardado con su nombre.',
    quitarla: 'Sí, quitar',
    quitando: 'Quitando…',
    dejarla: 'No, dejar',
    quitaste: (nombre: string) => `Quitaste a ${nombre} del equipo`,
    salirTitulo: '¿Salir sin guardar?',
    salirTexto: 'Se pierde lo que cambiaste de esta persona.',
    salir: 'Sí, salir',
    seguir: 'Seguir escribiendo',
    reglasTitulo: 'Lo que puede la persona encargada',
    reglas: {
      promociones: { nombre: 'Promociones y tarjeta de lealtad', detalle: 'Hacerlas, cambiarlas y quitarlas' },
      numeros: { nombre: 'Tus números', detalle: 'Ver cuánto vende tu cocina' },
      equipo: { nombre: 'Equipo', detalle: 'Agregar y quitar personas, y cambiar sus PIN' },
    },
  },
  ayudante: {
    antetitulo: 'Ayudas en esta cocina',
    enCocina: (cocina: string) => `Ayudas en ${cocina}`,
    ayudas: 'Ayudas aquí: entregas y publicas ofertas',
    /** Her post does not publish. */
    ayudasSinPublicar: 'Ayudas aquí',
    /** *Hoy* with nothing of hers: what she does needs the signal. */
    nadaSinSenal: 'Lo que haces aquí necesita señal. Aparece cuando vuelva.',
    ayudasConTarjeta: 'Ayudas aquí: entregas, das sellos y premios, publicas ofertas',
    /** How she signs in, after her address (the drawing's *· entras con Google*). */
    entras: { google: 'entras con Google', apple: 'entras con Apple', email: 'entras con tu correo' },
    separador: ' · ',
    salir: 'Salir de esta cocina',
    salirTitulo: (cocina: string) => `¿Salir de ${cocina}?`,
    salirTexto: 'Tu cuenta sigue. Tu teléfono deja de ver esta cocina; para volver, te tienen que invitar otra vez.',
    saliendo: 'Saliendo…',
    cancelar: 'Cancelar',
    /** `0082`'s `TD025`: an owner does not leave — she deletes her kitchen. Never offered to her. */
    duenaNoSale: 'Como dueña o dueño, no puedes salir de tu cocina. Si ya no la quieres, elimínala.',
  },

  /**
   * ⚠️ `10.5b-iv-c`: HER SETTINGS' SCREENS, from *Mi cocina* — the family-shell page's two sheets
   * (stage 2: *Cómo te pagan*, *Para llevar o comer aquí*, ruled 2026-11-05) and `10.5b-ii`'s final
   * design (*Ajustes de apartados*, *Tus calificaciones*, ruled 2026-11-10). A switch or an option
   * is saved on the tap; *Listo* goes back. ⚠️ NO SCREEN STORES OR SHOWS A BANK ACCOUNT, A CARD OR
   * AN AMOUNT PAID — only how she is paid.
   */
  ajustes: {
    volver: 'Mi cocina',
    listo: 'Listo',
    leyendo: 'Leyendo tus ajustes…',
    sinLeer: 'No pudimos leer tus ajustes. Revisa tu conexión a internet.',
    otraVez: 'Intentar de nuevo',
    guardando: 'Guardando…',
    cobro: {
      titulo: 'Cómo te pagan',
      efectivo: 'Efectivo',
      efectivoDetalle: 'Siempre',
      tarjeta: 'Tarjeta',
      tarjetaDetalle: 'Con tu propia terminal',
      transferencia: 'Transferencia',
      transferenciaDetalle: 'A tu cuenta, por SPEI',
      /** Shown while *Transferencia* is on: no account is kept (ruled 2026-11-05). */
      notaTransferencia: 'Tus vecinos te transfieren al llegar: tú les das tus datos, como siempre. Wera Cocina no guarda ninguna cuenta.',
      /**
       * ⚠️ The drawing's *Wera nunca recibe tu dinero* narrowed to what is true whatever comes later:
       * what a neighbour pays goes to her, and this app never touches it.
       */
      nota: 'Tus vecinos te pagan a ti, directo: Wera Cocina no toca ese dinero.',
    },
    comer: {
      titulo: 'Cómo se come',
      intro: 'Lo que haces en tu cocina. Cada oferta puede limitarlo.',
      llevar: 'Para llevar',
      llevarDetalle: 'La empacas y se la llevan',
      aqui: 'Para comer aquí',
      aquiDetalle: 'Tienes mesas y se la sirves',
      nota: 'Al menos una. Si están las dos, tus vecinos eligen al apartar, y para llevar va primero.',
    },
    desechable: {
      titulo: 'El desechable',
      intro: '¿Cobras el desechable? Escribe su precio: se suma cuando eligen para llevar, y lo ven antes de apartar.',
      campo: 'Precio de cada desechable',
      ejemplo: '5',
      guardar: 'Guardar',
      noLoCobro: 'No lo cobro',
      cobras: (precio: string) => `Cobras ${precio} por cada plato para llevar.`,
      noCobras: 'No cobras el desechable.',
      /** Call 28 (ruled 2026-11-05): each offer keeps the price it had when published. */
      nota: 'Cada oferta guarda el precio que tenía cuando la publicaste.',
      errores: {
        vacio: 'Escribe el precio, o toca No lo cobro.',
        forma: 'El precio no se ve bien. Escríbelo así: 5 o 5.50.',
      },
    },
    apartados: {
      titulo: 'Ajustes de apartados',
      quien: 'Quién puede apartar',
      todos: 'Todos',
      masDe: (n: number) => `Más de ${n}%`,
      /** The row's line in *Mi cocina*: `masDe`'s, with the thumb. */
      masDeCorto: (n: number) => `más de ${n}% de 👍`,
      todosCorto: 'todos',
      explica: 'Según su calificación: cuántos 👍 le han dado las cocinas.',
      /** ⚠️ Fewer than three thumbs always pass (`0080`) — said without naming anyone's gender. */
      nuevas: 'Quien todavía no tiene calificación siempre puede apartar.',
      /** Nobody is cancelled by it (`0080`): it applies when a neighbour reserves. */
      nadieSeCancela: 'Si lo cambias, ningún apartado se cancela.',
    },
    calificaciones: {
      titulo: 'Tus calificaciones',
      /** From five (`0080`): the average and how many. */
      cuantas: (n: number) => (n === 1 ? '1 calificación' : `${n} calificaciones`),
      enTuPagina: 'Tus vecinos la ven en tu página de Wera.',
      /** Below five: how many, and nothing else (Q3, ruled 2026-11-10). */
      pocas: (n: number) =>
        n === 0
          ? 'Todavía no tienes calificaciones.'
          : n === 1
            ? 'Tienes 1 calificación.'
            : `Tienes ${n} calificaciones.`,
      desdeLaQuinta: 'Las ves aquí, y tus vecinos en tu página, desde la quinta.',
      loQueDicen: 'Lo que más dicen',
      deAyer: 'De ayer, en desorden',
      sinAyer: 'Ayer nadie te calificó.',
      /** The day after (`kitchen_ratings_counted`). */
      alDiaSiguiente: 'Cada calificación aparece aquí al día siguiente.',
      nuncaQuien: 'Nunca ves quién te calificó.',
      estrellasAyuda: (n: number) => `${n} de 5 estrellas`,
      /**
       * ⚠️ `10.9i` (his ruling of 2026-11-19, D5): *REPORTAR* ON EACH OF YESTERDAY'S RATINGS —
       * WhatsApp to him, as *Hubo un problema* does. He removes a rating by hand; nothing is
       * written to the database, and the message carries what she reads and nothing more.
       */
      reportar: 'Reportar',
      reportarAyuda: (n: number) => `Reportar esta calificación de ${n} de 5 estrellas`,
      /** The ruled words: *Quiero reportar una calificación de ayer: ★★☆☆☆ Tuve que esperar — Fonda Doña Lupe*. */
      reportarMensaje: (estrellas: string, etiquetas: string, cocina: string) =>
        `Quiero reportar una calificación de ayer: ${estrellas}${etiquetas === '' ? '' : ` ${etiquetas}`} — ${cocina}`,
      promedioAyuda: (promedio: string, n: number) => `${promedio} de 5 estrellas, ${n === 1 ? '1 calificación' : `${n} calificaciones`}`,
      /** `0080`'s eight tags: the good four after four or five stars, the other four after one to three. */
      etiqueta: {
        lista_a_tiempo: 'Lista a tiempo',
        buena_porcion: 'Buena porción',
        muy_rica: 'Muy rica',
        me_atendieron_bien: 'Me atendieron bien',
        tuve_que_esperar: 'Tuve que esperar',
        porcion_chica: 'Porción chica',
        no_me_gusto: 'No me gustó',
        me_atendieron_mal: 'Me atendieron mal',
      },
      sinLeer: 'No pudimos leer tus calificaciones. Revisa tu conexión a internet.',
    },
  },

  /**
   * `10.5-v-c-i`: THE TOAST AT THE FOOT — what just happened, and *Deshacer* for 8 seconds
   * after publishing or *Repetir* (the owner's ruling of 2026-11-05, call 19).
   */
  nota: {
    deshacer: 'Deshacer',
    publicaste: (que: string) => `Publicaste ${que}`,
    otraVez: (que: string, cuando: string) => `Publicaste otra vez ${que}: ${cuando}`,
    quitaste: (que: string) => `Quitaste ${que} de Wera`,
    deshecha: 'Listo: ya no está en Wera.',
    noSeQuito: (porque: string) => `No se pudo quitar de Wera. ${porque}`,
    paginaCerrada: 'Tu página sigue en Mi cocina',
  },

  /**
   * ⚠️ `10.5-v-c-ii`: HER REMINDER — asked once on *Hoy*, under the doors, after her third
   * offer; kept in *Mi cocina* (the owner's ruling of 2026-11-05, call 21, and the
   * family-shell page's round 6). A notification her own phone schedules, every week on
   * each of her days; nothing of it leaves the phone. The rules are `@/lib/recordatorio`'s.
   */
  /**
   * `10.5b-v-ii`: her kitchen's messages from the server, in *Mi cocina*. The switch's own words — *Avisos de
   * apartados*, *Cada apartado nuevo y cada cancelación.* — and the messages themselves are the database's
   * (`0092`'s kinds and its triggers): a kind is a row, so these are only what the phone adds.
   */
  avisos: {
    /** Her switch on, but her phone does not let Wera Cocina show it — the reminder's words. */
    sinPermiso: 'Apagado en los ajustes de tu teléfono',
    /** The switch could not be saved. */
    noSeGuardo: 'No se pudo guardar. Intenta de nuevo en un momento.',
  },

  /**
   * ⚠️⚠️ `10.5c-iii`: *NOVEDADES DE WERA COCINA* — THE SHEET'S WORDS ARE A DRAFT, NOT APPROVED (`10.5c-i` drew only
   * Itacate's; these follow it, for the fonda). Shown only while a promotion kind of this app is offered to her
   * (`0093`: his test accounts until the analyst turns *Novedades* on), after a handover; a yes is kept only on
   * words she approved: `docs/runbooks/campaigns.sql`'s *on 1* inserts these exact words under `@/api/push`'
   * `PALABRAS` (`test/push.test.ts` holds the two equal) — her words, if they differ, change both, and the version.
   */
  novedades: {
    hoja: {
      titulo: '¿Te mandamos novedades de Wera Cocina?',
      texto:
        'De vez en cuando te mandamos consejos y novedades de la app. Nunca antes de las 9 ni después de las 20, y no más de uno al día.',
      medir: 'Contamos cuáles abres y si publicas después, para saber cuáles te sirven. Lo apagas cuando quieras en Mi cocina.',
      si: 'Sí, mándamelas',
      no: 'Ahora no',
    },
    /** Her answer could not be kept — no signal, or words not yet approved (his test accounts). */
    noSeGuardo: 'No se guardó tu respuesta. Puedes darla después en Mi cocina.',
    /** Under *Novedades*' switch, once she said yes. */
    dijisteQueSi: (dia: string) => `Dijiste que sí el ${dia}.`,
  },

  recordatorio: {
    /** The question on *Hoy* — *¿Te recordamos a las 16:00, de lunes a sábado?* — and its line. */
    pregunta: (hora: string, dias: string) => `¿Te recordamos a las ${hora}, ${dias}?`,
    costumbre: (hora: string) => `Sueles publicar hacia las ${hora}.`,
    si: 'Sí, recuérdame',
    otraHora: 'Otra hora',
    noGracias: 'No, gracias',
    /** *Mi cocina*'s row, and the sheet's title. */
    titulo: 'Recordatorio diario',
    cuando: (hora: string, dias: string) => `A las ${hora}, ${dias}`,
    apagado: 'Apagado',
    /** On, but her phone no longer lets Wera Cocina show it. */
    sinPermiso: 'Apagado en los ajustes de tu teléfono',
    /** The sheet *Otra hora* and the row open. */
    hojaCostumbre: (hora: string, dias: string) => `Sueles publicar hacia las ${hora}, ${dias}.`,
    hojaDias: (dias: string) => `Te avisamos ${dias}.`,
    hojaPregunta: '¿A qué hora te avisamos?',
    horaAyuda: (hora: string) => `A las ${hora}`,
    asiSeVera: 'Así se verá:',
    encender: 'Encender recordatorio',
    guardar: 'Guardar',
    apagar: 'Apagarlo',
    cerrar: 'Cerrar',
    /** The notification itself, as the family-shell page wrote it. */
    avisoTitulo: '¿Qué ofreces hoy?',
    avisoTexto: 'Publica tu oferta en un minuto.',
    /** Android's name for the notifications' channel, in the phone's settings. */
    canal: 'Recordatorio diario',
    /** Its toasts. */
    teRecordaremos: (hora: string, dias: string) => `Te recordaremos a las ${hora}, ${dias}`,
    puedesEncenderlo: 'Puedes encenderlo en Mi cocina',
    apagadoNota: 'Recordatorio apagado',
    permiso: 'Para recordarte, permite las notificaciones de Wera Cocina en los ajustes de tu teléfono.',
    /** Her days, Monday first. */
    todosLosDias: 'todos los días',
    deA: (desde: string, hasta: string) => `de ${desde} a ${hasta}`,
    dia: ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'],
    losDias: ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábados', 'domingos'],
    los: (dias: readonly string[]) =>
      dias.length === 1 ? `los ${dias[0]}` : `los ${dias.slice(0, -1).join(', ')} y ${dias[dias.length - 1]}`,
  },

  /**
   * ⚠️ `10.5-v-c-ii`: *ASÍ LA VEN* AND *VER COMO LA VEN* — Itacate's dish page and kitchen
   * page inside Wera Cocina, under a dark bar that says so and closes them (the
   * family-shell page's `prevBar`). Their own words are Itacate's (`VECINOS`, below).
   */
  vista: {
    platillo: 'Así la ven tus vecinos en Wera',
    pagina: 'Tu página, como la ven tus vecinos',
    menu: 'Tu menú, como lo ven tus vecinos',
    cerrar: 'Cerrar',
    asiLaVen: 'Así la ven',
    verComoLaVen: 'Ver como la ven',
    /** Under the bar while the door would not send her: nothing on offer, nothing in 14 days. */
    noSeVe: 'Tus vecinos verán tu página en Wera en cuanto publiques una oferta.',
  },

  /**
   * ⚠️ `10.5-v-d`: THE FIRST RUN'S LAST SCREEN (the family-shell page, ruled 2026-11-05): her
   * page as her neighbours see it, and *Ir a Hoy*. `yaEsta` is said only while the door would
   * send her kitchen (`@/lib/comoLaVen`'s `seVeEnItacate`); before a first offer it is not true,
   * so the page is introduced as what they will see. *¿Qué ofreces hoy?* came before it until
   * `10.9a-ii` (G32, ruled 2026-11-17: no first offer inside the first run).
   */
  primera: {
    yaEsta: 'Tu cocina ya está en Wera',
    asiTeVen: 'Así te ven tus vecinos:',
    asiTeVeran: 'Así te verán tus vecinos',
    irAHoy: 'Ir a Hoy',
  },

  /**
   * ⚠️ `10.9a-ii`: THE FIRST RUN'S THIRD STEP (the owner's rulings of 2026-11-16 and 17, G32 and
   * G33; the family-shell page, round 7): her need first and the feature under it
   * (`loQueUsas.necesidad`, `loQueUsas.nombre`), nothing pre-checked; *Seguir* or *Decidir después*.
   * Drawn only while this build carries a feature Wera offers (`@/lib/loQueUsas`).
   */
  queMas: {
    titulo: '¿Qué más quieres usar?',
    seguir: 'Seguir',
    despues: 'Decidir después',
    leyendo: 'Leyendo…',
    sinLeer: 'No pudimos leer qué puedes usar. Revisa tu conexión a internet.',
    otraVez: 'Intentar de nuevo',
  },

  /**
   * ⚠️ `10.9a-ii`: *MI COCINA › LO QUE USAS* (G33, *Lo que usas* at the top of *Mi cocina*): each
   * feature Wera offers with its state; off, a tap opens what it is, what it asks of her and
   * *Activar*, then *Listo, ya está en tu Hoy*. *Tu menú · Próximamente* with *Me interesa*
   * (G44: recorded, and a Discord line naming nobody). The need lines are the ruled words —
   * *Tu menú a la mano* his rewording of 2026-11-17; `frase` and `pide` are the page's drawing.
   */
  loQueUsas: {
    titulo: 'Lo que usas',
    necesidad: {
      tarjeta: 'Que regresen',
      promociones: 'Dar a conocer algo nuevo',
      numeros: 'Saber cómo te va',
      menu: 'Tu menú a la mano',
      pedidos: 'Que no se te pase un pedido',
      caja: 'Que te cuadre el dinero',
      insumos: 'Que no te falte nada',
      mesas: 'Saber qué debe cada mesa',
      comandas: 'Que la cocina sepa qué sigue',
      domicilio: 'Cobrar bien el envío',
    },
    nombre: {
      tarjeta: 'Tarjeta de lealtad',
      promociones: 'Promociones',
      numeros: 'Tus números',
      menu: 'Tu menú',
      pedidos: 'Pedidos',
      caja: 'Caja',
      insumos: 'Insumos',
      mesas: 'Mesas',
      comandas: 'Comandas',
      domicilio: 'A domicilio',
    },
    frase: {
      tarjeta: 'Tus clientes juntan sellos y, al completarla, obtienen su premio.',
      promociones: 'Un platillo nuevo, de temporada o tu día especial, en tu página de Wera.',
      numeros: '¿Cuándo te visitan? ¿Son clientes nuevos o ya habían venido? Atrae a más gente.',
      pedidos: 'Lo que te piden en el mostrador, por WhatsApp o en una app, en una sola lista.',
      caja: 'Con cuánto empiezas, lo que metes y lo que sacas. Al cerrar, cuentas y ves si cuadra.',
      insumos: 'Marca lo que ya no hay o queda poco, y manda la lista a quien va por las compras.',
      mesas: 'Cuáles están libres, desde cuándo están las otras y cuánto deben.',
      comandas: 'Los pedidos aparecen en la cocina en cuanto los anotas, y ahí los marcan listos.',
      domicilio: 'Dices una vez cuánto cobras por llevar. Al tomar un pedido, el envío ya está puesto.',
    },
    pide: {
      tarjeta: 'Elegir el premio, cuántos sellos, y pegar un cartel en tu mostrador.',
      promociones: 'Escribir qué ofreces y hasta cuándo.',
      numeros: 'Nada: se llenan solos con tus entregas.',
      pedidos: 'Anotar cada pedido y marcarlo cuando lo entregas.',
      caja: 'Contar el dinero al abrir y al cerrar.',
      insumos: 'Escribir lo que usas, y tocar lo que se va acabando.',
      mesas: 'Decir cuántas mesas tienes, y abrirlas cuando se sientan.',
      comandas: 'Un teléfono, una tablet o una computadora en la cocina.',
      domicilio: 'Decir cuánto cobras: lo mismo a todos, por colonia o por distancia.',
    },
    /** Under a feature she does not use, in its gender and number. */
    noUsas: {
      tarjeta: 'No la usas',
      promociones: 'No las usas',
      numeros: 'No los usas',
      pedidos: 'No los usas',
      caja: 'No la usas',
      insumos: 'No los usas',
      mesas: 'No las usas',
      comandas: 'No las usas',
      domicilio: 'No lo usas',
    },
    /** Used, and with no tile on *Hoy*: what its row opens. */
    sinMosaico: { domicilio: 'Cuánto cobras por llevar' },
    /** Its own screen's way out, for those with no words of their own. */
    dejar: (nombre: string) => `Dejar de usar ${nombre}`,
    dejando: 'Quitando…',
    dejado: (nombre: string) => `${nombre} ya no está en tu Hoy. No se borró nada`,
    volvio: (nombre: string) => `${nombre} volvió a tu Hoy`,
    /** One with no tile there. */
    dejadoSinMosaico: (nombre: string) => `Ya no usas ${nombre}. No se borró nada`,
    volvioSinMosaico: (nombre: string) => `Usas ${nombre} otra vez`,
    noVolvio: (porque: string) => `No pudimos regresarlo. ${porque}`,
    enTuHoy: 'En tu Hoy',
    loQueTePide: 'Lo que te pide',
    activar: 'Activar',
    activando: 'Activando…',
    volver: 'Mi cocina',
    listo: 'Listo, ya está en tu Hoy',
    verMiHoy: 'Ver mi Hoy',
    proximamente: 'Próximamente',
    meInteresa: 'Me interesa',
    anotado: 'Anotado',
    /** The toast after *Me interesa*. */
    gracias: 'Gracias: lo anotamos',
    /** `TD024`: Wera switched it off while she looked. */
    noDisponible: 'Ya no está disponible.',
  },

  /**
   * ⚠️ `10.9a-ii`: *CUÉNTANOS CÓMO NECESITAS TU MENÚ* at the foot of *Hoy* (G45, ruled 2026-11-17):
   * a text box in a sheet; what she writes stays in the database and Discord only hears that one
   * arrived. The line stays until she sends one or closes it with ✕. The sentence and the hint are
   * the family-shell page's drawing.
   */
  cuentanos: {
    titulo: 'Cuéntanos cómo necesitas tu menú',
    detalle: 'Tu menú · Próximamente',
    texto: 'Cómo te imaginas tu menú en Wera Cocina: cuándo lo cambias, qué lleva, quién lo ve.',
    ejemplo: 'Por ejemplo: el lunes subo el menú de la semana, con precios.',
    cuenta: (n: number, de: number) => `${n} de ${de}`,
    enviar: 'Enviar',
    enviando: 'Enviando…',
    ahoraNo: 'Ahora no',
    vacio: 'Escribe algo, aunque sea corto.',
    gracias: 'Gracias, lo leemos todo',
    quitar: 'Quitar de Hoy',
    /** The toast after its ✕, with *Deshacer*: *Tu menú* stays in *Lo que usas*. */
    quitado: 'Lo encuentras en Mi cocina › Lo que usas',
  },

  /**
   * ⚠️ `10.9f`: *TUS NÚMEROS* (the owner's rulings G24–G27 of 2026-11-17; the family-shell page's `cNumeros`, round 7):
   * answers, not indicators — *¿Cuántos platos has entregado?* — for *Día · Semana · Mes*, each against the whole
   * period before; only what passes through Itacate; the figures about people from five neighbours (the database
   * sends `null` under it). The questions, the words under them and the bars are the page's drawing; *menos de cinco*
   * for a period before under the floor, the tile's comparison and the subtitle without the card, this row's.
   */
  numeros: {
    titulo: 'Tus números',
    /** Under the title — what is counted, true today: the stamps only while her kitchen uses the card. */
    subtitulo: 'Lo que pasa por Wera: tus apartados y quienes juntan sellos',
    subtituloSinTarjeta: 'Lo que pasa por Wera: tus apartados entregados',
    periodos: { dia: 'Día', semana: 'Semana', mes: 'Mes' },
    este: { dia: 'Hoy', semana: 'Esta semana', mes: 'Este mes' },
    anterior: { dia: 'ayer', semana: 'la anterior', mes: 'el anterior' },
    preguntas: {
      platos: '¿Cuántos platos has entregado?',
      visitas: '¿Cuántas veces vinieron?',
      vecinos: '¿Cuántos vecinos distintos?',
      regresan: '¿Cuántos ya habían venido antes?',
      pesos: '¿Cuánto fue en apartados entregados?',
    },
    visitas: (n: string, una: boolean) => (una ? `${n} visita` : `${n} visitas`),
    sinApartar: (n: string) => `${n} sin apartar, con su sello`,
    deCuantos: (n: string, de: string) => `${n} de ${de}`,
    regresan: (porciento: number) => `${porciento}% regresan`,
    /** A figure about people under the floor of five (G27). */
    nada: '—',
    desdeCinco: 'Aparece desde cinco vecinos',
    menosDeCinco: 'menos de cinco',
    aPrecioPublicado: 'A precio publicado: lo que cobraste puede variar',
    /** *la anterior, 36*. */
    contra: (antes: string, cuanto: string) => `${antes}, ${cuanto}`,
    junto: (a: string, b: string) => `${a} · ${b}`,
    diasFuertes: 'Tus días fuertes',
    horasFuertes: 'Tus horas fuertes',
    dias: ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'],
    hora: (h: number) => `${h} h`,
    sinNombres: 'Cuentas de tus entregas, sin nombres.',
    /** Off, from its own screen (the shell's rule) — then *Hoy*, with *Deshacer*. */
    dejar: 'Dejar de ver tus números',
    dejando: 'Quitando…',
    dejados: 'Quitaste tus números de tu Hoy. Están en Mi cocina › Lo que usas',
    /** After *Deshacer*. */
    deshecho: 'Tus números están otra vez en tu Hoy',
    noSeDeshizo: (porque: string) => `No volvieron a tu Hoy. ${porque}`,
    vacioTitulo: 'Empiezan con tu primera entrega',
    vacioTexto: 'Cada apartado que entregas cuenta.',
    leyendo: 'Leyendo tus números…',
    sinLeer: 'No pudimos leer tus números. Revisa tu conexión a internet.',
    otraVez: 'Intentar de nuevo',
    /** The tile on *Hoy*: this week's plates against the whole week before. */
    platos: (n: string, uno: boolean) => (uno ? `${n} plato` : `${n} platos`),
    estaSemana: (contra: string) => `entregados esta semana · ${contra}`,
    /** The tile when its read failed or waits for a signal: it says so — never a first-time state that is not one. */
    tileSinLeer: ['—', 'No se pudieron leer'],
    volver: 'Hoy',
    /**
     * ⚠️ `10.9l` — HER NUMBERS WITH THE CARD (his ruling of 2026-11-19, night: *"Yes to everything"* on the drawing). The
     * summary row on top, *platos · visitas · sellos* (*vecinos* without the card), each against the period before; the
     * two sections; and the card's six questions in the drawing's words. The rest is this row's, said in the plan.
     */
    resumen: {
      platos: (uno: boolean) => (uno ? 'plato' : 'platos'),
      visitas: (uno: boolean) => (uno ? 'visita' : 'visitas'),
      sellos: (uno: boolean) => (uno ? 'sello' : 'sellos'),
      vecinos: (uno: boolean) => (uno ? 'vecino' : 'vecinos'),
      /** *vecinos* under the floor, in a tile too narrow for *Aparece desde cinco vecinos*. */
      desdeCinco: 'aparece desde cinco',
    },
    apartados: 'Tus apartados',
    tarjeta: 'Tu tarjeta de lealtad',
    preguntasTarjeta: {
      sellos: '¿Cuántas de tus visitas juntaron sello?',
      premios: '¿Cuántos premios ganaron?',
      juntan: '¿Cuántos juntan sellos ahora?',
      empezaron: '¿Cuántos empezaron tu tarjeta?',
      vuelven: '¿Cada cuánto vuelven quienes juntan sellos?',
      borradas: '¿Cuántas tarjetas se borraron?',
    },
    /** In a sentence after a number: *Cobraron 2 esta semana*. */
    estePeriodo: { dia: 'hoy', semana: 'esta semana', mes: 'este mes' },
    porciento: (n: number) => `${n}%`,
    /** A share of a period before with no visit at all. */
    sinVisitas: 'sin visitas',
    dondeSellos: (entrega: string, mostrador: string) => `${entrega} al entregar un apartado · ${mostrador} en el mostrador`,
    cobraron: (n: string, cuando: string) => `Cobraron ${n} ${cuando}`,
    porEntregar: (n: string) => `${n} por entregar`,
    tarjetas: (n: string, una: boolean) => (una ? `${n} tarjeta` : `${n} tarjetas`),
    /** The cards going are counted at a moment: now, against the same moment one period earlier. */
    haceUn: { dia: 'ayer a esta hora', semana: 'hace una semana', mes: 'hace un mes' },
    aUnSello: (n: string, uno: boolean) => (uno ? `${n} está a un sello del premio` : `${n} están a un sello del premio`),
    enDias: (n: string, uno: boolean) => (uno ? `${n} día` : `${n} días`),
    laMitad: 'Entre un sello y el siguiente, la mitad tarda menos',
    /** A middle gap from a period before under the floor: *menos de cinco* would read as days. */
    conMenosDeCinco: 'con menos de cinco vecinos',
    /** Under *¿Cuántas tarjetas se borraron?*: her rule today, in `10.9k`'s words (*2 semanas*, *1 mes*, *21 días*). */
    porPasar: (cuanto: string, desdePrimero: boolean) => (desdePrimero ? `Por pasar ${cuanto} desde su primer sello` : `Por pasar ${cuanto} sin un sello nuevo`),
    nuncaSeBorran: 'Elegiste que nunca se borren',
    cambiarCuando: 'Cambiar cuándo se borran',
    sinNombresConSellos: 'Cuentas de tus entregas y tus sellos, sin nombres.',
  },
  /**
   * ⚠️ `10.9g-ii`: PROMOTIONS IN WERA COCINA — the owner's rulings of 2026-11-05 (calls 23–25) and G18, G28–G30
   * and G36 of 2026-11-16 and 17, as the family-shell page draws stage 4 (`cPromos`, `promoForm`, `promoSheet`,
   * `promoBand`, the tile). The drawn words are the page's; the rest is this row's, each said in the plan's
   * status entry. ⚠️ `10.9h-ii`: *Avisar a quienes te siguen* is the form's (`nuevaPromocion.avisar`), drawn only while the
   * database offers it — `0094`'s kind, dark until his product analyst rules. ⚠️ *Tu promoción* never says *y avisamos*:
   * no answer says whether one was announced (`alert_promotion` never says how many, and a phone's record would be wrong
   * on her other phone), and whether it reaches anyone is the database's (her neighbours' yes, the hours, the limits).
   */
  promociones: {
    titulo: 'Promociones',
    volver: 'Hoy',
    /** Under the title, while any runs: *2 activas · hasta tres a la vez*. */
    activas: (n: number) => `${n} ${n === 1 ? 'activa' : 'activas'} · hasta tres a la vez`,
    crear: 'Crear promoción',
    tresActivas: 'Tienes tres activas. Termina una para crear otra.',
    queEs: 'Una promoción no se aparta ni lleva cantidad: eso es una oferta. Tus ofertas de esos días pueden llevar su marca.',
    activa: 'Activa',
    termino: 'Terminó',
    filaActiva: (tipo: string, dias: string, hasta: string) => `${tipo} · ${dias} · hasta el ${hasta}`,
    filaTerminada: (tipo: string, dia: string) => `${tipo} · terminó el ${dia}`,
    leyendo: 'Leyendo tus promociones…',
    sinLeer: 'No pudimos leer tus promociones. Revisa tu conexión a internet.',
    otraVez: 'Intentar de nuevo',
    /** Off, from its own screen (the shell's rule). ⚠️ Her running ones end with it (`0087`), so it asks first. */
    dejar: 'Dejar de usar promociones',
    dejando: 'Quitando…',
    dejarTitulo: '¿Dejar de usar promociones?',
    dejarTexto: (n: number) =>
      n === 1 ? 'Tu promoción activa termina hoy y ya no se ve en Wera.' : `Tus ${n} promociones activas terminan hoy y ya no se ven en Wera.`,
    dejarSi: 'Dejar de usarlas',
    dejarNo: 'Seguir con ellas',
    dejadas: 'Quitaste las promociones de tu Hoy. Están en Mi cocina › Lo que usas',
    /** After *Deshacer* — only when none was running, so nothing ended. */
    deshechoDejar: 'Las promociones están otra vez en tu Hoy',
    noSeDeshizoDejar: (porque: string) => `No volvieron a tu Hoy. ${porque}`,
    /** The four kinds (call 25) and what each tile says under its name. */
    tipos: { nuevo: 'Platillo nuevo', temporada: 'De temporada', dia: 'Un día especial', clientes: 'Para tus clientes' },
    tiposDetalle: {
      nuevo: 'Algo que no habías ofrecido',
      temporada: 'Lo que solo hay en esta época',
      dia: 'Jueves pozolero, viernes de pescado',
      clientes: 'Con tu tarjeta de lealtad',
    },
    /** The mark her offers wear and her band carries — *Un día especial*'s is its days, *Especial* before she picks one. */
    marcas: { nuevo: 'Nuevo', temporada: 'De temporada', especial: 'Especial', clientes: 'Con tu tarjeta de lealtad' },
    /** The muted hint in *¿Qué ofreces?*, and the band's words until she types hers. */
    ejemplos: {
      nuevo: 'Enchiladas potosinas',
      temporada: 'Romeritos con mole',
      dia: 'Jueves pozolero',
      clientes: 'Agua de jamaica gratis con tu comida',
    },
    todosLosDias: 'Todos los días',
    /** Each weekday as *los …* says it, Monday first (ISO's order). */
    losDias: ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábados', 'domingos'],
    los: (dias: string) => `Los ${dias}`,
    /** `0108`: its hours, and them after its days or *Hoy*. */
    horas: (desde: string, hasta: string) => `de ${desde} a ${hasta}`,
    conHoras: (cuando: string, horas: string) => `${cuando}, ${horas}`,
    hoy: 'Hoy',
    /** Each weekday alone, Monday first — *Hasta el lunes 30 de noviembre*. */
    diaDeSemana: ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'],
    /** The day chips, Monday first, and what a screen reader says of each. */
    diasCortos: ['Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá', 'Do'],
    hastaEl: (dia: string) => `hasta el ${dia}`,
    mesDe: (mes: string, anio: number) => `${mes} ${anio}`,
    /** The conditions, written for her (the drawing's `condTxt`). */
    conTarjeta: 'Con tu tarjeta de lealtad.',
    periodo: (desde: string, hasta: string) => `del ${desde} al ${hasta}`,
    desde: (desde: string) => `desde el ${desde}`,
    conAnio: (dia: string, anio: string) => `${dia} de ${anio}`,
    en: (cocina: string, direccion: string | null) => (direccion === null ? `en ${cocina}.` : `en ${cocina}, ${direccion}.`),
    /** *Tu promoción* — the sheet a row opens. */
    tuPromocion: 'Tu promoción',
    seVe: 'Se ve en tu página.',
    noSeVe: 'Ahora no se ve en Wera.',
    ofertasHoy: (n: number) => (n === 1 ? 'Una oferta de hoy lleva su marca.' : `${n} ofertas de hoy llevan su marca.`),
    terminada: 'Ya no se ve en Wera.',
    terminar: 'Terminarla hoy',
    terminando: 'Terminando…',
    seguir: 'Seguir con ella',
    usarla: 'Usarla otra vez',
    cerrar: 'Cerrar',
    condiciones: 'Condiciones',
    /** ⚠️ No *Deshacer*: `0087` has no way back for an ended promotion — *Usarla otra vez* makes a new one. */
    terminaste: (que: string) => `Terminaste ${que}. Tus ofertas de hoy siguen.`,
    /** After *Publicar promoción*, with *Deshacer* for 8 seconds — her first, as a celebration. */
    publicaste: (que: string) => `Publicaste ${que}`,
    primera: 'Tu primera promoción ya se ve en tu página',
    deshecha: 'Listo: la promoción ya no está.',
    noSeDeshizo: (porque: string) => `No se pudo deshacer. ${porque}`,
    /** The tile on *Hoy* once she made one: the newest running, *y 1 más*; or none now. */
    tileHasta: (dia: string, mas: number) => (mas > 0 ? `Hasta el ${dia} · y ${mas} más` : `Hasta el ${dia}`),
    ninguna: ['Ninguna ahora', 'Crea una cuando quieras'],
    tileSinLeer: ['—', 'No se pudieron leer'],
    /** *¿Es parte de una promoción?* in *Publicar* (G30) — asked only while one runs that day. */
    parte: '¿Es parte de una promoción?',
    no: 'No',
    parteNota: 'Si lo es, tu oferta lleva su marca en Wera.',
  },
  /** *Nueva promoción* — the form, top to bottom (the family-shell page's *Crear promoción*). */
  nuevaPromocion: {
    titulo: 'Nueva promoción',
    otraVez: 'Usarla otra vez',
    subtitulo: 'Para que tus vecinos vuelvan. No se aparta ni lleva cantidad.',
    volver: 'Volver',
    tipo: '¿Qué tipo?',
    que: '¿Qué ofreces?',
    mas: 'Cuéntales más (si quieres)',
    masEjemplo: 'Rojo o verde, grande, con tostadas',
    foto: 'Una foto (si quieres)',
    cuenta: (n: number, max: number) => `${n} de ${max}`,
    dias: '¿Qué días?',
    todos: 'Todos',
    eligeTuDia: 'Elige tu día: los jueves, por ejemplo.',
    /** `0108`: a quiet line under her days; tapped, two rows with *Desde* and *Hasta*. */
    ciertasHoras: '¿Solo a ciertas horas?',
    quitarHoras: 'Quitar las horas',
    desde: 'Desde',
    a: 'Hasta',
    desdeQueHora: '¿Desde qué hora?',
    hastaQueHora: '¿Hasta qué hora?',
    hora: 'Hora',
    minutos: 'Minutos',
    correra: 'La promoción será',
    hasta: '¿Hasta cuándo?',
    hastas: { semana: 'Esta semana', dos: 'Dos semanas', mes: 'Fin de mes', otra: 'Otra fecha…' },
    hastaNota: (dia: string) => `Hasta el ${dia}. Ese día termina sola.`,
    hastaSinElegir: 'Hasta ocho semanas. Ese día termina sola.',
    calendario: 'Elige su último día',
    calendarioCerrar: 'Cerrar',
    /** *Para tus clientes* (G28): seen by all, marked; shown in Itacate to get it, no scan. */
    clientes: 'La ven todos, con la marca Con tu tarjeta de lealtad',
    clientesDetalle: 'La usan quienes juntan sellos en tu tarjeta: la enseñan en Wera.',
    condiciones: 'Condiciones · las verán tus vecinos',
    cambiar: 'Cambiar',
    /** Back to the conditions written from the fields, after she changed them. */
    escribirlas: 'Que se escriban solas',
    /**
     * ⚠️ `10.9h-ii`: *Avisar a quienes te siguen* (the family-shell page's `promoForm`, call 25) — drawn only while
     * `promotion_alert_offered` answers true (`0094`: the kind on, dark until his product analyst rules). The count is
     * *Hoy*'s *Te siguen* (`kitchen_followers`), from the first follower; with none, or unread, the line without it.
     */
    avisar: 'Avisar a quienes te siguen',
    avisarConCuantos: (n: number) => `${n} ${n === 1 ? 'vecino' : 'vecinos'} · un solo aviso, al publicarla`,
    avisarSinCuantos: 'Un solo aviso, al publicarla',
    asiLaVeran: 'Así la verán en tu página',
    marcaNota: 'Y tus ofertas de esos días llevan la marca',
    publicar: 'Publicar promoción',
    publicando: 'Publicando…',
    /** *De temporada*'s hint, from 1 November to 24 December — a hint, never a default. */
    posadas: 'Ya vienen las posadas, del 16 al 24 de diciembre:',
    posadasEjemplos: ['Romeritos con mole', 'Bacalao a la vizcaína', 'Ponche de frutas'],
    errores: {
      que: 'Escribe qué ofreces.',
      dia: 'Elige qué día es tu día especial.',
      hasta: 'Elige hasta cuándo.',
      plazo: 'Elige un último día de aquí a ocho semanas.',
      condiciones: 'Escribe las condiciones.',
      condicionesLargas: 'Las condiciones son muy largas: hasta 400 letras. Toca Cambiar y acórtalas.',
    },
  },
  /** A promotion's call refused, in words (`0087`'s codes; `@/lib/promociones`' `promocionErrorMessage`). */
  promocionErrores: {
    soloLaDuena: 'Solo la dueña o el dueño de la cocina crea y termina promociones.',
    noDisponible: 'Las promociones todavía no están disponibles.',
    tres: 'Tienes tres activas. Termina una para crear otra.',
    sinTarjeta: 'Para tus clientes necesita tu tarjeta de lealtad abierta.',
    noSeUne: 'Esa promoción no corre ese día a esa hora. Elige otra, o publica sin promoción.',
    yaNoSeDeshace: 'Ya no se puede deshacer: termínala hoy en Promociones.',
  },
  /**
   * ⚠️ `10.9e-ii`: THE LOYALTY CARD IN WERA COCINA — the owner's rulings G4–G19, G23, G34 and G35 of
   * 2026-11-16 and 17, as the family-shell page draws stage 3 (`cTarjeta`, `cSetup`, `cSellar`, `cFres`,
   * `cCartel`, `tcerrarSheet`). The drawn words are the page's; the rest is this row's, each said in the
   * plan's status entry. ⚠️ NOTHING HERE PROMISES A MESSAGE: the message to holders of a closing card is built
   * (`0094`'s `tarjeta_cambio`, `10.9h-i`: a service kind his product analyst may turn off), but no Itacate phone
   * holds a token before `10.5c-iii` — so the drawing's *y les avisamos* is not written; that row says it, or not.
   */
  tarjeta: {
    titulo: 'Tarjeta de lealtad',
    asiLaVen: 'Así la ven tus vecinos en Wera',
    /** The card as drawn (G41): its name, her kitchen, the count and what it gives. */
    nombre: 'Tarjeta de lealtad',
    cuenta: (n: number, de: number) => `${n} de ${de}`,
    igual: (de: number, premio: string) => `${de} sellos = ${premio}`,
    /** `10.9k`: *2 semanas*, *un mes*, *20 días* — as she chose them; `10.9o`: from the last stamp, or the first. */
    vence: (dias: number, desdePrimero: boolean) => {
      const p = siPasan(dias);
      return desdePrimero ? `Hay ${p.cuanto} para completarla desde el primer sello` : `Los sellos se borran si ${p.pasa} ${p.cuanto} sin uno nuevo`;
    },
    kpi: {
      tarjetas: (n: number) => (n === 1 ? 'tarjeta activa' : 'tarjetas activas'),
      sellos: (n: number) => (n === 1 ? 'sello hoy' : 'sellos hoy'),
      premios: (n: number) => (n === 1 ? 'premio por entregar' : 'premios por entregar'),
    },
    /** *Hoy*'s tile once set up (the page's `cardTile`). */
    mosaico: {
      sellosHoy: (n: number) => (n === 1 ? '1 sello hoy' : `${n} sellos hoy`),
      premios: (n: number) => (n === 1 ? '1 premio por entregar' : `${n} premios por entregar`),
      activas: (n: number) => (n === 1 ? '1 tarjeta activa' : `${n} tarjetas activas`),
      /** Closed, while those who started it may finish it (G12). */
      cerrada: (dia: string) => `Cerrada · la completan hasta el ${dia}`,
    },
    sellar: 'Sellar',
    /** In a wide window *Dar un sello* stands beside the card, and this is the other way. */
    conTuCodigo: 'Que escaneen tu código',
    cartel: 'Tu cartel para el mostrador',
    cartelDetalle: 'Para imprimir. También para tus mesas y para pegar',
    /** `10.9m` (the owner's approval of 2026-11-27): the same screen, renamed, with the pencil. */
    cambiar: 'Editar tu tarjeta',
    cambiarDetalle: 'El premio, los sellos, los días y las condiciones',
    /** `10.9m`: the poster's row after a save that changed what it prints, until she opens it (kept on this phone). */
    cartelOtraVez: 'Cambiaste tu tarjeta: imprímelo otra vez',
    cerrar: 'Cerrar la tarjeta',
    cerrarTitulo: '¿Cerrar tu tarjeta?',
    cerrarTexto: 'Nadie empieza una nueva. Quienes ya la tienen pueden completarla y cobrar su premio 30 días más.',
    cerrando: 'Cerrando…',
    seguirConElla: 'Seguir con ella',
    cerradaNota: 'Cerraste tu tarjeta. Quienes ya la tienen la completan 30 días más',
    /** On the card's screen once closed, while its 30 days run. */
    cerradaHasta: (dia: string) => `Cerraste tu tarjeta. Quienes ya la tienen pueden completarla y cobrar su premio hasta el ${dia}.`,
    /** The same, to a helper — she did not close it (found on the emulator). */
    cerradaHastaAyudante: (dia: string) =>
      `La tarjeta de esta cocina está cerrada. Quienes ya la tienen pueden completarla y cobrar su premio hasta el ${dia}.`,
    abrirOtraVez: 'Abrirla otra vez',
    abrirOtraVezDetalle: 'Con el premio, los sellos y los días que elijas',
    leyendo: 'Leyendo tu tarjeta…',
    sinLeer: 'No pudimos leer tu tarjeta.',
    otraVez: 'Intentar de nuevo',
    /** A helper, before the owner prepared it. */
    sinPreparar: 'Tu cocina todavía no prepara su tarjeta.',
    /** The toast of her first stamp given (the page's `firstToast('sello', …)`). */
    primerSello: 'Diste tu primer sello',
  },

  /** *Llega lleno* (card wera-mx/pendientes#79): over an empty form, a proposal and one tap that fills it. */
  propuesta: {
    titulo: 'Para empezar rápido',
    usar: 'Usar esta propuesta',
    nota: 'Se llena aquí abajo y cambias lo que quieras.',
    /** The card's reward by trade (`giro-*`); a trade without one is offered the plain meal. */
    premio: 'Una comida corrida',
    premios: {
      'giro-restaurante': 'Un platillo del día',
      'giro-cafeteria': 'Un café',
      'giro-panaderia': 'Un pan dulce',
      'giro-rosticeria': 'Medio pollo rostizado',
      'giro-taqueria': 'Una orden de tacos',
      'giro-antojitos': 'Un antojito',
      'giro-mariscos': 'Un cóctel de camarón',
    },
    tarjeta: (sellos: number, premio: string, dias: string) =>
      `Con ${sellos} sellos, ${premio.toLowerCase()}. Sus sellos se borran si pasan ${dias} sin venir.`,
    promocion: (tipo: string, que: string) => `${tipo}: ${que}. Por dos semanas.`,
  },

  /** `10.9e-ii` (G7, G8, G15, G34): the setup on one screen, nothing pre-chosen, hints only. */
  prepararTarjeta: {
    titulo: 'Tu tarjeta de lealtad',
    /** `10.9m`: the same screen once her card is open — *Editar tu tarjeta*, *Guardar cambios*. */
    tituloEditar: 'Editar tu tarjeta',
    volver: 'Volver',
    premio: '¿Qué les das al completarla?',
    premioEjemplo: 'Una comida corrida',
    cuenta: (n: number, de: number) => `${n} de ${de}`,
    /**
     * ⚠️ `10.9o` (the owner's rulings of 2026-12-12): THREE ROWS, each opening a wheel — how many stamps, how many a
     * neighbour may be given in a day, and when hers are erased, counted from her last one or her first.
     */
    sellos: '¿Cuántos sellos?',
    sellosN: (n: number) => `${n} sellos`,
    alDia: '¿Cuántos puede juntar al día?',
    alDiaN: (n: number) => (n === 0 ? 'Sin límite' : n === 1 ? '1 al día' : `Hasta ${n} al día`),
    dias: '¿Cuándo se borran sus sellos?',
    /** The row before she chose. */
    elige: 'Elige',
    desdeCuando: 'Desde cuándo se cuenta',
    desdeUltimo: 'Desde su último sello',
    desdePrimero: 'Desde su primer sello',
    delUltimo: 'desde el último',
    delPrimero: 'desde el primero',
    /** `10.9k`: her days in the row and on the wheel — a month is 30 days. */
    plazo: (dias: number) => (dias === 0 ? 'Nunca' : dias === 30 ? '1 mes' : dias === 365 ? '1 año' : siPasan(dias).cuanto),
    /** Under each wheel, what the choice does — the approved page's lines. */
    rueda: {
      junta: (n: number) => ({ antes: 'Junta ', cuanto: `${n} sellos`, despues: '' }),
      yTeDan: (premio: string) => ` y te dan ${premio}.`,
      /** How many days it takes at least, at her limit a day. */
      tarda: (dias: number, alDia: number) =>
        dias === 1
          ? alDia === 0
            ? 'Sin límite al día, puede completarla en un solo día.'
            : 'Con tu límite, puede completarla en un solo día.'
          : `Con tu límite de ${alDia === 1 ? 'uno' : alDia} al día, tarda al menos ${dias} días.`,
      completa: (sellos: number, dias: number) =>
        dias === 1 ? `Puede completar sus ${sellos} sellos en un solo día.` : `Para completar sus ${sellos} sellos tiene que venir al menos ${dias} días.`,
      nunca: 'Sus sellos no se borran.',
      escribir: 'Escribir los días',
    },
    /** `10.9k`: the days typed, never clicked through (his words: *"type the number instead of using endless clicks"*). */
    hojaDias: {
      titulo: '¿Cuántos días?',
      unidad: 'días',
      menos: 'Un día menos',
      mas: 'Un día más',
      /** The live line: *Se borran si pasan* **3 semanas** *sin un sello nuevo.* — how long, drawn bold. */
      vivo: (dias: number, desdePrimero: boolean) => {
        const p = siPasan(dias);
        return desdePrimero
          ? { antes: 'Tiene ', cuanto: p.cuanto, despues: ' para completarla desde su primer sello.' }
          : { antes: `Se borran si ${p.pasa} `, cuanto: p.cuanto, despues: ' sin un sello nuevo.' };
      },
      ejemplo: (dia: string, desdePrimero: boolean) =>
        desdePrimero ? `Si empezara hoy, tendría hasta el ${dia}.` : `Si su último sello fuera hoy, se borrarían el ${dia}.`,
      rango: (min: number, max: number) => `Elige de ${min} a ${max} días.`,
      listo: 'Listo',
      cerrar: 'Cerrar',
    },
    /**
     * ⚠️ `10.9m` (the owner's approval of 2026-11-27: *"discrete and fully optional"*): her condition — one quiet line
     * until she taps it; opened, *Condición* with *Quitar* and a box of up to 60 characters, its hint grey (a hint,
     * never a value). Nothing asks for it.
     */
    agregarCondicion: '+ Agregar una condición',
    condicion: 'Condición',
    quitar: 'Quitar',
    condicionEjemplo: 'Compra mínima de $80',
    asiLaVeran: 'Así la verán tus vecinos',
    /** The preview before she wrote her reward. */
    premioDeMuestra: 'Tu premio',
    faltaPremio: 'Escribe qué les das al completarla.',
    faltanSellos: 'Elige cuántos sellos.',
    faltanDias: 'Elige cuándo se borran sus sellos.',
    activar: 'Activar',
    activando: 'Activando…',
    guardar: 'Guardar cambios',
    guardando: 'Guardando…',
    guardado: 'Guardado: vale para las tarjetas nuevas',
    /** `10.9m`: a change that only makes it easier reached those who already collect. */
    guardadoYaVale: 'Guardado. Ya vale para quienes juntan sellos.',
    /**
     * ⚠️ `10.9m`: the line above *Guardar cambios*, only while someone holds her card — what her change does to them (the
     * rule added to G12: what only makes it easier reaches them today; anything else waits for their next card).
     */
    cambio: {
      desdeHoy: (n: number) =>
        n === 1 ? 'El vecino que ya junta sellos la tiene así desde hoy.' : `Los ${n} vecinos que ya juntan sellos la tienen así desde hoy.`,
      ganan: (sellos: number) => `Quien ya tenga ${sellos} sellos o más gana su premio hoy.`,
      siguen: (n: number) =>
        n === 1 ? 'El vecino que ya junta sellos sigue con lo que empezó' : `Los ${n} vecinos que ya juntan sellos siguen con lo que empezaron`,
      hastaCompletarla: (sellos: number, premio: string) =>
        `hasta completarla: ${sellos} sellos y ${premio}. Lo nuevo es para las tarjetas nuevas.`,
    },
    abierta: 'Tu tarjeta está abierta otra vez',
  },

  /** `10.9e-ii` (G12, G41): the card's conditions, naming the kitchen as the one who promises. */
  condiciones: {
    junta: (de: number, cocina: string, premio: string) => `Junta ${de} sellos en ${cocina} y te dan ${premio}.`,
    /** `10.9o`: how many she may be given in a day — one, the sentence of every card before it; 0 is no limit. */
    alDia: (n: number) => (n === 1 ? 'Un sello por visita, uno al día.' : n === 0 ? 'Sin límite de sellos al día.' : `Hasta ${n} sellos al día.`),
    /** `10.9k`: *2 semanas*, *un mes*, *20 días* — as she chose them. */
    seBorran: (dias: number) => {
      const p = siPasan(dias);
      return `Tus sellos se borran si ${p.pasa} ${p.cuanto} sin un sello nuevo.`;
    },
    /** `10.9o`: her days counted from her first stamp, not her last (the owner's ruling of 2026-12-12). */
    desdeElPrimero: (dias: number) => `Tienes ${siPasan(dias).cuanto} para completarla desde tu primer sello.`,
    noSeBorran: 'Tus sellos no se borran.',
    /** `10.5b-vi-a`: G12's 30 days, until then only in the aviso (`0085`: cards and unclaimed rewards go 30 days after it closes, and with the kitchen at once). */
    cierre: 'Si cierra su tarjeta, tienes 30 días para completarla, si tus sellos no se borran antes, y para cobrar tus premios. Si deja Wera, tus sellos y tus premios se borran de la app.',
    promesa: (cocina: string, direccion: string | null) =>
      direccion === null ? `La promesa es de ${cocina}.` : `La promesa es de ${cocina}, ${direccion}.`,
  },

  /** `10.9e-ii` (G16, G19): *Sellar* — this phone's code, changing every minute, and today's lines. */
  sellar: {
    titulo: 'Sellar',
    detalle: 'Que escaneen tu código, o escanea el suyo',
    volver: 'Volver',
    cambiaEn: (cuanto: string) => `Cambia en ${cuanto}`,
    escanear: 'Escanear a tu cliente',
    hoy: 'Hoy',
    nadieHoy: 'Todavía nadie hoy. Cada sello y cada premio aparece aquí.',
    preparando: 'Preparando tu código…',
    /** No key on this phone yet, and no signal to make one. */
    sinLlave: 'Tu código se prepara la primera vez que haya señal. Mientras, escanea el de tu cliente.',
    sinLlaveFallo: 'No pudimos preparar tu código.',
    otraVez: 'Intentar de nuevo',
    /** With no signal: her code still works; what it gives arrives later. */
    sinSenal: 'Sin señal: tu código sirve igual. Lo que den con él aparece aquí cuando vuelva la señal.',
    etiquetaQR: 'Tu código para sellar',
    /** A code the database no longer holds (she was removed and invited again; a fourth phone): a new one, on her tap. */
    renovar: '¿A tus clientes no les sirve tu código? Pide uno nuevo',
    renovando: 'Pidiendo uno nuevo…',
    /** Today's lines (`kitchen_card`'s `today`). */
    alguien: 'Alguien',
    sello: (n: number, de: number) => `sello ${n} de ${de}`,
    gano: 'completó su tarjeta',
    cobro: (premio: string) => `cobra su premio: ${premio}`,
    entregaselo: 'entrégaselo',
    alEntregar: 'al entregar su apartado',
    /** A scan of hers still on this phone. */
    enCola: {
      sello: 'Un sello escaneado sin señal',
      premio: 'Un premio escaneado sin señal',
      detalle: (hora: string) => `${hora} · se envía solo cuando vuelva la señal`,
    },
    /** A scan of hers sent late, which did not give what it was for. */
    noSeDio: {
      sello: (hora: string) => `El sello escaneado a las ${hora} no se dio`,
      premio: (hora: string) => `El premio escaneado a las ${hora} no se dio`,
    },
  },

  /** A computer's second window, turned to her customers (the page the owner approved on 2026-12-25). */
  clientes: {
    titulo: 'Una pantalla para tus clientes',
    detalle: 'Se abre en otra ventana, para voltearla o ponerla en otra pantalla. Dice lo que hay hoy, y tu código cuando das un sello.',
    abierta: 'Está abierta. Cuando des un sello, muestra ahí tu código: se quita solo.',
    abrir: 'Abrirla',
    mostrar: 'Mostrar mi código ahí',
    quitar: 'Quitar mi código',
    hoyHay: 'Hoy hay',
    nada: 'Bienvenidos',
    escanealo: 'Escanéalo y ganas un sello',
    yaTienes: 'Listo, ya tienes tu sello',
    pideTuSello: 'Pide tu sello al pagar',
  },

  /** `10.9e-ii` (G10, G16): *Escanear a tu cliente* — her code, or her six digits — and what it gave. */
  escanearCliente: {
    titulo: 'Escanea su código',
    volver: 'Volver',
    escaner: {
      boton: 'Escanear su código',
      apunta: 'Apunta al código en su teléfono',
      sinPermiso: 'Sin la cámara no se puede escanear. Escribe su número aquí abajo.',
      ajustes: 'Permitir la cámara en Ajustes',
      noEs: 'Ese no es el código de un cliente en Wera.',
      noAbre: 'La cámara no abrió. Escribe su número aquí abajo.',
    },
    /** The box always ready beside the card on a computer. */
    caja: { titulo: 'Dar un sello', escribe: 'Escribe el número de tu cliente, o escanéalo.', otro: 'Otro cliente' },
    escribir: 'O escribe su número',
    numeroEjemplo: '000 000',
    buscar: 'Buscar',
    buscando: 'Buscando su tarjeta…',
    /** *Ana R. · 5 de 8 · 2 premios*. */
    resumen: (n: number, de: number, premios: number) =>
      premios === 0 ? `${n} de ${de}` : `${n} de ${de} · ${premios === 1 ? '1 premio' : `${premios} premios`}`,
    sinTarjeta: 'Todavía no tiene tu tarjeta: con este sello la empieza',
    darSello: 'Dar sello',
    yaTiene: (n: number) => (n === 1 ? 'Ya tiene su sello de hoy' : `Ya tiene sus ${n} sellos de hoy`),
    /** `10.9o`: where her card takes several a day — how many she has today; each scan gives one. */
    hoyLleva: (n: number, de: number | null) => (de === null ? `Hoy lleva ${n}, sin límite` : `Hoy lleva ${n} de ${de}`),
    entregarPremio: 'Entregar premio',
    cualLeDas: '¿Cuál le das?',
    ganadoEl: (dia: string) => `Ganado el ${dia}`,
    listo: 'Listo',
    otroCliente: 'Escanear a otro cliente',
    /** `10.9o`: this scan gave its stamp and another still fits today — the same neighbour, or the next. */
    otraVez: 'Escanear otra vez',
    /** With no signal: nothing can be read about her, so the stamp waits on the phone. */
    sinSenal: {
      titulo: 'Sin señal',
      texto: `Ahora no podemos ver su tarjeta. Su sello se guarda en ${AQUI} y se envía solo cuando vuelva la señal.`,
      darSello: 'Dar sello sin señal',
      guardado: `Guardado en ${AQUI}. Se envía solo cuando vuelva la señal.`,
      premioGuardado: `Su premio se guardó en ${AQUI} y se envía solo cuando vuelva la señal. Entrégaselo.`,
      /** The same scan again, still on the phone: it goes once. */
      yaGuardado: `Lo de ese código ya está guardado en ${AQUI}. Se envía una sola vez.`,
      premioYaGuardado: `Ese premio ya está guardado en ${AQUI}. No lo entregues otra vez.`,
    },
    /** This scan gave a reward (one a scan, `0085`). */
    otroPremio: 'Para darle otro premio, escanea su código otra vez cuando cambie.',
    /** What each answer says (`0085`'s results). */
    resultado: {
      primer: (nombre: string, de: number) => `Primer sello de ${nombre} aquí · 1 de ${de}`,
      sello: (nombre: string, n: number, de: number) => `Sello para ${nombre} · ${n} de ${de}`,
      gano: (nombre: string, premio: string) => `${nombre} completó su tarjeta: ganó ${premio}`,
      yaHoy: (nombre: string, n: number) => (n === 1 ? `${nombre} ya tiene su sello de hoy` : `${nombre} ya tiene sus ${n} sellos de hoy`),
      cerrada: 'Tu tarjeta está cerrada y no tiene una en curso aquí.',
      propia: 'Trabaja en tu cocina: aquí no junta sellos.',
      noValido: 'Ese código ya no sirve. Pídele que lo enseñe otra vez.',
      repite: 'Ese código coincide con el de otro teléfono. Espera al siguiente minuto y escanéalo otra vez.',
      cobrado: (nombre: string, premio: string) => `Le diste ${premio} a ${nombre}`,
      yaCobrado: (nombre: string, premio: string) => `${nombre} ya había cobrado ${premio}`,
      yaUsado: 'Ese código ya dio un premio. Para el siguiente, que te enseñe el código del próximo minuto.',
    },
  },

  /** `10.9e-ii` (G35): the counter poster, in her kitchen's own identity — Wera all but absent, Itacate small. */
  cartel: {
    titulo: 'Tu cartel',
    detalle: 'Tu cocina, en grande',
    volver: 'Volver',
    junta: (de: number, premio: string) => `Junta ${de} sellos y llévate ${premio}`,
    miraHoy: 'Mira lo que hay hoy',
    escanea: 'Escanéalo con tu cámara',
    enItacate: 'en Wera',
    imprimir: 'Imprimir',
    compartir: 'Mandarlo como PDF',
    compartirDetalle: 'Por WhatsApp a tu papelería, o guárdalo',
    /** On a computer: its print window makes the file. */
    enPdf: 'Para guardarlo como PDF, elígelo en lugar de tu impresora',
    preparando: 'Preparando…',
    fallo: 'No se pudo preparar tu cartel. Intenta de nuevo.',
    /** The PDF's name, and the document's title. */
    archivo: 'Cartel',
    /** `I3-d`, card 77: the three sheets from one design. */
    formatos: { cartel: 'Cartel', mesa: 'Mesa', calcomania: 'Calcomanía' },
    mesa: {
      detalle: 'Una hoja trae dos. Recórtalas, dóblalas y pega las pestañas.',
      pestana: 'Dobla y pega esta pestaña',
      archivo: 'Tarjeta de mesa',
    },
    calcomania: {
      detalle: 'Una hoja trae seis. Imprímela en papel adhesivo y recórtalas.',
      archivo: 'Calcomanías',
    },
  },

  /** `10.9e-ii`: what the database refuses, said in words. */
  tarjetaErrores: {
    soloLaDuena: 'Solo la dueña o el dueño de la cocina puede cambiar su tarjeta.',
    noDisponible: 'La tarjeta todavía no está disponible.',
    terminos: 'Revisa el premio, los sellos y los días.',
    codigo: 'Ese número no tiene seis dígitos.',
    viejo: 'Ese escaneo es de hace más de 7 días.',
    noEsSuPremio: 'Ese premio ya no está en su tarjeta.',
    demasiados: 'Demasiados códigos que no sirven. Espera unos minutos y vuelve a intentar.',
  },

  /** Days and times as she says them. ⚠️ Wera's shapes: `Mañana · 9:45 a 10:00` (`slotShort`), `Lun 13`. */
  fechas: {
    hoy: 'Hoy',
    manana: 'Mañana',
    ayer: 'Ayer',
    /** The first three letters of each day, Sunday first — `Date.getDay()`'s order. */
    dias: ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'],
    dia: (abreviatura: string, numero: number) => `${abreviatura} ${numero}`,
    /** After `dia`: *Mié 6 de enero*. */
    deSuMes: (mes: string) => ` de ${mes}`,
    momento: (dia: string, hora: string) => `${dia} ${hora}`,
    horario: (dia: string, desde: string, hasta: string) => `${dia} · ${desde} a ${hasta}`,
    /** `10.9e-ii`: *18 de diciembre* — a card's last day, a reward's — `Date.getMonth()`'s order. */
    meses: ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'],
    delMes: (dia: number, mes: string) => `${dia} de ${mes}`,
    /** `10.9o`: a day of another year — *11 de enero de 2027*. */
    delAnio: (diaDelMes: string, anio: number) => `${diaDelMes} de ${anio}`,
  },

  /** `10.9o`: the sheet a wheel opens in (`@/ui/HojaRueda`). */
  rueda: {
    listo: 'Listo',
    cerrar: 'Cerrar sin cambiar',
  },

  /** Her trade, changed or given from her kitchen's screen — a door of its own since `10.4h`. */
  giro: {
    titulo: '¿Qué es tu cocina?',
    volver: 'Volver',
    guardar: 'Guardar',
  },

  /**
   * What a failed call says (`@/api/errors`). ⚠️ `sessionEnded`, `offline` and
   * `unknown` are Wera's sentences (`ES.api.errors`), held to Wera's file.
   */
  api: {
    errors: {
      sessionEnded: 'Tu sesión se cerró. Entra de nuevo.',
      offline: 'Sin conexión a internet. Intenta de nuevo en un momento.',
      ownerOnly: 'Solo la dueña o el dueño de la cocina puede cambiarlo.',
      noEsSuyo: 'Solo quien lleva la cocina puede cambiar esto.',
      /**
       * `22023`, a value the database would not take (`10.4b-iv-a`). The forms check
       * what the database checks, so this is time passing or a clock that is off.
       */
      revisar: 'Algo de lo que escribiste no se pudo guardar así. Revísalo e intenta de nuevo.',
      unknown: 'Algo salió mal. Intenta de nuevo.',
    },
  },

  /** Card 129: her menu as dishes (`/platillos`), and one dish as she writes it. */
  /** Card 137: *Pedidos*, what is still to hand over and what was. An *apartado* is never called one. */
  pedidos: {
    titulo: 'Pedidos',
    volver: 'Volver',
    leyendo: 'Leyendo tus pedidos…',
    sinLeer: 'No pudimos leer tus pedidos. Revisa tu conexión a internet.',
    dias: { hoy: 'Hoy', ayer: 'Ayer' },
    vacioHoy: 'Todavía no hay pedidos hoy.',
    vacioAyer: 'Ayer no hubo pedidos.',
    pendientes: 'Por entregar',
    yaEstan: 'Terminados',
    deDonde: 'De dónde vienen',
    canal: {
      todos: 'Todos',
      mostrador: 'Mostrador',
      telefono: 'Teléfono',
      mesa: 'Mesa',
      wera: 'Wera',
      web: 'Tu página',
      apps: 'Apps',
      uber_eats: 'Uber Eats',
      rappi: 'Rappi',
      didi: 'DiDi',
    },
    otroCanal: 'Otro',
    comer: { aqui: 'para comer aquí', llevar: 'para llevar', domicilio: 'a domicilio' },
    paraLas: (hora: string) => `para las ${hora}`,
    paraElDia: (dia: string, hora: string) => `para el ${dia}, ${hora}`,
    estado: { tomado: 'Nuevo', preparando: 'Preparando', listo: 'Listo', entregado: 'Entregado', cancelado: 'Cancelado' },
    /** The step it takes next, on its button. */
    paso: { tomado: 'Regresar a nuevo', preparando: 'Empezar a preparar', listo: 'Ya está listo', entregado: 'Ya lo entregué' },
    /** The toast after it, with *Deshacer*. */
    movido: {
      tomado: (folio: string) => `${unPedido(folio)}: nuevo`,
      preparando: (folio: string) => `${unPedido(folio)}: preparando`,
      listo: (folio: string) => `${unPedido(folio)}: listo`,
      entregado: (folio: string) => `${unPedido(folio)}: entregado`,
    },
    deshecho: 'Quedó como estaba',
    pedido: unPedido,
    abrirAyuda: (folio: string) => `Abrir el pedido ${folio}`.trim(),
    total: 'Total',
    loTomo: (quien: string) => `Lo tomó ${quien}`,
    listoA: (hora: string) => `Listo a las ${hora}`,
    entregadoA: (hora: string) => `Entregado a las ${hora}`,
    canceladoA: (hora: string, quien: string | null) => (quien === null ? `Cancelado a las ${hora}` : `Cancelado a las ${hora} por ${quien}`),
    /** A line that another took the place of. */
    cambiado: 'Cambiado',
    abrirApartado: (codigo: string) => `Abrir el apartado ${codigo}`,
    sinApartados: 'No pudimos leer tus apartados. Búscalos en Apartados.',
    yaNoEsta: 'Este pedido ya no está en la lista.',
    /** Card 141: its mark and its filter, while something of it is still to charge. */
    porCobrar: 'Por cobrar',
    porCobrarFiltro: (monto: string) => `Por cobrar · ${monto}`,
    faltaCobrar: (monto: string) => `Falta cobrar ${monto}`,
    porDevolver: (monto: string) => `Falta devolver ${monto}`,
    cobrado: 'Cobrado',
    todoDevuelto: 'Ya se devolvió todo',
    cancelar: 'Cancelar pedido',
    cancelarTitulo: '¿Por qué se cancela?',
    motivos: ['No lo recogieron', 'Ya no lo quisieron', 'Lo anoté mal'],
    otroMotivo: 'Otro motivo',
    faltaMotivo: 'Elige por qué.',
    cancelarSi: 'Cancelar el pedido',
    /** One already paid: what comes next is giving the money back. */
    cancelarPagado: (monto: string, propina: string | null) => `Ya se cobró. Después de cancelarlo te toca devolver ${monto}${propina === null ? '' : `, más ${propina} de propina`}.`,
    /** Card 136: dishes added and taken off. */
    agregar: 'Agregar platillos',
    quitar: 'Quitar algo',
    quitarTitulo: '¿Qué se quita?',
    quitarCuantos: '¿Cuántos se quitan?',
    quitarPorque: '¿Por qué se quita?',
    motivosQuitar: ['Ya no lo quisieron', 'Ya no había', 'Lo anoté mal'],
    quitarSi: (n: number, nombre: string) => `Quitar ${n} ${nombre}`,
    faltaCual: 'Toca lo que se quita.',
    esLoUnico: 'Es lo único que tiene el pedido, así que se cancela completo.',
    /** Card 142: an amount off, and money given back. */
    subtotal: 'Subtotal',
    descuento: 'Poner descuento',
    descuentoTitulo: 'Descuento',
    descuentoLinea: (porque: string) => `Descuento · ${porque}`,
    descuentoCuanto: '¿De cuánto?',
    descuentoPorque: '¿Por qué?',
    motivosDescuento: ['Cliente frecuente', 'Promoción', 'Se tardó mucho', 'Algo salió mal'],
    porciento: (n: number, monto: string) => `${n}% · ${monto}`,
    cortesia: 'Cortesía',
    otroDescuento: 'Otra cantidad',
    descuentoMonto: 'Cuánto se descuenta',
    descuentoMal: (monto: string) => `Elige cuánto, de hasta ${monto}.`,
    descuentoSi: (monto: string) => `Descontar ${monto}`,
    quitarDescuento: 'Quitar descuento',
    quitarPromo: (nombre: string) => `Quitar «${nombre}»`,
    devolverTitulo: 'Devolver dinero',
    aDevolver: 'A devolver',
    devolverComo: '¿Cómo lo devuelves?',
    /** ⚠️ Wera moves no money. */
    devolverAyuda: { efectivo: 'Entrega el dinero y luego márcalo aquí.', tarjeta: 'Devuélvelo en tu terminal y luego márcalo aquí.', transferencia: 'Haz la transferencia en tu banco y luego márcala aquí.', plataforma: 'Devuélvelo desde la app y luego márcalo aquí.' },
    /** Paid in more than one way: each part goes back as it came. */
    comoSePago: 'Como se pagó',
    todoEn: { efectivo: 'Todo en efectivo', tarjeta: 'Todo en tarjeta', transferencia: 'Todo por transferencia', plataforma: 'Todo en la app' },
    devolverCadaUno: 'Devuelve cada parte como te pagaron y luego márcalo aquí.',
    faltaCualCaja: 'Elige de cuál caja sale el efectivo.',
    devolverPropina: '¿También la propina?',
    conPropina: (monto: string) => `Sí, ${monto}`,
    sinPropina: 'No',
    yaLoDevolvi: (monto: string) => `Ya devolví ${monto}`,
    deMas: 'Se cobró de más',
    porDevolverMarca: 'Por devolver',
    /** The order had changed already, and is drawn as it stands. ⚠️ Not by whom: the database does not say. */
    yaLeDescontaron: 'Tu descuento no se hizo, porque desde otro teléfono ya le habían descontado. Así quedó.',
    noSePudo: 'Lo último que hiciste no se guardó, porque el pedido ya había cambiado. Así quedó.',
    canceladoYa: (folio: string) => `${unPedido(folio)}: cancelado`,
    eligeUno: 'Toca un pedido para verlo.',
    ningunoEspera: 'Ninguno por entregar',
    porEntregar: (n: number) => `${n} por entregar`,
    cuantosHoy: (n: number) => (n === 0 ? 'Todavía no hay pedidos hoy' : n === 1 ? '1 pedido hoy' : `${n} pedidos hoy`),
    dejar: 'Dejar de usar Pedidos',
    dejando: 'Quitando…',
    /** Off hides them and deletes nothing. */
    dejados: 'Pedidos ya no está en tu Hoy. No se borró nada',
    vueltos: 'Pedidos volvió a tu Hoy',
    noVolvieron: (porque: string) => `No pudimos regresarlo. ${porque}`,
  },
  /** Card E3-11: what was charged, and the tills closed. */
  /** Card E3-12: what takes money off by itself. ⚠️ Not *Promociones*, which are announced to the neighbours. */
  promos: {
    titulo: '2×1 y descuentos',
    detalle: 'Se descuentan solos al cobrar',
    volver: 'Volver',
    leyendo: 'Leyendo…',
    sinLeer: 'No pudimos leerlas. Revisa tu conexión a internet.',
    queEs: 'Wera los aplica solos en la cuenta. Va uno por pedido, el que más descuenta, y siempre puedes quitarlo. Tus vecinos no los ven aquí: para anunciarlos usa Promociones.',
    nuevo: 'Agregar descuento',
    terminar: 'Terminar',
    terminarAyuda: (nombre: string) => `Terminar ${nombre}`,
    terminaste: (nombre: string) => `Terminaste «${nombre}»`,
    terminados: 'Ya terminaron',
    listo: (nombre: string) => `«${nombre}» ya se descuenta al cobrar`,
    tipo: '¿Qué das?',
    tipos: { '2x1': '2×1', '3x2': '3×2' },
    fichas: { '2x1': '2×1', '3x2': '3×2', porciento: 'Porcentaje', pesos: 'Pesos' },
    ayuda: {
      '2x1': 'Lleva dos y paga el más caro.',
      '3x2': 'Lleva tres y paga los dos más caros.',
      porciento: 'De lo que cuestan los platillos que elijas.',
      pesos: 'Una vez por pedido.',
    },
    cuantoPorciento: '¿Qué porcentaje?',
    cuantosPesos: '¿Cuántos pesos?',
    porciento: (n: number) => `${n}% menos`,
    pesos: (monto: string) => `${monto} menos`,
    en: (regla: string, platillo: string) => `${regla} en ${platillo}`,
    enVarios: (regla: string, n: number) => `${regla} en ${n === 1 ? '1 platillo' : `${n} platillos`}`,
    enQue: '¿En qué?',
    enTodo: 'Todo el menú',
    enAlgunos: 'Algunos platillos',
    platillos: 'Platillos',
    cuando: '¿Cuándo?',
    siempre: 'Siempre',
    algunosDias: 'Algunos días u horas',
    hasta: (dia: string) => `hasta el ${dia}`,
    acaba: '¿Hasta cuándo?',
    sinFecha: 'Hasta que lo termines',
    unaFecha: 'Una fecha',
    nombre: 'Nombre en la cuenta',
    guardar: 'Guardar',
    faltaPorciento: 'Escribe un número del 1 al 100.',
    faltaPesos: 'Escribe cuántos pesos.',
    faltaPlatillos: 'Elige al menos un platillo.',
    soloQuienLleva: 'Solo quien lleva la cocina puede cambiar los descuentos.',
    sonVeinte: 'Tienes veinte. Termina uno para agregar otro.',
    noDisponible: 'Los pedidos no están disponibles ahora.',
    /** On the account. */
    cual: '¿Qué descuento va?',
    conMonto: (nombre: string, monto: string) => `${nombre} · −${monto}`,
    ninguno: 'Sin descuento',
    noEnApps: 'En los pedidos de apps no se aplican tus descuentos. Los pone la app.',
  },
  /** Card E2-12. ⚠️ An estimate until she says what the app kept. */
  comisiones: {
    titulo: 'Comisión de las apps',
    queEs: 'Calculada con el porcentaje que pongas. No se resta de lo que se cobró.',
    aprox: (monto: string) => `aprox. ${monto}`,
    sinSaber: 'Sin calcular',
    porciento: (n: number) => `${n}%`,
    poner: (app: string) => `¿Qué porcentaje te cobra ${app}?`,
    ponerAyuda: 'Viene en tu contrato o en el corte de la app. Cuenta desde el siguiente pedido.',
    cambiar: 'Cambiar',
    guardar: 'Guardar',
    quitar: 'Quitar',
    cancelar: 'Cancelar',
    mal: 'Escribe un número del 0 al 100.',
    montoMal: 'Escribe cuánto se quedó la app.',
    verPedidos: (n: number) => (n === 1 ? 'Ver el pedido' : `Ver los ${n} pedidos`),
    ocultar: 'Ocultar los pedidos',
    corregir: (folio: string) => `¿Cuánto se quedó la app del ${unPedido(folio).toLocaleLowerCase('es')}?`,
    corregida: 'corregida',
  },
  ventas: {
    /** Card 214. ⚠️ What was asked for, paid or not: it is not a part of what was charged. */
    envios: 'Envíos a domicilio',
    enviosDe: (n: number) => (n === 1 ? 'Lo que pusiste por llevar 1 pedido de esos días.' : `Lo que pusiste por llevar ${n} pedidos de esos días.`),
    titulo: 'Ventas y cortes',
    /** To *Quién hizo qué*, from its foot. */
    quitado: 'Ver cancelaciones, devoluciones y descuentos',
    detalle: 'Cuánto se cobró, cómo y quién lo cobró',
    volver: 'Volver',
    leyendo: 'Leyendo…',
    sinLeer: 'No pudimos leerlo. Revisa tu conexión a internet.',
    cobrado: 'Se cobró',
    conPropinas: (monto: string) => `Aparte, ${monto} de propina`,
    yaSinDevuelto: (monto: string) => `Ya sin ${monto} que se devolvieron`,
    nada: 'No se cobró nada en estos días.',
    como: 'Cómo pagaron',
    deDonde: 'De dónde vino',
    quien: 'Quién cobró',
    porSucursal: 'De cada sucursal',
    propina: (monto: string) => `+ ${monto} de propina`,
    propinaDevuelta: (monto: string) => `−${monto} de propina`,
    cobros: (n: number) => (n === 1 ? '1 cobro' : `${n} cobros`),
    /** Under them, when they are not as many as the sales. One line of the PDF. */
    cobrosNota: 'Los cobros cuentan cada pago, también los que se devolvieron.',
    ventas: (n: number) => (n === 1 ? '1 venta' : `${n} ventas`),
    enPromedio: (ventas: string, monto: string) => `${ventas}, ${monto} en promedio cada una`,
    soloDevuelto: 'Solo se devolvió',
    porDia: 'Día por día',
    porHora: 'Hora por hora',
    masFuerte: (cuando: string, monto: string) => `Lo más fuerte: ${cuando.toLocaleLowerCase('es')}, ${monto}`,
    deHoraAHora: (desde: string, hasta: string) => `De ${desde} a ${hasta}`,
    verDias: 'Ver día por día',
    verHoras: 'Ver hora por hora',
    diaDelCobro: 'Cada cobro cuenta el día en que se hizo, y lo devuelto se resta el día en que se devolvió.',
    horaDelCobro: 'Lo devuelto se resta de la hora de su venta.',
    masVendido: 'Lo que más se vendió',
    verTodo: (n: number) => `Ver los ${n}`,
    verMenos: 'Ver menos',
    menosVendido: 'Lo que menos se vendió',
    menosDetalle: 'De lo que hoy está en tu menú.',
    ninguno: 'Ninguno',
    deDosDias: (abrio: string, cerro: string) => `Abrió ${abrio} y cerró ${cerro}. Arriba, cada cobro está en el día en que se hizo.`,
    cortes: 'Cortes de caja',
    corte: 'Corte de caja',
    seCerro: 'Se cerró',
    cortesAntes: 'Ventas y cortes anteriores',
    sinCortes: 'No se cerró ninguna caja en estos días.',
    verCorte: 'Ver el corte',
    ademas: 'También se cobró',
    quienConPropinas: 'Quién cobró, con propinas',
    sinCaja: 'Efectivo que no entró a una caja',
    otraAbierta: 'Había otra caja abierta: lo que no es efectivo es de las dos.',
    compartir: 'Compartir corte',
    copiada: 'Corte copiado. Pégalo en WhatsApp.',
    bajada: 'El corte se guardó en tus descargas.',
    fallo: 'No pudimos hacer la imagen. Intenta otra vez.',
    archivo: (dia: string) => `Corte ${dia}`,
    cerro: (quien: string) => `La cerró ${quien}`,
    empezo: 'Empezó con',
    enEfectivo: 'Cobrado en efectivo',
    debia: 'Debía haber',
    contado: 'Se contaron',
    diferencia: { cuadra: 'Cuadra', faltan: 'Faltan', sobran: 'Sobran' },
    diferenciaTitulo: 'Diferencia',
  },
  /** Card 201: the month as a PDF, and where it is asked for. ⚠️ `noEsFactura` is on every sheet. */
  estado: {
    archivo: (mes: string, anio: string) => `Ventas ${mes} ${anio}`,
    titulo: 'Estado de cuenta',
    delMes: 'Estado de cuenta del mes',
    queEs: 'Un PDF con lo que se cobró y se vendió en el mes, para guardarlo o mandárselo a quien lleva tus cuentas.',
    cual: '¿De qué mes?',
    antes: 'Meses anteriores',
    hacer: 'Hacer PDF',
    preparando: 'Preparando…',
    fallo: 'No pudimos hacer el PDF. Intenta otra vez.',
    sinVentas: (mes: string) => `No se cobró nada en ${mes}.`,
    periodo: 'Periodo',
    delAl: (hasta: number, mes: string) => (hasta === 1 ? `1 de ${mes}` : `1 al ${hasta} de ${mes}`),
    hecho: 'Hecho el',
    mejorDia: 'El mejor día',
    propinas: 'Propinas',
    propinasAparte: 'Aparte de lo que se cobró',
    devuelto: 'Se devolvió',
    yaRestado: 'Ya está restado de lo que se cobró',
    sigue: 'continúa',
    nada: '—',
    totalDelMes: 'Total del mes',
    todoLoVendido: 'Todo lo que se vendió',
    enPiezas: 'En piezas, de lo que más se vendió a lo que menos.',
    cortesNota: 'Cada caja, el día en que se cerró.',
    comisionNota: 'Es lo que se queda cada app. No está restado de lo que se cobró.',
    columnas: {
      forma: 'Forma de pago',
      origen: 'De dónde',
      sucursal: 'Sucursal',
      cobros: 'Cobros',
      cobrado: 'Se cobró',
      propinas: 'Propinas',
      total: 'Total',
      dia: 'Día',
      hora: 'Hora',
      ventas: 'Ventas',
      platillo: 'Platillo',
      cuantos: 'Cuántos',
      cerro: 'Se cerró',
      app: 'App',
      pedidos: 'Pedidos',
      seQuedo: 'Comisión',
    },
    hechoCon: 'Hecho con Wera Cocina',
    noEsFactura: 'No es una factura.',
    hoja: (n: number, de: number) => `Hoja ${n} de ${de}`,
  },
  /** Card E2-10: the picture of a charged order. ⚠️ `noEsFactura` is on every one. */
  ticket: {
    compartir: 'Compartir ticket',
    preparando: 'Preparando…',
    copiada: 'Ticket copiado. Pégalo en WhatsApp.',
    bajada: 'El ticket se guardó en tus descargas.',
    fallo: 'No pudimos hacer el ticket. Intenta otra vez.',
    archivo: (folio: string) => `Ticket ${folio}`.trim(),
    cuando: (dia: string, hora: string) => `${dia}, ${hora}`,
    descuento: 'Descuento',
    envio: 'Envío',
    porVer: 'Por confirmar',
    propina: 'Propina',
    falta: 'Falta pagar',
    noEsFactura: 'Este ticket no es una factura.',
  },
  /** Card 175: this device's Bluetooth printer. ⚠️ `mandada` says sent and never printed: the printer does not answer. */
  impresora: {
    titulo: 'Impresora de tickets',
    sinElegir: 'Elige la tuya',
    texto: 'Imprime tus tickets en una impresora Bluetooth de papel de 58 mm.',
    soloAqui: 'Se guarda solo en este aparato.',
    buscar: 'Buscar impresoras',
    buscarOtraVez: 'Buscar otra vez',
    elige: 'Elige tu impresora',
    ninguna: 'Aquí no hay ninguna impresora vinculada.',
    comoVincular: 'Enciende la impresora, abre el Bluetooth y toca Vincular dispositivo nuevo. Si te pide un código, prueba con 0000 o 1234.',
    abrirBluetooth: 'Abrir Bluetooth',
    abrirAjustes: 'Abrir Ajustes',
    enNavegador: 'Primero vincula la impresora en el Bluetooth de este aparato. Después elígela aquí.',
    elegir: 'Elegir impresora',
    elegirOtra: 'Elegir otra',
    sinNombre: 'Impresora elegida',
    prueba: 'Imprimir una prueba',
    quitar: 'Quitar esta impresora',
    imprimir: 'Imprimir ticket',
    imprimiendo: 'Imprimiendo…',
    quedo: {
      mandada: 'El ticket se mandó a la impresora.',
      apagado: 'El Bluetooth está apagado. Enciéndelo e intenta otra vez.',
      permiso: 'Falta el permiso para usar la impresora. Elígela otra vez en Mi cocina.',
      permisoEnAjustes: 'Falta el permiso de Dispositivos cercanos. Actívalo en los Ajustes del aparato.',
      noResponde: 'La impresora no respondió. Revisa que esté encendida y cerca.',
      cortada: 'El ticket no salió completo. Revisa el papel e intenta otra vez.',
    },
    faltaPermiso: 'Para ver tus impresoras, permite que Wera Cocina use los dispositivos cercanos.',
    hoja: {
      titulo: 'Prueba',
      seLee: 'Si esto se lee bien, ya puedes imprimir tus tickets.',
      platillo: '2 × Enchiladas de mole con pollo y ajonjolí',
      pide: 'Sin cebolla · Jalapeño + $5',
    },
  },
  /** Card 154: who did what with the money. ⚠️ It says what happened and judges nobody. */
  historial: {
    titulo: 'Quién hizo qué',
    detalle: 'Cancelaciones, descuentos, caja, ofertas y menú',
    volver: 'Volver',
    leyendo: 'Leyendo…',
    sinLeer: 'No pudimos leerlo. Revisa tu conexión a internet.',
    cuando: '¿De cuándo?',
    plazos: { hoy: 'Hoy', ayer: 'Ayer', semana: '7 días', mes: '30 días' },
    deQuien: '¿De quién?',
    todos: 'Todos',
    nada: 'Nada en estos días.',
    nadaDetalle: 'Aquí aparece cuando alguien cancela, devuelve, descuenta, baja un envío, mete o saca dinero, cuenta una caja que no cuadra, publica o cambia el menú. Nadie lo puede borrar.',
    masAntes: 'Ver más',
    verPedido: 'Ver el pedido',
    loQueHizo: (nombre: string) => `${nombre}, estos 7 días`,
    nadaSuyo: 'Nada que contar: ni cancelaciones, ni descuentos, ni caja, ni ofertas, ni menú.',
    verTodoLoSuyo: 'Ver quién hizo qué',
    elPedido: (folio: string) => (folio === '' ? 'un pedido' : `el pedido ${folio}`),
    unApartado: 'un apartado',
    algo: 'algo',
    laCaja: 'la caja',
    laCajaDe: (nombre: string) => `la caja ${nombre}`,
    cancelo: (de: string) => `Canceló ${de}`,
    quito: (que: string, de: string) => `Quitó ${que} ${conDe(de)}`,
    devolvio: (de: string) => `Devolvió dinero ${conDe(de)}`,
    desconto: (de: string) => `Descontó en ${de}`,
    bajoEnvio: (de: string) => `Bajó el envío ${conDe(de)}`,
    quitoEnvio: (de: string) => `Quitó el envío ${conDe(de)}`,
    metio: (caja: string) => `Metió dinero a ${caja}`,
    saco: (caja: string) => `Sacó dinero de ${caja}`,
    conto: (caja: string) => `Contó ${caja}`,
    junto: (caja: string) => `Juntó dos cajas en una: ${caja}`,
    separo: (caja: string) => `Volvió a separar dos cajas: ${caja}`,
    publico: (que: string | null) => (que === null ? 'Publicó una oferta' : `Publicó una oferta: ${que}`),
    bajo: (que: string | null) => (que === null ? 'Retiró una oferta' : `Retiró una oferta: ${que}`),
    cambioMenu: (que: string | null) => (que === null ? 'Cambió el menú' : `Cambió el menú: ${que}`),
    menosFondo: (monto: string) => `El fondo bajó ${monto}`,
    masFondo: (monto: string) => `El fondo subió ${monto}`,
    tomoSinPuesto: (de: string) => `Tomó ${de}, y no le toca`,
    agregoSinPuesto: (de: string) => `Agregó algo ${conDe(de).replace(/^de/, 'a')}, y no le toca`,
    cobroSinPuesto: (de: string) => `Cobró ${de}, y no le toca`,
    sinNombre: 'Alguien sin nombre',
    seQuito: 'Después se quitó el descuento',
    permitio: (quien: string) => `Con permiso de ${quien}`,
    conLaCuenta: (quien: string) => `Con la cuenta de ${quien}`,
    sinRevisar: 'Su PIN no se ha revisado',
  },
  caja: {
    titulo: 'Caja',
    volver: 'Volver',
    leyendo: 'Leyendo tu caja…',
    sinLeer: 'No pudimos leer tu caja. Revisa tu conexión a internet.',
    noSeOfrece: 'La caja no está disponible por ahora.',
    /** Its tile on *Hoy*. */
    abierta: 'Abierta',
    variasAbiertas: (n: number) => `${n} abiertas`,
    cerrada: 'Cerrada',
    sinAbrir: 'Sin abrir',
    abreConFondo: 'Ábrela con el dinero que ya tiene',
    desdeLas: (hora: string) => `Desde las ${hora}`,
    desde: (momento: string) => `Desde ${momento.charAt(0).toLocaleLowerCase('es')}${momento.slice(1)}`,
    aLas: (hora: string) => `A las ${hora}`,
    /** To open it. */
    fondo: '¿Con cuánto dinero empieza?',
    fondoAyuda: 'El cambio que ya tienes en la caja.',
    fondoEjemplo: 'Por ejemplo, 500',
    sinFondo: 'Empieza vacía',
    abrir: 'Abrir caja',
    abrirOtra: 'Abrir otra caja',
    abrirDeNuevo: 'Abrir otra vez',
    nombre: '¿Cómo se llama?',
    nombreEjemplo: 'Barra',
    faltaNombre: 'Ponle un nombre distinto, para no confundirlas.',
    faltaFondo: 'Escribe con cuánto empieza, o toca «Empieza vacía».',
    sinLugar: 'No pudimos leer tu cocina. Revisa tu conexión a internet y vuelve a intentarlo.',
    cual: `¿En cuál caja cobra ${AQUI}?`,
    cualFalta: 'Elige una. Mientras tanto, lo que cobres en efectivo no entra a ninguna.',
    /** Open. */
    abrio: (quien: string) => `La abrió ${quien}`,
    empezo: (monto: string) => `Empezó con ${monto}`,
    entrada: 'Meter dinero',
    retiro: 'Sacar dinero',
    contar: 'Contar y cerrar',
    verDebe: 'Ver cuánto debe haber',
    debeHaber: 'Debe haber',
    faltaEnviar: `Todavía falta sumar lo que no se ha enviado desde ${AQUI}.`,
    sinMovimientos: 'Lo que metas y saques aparece aquí. Lo que cobras en efectivo se suma solo.',
    movimientos: 'Lo que ha pasado',
    entro: 'Entró',
    salio: 'Salió',
    conteo: 'Conteo',
    cierre: 'Cierre',
    /** Money in or out. */
    cuanto: '¿Cuánto?',
    cuantoEjemplo: '200',
    porque: '¿Por qué?',
    motivos: { entrada: ['Más cambio', 'Me prestaron', 'Faltaba'], retiro: ['Compras', 'Pago a proveedor', 'Lo guardé'] },
    meter: (monto: string) => `Meter ${monto}`,
    sacar: (monto: string) => `Sacar ${monto}`,
    faltaMonto: 'Escribe cuánto, como 200 o 200.50.',
    faltaMotivo: 'Di por qué.',
    sinCuentas: 'No escribas aquí un número de tarjeta ni de cuenta.',
    /** Counting it. ⚠️ What should be there is never said here. */
    contarTitulo: 'Contar la caja',
    /** Beside what waits for a PIN, while she counts. */
    porPinAlContar: 'Si ya moviste ese dinero, la cuenta no va a salir hasta que lo autoricen.',
    contarAyuda: 'Escribe cuántos hay de cada uno. Los que no haya, déjalos vacíos.',
    piezas: (valor: string) => `Cuántos de ${valor}`,
    piezasMal: 'Escribe solo cuántos hay, como 3 o 12.',
    unTotal: 'Mejor escribo el total',
    porPiezas: 'Mejor cuento billetes y monedas',
    total: '¿Cuánto hay en total?',
    van: 'Contaste',
    nota: 'Nota (si quieres)',
    notaEjemplo: 'Faltó un vale',
    cerrar: (monto: string) => `Cerrar con ${monto}`,
    soloConteo: 'Guardar sin cerrar',
    totalMal: (monto: string) => `Escribe cuánto contaste, como 1250 o 1250.50. Hasta ${monto}.`,
    faltaContar: 'Falta contar. Si no hay nada, escribe 0.',
    /** Half counted and left: it is there when she comes back. */
    seguias: (hora: string) => `Aquí sigue lo que ya habías contado a las ${hora}.`,
    deNuevo: 'Empezar de cero',
    /** Counted. */
    laCerrada: 'Caja cerrada',
    contaste: (monto: string) => `Se contaron ${monto}`,
    debia: (monto: string) => `Debía haber ${monto}`,
    cuadra: 'Cuadra',
    faltan: (monto: string) => `Faltan ${monto}`,
    sobran: (monto: string) => `Sobran ${monto}`,
    sinEnviar: 'Vas a ver si cuadra en cuanto se envíe.',
    aCiegas: 'Quedó guardado. Quien lleva la cocina ve si cuadra.',
    llegoTarde: (monto: string) => `Incluye ${monto} que otro teléfono envió después de contar.`,
    sinCaja: (monto: string) => `Hoy se cobraron ${monto} en efectivo sin una caja abierta.`,
    /** Two open with one name. */
    laDe: (quien: string | null, desde: string) => `${quien === null ? 'una' : `la de ${quien}`}, ${desde.charAt(0).toLocaleLowerCase('es')}${desde.slice(1)}`,
    /** On the button that chooses it, where another reads the same. */
    conSuFondo: (cual: string, monto: string) => `${cual}, empezó con ${monto}`,
    laEnesima: (cual: string, n: number) => `${cual} (${n})`,
    dosIguales: (cuales: string) => `Hay más de una caja abierta con el mismo nombre: ${cuales}.`,
    unSoloCajonJunta: 'Si es un solo cajón, el efectivo se está repartiendo entre ellas. Júntalas y se cuentan como una.',
    unSoloCajon: 'Si es un solo cajón, el efectivo se está repartiendo entre ellas. Al cerrar, cuenta todo el dinero en una y pon 0 en la otra: lo que falte en una va a estar de más en la otra.',
    verlas: 'Ver las cajas',
    /** Two that were one drawer (card 211). */
    fueronALaVez: (cuales: string) => `Se abrieron dos cajas con el mismo nombre y a la vez: ${cuales}.`,
    laAbierta: (desde: string) => `la abierta ${desde.charAt(0).toLocaleLowerCase('es')}${desde.slice(1)}`,
    laUnaYLaOtra: (una: string, otra: string) => `${una}, y ${otra}`,
    mismoCajon: '¿Son el mismo cajón?',
    mismoCajonDe: (cuales: string) => `¿Son el mismo cajón ${cuales}?`,
    juntar: {
      titulo: 'Son el mismo cajón',
      intro: (cuales: string) => `Se abrieron dos cajas: ${cuales}. Juntas se cuentan como una sola, con todo lo que entró y salió de las dos.`,
      fondo: '¿Con cuánto empezó el cajón?',
      fondoAyuda: 'Cada teléfono escribió su fondo. Elige lo que había de verdad, una sola vez.',
      vacio: 'Empezó vacío',
      otra: 'Otra cantidad',
      otraCual: 'Cuánto había',
      eligeFondo: 'Elige con cuánto empezó para ver cómo quedan.',
      ahora: 'Ahora',
      juntas: 'Juntas',
      sigueAbierta: 'Sigue abierta',
      quedaCerrada: 'Queda cerrada',
      dosConteos: (una: string, otra: string) => `Las dos se cerraron con dinero: ${una} y ${otra}. Parecen dos cajones distintos. Júntalas solo si es el mismo.`,
      noCuentan: (pide: string) => `${pide} Mientras no se autorice, no está en estas cuentas.`,
      porEnviar: 'Este teléfono todavía tiene algo por enviar que no está en estas cuentas. Se suma solo en cuanto se envíe.',
      otrosTelefonos: 'Si otro teléfono está sin internet, lo que cobró se suma solo cuando lo envíe.',
      seGuarda: 'Queda anotado en «Quién hizo qué». Las puedes separar mientras nadie cuente la caja.',
      juntar: 'Juntar las dos',
      juntarIgual: 'Juntar de todos modos',
      listo: 'Quedaron como una sola caja',
      separadas: 'Las dos cajas quedaron como estaban',
      noSeparadas: (porque: string) => `No pudimos separarlas. ${porque}`,
      sinSenal: 'Para juntarlas necesitas internet.',
      sinLeer: 'No pudimos leer las dos cajas. Revisa tu conexión a internet.',
      leyendo: 'Haciendo las cuentas…',
      porque: {
        ya: 'Alguien ya las había juntado desde otro teléfono.',
        separadas: 'Alguien ya las separó desde otro teléfono.',
        no_a_la_vez: 'No estuvieron abiertas al mismo tiempo, así que son dos cajas.',
        hace_mucho: 'Una se cerró hace más de 7 días. Ya no se pueden juntar.',
        no: 'No se pudieron juntar.',
      },
      separar: 'Separar',
      separando: 'Separando…',
      yaNoSeSepara: 'Ya se contó la caja después de juntarlas, así que ya no se pueden separar.',
    },
    debeHaberTanto: (monto: string) => `Debe haber ${monto}`,
    conteoDeLas: (hora: string) => `Conteo de las ${hora}`,
    tambienLaAbrio: (quien: string | null, cuando: string, monto: string) => `Se abrió dos veces: también ${quien === null ? '' : `${quien}, `}${cuando.charAt(0).toLocaleLowerCase('es')}${cuando.slice(1)}, con ${monto}.`,
    lasJunto: (quien: string | null, cuando: string) => `${quien === null ? 'Se juntaron' : `Las juntó ${quien}`}, ${cuando.charAt(0).toLocaleLowerCase('es')}${cuando.slice(1)}.`,
    cerroLaOtra: 'Cierre de la otra caja',
    yaHabia: 'Ya había una caja abierta con ese nombre. Se usa esa, con el fondo que ya tenía.',
    /** Not kept: somebody closed it from another phone first. */
    laAbreOtro: 'Todavía no hay una caja abierta. La abre quien está en la caja o quien lleva la cocina.',
    loAnotaQuienLleva: (monto: string) => `El movimiento de ${monto} no se anotó. Pide a quien lleva la cocina que lo anote.`,
    loHaceQuienLleva: 'No se guardó. En la caja lo hace quien lleva la cocina.',
    yaCerradaMovimiento: (monto: string) => `${monto === '' ? 'Un movimiento' : `El movimiento de ${monto}`} no se anotó: alguien ya había cerrado esa caja desde otro teléfono.`,
    yaCerradaConteo: 'Tu conteo no se guardó: alguien ya había cerrado esa caja desde otro teléfono.',
    noSeGuardo: 'Algo que hiciste en la caja no se guardó. Revisa lo que aparece aquí y vuelve a intentarlo.',
    /** *Vender*, once a day. ⚠️ It never stops a sale. */
    aviso: 'No has abierto tu caja. Puedes seguir vendiendo; si la abres, el efectivo se va sumando.',
    ahoraNo: 'Ahora no',
    eligeUno: 'Aquí aparece lo que metes, lo que sacas y lo que cuentas.',
    dejar: 'Dejar de usar Caja',
    dejando: 'Quitando…',
    dejados: 'Caja ya no está en tu Hoy. No se borró nada',
    vueltos: 'Caja volvió a tu Hoy',
    noVolvieron: (porque: string) => `No pudimos regresarla. ${porque}`,
  },
  /** *Qué lleva* (card 206). */
  recetas: {
    titulo: 'Qué lleva',
    volver: 'Volver',
    /** Its row in a dish. */
    nada: 'Escribe sus insumos y bajan solos al vender',
    cuantos: (n: number) => (n === 1 ? '1 insumo' : `${n} insumos`),
    otraVez: 'Cambiaste cómo mides uno. Escríbelo otra vez',
    /** Its parts. */
    intro: 'Cada vez que vendes uno, sus insumos bajan solos. Lo de su tamaño y lo que eligen se suma.',
    introUno: 'Cada vez que vendes uno, sus insumos bajan solos.',
    siempre: 'Lleva siempre',
    ademas: (tamano: string) => `Además, en ${tamano}`,
    sinEscribir: 'Nada todavía',
    eligeUna: 'Toca una parte para escribir qué lleva.',
    enCuantos: (nombre: string, n: number) => `${nombre} se elige en ${n} platillos. Lo que escribas vale en todos.`,
    /** Written. */
    cuanto: '¿Cuánto?',
    cuantoDe: (nombre: string) => `Cuánto ${nombre}`,
    enQue: (nombre: string) => `En qué mides ${nombre}`,
    quitar: (nombre: string) => `Quitar ${nombre}`,
    sinCantidad: 'Si no escribes cuánto, no baja al vender.',
    soloNombre: 'No llevas su cantidad, así que no baja al vender.',
    llevar: 'Llevar su cantidad',
    llevarDe: (nombre: string) => `Llevar la cantidad de ${nombre}`,
    llevarEn: (nombre: string) => `¿Cómo cuentas ${nombre}?`,
    agregar: 'Agrega un insumo',
    agregarEjemplo: 'Busca o escribe uno nuevo',
    nuevo: (nombre: string) => `Agregar «${nombre}» a tus insumos`,
    hayMas: (n: number) => (n === 1 ? 'Hay 1 más. Escribe su nombre.' : `Hay ${n} más. Escribe su nombre.`),
    muchos: (n: number) => `Caben ${n} insumos.`,
    faltaCuanto: (nombre: string) => `Escribe cuánto de ${nombre}, como 2 o 150.`,
    guardaste: (nombre: string) => `Guardaste qué lleva: ${nombre}`,
    yaNoEsta: 'Eso ya no está en tu menú.',
    sinLeer: 'No pudimos leer qué lleva. Revisa tu conexión a internet.',
    noSeOfrece: 'Esto no está disponible por ahora.',
    soloQuienLleva: 'Solo quien lleva la cocina puede escribirlo.',
    salirTexto: 'Se pierde lo que escribiste de sus insumos.',
  },
  /** What a dish costs and what it leaves. ⚠️ *Deja*, never *margen* nor *utilidad*. */
  costos: {
    titulo: 'Cuánto te cuesta',
    cuesta: 'Cuesta',
    cuestaCorto: (cuanto: string) => `cuesta ${cuanto}`,
    deA: (menos: string, mas: string) => `de ${menos} a ${mas}`,
    deja: (cuanto: string, precio: string) => `Lo vendes a ${precio} y te deja ${cuanto}`,
    pierdes: (cuanto: string, precio: string) => `Lo vendes a ${precio} y pierdes ${cuanto}`,
    aVecesPierdes: (precio: string) => `Lo vendes a ${precio} y a veces pierdes, según lo que elijan`,
    segun: 'Cambia según lo que elijan.',
    y: (varios: string, ultimo: string) => `${varios} y ${ultimo}`,
    otros: (n: number) => `${n} más`,
    /** What is and is not in it. */
    comoSeSabe: 'Con lo último que pagaste por cada insumo que escribiste. No cuenta gas, renta ni sueldos.',
    sinContar: (cuales: string) => `Sin contar ${cuales}`,
    noSabemos: 'Todavía no se sabe',
    faltaPrecio: (cuales: string) => `Falta anotar cuánto pagaste por ${cuales}`,
    faltaReceta: 'Falta escribir qué lleva',
    anotar: 'Anotar una compra',
    /** In *Ventas y cortes*. */
    loQueDeja: 'Lo que te deja',
    sinLeer: 'No pudimos leer lo que te deja. Revisa tu conexión a internet.',
    deVendido: (vendido: string, costo: string) => `Vendiste ${vendido} y ${costo} fueron de insumos`,
    faltaSaber: (monto: string) => `Falta saber lo que dejaron otros ${monto}: abajo dice qué les falta.`,
    paraEmpezar: 'Escribe qué lleva cada platillo y anota tus compras. Aquí verás cuánto te deja lo que vendes.',
    conTamano: (nombre: string, tamano: string) => `${nombre} ${tamano}`,
    vendidos: (cuantos: string, monto: string) => `${cuantos} por ${monto}`,
    enInsumos: (monto: string) => `${monto} de insumos`,
    noSeSabe: 'No se sabe',
    perdiste: (monto: string) => `Perdiste ${monto}`,
    verTodo: (n: number) => `Ver los ${n}`,
    verMenos: 'Ver menos',
    aparte: 'Y se perdió',
    alMenos: (monto: string) => `Al menos ${monto}`,
    cancelado: 'Hecho y cancelado',
    tirado: 'Lo que se tiró',
    nota: 'Cada venta cuenta con lo que costaban ese día sus insumos. No cuenta gas, renta, sueldos, envases ni lo que cobran las apps.',
  },
  compras: {
    titulo: 'Compras',
    volver: 'Volver',
    /** Its row in *Insumos*. */
    entrada: 'Anota lo que compraste y cuánto pagaste',
    leyendo: 'Leyendo tus compras…',
    sinLeer: 'No pudimos leer tus compras. Revisa tu conexión a internet.',
    noSeOfrece: 'Las compras no están disponibles por ahora.',
    noEsLoTuyo: 'Quien lleva la cocina decide quién anota las compras.',
    /** Written. */
    nueva: 'Anotar una compra',
    otra: 'Anotar otra compra',
    faltaba: '¿Compraste algo de lo que falta?',
    queCompraste: '¿Qué compraste?',
    otraCosa: 'Busca o escribe otra cosa',
    deTuLista: 'Toca lo que compraste',
    suelto: (nombre: string) => `Agregar «${nombre}»`,
    siQuieres: 'Cuánto y a qué precio, solo si lo sabes.',
    quitarla: (nombre: string) => `Quitar ${nombre}`,
    ponerCuanto: 'Poner cuánto y precio',
    ponerCuantoDe: (nombre: string) => `Poner cuánto y precio de ${nombre}`,
    cambiarDe: (nombre: string) => `Cambiar cuánto y precio de ${nombre}`,
    cuanto: '¿Cuánto?',
    cuantoDe: (nombre: string) => `Cuánto ${nombre}`,
    enQueDe: (nombre: string) => `En qué se mide ${nombre}`,
    pagaste: '¿Cuánto pagaste?',
    pagasteDe: (nombre: string) => `Cuánto pagaste por ${nombre}`,
    porPaquete: 'Venía en cajas o paquetes',
    sinPaquete: 'No venía en paquetes',
    cuantosPaquetes: 'Paquetes',
    cadaUno: 'Cada uno trae',
    enBultos: (cuanto: string, n: number) => `${cuanto}, en ${n === 1 ? '1 paquete' : `${n} paquetes`}`,
    aQuien: '¿A quién le compraste? (si quieres)',
    aQuienEjemplo: 'La Paloma, el mercado…',
    total: 'Total del ticket (si quieres)',
    ponerIva: 'El ticket dice el IVA',
    iva: 'IVA que dice el ticket',
    guardar: 'Guardar compra',
    guardarDe: (monto: string) => `Guardar compra · ${monto}`,
    guardada: 'Compra guardada',
    /** What is not right. */
    faltaQue: 'Toca o escribe qué compraste.',
    faltaCuanto: (nombre: string) => `Escribe cuánto de ${nombre}, como 2 o 2.5.`,
    faltaUnidad: (nombre: string) => `Di en qué se mide ${nombre}.`,
    faltaPrecio: (nombre: string) => `Escribe cuánto pagaste por ${nombre}, como 80 o 80.50.`,
    faltanBultos: (nombre: string) => `Escribe cuántos paquetes de ${nombre}.`,
    faltaCadaUno: (nombre: string) => `Escribe cuánto trae cada paquete de ${nombre}.`,
    faltaTotal: 'Escribe el total, como 400 o 400.50.',
    totalMenor: (suma: string) => `Lo que anotaste suma ${suma}. El total no puede ser menos.`,
    faltaIva: 'Escribe el IVA, como 16 o 16.50.',
    ivaMayor: 'El IVA no puede ser más que lo que pagaste.',
    sinTelefono: 'Escribe solo su nombre, sin teléfono.',
    sonMuchos: (n: number) => `Caben ${n} cosas en una compra.`,
    /** Bought before. */
    verAntes: 'Ver compras anteriores',
    antes: 'Compras anteriores',
    vacia: 'Todavía no has anotado ninguna compra.',
    porEnviar: 'Por enviar',
    quitada: 'Quitada',
    verMas: 'Ver más',
    una: 'Compra',
    abrir: (que: string) => `Ver la compra: ${que}`,
    totalFue: (monto: string) => `Total ${monto}`,
    totalNoDicho: 'No se anotó el total',
    ivaFue: (monto: string) => `IVA del ticket ${monto}`,
    sinMontos: 'Lo que se pagó lo ve quien lleva los números.',
    quitar: 'Quitar esta compra',
    quitarTitulo: '¿Quitar esta compra?',
    quitarTexto: 'Lo que entró a tus insumos con esta compra se descuenta. En la lista se queda como quitada.',
    quitarEsperaTexto: 'Todavía no se envía. Si la quitas, es como si no la hubieras anotado.',
    quitando: 'Quitando…',
    mejorNo: 'Mejor no',
    laQuito: (quien: string | null, cuando: string) => (quien === null ? `Se quitó · ${cuando}` : `La quitó ${quien} · ${cuando}`),
    /** From whom. */
    proveedores: 'A quién le compras',
    cambiarProveedor: 'Cambiar nombre',
    nombre: 'Nombre',
    faltaNombre: 'Escribe su nombre.',
    guardarProveedor: 'Guardar',
    guardando: 'Guardando…',
    quitarProveedor: 'Quitar de la lista',
    proveedorAyuda: 'Lo que ya le compraste se queda anotado.',
    yaHayProveedor: 'Ya tienes a alguien con ese nombre.',
  },
  tirado: {
    titulo: 'Lo que se tiró',
    volver: 'Volver',
    /** Its row in *Insumos*. */
    entrada: 'Anota lo que se echó a perder o no se vendió',
    leyendo: 'Leyendo lo que se tiró…',
    sinLeer: 'No pudimos leer lo que se tiró. Revisa tu conexión a internet.',
    /** Written. */
    nueva: 'Anotar algo que se tiró',
    queSeTiro: '¿Qué se tiró?',
    busca: 'Busca un platillo o un insumo',
    platillos: 'Platillos',
    insumos: 'Insumos',
    noEsta: 'No está en tu menú ni en tu lista de insumos.',
    cancelados: 'Los pedidos que cancelaste ya preparados se descuentan solos. No los anotes aquí.',
    tamano: '¿De qué tamaño?',
    cuantos: '¿Cuántos?',
    cuanto: '¿Cuánto? (si lo sabes)',
    seDescuenta: 'Se descuenta de tus insumos lo que lleva.',
    porque: '¿Por qué?',
    porques: { echado_a_perder: 'Se echó a perder', sobro: 'No se vendió', accidente: 'Se cayó o se quemó', otro: 'Otro motivo' },
    guardar: 'Guardar',
    guardada: 'Anotado',
    faltaTamano: 'Di de qué tamaño.',
    faltaCuantos: 'Escribe cuántos, del 1 al 999.',
    faltaCuanto: 'Escribe cuánto, como 2 o 2.5, o déjalo vacío.',
    faltaUnidad: 'Di en qué se mide.',
    /** Said before. */
    verAntes: 'Ver lo que se tiró antes',
    antes: 'Lo que se tiró',
    vacia: 'Todavía no hay nada anotado.',
    vaciaHoy: 'Hoy no has anotado nada.',
    soloTuyo: 'Aquí ves lo que tú anotaste hoy.',
    verMas: 'Ver más',
    abrir: (que: string) => `Ver lo que se tiró: ${que}`,
    porEnviar: 'Por enviar',
    quitada: 'Quitado',
    veces: (n: number, nombre: string) => (n === 1 ? nombre : `${n} × ${nombre}`),
    desconto: 'Se descontó de tus insumos.',
    noDesconto: 'No se descontó nada de tus insumos.',
    quitar: 'Quitar de la lista',
    quitarTitulo: '¿Quitarlo de la lista?',
    quitarTexto: 'Lo que se descontó de tus insumos regresa. En la lista se queda como quitado.',
    quitarEsperaTexto: 'Todavía no se envía. Si lo quitas, es como si no lo hubieras anotado.',
    quitando: 'Quitando…',
    mejorNo: 'Mejor no',
    laQuito: (quien: string | null, cuando: string) => (quien === null ? `Se quitó · ${cuando}` : `Lo quitó ${quien} · ${cuando}`),
  },
  insumos: {
    titulo: 'Insumos',
    volver: 'Volver',
    leyendo: 'Leyendo tus insumos…',
    sinLeer: 'No pudimos leer tus insumos. Revisa tu conexión a internet.',
    noSeOfrece: 'Los insumos no están disponibles por ahora.',
    /** Its tile on *Hoy*. */
    faltan: (n: number) => (n === 1 ? 'Falta 1' : `Faltan ${n}`),
    yMas: (cuales: string, n: number) => `${cuales} y ${n} más`,
    cuantos: (n: number) => (n === 1 ? '1 insumo' : `${n} insumos`),
    diQueHay: 'Di de cuáles hay',
    nadaFalta: 'No falta nada',
    enTuLista: (n: number) => (n === 1 ? '1 en tu lista' : `${n} en tu lista`),
    /** One of them. */
    estado: { hay: 'Hay', poco: 'Queda poco', no_hay: 'No hay' },
    comoEsta: (nombre: string) => `¿Cómo está ${nombre}?`,
    abrir: (nombre: string) => `Ver ${nombre}`,
    porContar: 'Falta contarlo',
    antesHabia: (cuanto: string) => `Antes había ${cuanto}`,
    cantidad: {
      kg: (n: string) => `${n} kg`,
      g: (n: string) => `${n} g`,
      l: (n: string, uno: boolean) => `${n} ${uno ? 'litro' : 'litros'}`,
      ml: (n: string) => `${n} ml`,
      pza: (n: string, uno: boolean) => `${n} ${uno ? 'pieza' : 'piezas'}`,
    },
    unidad: { kg: 'Kilos', g: 'Gramos', l: 'Litros', ml: 'Mililitros', pza: 'Piezas' },
    /** The list. */
    vacia: '¿Qué usas en tu cocina? Haz la lista una vez, y después solo tocas lo que se va acabando.',
    vaciaAyudante: 'Todavía no hay una lista. La hace quien lleva la cocina.',
    ver: 'Qué ver',
    todo: (n: number) => `Todo (${n})`,
    soloFalta: (n: number) => `Lo que falta (${n})`,
    agregar: 'Agregar insumos',
    mandar: (n: number) => (n === 1 ? 'Mandar lo que falta (1)' : `Mandar lo que falta (${n})`),
    eligeUno: 'Toca un insumo para contarlo o ver lo que se anotó.',
    /** Added. */
    escribe: 'Escribe uno por línea',
    escribeEjemplo: 'Tortillas\nAceite\nJitomate',
    comunes: 'O toca los que uses',
    sugeridos: ['Tortillas', 'Aceite', 'Jitomate', 'Cebolla', 'Chile', 'Huevo', 'Pollo', 'Carne', 'Arroz', 'Frijol', 'Queso', 'Crema', 'Sal', 'Azúcar', 'Café', 'Gas', 'Servilletas', 'Desechables', 'Jabón', 'Bolsas'],
    guardar: (n: number) => (n === 0 ? 'Agregar' : n === 1 ? 'Agregar 1' : `Agregar ${n}`),
    guardando: 'Guardando…',
    faltaEscribir: 'Escribe o toca al menos uno.',
    muyLargo: (nombre: string) => `«${nombre}» es muy largo. Escríbelo más corto.`,
    sonMuchos: (n: number) => `Caben ${n} insumos en tu lista.`,
    yaEstaban: 'Ya estaban en tu lista.',
    /** One of them, opened. */
    contar: 'Contar',
    entrada: 'Entró',
    salida: 'Salió',
    cambiar: 'Cambiar nombre o cantidad',
    seTiro: 'Se echó a perder',
    verAnotado: 'Ver lo que se anotó',
    minimo: (cuanto: string) => `Queda poco desde ${cuanto}`,
    bajoCero: (cuanto: string) => `Se vendió o salió ${cuanto} más de lo que había anotado. Cuéntalo para saber cuánto queda.`,
    sinDecir: 'Nadie ha dicho si hay.',
    /** Counted, or what came in or went out. */
    contarTitulo: (nombre: string) => `Contar ${nombre}`,
    entradaTitulo: (nombre: string) => `Entró ${nombre}`,
    salidaTitulo: (nombre: string) => `Salió ${nombre}`,
    cuantoHay: '¿Cuánto hay?',
    cuantoEntro: '¿Cuánto entró?',
    cuantoSalio: '¿Cuánto salió?',
    enQue: '¿En qué lo cuentas?',
    porque: '¿Por qué? (si quieres)',
    motivos: { entrada: ['Compra', 'Lo trajeron'], salida: ['Se usó', 'Se regaló'] },
    guardarConteo: (cuanto: string) => `Guardar ${cuanto}`,
    faltaCuanto: 'Escribe cuánto, como 2 o 2.5.',
    faltaCuantoMas: 'Escribe cuánto, mayor que cero.',
    /** Changed. */
    cambiarTitulo: 'Cambiar insumo',
    nombre: 'Nombre',
    faltaNombre: 'Escribe su nombre.',
    llevarCantidad: 'Llevar la cantidad',
    llevarCantidadAyuda: 'Cuentas cuánto hay, y anotas lo que entra y lo que sale.',
    desdeCuanto: '¿Con cuánto ya queda poco? (si quieres)',
    guardarCambio: 'Guardar',
    yaHayUno: 'Ya tienes uno con ese nombre.',
    otraMedida: 'Vas a contarlo otra vez: antes se medía de otra manera.',
    quitar: 'Quitar de la lista',
    quitado: (nombre: string) => `Quitaste ${nombre} de la lista`,
    regresado: (nombre: string) => `${nombre} volvió a la lista`,
    /** What was said of it. */
    anotado: 'Lo que se anotó',
    anotadoLeyendo: 'Leyendo…',
    anotadoSinLeer: 'No pudimos leer lo que se anotó. Revisa tu conexión a internet.',
    anotadoVacio: 'Todavía no se ha anotado nada.',
    seConto: (cuanto: string) => `Se contaron ${cuanto}`,
    entro: (cuanto: string) => `Entró: ${cuanto}`,
    salio: (cuanto: string) => `Salió: ${cuanto}`,
    debia: (cuanto: string) => `Debía haber ${cuanto}`,
    faltabaAnotar: 'Había salido más de lo anotado',
    /** What the orders took of it, by what each dish takes. */
    desdeElConteo: 'Desde que se contó',
    enVentas: (cuanto: string) => `En ventas: ${cuanto}`,
    enCancelados: (cuanto: string) => `En pedidos cancelados ya hechos: ${cuanto}`,
    apartadosNo: 'Lo que vendes por apartado baja si al publicar dijiste qué platillo de tu menú es. Lo demás, anótalo en «Salió».',
    /** What is made with it. */
    loLlevan: (cuales: string) => `Lo llevan: ${cuales}`,
    siguen: (cuales: string) => `Siguen a la venta: ${cuales}`,
    yaNoSalen: (nombre: string) => `Sin ${nombre}, ¿qué ya no sale hoy?`,
    yaNoSalenAyuda: 'Apaga lo que ya no tengas. Mañana aparece otra vez.',
    vuelvenASalir: 'Apagaste estos por hoy',
    vuelvenASalirAyuda: 'Enciende los que ya puedas hacer.',
    hoyYaNoHay: 'Hoy ya no hay',
    verMas: 'Ver más',
    /** What is missing, sent. */
    faltaTitulo: 'Lo que falta',
    faltaAyuda: 'Quita lo que no quieras mandar.',
    yaNoHay: 'Ya no hay:',
    quedaPoco: 'Queda poco:',
    quedan: (cuanto: string) => `quedan ${cuanto}`,
    encabezado: (cocina: string, dia: string) => (cocina === '' ? `Falta comprar, ${dia}` : `Falta comprar para ${cocina}, ${dia}`),
    mandarLista: 'Mandar la lista',
    copiarLista: 'Copiar la lista',
    copiada: 'Lista copiada. Pégala donde la quieras mandar.',
    noSeCopio: 'No se pudo copiar. Selecciona el texto y cópialo.',
    faltaElegir: 'Deja al menos uno.',
    noSeGuardo: (nombre: string | null) => `Lo que anotaste${nombre === null ? '' : ` de ${nombre}`} no se guardó: cambió la manera de medirlo. Anótalo otra vez.`,
    dejar: 'Dejar de usar Insumos',
    dejando: 'Quitando…',
    dejados: 'Insumos ya no está en tu Hoy. No se borró nada',
    vueltos: 'Insumos volvió a tu Hoy',
    noVolvieron: (porque: string) => `No pudimos regresarlo. ${porque}`,
  },
  vender: {
    titulo: 'Vender',
    volver: 'Volver',
    leyendo: 'Leyendo tu menú…',
    sinLeer: 'No pudimos leer tu menú. Revisa tu conexión a internet.',
    buscar: 'Buscar un platillo',
    todo: 'Todo',
    partes: 'Partes del menú',
    ninguno: 'No hay ninguno con ese nombre.',
    verMas: 'Ver más platillos',
    vacio: 'Tu menú todavía no tiene platillos. Puedes vender escribiendo qué es y cuánto cuesta.',
    escribirMenu: 'Escribir mi menú',
    noHay: { hoy: 'Hoy ya no hay', hora: 'Ahora no se vende' },
    van: (n: number) => (n === 1 ? 'Va 1' : `Van ${n}`),
    desde: (precio: string) => `Desde ${precio}`,
    suelto: 'Algo que no está en el menú',
    sueltoQue: 'Qué es',
    sueltoCuanto: 'Cuánto cuesta',
    sueltoFalta: 'Escribe qué es y cuánto cuesta.',
    sueltoHasta: (monto: string) => `El precio puede ser de hasta ${monto}.`,
    tamano: 'Tamaño',
    elige: (n: number) => (n === 1 ? 'Elige 1' : `Elige ${n}`),
    hasta: (n: number) => `Hasta ${n}`,
    opcional: 'Si quiere',
    faltaElegir: (grupo: string) => `Falta elegir: ${grupo}`,
    nota: 'Nota para la cocina',
    notaEjemplo: 'Sin cebolla',
    uno: 'Uno menos',
    otro: 'Uno más',
    cuantos: 'Cuántos',
    agregar: (monto: string) => `Agregar · ${monto}`,
    guardar: (monto: string) => `Guardar · ${monto}`,
    cuenta: 'La cuenta',
    verCuenta: (n: number) => `Ver la cuenta (${n})`,
    verCuentaTotal: (n: number, monto: string) => `Ver la cuenta (${n}) · ${monto}`,
    cambiarAyuda: (nombre: string) => `Cambiar ${nombre}`,
    total: 'Total',
    eligeUno: 'Toca un platillo para empezar la cuenta.',
    como: '¿Cómo va?',
    tipo: { llevar: 'Para llevar', aqui: 'Comer aquí', telefono: 'Teléfono o WhatsApp', domicilio: 'A domicilio', app: 'App de reparto' },
    cualApp: '¿De cuál app?',
    appCobra: 'La app ya lo cobró. No se suma a tu efectivo.',
    faltaApp: 'Elige de cuál app viene.',
    nombreDeApp: 'Número o nombre (si quieres)',
    nombre: 'A nombre de (si quieres)',
    nombreEjemplo: 'Ana',
    paraCuando: '¿Para cuándo?',
    loAntesPosible: 'Lo antes posible',
    manana: (hora: string) => `Mañana a las ${hora}`,
    otroDia: (dia: string, hora: string) => `${dia} a las ${hora}`,
    dia: 'Día',
    estaraListo: 'Se entrega',
    hora: 'Hora',
    minutos: 'Minutos',
    cobrar: (monto: string) => `Cobrar ${monto}`,
    cobrarAhora: 'Cobrar ahora',
    dejarPorCobrar: 'Dejar por cobrar',
    anotar: 'Anotar el pedido',
    anotarTotal: (monto: string) => `Anotar el pedido · ${monto}`,
    anotadoEn: (mesa: string) => `${mesa}: pedido anotado`,
    /** Over the dishes, once a sale is done and until the next one starts. */
    quedoCobrado: (monto: string) => `Cobrado ${monto}`,
    /** Under it, while the database does not have it yet. */
    sigueAqui: `Todavía está en ${AQUI}. Se envía solo.`,
    quedoPorCobrar: (monto: string) => `Anotado. Falta cobrar ${monto}`,
    verPedido: 'Ver el pedido',
    yaLoEntregue: 'Ya lo entregué',
    /** Charged there and then: it was handed over by itself, and this takes that back. */
    quedoEntregado: 'Entregado',
    aunNoLoEntrego: 'Todavía no lo entrego',
    vaciar: 'Vaciar la cuenta',
    /** Card 136: more dishes for an order already taken. */
    masPara: (folio: string) => `Agregar al ${unPedido(folio).toLocaleLowerCase('es')}`,
    /** ⚠️ With no amount when its order has a 2×1: what these add to it is not what they cost. */
    agregarAlPedido: (monto: string | null) => (monto === null ? 'Agregar al pedido' : `Agregar al pedido · ${monto}`),
    loNuevo: 'Lo que se agrega',
    verNuevo: (n: number) => `Ver lo que se agrega (${n})`,
    quedoAnotado: 'Anotado',
    vaciada: 'Vaciaste la cuenta',
    regreso: 'La cuenta quedó como estaba',
  },
  cobrar: {
    titulo: 'Cobrar',
    /** Two open, and this phone has not said into which it charges. */
    faltaCualCaja: 'Elige en cuál caja entra el efectivo.',
    metodo: { efectivo: 'Efectivo', tarjeta: 'Tarjeta', transferencia: 'Transferencia', plataforma: 'App de reparto' },
    otroMetodo: 'Otra forma',
    como: '¿Cómo paga?',
    aCobrar: 'A cobrar',
    conCuanto: '¿Con cuánto paga?',
    exacto: 'Exacto',
    otraCantidad: 'Otra cantidad',
    cambio: 'Cambio',
    /** The cash does not cover it: by how much. */
    falta: 'Falta',
    faltan: (monto: string) => `No alcanza: falta ${monto}.`,
    todaviaNo: '—',
    /** ⚠️ She checks it herself: Wera sees no payment. */
    revisa: { tarjeta: 'Cóbralo en tu terminal y luego márcalo aquí.', transferencia: 'Revisa en tu banco que haya llegado y luego márcalo aquí.', plataforma: 'Lo cobra la app. No se suma a tu efectivo.' },
    ponerPropina: 'Agregar propina',
    propina: 'Propina',
    sinPropina: 'Sin propina',
    porciento: (n: number, monto: string) => `${n}% · ${monto}`,
    otraPropina: 'Otra',
    cuantaPropina: 'Cuánta propina',
    conPropina: (monto: string) => `propina ${monto}`,
    varias: 'Pagar en partes',
    unaSola: 'Pagar todo junto',
    cuantoDeEsto: '¿Cuánto paga así?',
    /** Card 198: a table that pays each their own. */
    comoSeDivide: '¿Cómo se divide?',
    division: { iguales: 'Partes iguales', platillo: 'Por platillo', cantidad: 'Monto' },
    entreCuantos: '¿Cuántos faltan de pagar?',
    personas: 'Personas',
    ultimaParte: 'Es la última parte: paga lo que falta.',
    queComio: '¿Qué paga esta persona?',
    tocaPlatillos: 'Toca los platillos que paga esta persona.',
    conSuDescuento: 'Cada precio ya trae su parte del descuento.',
    deCuantos: (n: number, cada: string) => `Quedan ${n} · ${cada} cada uno`,
    yaPagados: (cuales: string) => `Ya pagados: ${cuales}`,
    faltanDe: (falta: string, total: string) => `Faltan ${falta} de ${total}`,
    despuesQuedan: (monto: string) => `Después de este cobro quedan ${monto}`,
    parteMal: (monto: string) => `Escribe una cantidad de hasta ${monto}.`,
    monto: 'Escribe una cantidad, como 50 o 50.50.',
    hasta: (monto: string) => `Escribe una cantidad de hasta ${monto}.`,
    /** Its button is under it (`varias`). */
    enPartes: (monto: string) => `Se cobra hasta ${monto} cada vez. Toca «Pagar en partes».`,
    cobrar: (monto: string) => `Cobrar ${monto}`,
    devuelto: (que: string) => `Devuelto: ${que}`,
  },
  platillos: {
    titulo: 'Menú',
    volver: 'Volver',
    /** Its row in *Tu página* while she has none. */
    sinPlatillos: 'Tus platillos, con sus precios',
    cuantos: (n: number) => (n === 1 ? '1 platillo' : `${n} platillos`),
    /** Its tile on *Hoy*. */
    enHoy: 'Cambia un precio o agrega otro',
    /** The same, to who only says what there is no more of. */
    enHoyDeAyudante: 'Marca lo que ya no hay',
    vacio: 'Escribe lo que vendes. Con el nombre y el precio basta.',
    agregar: 'Agregar platillo',
    sinLeer: 'No pudimos leer tu menú. Revisa tu conexión a internet.',
    apagado: 'El menú no está disponible por ahora.',
    soloMirar: 'Quien lleva la cocina cambia los nombres y los precios.',
    /** The dishes with no part, once others have one. */
    sinParte: 'Lo demás',
    noSeVende: 'No se vende',
    /** Card 131: over the list, what its switches are. */
    comoHay: 'Apaga lo que ya no hay. Mañana aparece otra vez.',
    hayHoy: (nombre: string) => `Hoy hay ${nombre}`,
    /** Why it is out: she marked it, no size is left, or the list with nothing left to choose. */
    yaNoHay: (porque: string) => (porque === 'marcado' ? 'Hoy ya no hay' : porque === 'tamanos' ? 'Hoy ya no hay de ningún tamaño' : `Hoy ya no hay: se acabó todo en ${porque}`),
    hoyNoHay: (n: number) => (n === 1 ? 'Hoy ya no hay 1' : `Hoy ya no hay ${n}`),
    editarAyuda: (nombre: string) => `Cambiar ${nombre}`,
    /** Card 128: its row, while she has dishes or none. */
    traer: 'Traer mi menú escrito',
    traerDetalle: 'Pega el texto que mandas por WhatsApp y revisa los precios',
    /** ⚠️ Only while neighbours are shown it: once a dish is sold, they see her dishes. */
    menuEscrito: 'El texto de tu página',
    menuEscritoDetalle: 'Tus vecinos leen esto hasta que agregues platillos',
    losVen: 'Tus vecinos ven este menú en tu página.',
    nuevo: 'Platillo nuevo',
    editar: 'Cambiar platillo',
    eligeUno: 'Toca un platillo para cambiarlo, o agrega otro.',
    sinSenal: 'Sin internet no se puede guardar. Puedes escribirlo y guardarlo cuando vuelva.',
    nombre: 'Nombre',
    nombreEjemplo: 'Chilaquiles verdes',
    precio: 'Precio',
    precioEjemplo: '75',
    mas: 'Más',
    masDetalle: 'Foto, descripción, tamaños, opciones y en qué parte del menú va',
    descripcion: 'Descripción',
    descripcionEjemplo: 'Con pollo, crema y queso',
    foto: 'Foto',
    parte: '¿En qué parte del menú va?',
    parteEjemplo: 'Desayunos',
    otraParte: 'Otra',
    ninguna: 'Ninguna',
    parteNueva: 'Nombre de la parte',
    tamanos: 'Tamaños',
    tamanosDetalle: 'Si cuesta distinto chico y grande',
    ponerTamanos: 'Ponerle tamaños',
    otroTamano: 'Agregar otro tamaño',
    tamano: (n: number) => `Tamaño ${n}`,
    /** Written in the first two boxes, not an example under them: most dishes have these. */
    tamanoSugerido: ['Chico', 'Grande'],
    tamanoEjemplo: 'Ej. Familiar',
    precioTamano: (n: number) => `Precio del tamaño ${n}`,
    quitarTamano: (n: number) => `Quitar el tamaño ${n}`,
    seVende: 'Se vende',
    seVendeDetalle: 'Apagado, se queda guardado y nadie más lo ve',
    guardar: 'Guardar',
    guardarYOtro: 'Guardar y agregar otro',
    guardando: 'Guardando…',
    guardaste: (nombre: string) => `Guardaste ${nombre}`,
    quitar: 'Quitar del menú',
    quitarTitulo: (nombre: string) => `¿Quitar ${nombre}?`,
    quitarTexto: 'Se borra de tu menú, con su foto y sus precios. Si solo dejas de venderlo unos días, mejor apaga Se vende.',
    quitarlo: 'Sí, quitarlo',
    quitando: 'Quitando…',
    dejarlo: 'No, dejarlo',
    quitaste: (nombre: string) => `Quitaste ${nombre}`,
    salirTitulo: '¿Salir sin guardar?',
    salirTexto: 'Se pierde lo que escribiste en este platillo.',
    salir: 'Sí, salir',
    seguir: 'Seguir escribiendo',
    loCambiaron: (nombre: string, precio: string) =>
      `Alguien cambió este platillo en otro teléfono: ahora es ${nombre}, ${precio}. Guarda otra vez si quieres dejar lo tuyo.`,
    loQuitaron: 'Alguien quitó este platillo en otro teléfono. Guarda otra vez si quieres volver a ponerlo.',
    yaNoEsta: 'Este platillo ya no está en tu menú.',
    soloLaDuena: 'Solo quien lleva la cocina puede cambiar el menú.',
    falta: {
      nombre: 'Escribe el nombre.',
      precio: 'Escribe el precio.',
      precioRaro: 'Revisa el precio: solo números, como 75 o 75.50.',
      tamano: 'Escribe el nombre de cada tamaño.',
      precioDe: (tamano: string) => `Escribe el precio de ${tamano}.`,
      precioRaroDe: (tamano: string) => `Revisa el precio de ${tamano}: solo números, como 75 o 75.50.`,
      largo: (max: number) => `Es muy largo: hasta ${max} letras.`,
      muchasListas: (max: number) => `Un platillo lleva hasta ${max} listas de opciones.`,
    },
  },

  /** Her menu in a table, and one change to many dishes: a wide window alone. */
  tablaMenu: {
    vistas: { lista: 'Lista', tabla: 'Tabla' },
    buscar: 'Buscar platillo',
    todo: 'Todo',
    partes: 'Parte del menú',
    platillo: 'Platillo',
    parte: 'Parte',
    precio: 'Precio',
    sinParte: 'Sin parte',
    nada: 'Ningún platillo con ese nombre.',
    elegir: (nombre: string) => `Elegir ${nombre}`,
    elegirTodos: 'Elegir todos los que ves',
    elegirNinguno: 'No elegir ninguno',
    precioDe: (nombre: string) => `Precio de ${nombre}`,
    seVendeAyuda: (nombre: string) => `Se vende ${nombre}`,
    era: (precio: string) => `era ${precio}`,
    otroPrecio: (precio: string) => `Alguien lo cambió hace un momento: ahora está en ${precio}. Si guardas, queda el tuyo.`,
    loCambiaron: 'Alguien lo cambió hace un momento. Si guardas, queda lo tuyo.',
    yaNoEsta: 'Alguien lo quitó del menú.',
    como: 'Escribe los precios como en una hoja de cálculo. Nada cambia hasta que guardes.',
    malos: (n: number) => (n === 1 ? 'Revisa 1 precio: solo números, como 75 o 75.50.' : `Revisa ${n} precios: solo números, como 75 o 75.50.`),
    cambiaste: (n: number) => (n === 1 ? '1 platillo por guardar' : `${n} platillos por guardar`),
    descartar: 'No guardar',
    guardaste: (n: number, hora: string) => (n === 1 ? `Cambiaste 1 platillo a las ${hora}` : `Cambiaste ${n} platillos a las ${hora}`),
    chocaron: (n: number) => (n === 1 ? 'No se guardó nada: alguien cambió 1 platillo. Míralo antes de guardar.' : `No se guardó nada: alguien cambió ${n} platillos. Míralos antes de guardar.`),
    deshecho: 'Listo: quedó como estaba.',
    quedaron: (nombres: string) => `Listo. Se quedó lo que alguien cambió después: ${nombres}.`,
    noSeDeshizo: (porque: string) => `No se pudo deshacer. ${porque}`,
    grupo: {
      aCuantos: (n: number, elegidos: boolean) =>
        elegidos ? (n === 1 ? 'Cambiar el platillo elegido' : `Cambiar los ${n} elegidos`) : n === 1 ? 'Cambiar el platillo que ves' : `Cambiar los ${n} que ves`,
      que: 'Qué cambiar',
      ques: { precio: 'Precio', parte: 'Parte del menú', vender: 'Si se vende' },
      sentidos: 'Subir o bajar',
      sentido: { subir: 'Subir', bajar: 'Bajar' },
      cuanto: 'Cuánto',
      medidas: 'Porcentaje o pesos',
      medida: { porciento: '%', pesos: '$' },
      ver: 'Ver los precios',
      dejar: 'Dejar de vender',
      volver: 'Volver a vender',
    },
  },

  /**
   * Her menu in an Excel file. ⚠️ `hoja`, `columnas`, `si` and `no` are the file's FORMAT (`@/lib/menuEnExcel`): people keep these files.
   * Renaming one raises `FORMATO`, and the old name is still read.
   */
  menuEnExcel: {
    hoja: 'Menú',
    hojaDeAntes: 'Así estaba',
    noTocar: 'Esta hoja la usa Wera para saber qué cambiaste. Déjala como está.',
    columnas: { platillo: 'Platillo', tamano: 'Tamaño', precio: 'Precio', parte: 'Parte', descripcion: 'Descripción', seVende: 'Se vende', clave: 'Clave (no la cambies)' },
    si: 'sí',
    no: 'no',
    bajar: 'Bajar en Excel',
    traer: 'Traer mi Excel',
    archivo: (cocina: string, dia: string) => `Menú ${cocina} ${dia}`,
    bajado: 'Listo: está en tus descargas. Cambia lo que quieras, guárdalo y tráelo aquí.',
    noBajo: 'No se pudo bajar el archivo. Intenta de nuevo.',
    porqueNo: {
      ilegible: 'No pudimos abrir ese archivo. Guárdalo como Excel (.xlsx) y tráelo otra vez.',
      noEsMenu: 'Ese archivo no tiene las columnas Platillo y Precio. Baja tu menú en Excel y cambia ese.',
      otraCocina: 'Ese archivo es del menú de otra cocina. No cambiamos nada.',
      masNuevo: 'Ese archivo se hizo con una versión más nueva de Wera. Actualiza esta página y tráelo otra vez.',
    },
    titulo: 'Revisa antes de guardar',
    nada: 'Ese archivo dice lo mismo que tu menú. No hay nada que guardar.',
    resumen: (cambian: number, nuevos: number) =>
      [cambian === 0 ? null : cambian === 1 ? 'Cambia 1 platillo' : `Cambian ${cambian} platillos`, nuevos === 0 ? null : nuevos === 1 ? '1 platillo nuevo' : `${nuevos} platillos nuevos`]
        .filter((x) => x !== null)
        .join(' y '),
    nadaTodavia: 'Todavía no hay nada que guardar',
    porResponder: (n: number) => (n === 1 ? '1 pregunta sin responder no se guarda.' : `${n} preguntas sin responder no se guardan.`),
    ausentes: (n: number) => (n === 1 ? '1 platillo de tu menú no viene en el archivo: se queda como está.' : `${n} platillos de tu menú no vienen en el archivo: se quedan como están.`),
    nuevo: 'Nuevo',
    sinNombre: 'Sin nombre',
    grande: 'Cambio grande',
    deA: (que: string, antes: string, ahora: string, grande: boolean) => `${que}: era ${antes === '' ? 'nada' : antes}, queda ${ahora === '' ? 'nada' : ahora}${grande ? '. Cambio grande' : ''}`,
    antesGuarda: 'Guarda primero lo que cambiaste en la tabla, o toca No guardar.',
    vacio: 'nada',
    campos: { precio: 'Precio', parte: 'Parte', activo: 'Se vende', nombre: 'Nombre', descripcion: 'Descripción', tamano: 'Tamaño' },
    duda: (escrito: string) => `Dice ${escrito}. ¿Cuánto es?`,
    ambos: (campo: string, tamano: string | null) => `${campo}${tamano === null ? '' : ` de ${tamano}`}: cambió en Wera después de que bajaste el archivo. ¿Cuál dejas?`,
    delArchivo: (que: string) => `El del archivo: ${que === '' ? 'nada' : que}`,
    elDeAhora: (que: string) => `El de Wera: ${que === '' ? 'nada' : que}`,
    renglon: (n: number) => `Renglón ${n}`,
    cambio: 'Alguien cambió tu menú hace un momento. No se guardó nada: revisa otra vez.',
    noCabe: 'No caben tantos en un menú: hasta 400 platillos.',
    cancelar: 'Cancelar',
    cerrar: 'Cerrar',
    guardar: 'Guardar',
    /** Why something of a row is not saved; the rest is. */
    falta: {
      nombre: 'Falta el nombre.',
      precio: (tamano: string) => (tamano === '' ? 'Falta el precio.' : `Falta el precio de ${tamano}.`),
      precioRaro: (escrito: string) => `«${escrito}» no es un precio. Escribe solo números, como 75 o 75.50.`,
      tamano: (max: number) => `Cada tamaño necesita su nombre, de hasta ${max} letras.`,
      tamanoNuevo: 'Ya tienes un platillo con ese nombre. Para ponerle otro tamaño, ábrelo en tu menú.',
      largo: (columna: string, max: number) => `${columna}: es muy largo, hasta ${max} letras.`,
      seVende: (escrito: string) => `Se vende dice «${escrito}». Escribe sí o no.`,
      dosCosas: (columna: string) => `${columna} dice cosas distintas en sus renglones.`,
      repetido: 'Está dos veces en el archivo.',
      yaNoEsta: 'Ya no está en tu menú. Si lo quieres otra vez, borra su clave y tráelo como nuevo.',
    },
  },

  /** Card 133: which guisado, on her offer and on what was reserved. */
  /** Which dish of her menu an offer is (card 208). */
  delMenu: {
    pregunta: '¿Es uno de tu menú? Así bajan sus insumos',
    bajan: (platillo: string) => `Cuando lo aparten, bajan los insumos de ${platillo}.`,
    cambiar: 'Cambiar',
    cual: '¿Cuál de tu menú es?',
    busca: 'Busca en tu menú',
    ninguno: 'No es de mi menú',
    noEsta: 'No hay ninguno con ese nombre en tu menú.',
    tamano: '¿De qué tamaño?',
  },
  guisados: {
    /** *Eliges: Mole, Tinga o Rajas* — on *Así la ven*, as the neighbour's page says it. */
    eligen: (nombres: readonly string[]) => {
      const ultimo = nombres.at(-1) ?? '';
      const antes = nombres.slice(0, -1).join(', ');
      return `Eliges: ${antes === '' ? ultimo : `${antes} ${/^h?o|^h?ó/i.test(ultimo) ? 'u' : 'o'} ${ultimo}`}`;
    },
    /** Beside a count over the plates she offers. */
    sonMas: (n: number) => (n === 1 ? 'Son más que el único plato que ofreces.' : `Son más que los ${n} platos que ofreces.`),
    pregunta: '¿Eligen algo al apartar? (opcional)',
    no: 'No',
    losQueHaya: 'Los que haya',
    cuantosDe: (nombre: string) => `Cuántos hay de ${nombre}`,
    aviso: { extra: 'En tu menú cuesta más. Aquí va al mismo precio.', noHay: 'Hoy ya no hay' },
    nota: 'Cada quien elige uno. Si pones cuántos hay, se acaba por separado.',
    falta: {
      alguno: 'marca al menos uno para elegir.',
      cuantos: (nombre: string) => `escribe cuántos hay de ${nombre}, del 1 al 999, o déjalo vacío.`,
    },
    /** `TD024`: Wera switched it off while she wrote. */
    noSeOfrece: 'Por ahora no se puede elegir al apartar. Pon «No» en tus platillos y publica.',
    /** *1 × Comida corrida · Mole*, on her orders. */
    conElegido: (platillo: string, elegido: string) => `${platillo} · ${elegido}`,
    /** She reserved from a Wera that does not ask yet. */
    alRecoger: 'Elige al recoger',
  },

  /** Card 130: what is chosen with a dish (its guisado, its extras), written once and used in many. */
  opciones: {
    titulo: 'Opciones y extras',
    detalle: 'El guisado o la salsa que eligen, o lo que se agrega con costo. Lo escribes una vez y lo usas en varios platillos.',
    extras: 'Extras',
    crear: { elegir: 'Crear opciones', extras: 'Crear extras' },
    nueva: { elegir: 'Opciones nuevas', extras: 'Extras nuevos' },
    cambiar: 'Cambiar opciones',
    cambiarla: 'Cambiar',
    cambiarAyuda: (nombre: string) => `Cambiar ${nombre}`,
    enCuantos: (n: number) => (n === 1 ? 'Está en 1 platillo.' : `Está en ${n} platillos. Lo que cambies aquí cambia en todos.`),
    nombre: '¿Qué eligen?',
    nombreEjemplo: 'Guisado',
    opcion: (n: number) => `Opción ${n}`,
    opcionEjemplo: (elegir: boolean, i: number) => (elegir ? ['Ej. Mole', 'Ej. Tinga', 'Ej. Rajas'] : ['Ej. Huevo estrellado', 'Ej. Aguacate', 'Ej. Arroz'])[i] ?? '',
    extra: 'Cuesta más',
    extraDe: (n: number) => `Cuánto más cuesta la opción ${n}`,
    sinExtra: 'No',
    /** The number keyboard's own key, when it moves on to another option. */
    siguiente: 'Siguiente',
    quitarOpcion: (n: number) => `Quitar la opción ${n}`,
    otra: 'Agregar otra',
    cuantas: '¿Cuántas pueden elegir?',
    lasQueQuiera: 'Las que quieran',
    obligatoria: 'Tienen que elegir',
    obligatoriaSi: 'Sin elegir no se puede pedir',
    obligatoriaNo: 'Se puede pedir sin elegir',
    menos: 'Pueden elegir menos',
    menosSi: (n: number) => `Hasta ${n}, con una basta`,
    menosNo: (n: number) => `Exactamente ${n}`,
    guardar: 'Guardar opciones',
    cerrar: 'Cerrar',
    cerrarTexto: 'Se pierde lo que escribiste en estas opciones.',
    guardaste: (nombre: string) => `Guardaste ${nombre}`,
    quitar: 'Quitar estas opciones',
    quitarlas: 'Sí, quitarlas',
    dejarlas: 'No, dejarlas',
    quitarTitulo: (nombre: string) => `¿Quitar ${nombre}?`,
    quitarTexto: (n: number) =>
      n === 0 ? 'Ningún platillo las usa.' : n === 1 ? 'Deja de pedirse en 1 platillo. El platillo se queda.' : `Deja de pedirse en ${n} platillos. Los platillos se quedan.`,
    enUso: (n: number) => (n === 0 ? 'En ningún platillo' : n === 1 ? 'En 1 platillo' : `En ${n} platillos`),
    regla: {
      elige: (n: number) => (n === 1 ? 'Eligen una' : `Eligen ${n}`),
      entre: (min: number, max: number) => `Eligen de ${min} a ${max}`,
      alMenos: (n: number) => (n === 1 ? 'Eligen una o más' : `Eligen ${n} o más`),
      siQuiereUna: 'Una, si quieren',
      siQuiereHasta: (max: number) => `Hasta ${max}, si quieren`,
      lasQueQuiera: 'Las que quieran',
    },
    laCambiaron: (nombre: string, opciones: string) =>
      `Alguien cambió estas opciones en otro teléfono: ahora son ${nombre}: ${opciones}. Guarda otra vez si quieres dejar lo tuyo.`,
    laQuitaron: 'Alguien quitó estas opciones en otro teléfono. Guarda otra vez si quieres volver a ponerlas.',
    falta: {
      nombre: 'Escribe qué eligen, como Guisado o Salsa.',
      opciones: 'Escribe al menos una opción.',
      opcion: 'Escribe el nombre de cada opción.',
      extra: (nombre: string) => `Revisa cuánto más cuesta ${nombre}: solo números, como 15.`,
      pocas: (n: number) => `Pides elegir ${n}: escribe al menos ${n} opciones.`,
    },
  },
} as const;

/**
 * ⚠️ `10.5-v-c-ii`: ITACATE'S WORDS FOR ITS TWO PAGES, COPIED — what *Así la ven* and *Ver
 * como la ven* draw inside Wera Cocina (`@/vecinos/`), so a fonda reads what a neighbour
 * reads. `pagina` and `platillo` are Itacate's whole sections, `cerca` the words of a card
 * those pages use; `test/vecinos.test.ts` holds every one to `itacate/src/strings.ts`, word
 * for word. The copies import it as `ES`, Itacate's name. Wera Cocina's own words are `ES`.
 */
export const VECINOS = {
  cerca: {
    sorpresa: 'Sorpresa',
    /** `10.5-v-d`: the list's card, for a screen reader — *Comida corrida, de Fonda Doña Mari*. */
    abrirPlatillo: (platillo: string, cocina: string) => `${platillo}, de ${cocina}`,
    /** How many are left, before reservations exist (`10.5b`): what she published. */
    quedan: (n: number) => `Quedan ${n}`,
    ultimo: 'Último',
    /** The saving, on her colour — the drawing's *−50%*, with a true minus sign. */
    ahorro: (pct: number) => `−${pct}%`,
    /** `10.5b-iii-b`: her stars on a card and a dish's kitchen row, from five ratings. */
    estrellas: (promedio: string) => `★ ${promedio}`,
    conEstrellas: (distancia: string, estrellas: string) => `${distancia} · ${estrellas}`,
    /** A quiet kitchen's card: the pattern once 3 or more publications in 4 weeks show one. */
    suele: (dias: string, hora: string) => `Suele tener ofertas ${dias}, ${hora}`,
    hacia: (hora: number) => (hora === 1 ? 'hacia la 1:00' : `hacia las ${hora}:00`),
    todosLosDias: 'todos los días',
    casiTodosLosDias: 'casi todos los días',
    entreSemana: 'entre semana',
    finesDeSemana: 'los fines de semana',
    /** Monday first — the door's `weekdays`, ISO's order. Plural, as in *los lunes y jueves*. */
    losDias: ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábados', 'domingos'],
    los: (dias: readonly string[]) =>
      dias.length === 1 ? `los ${dias[0]}` : `los ${dias.slice(0, -1).join(', ')} y ${dias[dias.length - 1]}`,
    /** Otherwise, when she last did. Monday first; singular, as in *Publicó el martes*. */
    elDia: ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'],
    meses: [
      'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
      'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
    ],
    publicoHoy: 'Publicó hoy',
    publicoAyer: 'Publicó ayer',
    publicoEl: (dia: string) => `Publicó el ${dia}`,
    publicoFecha: (dia: number, mes: string) => `Publicó el ${dia} de ${mes}`,
    /** `10.9g-iii`: a promotion's mark on a card, for a screen reader — *Promoción: Los jueves*. */
    promocionAyuda: (marca: string) => `Promoción: ${marca}`,
    /** `10.5-iv-b-iii`: Google's credit under a distance — never drawn here, where the pages are handed none. */
    creditoGoogle: 'Google Maps',
  },

  pagina: {
    volver: 'Volver',
    hoy: 'Hoy',
    /** Nothing on offer, and she has not published for today. */
    hoyNoHaPublicado: 'Hoy no ha publicado',
    /** Nothing on offer, though she did publish for today: it ended, or she took it down. */
    nadaPorHoy: 'Por hoy ya se terminó',
    loQueSuele: 'Lo que suele ofrecer',
    /** How often, over the door's four weeks — two or more, by the door's rule. */
    veces: (n: number) => (n === 1 ? '1 vez en las últimas 4 semanas' : `${n} veces en las últimas 4 semanas`),
    /** And the price she usually gives it, when the door has one. */
    vecesYPrecio: (veces: string, precio: string) => `${veces} · normalmente a ${precio}`,
    /** ⚠️ Wera Cocina's words for her link, in her preview (`cocina/src/strings.ts`, `ES.pagina.verEnMaps`). */
    verEnMaps: 'Ver en Google Maps ›',
    /** Card 249: under a dish handed over at another of her places. */
    seRecogeEn: (donde: string) => `Se recoge en ${donde}`,
    comoLlegar: 'Cómo llegar ›',
    /** What a screen reader says for the two links, which open Google Maps. */
    comoLlegarAyuda: 'Cómo llegar, en Google Maps',
    verEnMapsAyuda: 'Ver en Google Maps',
    /**
     * His yes of 2026-12-02 (point 4 of the launch-words page; Apple 1.2 and Google's user-content policy ask for
     * a way to report what users post): at the foot of a kitchen's page, a chat with Wera on WhatsApp, the
     * kitchen's name already typed. Drawn only where the screen hands the page a link (never in Wera Cocina's
     * preview, and not on a build without the support number).
     */
    reportar: 'Reportar esta cocina',
    reportarAyuda: 'Reportar esta cocina, por WhatsApp',
    reportarMensaje: (cocina: string) => `Hola, quiero reportar la cocina «${cocina}» en Wera.`,
    /** The door no longer sends her: she has not published in 14 days, or the kitchen was deleted. */
    yaNoEsta: 'Esta cocina ya no está en Wera.',
    cargando: 'Buscando la cocina…',
    /** `10.5b-iii-b`: her stars, from five ratings — else *Todavía sin calificaciones*. */
    calificaciones: (n: number) => (n === 1 ? '(1 calificación)' : `(${n} calificaciones)`),
    sinCalificaciones: 'Todavía sin calificaciones',
    estrellasAyuda: (promedio: string, n: number) => `${promedio} de 5 estrellas, ${n} calificaciones`,
    etiqueta: {
      lista_a_tiempo: 'Lista a tiempo',
      buena_porcion: 'Buena porción',
      muy_rica: 'Muy rica',
      me_atendieron_bien: 'Me atendieron bien',
    },
    /** `10.5b-iii-b`: how she takes payment, as chips — each chip `platillo.pago`'s. */
    comoPagas: 'Cómo pagas aquí',
    /** `10.9g-iii`: her promotion's band — the newest, *y 2 más*, *Condiciones* opening hers under it. */
    promocion: 'Promoción',
    yMas: (n: number) => `y ${n} más`,
    yMasAyuda: (n: number) => (n === 1 ? 'Ver la otra promoción' : `Ver las otras ${n} promociones`),
    condiciones: 'Condiciones',
    ocultarCondiciones: 'Ocultar condiciones',
    /** Card 75: her menu, the text she wrote (`@/vecinos/ui/SeccionMenu`) — to read, with the day she last saved it. */
    menu: 'Menú',
    menuParaLeer: 'Es para que lo conozcas: desde aquí no se aparta nada.',
    menuVerTodo: 'Ver todo el menú',
    menuVerMenos: 'Ver menos',
    menuActualizado: (dia: number, mes: string) => `Actualizado el ${dia} de ${mes}`,
    menuActualizadoEn: (dia: number, mes: string, anio: number) => `Actualizado el ${dia} de ${mes} de ${anio}`,
    /** Card 132: her menu as dishes (`@/vecinos/ui/SeccionPlatillos`) — sizes, options, and what there is none of today. */
    menuNoHay: 'Hoy ya no hay',
    menuDesde: (precio: string) => `Desde ${precio}`,
    menuExtra: (precio: string) => `+ ${precio}`,
    menuTamanos: 'Tamaños',
    menuElige: (n: number) => `Elige ${n}`,
    menuHasta: (n: number) => (n === 1 ? 'Opcional, 1' : `Opcional, hasta ${n}`),
    menuOpcional: 'Opcional, las que quieras',
    menuOMas: (n: number) => `Elige ${n} o más`,
    menuDeA: (de: number, a: number) => `Elige de ${de} a ${a}`,
    menuDeDiaADia: (de: string, a: string) => `de ${de} a ${a}`,
    menuHorario: (de: string, a: string) => `de ${de} a ${a}`,
    menuVerTodos: (n: number) => `Ver todo el menú (${n})`,
    menuBuscar: 'Buscar en el menú',
    menuBorrar: 'Borrar lo que buscas',
    menuTodo: 'Todo',
    menuNada: (busca: string) => `No encontramos «${busca}» en este menú.`,
    menuCargando: 'Abriendo el menú…',
    menuSinNada: 'Esta cocina no tiene su menú aquí por ahora.',
  },

  platillo: {
    /** For a surprise bag — the proposals page's fixed sentence, as every app it read has one. */
    alergia: 'Es sorpresa: si tienes alergia, pregunta antes o elige otro',
    /** ⚠️ Wera Cocina's six words for the tags (`cocina/src/strings.ts`, `ES.publicar.etiqueta`), held to its file. */
    etiqueta: {
      pica: 'Pica',
      cerdo: 'Cerdo',
      mariscos: 'Mariscos',
      cacahuate: 'Cacahuate',
      lacteos: 'Lácteos',
      gluten: 'Gluten',
    },
    /** Its window ended, or she took it down, while the page was open. */
    terminado: 'Este platillo ya no está en oferta.',
    /** The kitchen's row, for a screen reader: it opens her page. */
    verCocina: (cocina: string) => `Ver la página de ${cocina}`,
    cargando: 'Buscando el platillo…',
    /**
     * ⚠️ `10.5b-iii-a`: WHAT RESERVING NEEDS SHE KNOW BEFORE SHE TAPS, as the family-shell page
     * draws the dish (stage 2): under the window, that she picks her hour; how it is eaten
     * (calls 26, 27); how she pays at the kitchen (call 12).
     */
    apartaYPasa: 'Apártalo y pasa a la hora que elijas',
    comer: { ambas: 'Aquí o para llevar', llevar: 'Para llevar', aqui: 'Solo para comer aquí' },
    comerDetalle: { ambas: 'Tú eliges al apartar', llevar: 'La cocina te la empaca', aqui: 'Te la sirven en la cocina' },
    pagasEnLaCocina: 'Pagas en la cocina',
    pago: { efectivo: 'Efectivo', tarjeta: 'Tarjeta', transferencia: 'Transferencia' },
  },
} as const;
