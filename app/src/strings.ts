// ============================================================================
// EVERY WORD THE APP SAYS, IN ONE FILE. ADR-035 §2.11:
//
//   "Strings — hardcoded Spanish, centralised in one file. No i18n runtime in
//    v1. Centralising costs nothing now and makes a second language a refactor
//    instead of an excavation."
//
// ⚠️ THE MODULE NAMES ARE NOT TRANSLATIONS AND MUST NOT BE TRANSLATED. Comprar,
// Vender, Productos, Proveedores, Desperdicio, Números are the domain
// vocabulary of this system (CLAUDE.md, ADR-035 §2.8) — they are what the
// shopkeeper calls these things and what the schema calls them. An English
// build of this app would still have a `Vender` screen.
//
// It is a flat object of literal strings, not a function and not a lookup: a
// missing key is a typecheck failure, which is the whole benefit available
// before there is a second language.
// ============================================================================

export const ES = {
  /** A price's question or name, with how its figure was read when it has a comma (`seLeyo`). */
  seLee: (de: string, leido: string | null) => (leido === null ? de : `${de}${de.endsWith('?') ? '' : ':'} ${leido}`),
  /** Tab-bar labels. C12.1: the icon NEVER appears without its word. */
  tabs: {
    inicio: 'Inicio',
    vender: 'Vender',
    comprar: 'Comprar',
    desperdicio: 'Merma',
  },

  /** C3.18's two modes, as a person picking one would read them. */
  density: {
    normal: 'Normal',
    elder: 'Letra grande',
  },

  /** What the same screens say when the app is a page on a computer (`@/lib/navegador`). */
  computadora: {
    densityHint: 'Elige el tamaño que se lea mejor en esta computadora.',
    salirValue: 'En esta computadora',
    /** A tab with no internet stops (the owner's ruling of 2026-12-25), and says what became of her work. */
    sinInternet: {
      titulo: 'Sin internet',
      texto: 'Aquí no se registra nada hasta que vuelva. Lo que estabas haciendo sigue como lo dejaste, y todo continúa solo.',
    },
    /** The installed one could not write to this computer's disk: no room, or a browser that erases on closing. */
    noGuarda: {
      titulo: 'Esta computadora no está guardando',
      texto: 'No hay espacio o el navegador no lo permite. Usa tu teléfono mientras lo revisas, para no perder nada.',
    },
    porEnviar: (n: number) => (n === 1 ? 'Falta enviar 1 registro. No cierres esta ventana.' : `Faltan por enviar ${n} registros. No cierres esta ventana.`),
    reintentar: 'Intentar de nuevo',
    instalar: 'Instalar en esta computadora',
    sinEnviar: 'Todavía están en esta computadora. Se envían solas cuando vuelve la señal.',
    /** The counter's computer (`0139`): drawn, and approved by the owner on 2026-12-26. */
    mostrador: {
      nombre: 'Computadora del mostrador',
      puerta: 'Es la computadora del mostrador',
      tuya: 'Tu computadora',
      tuyaTexto: 'Entra con tu cuenta, como en tu teléfono.',
      conCorreo: 'Entrar con tu correo',
      titulo: 'La computadora del mostrador',
      texto: 'Para que venda quien atienda, sin la cuenta de nadie. Escribe este número en tu teléfono:',
      antes: 'Para que venda quien atienda, sin la cuenta de nadie. Se abre con un número que escribes en tu teléfono.',
      mostrar: 'Mostrar el número',
      dura: 'Sirve 10 minutos y una sola vez.',
      donde: 'En Wera Tienda: Ajustes, Tu equipo, Abrir una computadora.',
      cerrada: 'Esta computadora está cerrada',
      cerradaTexto: 'Para volver a vender aquí, escribe este número en tu teléfono:',
      sinEnviar: (n: number) =>
        n === 1
          ? 'Hay 1 registro sin enviar. Sigue guardado aquí y se envía cuando la abras otra vez.'
          : `Hay ${n} registros sin enviar. Siguen guardados aquí y se envían cuando la abras otra vez.`,
      abrio: (name: string | null, hora: string) => (name === null ? `Abierta a las ${hora}` : `La abrió ${name} a las ${hora}`),
      aNombre: 'Lo que se vende aquí queda a nombre de quien la abrió.',
    },
  },

  /**
   * The way in (C1.4), and everything it can say when it goes wrong.
   *
   * ⚠️ NOTHING SUPABASE RETURNS IS EVER SHOWN. Its messages are English, they
   * name internal states (`invalid_credentials`, `over_request_rate_limit`),
   * and a shopkeeper being handed one is the failure ADR-035 §2.8 and the
   * owner's own rule both refuse: WE DO THE BOOKKEEPING, NOT THEM.
   * `app/src/auth/errors.ts` maps a code to a KEY of `errors` below — a key,
   * not a string, so a sentence typed in place at the call site is a
   * typecheck failure rather than a second copy nobody notices.
   */
  auth: {
    title: 'Wera Tienda',
    emailLabel: 'Correo',
    passwordLabel: 'Contraseña',
    /** `8g`, 2026-10-22: the switch beside the password box, to a screen reader. */
    showPassword: 'Mostrar contraseña',
    hidePassword: 'Ocultar contraseña',
    /**
     * ⚠️ THE TWO FIELDS THAT ONLY EXIST ON THE SIGN-UP HALF (5b.7). The owner
     * asked for them by name on 2026-09-18 — *"Nombre y Apellido"* — and ruled
     * the same day that BOTH are required. Two boxes and not one, because a
     * rule about spaces inside one box is a rule about how a Spanish name is
     * SHAPED, and Spanish routinely carries two surnames: `María del Carmen
     * Rodríguez Gómez` breaks every split anyone would write.
     */
    nameLabel: 'Nombre',
    surnameLabel: 'Apellido',
    signIn: 'Entrar',
    signUp: 'Crear cuenta',
    /** C1.4's other way in (5a-iii-b). The provider is named because the
     *  person has to recognise which account they are about to use. */
    /** ⚠️ `8g`, 2026-10-21: *Continuar*, Apple's own word beside it — the button makes the account or comes back to it. */
    google: 'Continuar con Google',
    /**
     * ⚠️ THE SWITCH BETWEEN THE SCREEN'S TWO HALVES, AND UNTIL 5b.7 THESE WERE
     * DEAD COPY. They were written at 5a-iii-a for a shape that never shipped —
     * the screen had two buttons and no halves, so neither string had a reader.
     * `5b.7` gave the screen halves (two fields a returning person must never
     * be shown) and these are what moves between them.
     */
    toSignUp: '¿No tienes cuenta? Crear una',
    toSignIn: '¿Ya tienes cuenta? Entrar',
    /**
     * ⚠️ `5R-h`: THE LINK OPENS WHATSAPP TO THE OWNER, NOT AN EMAIL. His ruling
     * of 2026-10-09 — he resets the password by hand. Shown on the sign-in half
     * only, and only on a build that carries his number (`@/auth/support`).
     * The two messages are what lands, prefilled, in the chat he receives.
     */
    /**
     * ⚠️ `5R-d-iii`: THE AVISO DE PRIVACIDAD, AND EACH LEAD ENDS IN A SPACE ON
     * PURPOSE. The screen draws `lead` and then `aviso` as a separate link, so
     * the sentence is two strings that read as one; a lead without its space
     * prints *"Acepto elAviso"*. The checkbox is the owner's ruling of
     * 2026-10-10; the Google line, which needs no box because Google creates
     * the account on its own button, his of 2026-10-12. `aviso` is also the
     * link's whole label in Ajustes.
     */
    aviso: 'Aviso de privacidad',
    avisoAcceptLead: 'Acepto el ',
    avisoGoogleLead: 'Al continuar, aceptas el ',
    forgotPassword: '¿Olvidaste tu contraseña?',
    forgotMessage: 'Hola, olvidé mi contraseña de Wera Tienda.',
    forgotMessageWithEmail: (email: string) =>
      `Hola, olvidé mi contraseña de Wera Tienda. Mi correo es ${email}`,
    signOut: 'Cerrar sesión',
    working: 'Un momento…',
    /** After a sign-up when the project has confirmations on. Off today. */
    checkEmail: 'Te enviamos un correo para confirmar tu cuenta.',
    errors: {
      /** Wrong password, or no such account. Deliberately one message: which
       *  of the two it is tells a stranger whether the address has an account. */
      badCredentials: 'El correo o la contraseña no son correctos.',
      emailTaken: 'Ese correo ya tiene una cuenta. Entra con tu contraseña.',
      emailInvalid: 'Ese correo no se ve bien. Revísalo.',
      emailMissing: 'Escribe tu correo.',
      passwordMissing: 'Escribe tu contraseña.',
      passwordShort: 'La contraseña necesita al menos 6 letras o números.',
      /** ⚠️ SIGN-UP ONLY (5b.7). Nothing on the sign-in path can produce
       *  either of these — a person coming back does not type their name. */
      nameMissing: 'Escribe tu nombre.',
      surnameMissing: 'Escribe tu apellido.',
      /** ⚠️ SIGN-UP ONLY (`5R-d-iii`): the box above the button is unticked. */
      avisoMissing: 'Para crear tu cuenta, acepta el Aviso de privacidad.',
      notConfirmed: 'Todavía falta confirmar tu correo.',
      tooMany: 'Demasiados intentos. Espera un minuto y vuelve a intentar.',
      offline: 'Sin conexión a internet. Intenta de nuevo en un momento.',
      /** ⚠️ THE ROUND TRIP CAME BACK WRONG, AND IT NAMES THE BUTTON ON
       *  PURPOSE. A shopkeeper who tapped Google and is told "algo salió mal"
       *  does not know that the other way in still works; this sentence points
       *  at the one that does. ⚠️ IT IS NEVER SHOWN FOR A CANCELLATION —
       *  closing the browser or backing out of Google's chooser produces no
       *  message at all, because the person already knows what they did. */
      /** The counter's computer, while the project does not allow it. */
      counterOff: 'Todavía no se puede abrir así. Entra con tu cuenta.',
      googleFailed: 'No se pudo entrar con Google. Intenta de nuevo, o entra con tu correo.',
      /** `5R-k`. Google's sentence with the other name, for the same reason.
       *  ⚠️ Never shown for a closed sheet. */
      appleFailed: 'No se pudo entrar con Apple. Intenta de nuevo, o entra con tu correo.',
      /** ⚠️ THE CATCH-ALL, AND IT SAYS NOTHING ABOUT THE CAUSE ON PURPOSE. An
       *  unmapped error is one we have not seen; guessing at it in Spanish is
       *  worse than admitting it, and the developer reads the real one in the
       *  console. */
      unknown: 'Algo salió mal. Intenta de nuevo.',
    },
  },

  /**
   * THE FIRST SCREEN AFTER THE WAY IN, AND ONLY FOR SOMEONE WHO BELONGS TO NO
   * SHOP YET (5b-i). Two questions, and the second one is C1.7.
   *
   * ⚠️ THE IVA QUESTION IS ADR-035's OWN WORDING, NOT A PARAPHRASE. §2.8 wrote
   * it — *¿Tus precios ya incluyen IVA?* — and `workspace.prices_include_tax`
   * is commented with the same sentence in `0001`. It decides how every
   * recorder splits net from tax for the life of the shop, so the wording is
   * quoted rather than improved on.
   *
   * ⚠️ AND IT IS ASKED ONCE, OF SOMEONE WHO DOES NOT DO BOOK-KEEPING. The hint
   * names the thing in their hand — the price on the label — because "inclusive
   * of value added tax" is our vocabulary and not theirs.
   */
  onboarding: {
    title: 'Tu tienda',
    nameLabel: '¿Cómo se llama tu tienda?',
    ivaQuestion: '¿Tus precios ya incluyen IVA?',
    ivaHint: 'Es el precio de la etiqueta, el que paga el cliente.',
    ivaYes: 'Sí, ya lo incluyen',
    ivaNo: 'No, se agrega aparte',
    /** ⚠️ `8g`, 2026-10-21: the door's own words, so the button is the door she chose. */
    create: 'Abrir mi tienda',
    /**
     * `8k`: the store's address — the owner's four. Asked when Merma opened
     * (`8q`), and ⚠️ drawn by no screen while Te lo compro is paused (`10.0a`,
     * `@/navigation/pausa`): the hint promises a pickup, which is true only then.
     */
    addressTitle: '¿Dónde está tu tienda?',
    addressHint: 'Así sabemos a dónde ir cuando nos pidas recoger algo.',
  },

  /**
   * ⚠️ `8k` (`0058`): THE STORE'S ADDRESS — the owner, 2026-10-16: *"the store
   * address as part of the required fields. At least Street, number, ciudad and
   * Código Postal."* Asked on the shop form and in Ajustes; the colonia is
   * offered and may stay empty. One block, because the two forms are one form.
   */
  address: {
    street: 'Calle',
    number: 'Número',
    colonia: 'Colonia (opcional)',
    city: 'Ciudad o alcaldía',
    postalCode: 'Código postal',
    /** `8g`, 2026-10-22: the bar above the postal code's number pad on an iPhone. */
    done: 'Listo',
    label: 'Dirección',
    none: 'Sin dirección',
    change: 'Cambiar',
    save: 'Guardar dirección',
    cancel: 'Cancelar',
    /** Under the store's name in Ajustes, read back in one line. */
    line: (street: string, number: string, colonia: string, city: string, cp: string) =>
      [`${street} ${number}`, colonia, city, `C.P. ${cp}`].filter((part) => part.trim() !== '').join(', '),
    /** The first thing wrong — `checkAddress`'s answer, as a sentence. */
    issues: {
      street: 'Escribe la calle.',
      number: 'Escribe el número.',
      city: 'Escribe la ciudad o alcaldía.',
      postalCode: 'El código postal son cinco números.',
    },
  },

  /**
   * THE STARTER CATALOG — choose giros, untick what the shop does not sell,
   * bring the rest. Plan task `9d`, the owner's ruling of 2026-10-01.
   *
   * ⚠️ THE HINT SAYS THE ONE THING THAT CANNOT BE UNDONE, IN THE SHOPKEEPER'S
   * WORDS: a product that comes from here can be renamed and priced but never
   * removed (`0042`). It says so BEFORE the tap, because after it there is
   * nothing to say.
   */
  /**
   * ⚠️ `8g`: THE SEVEN GIROS' NAMES, by `catalogo.tag` code, for Ajustes' main
   * giro — the onboarding reads the same names off the template, and these are
   * `0045`–`0052`'s labels written once more because Ajustes must not read the
   * whole template to say one word.
   */
  giros: {
    'giro-polleria': 'Pollería',
    'giro-carniceria': 'Carnicería',
    'giro-verduleria': 'Verdulería',
    'giro-fruteria': 'Frutería',
    'giro-abarrotes': 'Abarrotes',
    'giro-cremeria': 'Cremería',
    'giro-materias-primas': 'Materias Primas',
  } as Readonly<Record<string, string>>,
  starter: {
    question: '¿Qué vendes?',
    /** Over the untick list, on *Agregar del catálogo* (`catalogo.tsx`). ⚠️ It no
     *  longer says *pero no quitarlos*: since `0054` they can be removed later. */
    hint: 'Te ponemos los productos de tu giro. Quita los que no vendes; también puedes quitarlos después desde Productos.',
    /** At onboarding, where there is no list since 2026-10-14 (the owner's ruling). */
    /** `8g`: under the first giro picked, beside its star (the owner's wording). */
    principal: 'Tu giro principal',
    /**
     * ⚠️ `8g`: THE OWNER'S TWO LINES, 2026-10-21 (*"más"* given its accent) —
     * and a third at his ask of 2026-10-22, after his first user: *"let people
     * know they'll be able to add new products in the future if needed"*.
     */
    hintGiros:
      'Puedes escoger más de un giro, el primero que escojas es tu giro principal.\nTe ponemos sus productos, con precio recomendado.\nDespués puedes agregar los productos que te falten, desde Productos.',
    count: (n: number) => (n === 1 ? '1 producto' : `${n} productos`),
    add: (n: number) => (n === 1 ? 'Agregar 1 producto' : `Agregar ${n} productos`),
    none: 'No elegiste ningún producto.',
    nothingLeft: 'Ya tienes todos los productos de nuestro catálogo.',
    /**
     * ⚠️ `8g`, 2026-10-21 — WHAT DID NOT ARRIVE, AND WHY, IN ONE LINE (the
     * owner's ruling: *"Say so, in one line"*). Found on his iPhone: 17 Pollo
     * products chosen, none added, and the screen went back as if they had —
     * the shop's *Pollo* aisle held a product sold by the piece, and the import
     * never puts a product of another measure in an aisle (C8.5).
     */
    notAdded: (n: number, aisle: string, held: readonly string[]) => {
      const what = n === 1 ? '1 producto' : `${n} productos`;
      if (held.length === 0) return `No agregamos ${what} de ${aisle}.`;
      if (held.length === 1) return `No agregamos ${what} de ${aisle}: ese pasillo de tu tienda ya tiene productos ${held[0]}.`;
      return `No agregamos ${what} de ${aisle}: ese pasillo de tu tienda mezcla productos ${held.join(' y ')}.`;
    },
    /** When the shop's own read cannot say which aisle: how many, at least. */
    notAddedSome: (n: number) => (n === 1 ? 'No agregamos 1 producto.' : `No agregamos ${n} productos.`),
    /** How a measure is said in that line, by `unit.dimension`. */
    measure: { count: 'por pieza', mass: 'por peso', volume: 'por litro' } as Record<string, string>,
    needsSignal: 'Para traer productos del catálogo necesitas conexión.',
    loading: 'Cargando el catálogo…',
    added: (n: number) => (n === 1 ? 'Se agregó 1 producto.' : `Se agregaron ${n} productos.`),
    title: 'Agregar del catálogo',
    entry: 'Agregar del catálogo',
  },

  /**
   * THE OTHER HALF OF THE SAME LANDING — SHE WAS INVITED, AND SHE IS NOT HERE TO
   * CREATE A SHOP AT ALL. Plan task 5b-ii-b-2.
   *
   * ⚠️⚠️ ONE BOX, NOT TWO, AND THE APP DECIDES WHICH CREDENTIAL IT IS. An invite
   * token is sixteen characters of the same Crockford alphabet as the eight
   * character join code, normalised by the same function — so they are
   * indistinguishable except by LENGTH, and the person holding one was sent it in
   * a WhatsApp message with no label on it. ⚠️ ASKING HER WHICH KIND SHE HAS IS
   * THE APP HANDING A PERSON AN INTERNAL STATE, which is the owner's own standing
   * rule. See `@/api/redeem`, and the `5b-ii-b` sizing's decision 2.
   *
   * ⚠️ THE WORDS ARE HERS AND NOT OURS. `código` and never `token`; `la persona
   * que te invitó` and never `el emisor de la invitación`. She is a cashier
   * standing in a shop with somebody's phone message open.
   */
  join: {
    /** ⚠️ A QUESTION, BECAUSE IT IS ALSO THE SIGN THAT THIS HALF IS FOR HER. */
    section: '¿Te invitaron a una tienda?',
    hint: 'Escribe el código que te mandaron.',
    /** `8g`, 2026-10-21: her half's title, and its one box. */
    title: 'Entrar a la tienda',
    label: 'El código que te mandaron',
    submit: 'Entrar a la tienda',
    working: 'Entrando…',

    /** What the box refuses before it calls. See `checkCredential`. */
    issues: {
      missing: 'Escribe el código que te mandaron.',
      /**
       * ⚠️ ANY LENGTH THAT IS NEITHER. It says what to do rather than what is
       * wrong, because "sixteen characters" is our arithmetic and not hers.
       */
      shape: 'Ese código no está completo. Revísalo y escríbelo otra vez.',
    },

    /**
     * ⚠️ TWO SENTENCES FOR FOUR REFUSALS, AND THE COLLAPSING IS DELIBERATE.
     * `0028` distinguishes expired from superseded, and not-valid from
     * already-used; she cannot act on the difference in either pair, and the
     * owner's rule is that we do the book-keeping and not her.
     */
    errors: {
      /** Expired, or replaced by a newer invite to the same address. */
      expired: 'Ese código ya venció. Pídele uno nuevo a la persona que te invitó.',
      /** Not a real code, or somebody else already used it. */
      spent: 'Ese código ya no sirve. Pídele uno nuevo a la persona que te invitó.',
    },

    // ------------------------------------------------------------------------
    // THE PULL PATH. Plan task 5b-iii-b, and every sentence below is for the
    // person who typed the SHOP's code rather than an invite token.
    // ------------------------------------------------------------------------

    /**
     * What she is told when `request_access` refuses. See `REQUEST_REFUSALS`.
     *
     * ⚠️ THEY ARE SEPARATE FROM `errors` ABOVE THOUGH BOTH ARE "the code did not
     * work", because the NEXT STEP differs and the next step is the whole
     * content of a refusal. A dead invite token is somebody else's to reissue —
     * *"ask them for a new one"*. A shop code that matches nothing is hers to
     * re-read — *"check it and type it again"*. Telling her to ask for a new one
     * when she has simply mistyped is sending her to bother a person for nothing.
     */
    requestErrors: {
      /**
       * ⚠️⚠️ NO SUCH SHOP, OR THE SHOP IS CLOSED, OR — the overload
       * `@/api/requests` argues — HER SESSION ENDED. It says what to DO, which
       * is the same instruction under all three, and names neither our internal
       * state nor a distinction she cannot act on.
       */
      noSuchShop: 'Ese código no es de ninguna tienda. Revísalo y escríbelo otra vez.',
      /**
       * ⚠️ A PHONE-ONLY ACCOUNT, WHICH C1.4 DOES NOT ADMIT — `0029` calls it a
       * wall rather than a branch. Unreachable in v1 and written anyway, because
       * the alternative is the catch-all sentence for the one refusal she could
       * actually fix.
       */
      noEmail: 'Tu cuenta no tiene correo. Entra con Google o con tu correo para pedir acceso.',
      /** Her earlier request lapsed or was replaced. Asking again is free. */
      requestExpired: 'Tu solicitud ya venció. Escribe el código otra vez para volver a pedir.',
    },

    /**
     * THE HALF LOOP, ON SCREEN. Plan task `5b-iii-b`.
     *
     * ⚠️⚠️ THE WAIT IS THE PRODUCT HERE AND IT IS SAID PLAINLY. Nothing in this
     * app can admit her until `5b-iii-d` ships the approval screen, so the
     * honest sentence is *"we asked, wait for them"* — and it stays honest
     * afterwards, because the wait is real either way: a person has to tap
     * approve. ⚠️ IT NAMES NO STATE AND NO ROW. She is told the thing she wanted
     * is true, which is §2.8's rule and the owner's standing one.
     */
    pending: {
      /** ⚠️ Takes the shop's name, for `4.6a-iii`'s reason: a code with no shop
       *  attached is eight characters she cannot place three days later. */
      title: (shop: string) => `Le pediste entrar a ${shop}.`,
      /** ⚠️ `8g`, 2026-10-21: TRUE NOW — the screen asks again every few
       *  seconds while she waits (`useWaitForApproval`). Before, it opened only
       *  when she left Wera and came back (measured: 2½ minutes, unmoved). */
      body: 'Cuando te acepten, tu tienda se abre aquí sola.',
      /** Nothing reaches the owner outside Wera, so she can say it herself. */
      tell: 'Avisar por WhatsApp',
      tellMessage: (shop: string) =>
        `Hola, te pedí entrar a ${shop} en Wera Tienda. Ábrela y entra a Solicitudes para dejarme entrar.`,
    },
  },

  /**
   * ⚠️ `8g`, the owner's rulings of 2026-10-21: THE LINE SAID ONCE ON ARRIVAL,
   * as Vender's confirmation (`@/auth/llegada`). The owner who has just opened
   * her shop, and the Empleado who has just joined one.
   */
  arrival: {
    opened: 'Tu tienda está lista',
    joined: (shop: string) => `Ya estás en ${shop}`,
  },

  /**
   * ⚠️ `8g`, the owner's ruling of 2026-10-21 — *"We will do the 2 door
   * version"*: THE FIRST SCREEN. Two doors and a way back in, and no sentence
   * under them; the icon and the words say it.
   */
  hola: {
    name: 'Wera Tienda',
    abrir: 'Abrir mi tienda',
    invitada: 'Me invitaron a una tienda',
    yaTengo: '¿Ya tienes cuenta?',
    entrar: 'Entrar',
    /** On the landing, for a signed-in account that came by neither door. */
    choose: '¿Qué quieres hacer?',
  },

  /** The account, after a door: which door, in the band above the title. */
  cuenta: {
    title: 'Tu cuenta',
    signInTitle: 'Entrar',
    back: 'Volver',
    door: { abrir: 'Abrir mi tienda', invitada: 'Te invitaron' } as Readonly<Record<'abrir' | 'invitada', string>>,
    orEmail: 'o con tu correo',
  },

  /**
   * ⚠️ `8g`, 2026-10-21 — *CONOCE WERA*, THE TUTORIAL: the owner's ruling *"Go
   * with A and D1, your recommendations"*, with his two edits (*"Wera te ayuda a
   * ajustar tus precios"*, *"¿Sabes cuánto te deja cada producto?"*) and his two
   * lines (*"Conoce tus costos y que no te coman"*, *"Ten tus cuentas en orden y
   * tus números a la mano"*). One promise and one line of how per card.
   */
  recorrido: {
    label: (n: number, total: number) => `Conoce Wera Tienda · ${n} de ${total}`,
    skip: 'Saltar',
    goSell: 'Ir a Vender',
    /** What a screen reader says for the real screen inside a card. */
    screen: 'Así se ve en Wera Tienda',
    cards: {
      hola: { title: 'Tu tienda, en tu mano', line: 'En un minuto te enseñamos lo que Wera Tienda hace por ti.' },
      vender: {
        title: '¡Registra tus ventas, aunque se vaya la señal!',
        line: 'Toca cada producto y desliza Cobrar. Sin internet, la venta se guarda y se envía sola.',
      },
      comprar: {
        title: 'Conoce tus costos y que no te coman',
        line: 'Anota lo que te entrega cada proveedor. Wera Tienda te ayuda a ajustar tus precios.',
      },
      productos: {
        title: '¿Sabes cuánto te deja cada producto?',
        line: 'Te ponemos los productos de tu giro con precio recomendado. Cambia un precio y ve lo que ganas.',
      },
      merma: { title: 'Lo que se echa a perder, que no se pierda', line: 'Anota la merma para saber cuánto se va.' },
      numeros: {
        title: 'Ten tus cuentas en orden y tus números a la mano',
        line: 'Hoy, la semana o el mes. Descarga el mes para tu contador.',
      },
      descubre: {
        title: 'Tus números te cuentan secretos',
        line: 'A qué hora vendes más, tu mejor día, y cada lunes tu semana en cuatro tarjetas.',
      },
      listo: { title: 'Listo. Haz tu primera venta', line: 'Lo vuelves a ver cuando quieras en Ajustes.' },
      venderEmpleado: { title: 'Vende en segundos', line: 'Toca cada producto y, cuando termines, desliza Cobrar.' },
      /** ⚠️ `5R-o`, the owner's yes of 2026-11-18: Comprar became hers on 2026-11-17. */
      comprarEmpleado: {
        title: 'Cuando llega el proveedor',
        line: 'En Comprar anotas lo que te entregó y cuánto costó. Wera Tienda recuerda el último precio.',
      },
      sinSenal: {
        title: 'Sin señal, sigues vendiendo',
        line: 'La venta se guarda en el teléfono y se envía sola cuando vuelve el internet.',
      },
      corrige: {
        title: '¿Te equivocaste? Se corrige',
        line: 'En Lo último corriges o eliminas tus ventas de los últimos siete días.',
      },
      mermaEmpleado: {
        title: 'Lo que se tira, se anota',
        line: 'En Merma anotas lo que ya no se vende y por qué. Listo: a vender.',
      },
    },
    /** Merma's second sentence — only where Wera does not already say it cannot reach. */
    teLoCompro: 'Si algo está por caducar, Wera te lo compra y pasa por él.',
    /** The last card's title for a shop that has sold before: no *primera venta* to make. */
    listoVendiendo: 'Ya sabes lo que Wera Tienda hace por ti',
    /** Inicio's card, for a phone that has not opened the story. */
    inicio: { title: 'Conoce Wera Tienda · 1 minuto', line: 'Lo que Wera Tienda hace por ti', close: 'Quitar' },
  },

  /**
   * WHAT THE SHOPKEEPER IS TOLD WHEN A CALL TO THE SERVER FAILS (5b-i).
   *
   * ⚠️ THE SAME RULE AS `auth.errors` AND FOR THE SAME REASON: nothing
   * PostgREST returns is ever shown. Its messages are English, they name
   * internal states (`permission denied for function onboard_workspace`), and
   * a shopkeeper handed one is the failure the owner's own rule refuses — WE
   * DO THE BOOK-KEEPING, NOT THEM. `app/src/api/errors.ts` maps a code to a
   * KEY of this table.
   */
  api: {
    errors: {
      nameMissing: 'Escribe el nombre de tu tienda.',
      /** ⚠️ THE SESSION IS GONE, WHICH IS A `42501` FROM POSTGRES AND NOT A
       *  SIGN-IN FAILURE. It is the one API error with a next step a person
       *  can take, so it names it. */
      sessionEnded: 'Tu sesión se cerró. Entra de nuevo.',
      offline: 'Sin conexión a internet. Intenta de nuevo en un momento.',
      /**
       * ⚠️⚠️ `TD003` — THE VOID FENCE, AND IT IS THE FIRST API ERROR IN THIS APP
       * THAT MEANS *you may not*, RATHER THAN *something broke* (`5h-ii-b`).
       * `0021` raises it in three places and this one sentence covers the two a
       * shopkeeper can reach: she is a cashier and the document is not hers, or
       * it is hers and older than `workspace_setting.void_window_minutes`. **The
       * third — voiding a reversal — cannot be reached from `Lo último`**,
       * because `documentsFrom` drops a reversal and the document it cancels.
       *
       * ⚠️ IT NAMES THE NEXT STEP, which is `sessionEnded`'s rule and the only
       * reason this is not the catch-all: *ask a manager* is something she can
       * actually do, and `0021`'s own message says it in English.
       *
       * ⚠️ NO MINUTES IN THE SENTENCE. The window is a shop setting the owner can
       * change (it is **1440** on the pilot shop, not `0001`'s default 15), so a
       * number written here would be wrong the moment he moves it, and this app
       * does not read the setting — see `@/api/corrections`.
       */
      notAllowed: 'Esta nota ya no la puedes corregir tú. Pídele a un encargado.',
      /** ⚠️ `8q` (`0069`): somebody filled the address first, and changing it is the owner's. */
      addressOwnerOnly: 'La tienda ya tiene dirección. Solo el dueño puede cambiarla.',
      unknown: 'Algo salió mal. Intenta de nuevo.',
    },
  },

  /**
   * AJUSTES — THE SHEET, AND EVERYTHING ON IT THAT ONLY READS (5b-ii-a).
   *
   * §2.8 fixed Ajustes as a sheet and not a tab, and this is the app's first
   * non-tab surface. Four sections: the shop, the code a person shares, who is
   * in the shop, and how big this phone's text is.
   *
   * ⚠️ `Ajustes` AND NOT `Configuración`. The plan calls it both; §2.8's own
   * table says **Ajustes**, and it is the shorter of the two on a tab-less
   * header a shopkeeper reads at arm's length.
   */
  settings: {
    title: 'Ajustes',
    close: 'Cerrar',
    /** The shop's own section. The name is the one answered at onboarding. */
    shopSection: 'Tu tienda',
    ivaIncluded: 'Los precios ya incluyen IVA',
    ivaExcluded: 'El IVA se agrega aparte',
    /**
     * ⚠️ `8g` (`0056`): THE SHOP'S MAIN GIRO, read back in Tu tienda — the first
     * giro picked when the shop was created. The owner changes it here; it picks
     * the drawing in the tabs' band. Everybody else reads it.
     */
    mainGiro: {
      label: 'Giro principal',
      none: 'Sin elegir',
      change: 'Cambiar',
      done: 'Listo',
    },
    /** C11.7's section. "Not a protagonist at all in our UI." */
    codeSection: 'Código de tu tienda',
    codeHint: 'Compártelo con quien quieras que entre a tu tienda.',
    share: 'Compartir código',
    /** C3.18's control, finally on the surface it was always meant for. */
    densitySection: 'Tamaño de la letra',
    densityHint: 'Elige el tamaño que se lea mejor en este teléfono.',
    /**
     * ⚠️ `8g`, THE OWNER'S OPTION B OF 2026-10-19: Ajustes is a menu of squares,
     * as Inicio's *Más* is, and each opens its own page inside the sheet. The
     * squares' names, the line under each, and the way back to the menu.
     */
    menu: {
      tienda: 'Tu tienda',
      equipo: 'Tu equipo',
      computadora: 'Abrir una computadora',
      nombre: 'Tu nombre',
      letra: 'Tamaño de la letra',
      cuenta: 'Tu cuenta',
      salir: 'Cerrar sesión',
      /** `8g`, 2026-10-21: the tutorial, again. */
      recorrido: 'Ver el recorrido',
      recorridoValue: 'Lo que Wera Tienda hace, en un minuto',
      /** From a page back to the menu — `Cerrar` stays the way out of Ajustes. */
      back: 'Volver',
      tiendaValue: (giro: string, street: string | null) => (street === null ? giro : `${giro} · ${street}`),
      alone: 'Solo tú',
      people: (n: number) => `${n} personas`,
      cuentaValue: 'Privacidad y eliminar cuenta',
      salirValue: 'En este teléfono',
      /** The shop's card on the menu: who you are in it, and its code. */
      you: (name: string, role: string) => `${name} · ${role}`,
      code: 'Código',
      shareCode: 'Compartir',
      /** Tu equipo, for the owner, while somebody waits at the door. */
      waiting: (n: number) => (n === 1 ? '1 persona espera entrar' : `${n} personas esperan entrar`),
      see: 'Ver',
    },
  },

  /**
   * YOUR OWN NAME, AND THE ONE BOX ON THIS SHEET EVERY MEMBER MAY USE. Plan
   * task 5b.8-iii-b.
   *
   * ⚠️⚠️ IT IS ITS OWN BLOCK AND NOT PART OF `settings`, BECAUSE `settings`'s
   * own header says what that block is: *"AJUSTES — THE SHEET, AND EVERYTHING
   * ON IT THAT ONLY READS."* This is a write, and `invite` was separated from
   * `settings` on exactly that line one task earlier.
   *
   * ✅✅ IT IS NOT FENCED BY ROLE — RULED BY THE OWNER, 2026-09-19: *"everybody
   * is right, keep it."* THAT IS THE WHOLE POINT AND IT IS THE OPPOSITE
   * OF THE TWO SECTIONS EITHER SIDE OF IT. The roster is manager-and-above and
   * so is inviting; fixing your own name is for everybody, because the person
   * whose Google account came through as one word is most often the cashier,
   * and she is the one member of the shop who can see neither of the others.
   *
   * ⚠️ `errors.nameMissing` IS THE SAME SENTENCE AS `auth.errors.nameMissing`
   * AND IS WRITTEN TWICE ON PURPOSE. The tables are what the KEYS are typed
   * against — `api/errors.ts`'s discipline — so sharing a key across two of
   * them would be the one thing this file's shape exists to prevent. `offline`
   * already sits verbatim in `auth.errors` and in `api.errors` for the same
   * reason, and that duplication has been correct since 5b-i.
   */
  myName: {
    section: 'Tu nombre',
    /** ⚠️ IT SAYS WHERE THE NAME IS SEEN, WHICH IS ALSO WHERE IT IS SCOPED.
     *  `set_my_display_name` fixes the name in ONE shop (`0035`), and *"en esta
     *  tienda"* is the only honest way to say so to somebody who does not do
     *  book-keeping — a sentence about workspaces would be our vocabulary. */
    hint: 'Así te ven los demás en esta tienda.',
    /** ⚠️ REACHABLE, AND IT IS THE GAP THE WHOLE TASK EXISTS FOR. `0034`'s
     *  column is nullable: an account whose metadata carried no name arrives
     *  with nothing, and until this box existed nobody could put one there. */
    empty: 'Todavía no pusiste tu nombre.',
    edit: 'Cambiar mi nombre',
    label: 'Tu nombre',
    placeholder: 'Nombre y apellido',
    save: 'Guardar',
    working: 'Guardando…',
    cancel: 'Cancelar',

    /** What the box refuses before it calls. See `checkDisplayName`. */
    issues: {
      missing: 'Escribe tu nombre.',
    },

    /**
     * ⚠️ THE TWO REFUSALS `0035` RAISES THAT ARE NOT WHAT THEIR SQLSTATE MEANS
     * EVERYWHERE ELSE — `@/api/displayName`'s header is the argument. Both are
     * mapped there, and everything else on this call still falls to
     * `ES.api.errors`, offline included.
     */
    errors: {
      nameMissing: 'Escribe tu nombre.',
      /** ⚠️ SHE IS NOT TOLD WHY, AND THERE IS NOTHING SHE CAN DO FROM HERE. It
       *  names the thing that changed rather than the internal state that
       *  produced it — a deactivated membership is our word, not hers. */
      notAMember: 'Ya no perteneces a esta tienda.',
    },
  },

  /**
   * DELETING YOUR OWN ACCOUNT. Plan task `5R-c`, the owner's rulings of
   * 2026-10-09: the login goes, the shop keeps the person's name on what they
   * recorded, and a SOLE owner's deletion takes the shop with it — after a
   * warning naming who loses access, an offer of the month's export, and the
   * shop's name typed to confirm.
   *
   * ⚠️ ITS OWN BLOCK FOR `myName`'s REASON: it is a write, by everybody.
   */
  account: {
    section: 'Tu cuenta',
    open: 'Eliminar mi cuenta',
    /** Everybody who is not the shop's only owner. */
    leavesWarning:
      'Se borra tu acceso: tu correo, tu contraseña y tu entrada con Google o con Apple. ' +
      'Tu nombre se queda en las ventas y movimientos que registraste en la tienda.',
    /**
     * `5R-k`: a login that belongs to no shop, deleting itself from the welcome
     * screen. ⚠️ It promises nothing about a name staying, because no shop has
     * one of this person's to keep.
     */
    aloneWarning:
      'Se borra tu acceso: tu correo, tu contraseña y tu entrada con Google o con Apple. ' +
      'No se puede deshacer.',
    /** ⚠️ The shop's name is passed in, the grammar lives here (`members.shareMessage`'s rule). */
    shopWarning: (shop: string) =>
      `Eres la única persona dueña de ${shop}. Si eliminas tu cuenta, se borra la tienda ` +
      'completa: productos, ventas, compras y merma. No se puede deshacer.',
    losesAccess: 'Perderán el acceso:',
    nobodyElse: 'Nadie más tiene acceso a esta tienda.',
    /** Opens Números, where the month's file is made. */
    exportOffer: 'Antes, descarga tus movimientos',
    typeShopName: (shop: string) => `Para confirmar, escribe el nombre de la tienda: ${shop}`,
    confirm: 'Eliminar mi cuenta',
    confirmShop: 'Eliminar mi cuenta y la tienda',
    /**
     * `10.4b-i` (`0073`), the owner's ruling of 2026-10-29: when more goes with
     * the account than the shop open here — her kitchen in Wera Cocina, or a
     * business that is not this shop — every one is named and each one's name
     * typed. ⚠️ The count and the kind are passed in; the grammar lives here.
     */
    businessesWarning: (count: number) =>
      count === 1
        ? 'Eres la única persona dueña de este negocio. Si eliminas tu cuenta, se borra completo, ' +
          'con todo lo que tiene. No se puede deshacer.'
        : 'Eres la única persona dueña de estos negocios. Si eliminas tu cuenta, se borran ' +
          'completos, con todo lo que tienen. No se puede deshacer.',
    businessLine: (name: string, kind: 'tienda' | 'cocina') =>
      kind === 'cocina' ? `${name}: tu cocina en Wera Cocina` : `${name}: tu tienda`,
    typeKitchenName: (kitchen: string) => `Para confirmar, escribe el nombre de la cocina: ${kitchen}`,
    losesAccessAt: (shop: string) => `Perderán el acceso a ${shop}:`,
    confirmKitchen: 'Eliminar mi cuenta y la cocina',
    confirmBusinesses: 'Eliminar mi cuenta y mis negocios',
    working: 'Eliminando…',
    cancel: 'Cancelar',
    /** How the shop's records name somebody who has left (`whoOf`). */
    former: (name: string) => `${name} (ex-miembro)`,
    formerAlone: 'Ex-miembro',
    errors: {
      nameMismatch: 'El nombre no coincide con el de tu tienda.',
      /** `0073`'s refusal when a name was asked for each business: the list moved. */
      listChanged: 'La lista de tus negocios cambió. Revísala y escribe otra vez cada nombre.',
    },
  },

  /**
   * Inviting somebody, and the code that comes back once. Plan task 5b-ii-b-1.
   *
   * ⚠️ THE WORD IS `invitar` AND NEVER `agregar`. Adding somebody is what an
   * owner thinks she is doing and it is not what happens: a code is issued, and
   * the other person has to act. Copy that promised the first would leave her
   * waiting for a colleague who is already in the shop as far as she knows.
   */
  invite: {
    section: 'Invitar a alguien',
    /** The control that opens the form. C12.1: an icon never travels alone. */
    open: 'Invitar a alguien',
    cancel: 'Cancelar',
    emailLabel: 'Correo de la persona',
    emailPlaceholder: 'nombre@correo.com',
    roleLabel: '¿Qué va a poder hacer?',
    /**
     * ⚠️ THE ROLES ARE DESCRIBED BY WHAT THEY DO, not by where they sit. A
     * shopkeeper choosing between `Encargado` and `Empleado` is choosing how
     * much of her shop somebody sees, and the noun alone does not say.
     */
    roleHelp: {
      manager: 'Ve toda la tienda y puede invitar a otros.',
      /** ⚠️ `5R-o`, the owner's yes of 2026-11-18: Merma has been hers since `8l`. */
      staff: 'Registra ventas, compras y merma en las sucursales que le asignes.',
    },
    locationLabel: '¿En qué sucursal va a trabajar?',
    submit: 'Crear invitación',
    working: 'Creando…',

    /** What the form refuses before it calls, and why. See `checkInvite`. */
    issues: {
      emailMissing: 'Escribe el correo de la persona que quieres invitar.',
      emailShape: 'Ese correo no se ve bien. Revísalo.',
      locationMissing: 'Elige al menos una sucursal para esta persona.',
      /**
       * ⚠️ UNREACHABLE IN BOTH PILOT SHOPS AND WRITTEN ANYWAY. C1.5 says each
       * has one location, created by `onboard_workspace`, so a staff invite
       * always has somewhere to go. It is here because the alternative to a
       * sentence is a disabled button with no reason beside it.
       */
      noLocations: 'Esta tienda todavía no tiene sucursales.',
    },

    /** The result, which exists on this screen and nowhere else, ever. */
    issued: {
      title: 'Listo. Este es el código',
      /**
       * ⚠️⚠️ THE WHOLE POINT OF THE SCREEN, SAID PLAINLY. `0028` stores only a
       * hash, so there is no second look. A shopkeeper who closes this without
       * sending it has not lost anything she cannot redo — inviting again mints
       * a new code — and saying so is what stops the sentence reading as a
       * threat.
       */
      once: 'Solo se muestra una vez. Si lo pierdes, vuelve a invitar.',
      share: 'Enviar código',
      done: 'Listo',
      /** ⚠️ `0028` decision 6, and the one thing here a person would call a bug. */
      replaced: 'Ya habías invitado a esta persona. El código anterior dejó de servir.',
      expires: (day: string) => `Sirve hasta el ${day}.`,
    },

    /**
     * ⚠️ THE ONE REFUSAL FROM THE SERVER WITH A NEXT STEP, and the step is on a
     * screen nobody has built yet (`5b-iii`). It says what happened and does not
     * promise a button that is not there.
     */
    alreadyRequested: 'Esta persona ya pidió entrar a tu tienda. Te va a aparecer para aceptarla.',

    /**
     * ⚠️ IT CARRIES THE SHOP'S NAME for `4.6a-iii`'s recorded reason — a code
     * with no shop attached is sixteen characters in a chat window three weeks
     * later. Same shape and same argument as `members.shareMessage`; the
     * deviation from flat literals is that file's, argued there.
     */
    /** ⚠️ `8g`, the owner's ruling of 2026-10-21: it names the door. */
    shareMessage: (shopName: string, token: string) =>
      `Te invité a ${shopName} en Wera Tienda. Abre Wera Tienda, toca «Me invitaron a una tienda» y escribe este código: ${token}`,
  },

  /**
   * Dates, for the one value that has one. Plan task 5b-ii-b-1.
   *
   * ⚠️ A TABLE AND NOT `Intl.DateTimeFormat`, and `@/format/date`'s header
   * carries the argument: Hermes ships a partial ICU and this app has already
   * been crashed on launch by exactly that, on the owner's own phone.
   */
  dates: {
    months: [
      'enero',
      'febrero',
      'marzo',
      'abril',
      'mayo',
      'junio',
      'julio',
      'agosto',
      'septiembre',
      'octubre',
      'noviembre',
      'diciembre',
    ] as readonly string[],
    /** ⚠️ The grammar lives here, not at the call site — `members.shareMessage`'s rule. */
    dayOfMonth: (day: number, month: string) => `${day} de ${month}`,
    /**
     * HOW LONG SOMEBODY HAS BEEN WAITING (5b-iii-d-1), as three phrases rather
     * than as a number the call site wraps in words.
     *
     * ⚠️ THE VERB IS HERE AND NOT ON THE SCREEN, which is `shareMessage`'s rule
     * and the reason this file admits a function at all: *pidió* is the whole
     * sentence's tense, and a second language changes it. What the screen has
     * is one string it draws.
     *
     * ⚠️ `hoy` AND `ayer` ARE NOT `hace 0 días` AND `hace 1 días`. The plural
     * is wrong in Spanish at one, and *hace 0 días* is not something a person
     * says — which is the whole of why the day count is spelled as three cases
     * instead of one template.
     */
    onDay: (day: string) => `el ${day}`,
    waiting: {
      today: 'Pidió hoy',
      yesterday: 'Pidió ayer',
      daysAgo: (days: number) => `Pidió hace ${days} días`,
    },
    /** ⚠️ `8l`: Sunday first, as `Date.getUTCDay` counts. Abbreviations are the
     *  first three letters, cut where they are drawn — no second table. */
    weekdays: [
      'domingo',
      'lunes',
      'martes',
      'miércoles',
      'jueves',
      'viernes',
      'sábado',
    ] as readonly string[],
    /** ⚠️ `8l`: the days a shopkeeper names instead of dating. */
    relative: {
      today: 'Hoy',
      tomorrow: 'Mañana',
      yesterday: 'Ayer',
      dayBefore: 'Antier',
    },
    /** ⚠️ `8l`: an expiry nobody read. */
    noDate: 'Sin fecha',
    /** ⚠️ `8l`: a month over `Otra…`'s calendar — `octubre 2026`. */
    monthTitle: (month: string, year: string) => `${month} ${year}`,
  },

  /**
   * WHO IS IN THE SHOP (5b-ii-a).
   *
   * ⚠️⚠️ NO NAME APPEARS IN THIS FILE, AND THAT IS NOW FOR A DIFFERENT REASON
   * THAN IT WAS. The owner ruled on 2026-09-14 that a member row is
   * **identified by email**, with the caller's own row labelled *Tú*, because
   * no table in this schema carried a human name and he ruled against the
   * migration that would have added one. `5b.7` and `0034` reversed that on
   * 2026-09-18: `workspace_member.display_name` exists, the roster reads it,
   * and a row says who the person is.
   *
   * ⚠️ WHAT STAYS TRUE IS THIS FILE'S OWN RULE. A name is DATA and never a
   * string — it comes off a row and is rendered as it was typed, so there is
   * nothing here to translate. `roles` below is still the bottom rung, and the
   * reason it is reached is no longer `T1` but the column's nullability.
   */
  members: {
    section: 'Quién entra a tu tienda',
    /** The caller's own row. The ruling of 2026-09-14, in one word. */
    you: 'Tú',
    /**
     * ⚠️ THE THREE ROLES IN SPANISH, AND THEY DOUBLE AS AN IDENTITY. A member
     * with neither a stored name nor a recoverable email is named by what he
     * IS. ⚠️ `0034` made that rarer and did NOT make it unreachable — the
     * column is nullable, so an account whose metadata carried no name still
     * arrives with nothing. See `Identity` in `@/api/members` for the whole
     * four-rung ladder.
     */
    roles: {
      owner: 'Dueño',
      manager: 'Encargado',
      staff: 'Empleado',
    },
    /** While the two reads are still out. Never a spinner with no word beside it. */
    loading: 'Un momento…',
    /**
     * ⚠️ REACHABLE ONLY IN A SHOP OF ONE, which is every shop on its first day.
     * It says what to do next rather than reporting a count, because a
     * shopkeeper alone in her shop does not need to be told she is alone.
     */
    alone: 'Por ahora solo estás tú. Comparte el código para que entre alguien más.',
    /** The shop's computers (`0139`), apart from the people. */
    computadoras: {
      section: 'Computadoras',
      abrir: 'Abrir una computadora',
      numero: 'Escribe el número que ves en ella',
      podra: 'Podrá vender, comprar y registrar merma, como un empleado. No cambia precios ni ve los números de la tienda.',
      boton: 'Abrir',
      cerrar: 'Cerrar',
      noValido: 'Ese número no abre ninguna. Revisa el que se ve ahora en la computadora.',
      esperar: 'Van muchos números equivocados. Espera diez minutos.',
      abrio: (name: string | null, dia: string, hora: string) =>
        name === null ? `Abierta ${dia} a las ${hora}` : `La abrió ${name} ${dia} a las ${hora}`,
      vendio: (dia: string, hora: string) => `Última venta que llegó: ${dia} a las ${hora}`,
      sinVentas: 'Todavía no llega ninguna venta',
      pregunta: {
        titulo: '¿Cerrar la computadora del mostrador?',
        texto: 'Deja de vender en ese momento. Si esta computadora tiene ventas sin mandar, se quedan en ella hasta que la vuelvas a abrir. Ciérrala cuando ya haya mandado todo.',
        si: 'Cerrar computadora',
        no: 'Dejarla abierta',
      },
    },
    /**
     * ⚠️⚠️ THE ONE FUNCTION IN THIS FILE, AND THE HEADER ABOVE SAYS THE FILE IS
     * FLAT LITERALS. The deviation is deliberate and it is the smaller of two:
     * the alternative is assembling this sentence out of fragments at the call
     * site, which puts its GRAMMAR — word order, punctuation, where the code
     * sits relative to the shop's name — in `@/api/members`, and grammar is
     * precisely what a second language would have to change. A template still
     * fails the typecheck on a missing key, which is the whole benefit this
     * file exists for before there is an i18n runtime.
     *
     * ⚠️ IT CARRIES THE SHOP'S NAME BECAUSE A CODE ALONE IS EIGHT CHARACTERS IN
     * A CHAT WINDOW THREE WEEKS LATER — `4.6a-iii`'s decision 3, one layer out.
     */
    /** ⚠️ `8g`, the owner's ruling of 2026-10-21: the words he approved, naming the door. */
    shareMessage: (shopName: string, code: string) =>
      `Te invité a ${shopName} en Wera Tienda. Abre Wera Tienda, toca «Me invitaron a una tienda» y escribe este código: ${code}`,
  },

  /**
   * WHO IS WAITING TO BE LET IN (5b-iii-d-1), and the bell on Inicio that says
   * so — **C11.8**.
   *
   * ⚠️⚠️ NO EMAIL AND NO NAME APPEARS IN THIS FILE, for `members`' reason: both
   * are DATA, off a row, rendered as they were typed. What is here is the
   * furniture around them — and the ORDER they are drawn in is not here either,
   * because it is a ruling rather than a word: it lives in `linesOf` in
   * `@/api/approvals`, where a test can read it.
   *
   * ⚠️ `bell` IS THE WORD C12.1 REQUIRES BESIDE THE ICON, and it is the same
   * word as the screen's title on purpose — `TabsLayout` records the rule: the
   * door and the room are called the same thing.
   *
   * ⚠️ AND THERE IS NO STRING HERE FOR "YOU MAY NOT SEE THIS". A manager is not
   * refused, she is simply never shown the bell — `canApprove` decides that
   * before any call is made, and a sentence explaining the absence would be us
   * handing a shopkeeper our own internal state.
   */
  approvals: {
    bell: 'Solicitudes',
    title: 'Solicitudes',
    /**
     * ⚠️ ITS OWN WORD AND NOT `settings.close`, which is the same six letters.
     * These blocks are what a second language would be translated in, one
     * screen at a time, and a screen borrowing another screen's noun is a
     * screen that moves when the other one is reworded. `offline` already sits
     * verbatim in two error tables for the same reason.
     */
    close: 'Cerrar',
    /** While the read is out. Never a spinner with no word beside it. */
    loading: 'Un momento…',
    /**
     * ⚠️ THE ORDINARY CASE AND NOT A FAILURE — it is what an owner sees on every
     * day nobody has typed his code, which is most days. It says what the queue
     * IS rather than reporting a count of zero, which is `members.alone`'s rule.
     */
    empty: 'Nadie está esperando entrar.',
    /**
     * ⚠️ `8g` (2026-10-19): THE EMPTY SCREEN SAYS HOW SOMEBODY GETS HERE, and
     * offers the code to send — an empty queue is the day nobody has typed it.
     */
    emptyTitle: 'Nadie está esperando entrar',
    emptyHint: 'Cuando alguien escriba el código de tu tienda en Wera Tienda, aparece aquí y tú decides si entra.',
    codeLabel: 'Código de tu tienda',
    shareCode: 'Compartir código',
    /** Above the cards, in amber: how many are at the door. */
    waiting: (n: number) => (n === 1 ? '1 persona quiere entrar' : `${n} personas quieren entrar`),
    /** The role she asked for. ⚠️ The grammar is here; the label comes off `members.roles`. */
    askedFor: (role: string) => `Quiere entrar como ${role}`,
    /**
     * `5R-k`, the owner's ruling of 2026-10-13. A person who hid their address
     * with Apple reaches the queue as random letters nobody could have read
     * out, so the request is headed by the NAME and this line stands where the
     * address would. `linesOf` decides when; no other request changes.
     */
    hiddenEmail: 'Correo oculto con Apple',

    /**
     * LETTING HER IN. Plan task `5b-iii-d-2`.
     *
     * ⚠️ THE HALF-LOOP SENTENCE THAT LIVED HERE IS GONE, AND ITS DELETION IS
     * PART OF THIS TASK RATHER THAN A TIDY-UP. `5b-iii-d-1` shipped
     * `notYet` — *"Por ahora solo puedes ver quién está esperando"* — because
     * an owner looking at a stranger's name with no way to admit her would
     * otherwise conclude the button was broken. The button exists now, so the
     * sentence would be a lie on the screen. Its own comment said this task
     * would delete it.
     */
    approve: 'Dejar entrar',
    /**
     * ⚠️ THE CONFIRM STEP IS A SEPARATE WORD FROM THE ONE THAT OPENS IT. Two
     * taps say different things — *"this one"* and *"yes"* — and a row whose
     * button reads the same in both states is a row a shopkeeper cannot tell
     * the state of without remembering what she just did.
     */
    /** ⚠️ `8g`, the owner's ruling of 2026-10-21: no gender. The app does not
     *  know whom it is letting in — Lalo was offered *dejarla*. */
    confirm: 'Sí, dejar entrar',
    cancel: 'Cancelar',
    working: 'Dejando entrar…',
    /** ⚠️ Its own question, worded for a person already in the shop asking to
     *  be let in — `invite.locationLabel` is asked of somebody not here yet. */
    locationLabel: '¿En qué sucursal va a trabajar?',

    /** What the row refuses before it calls, and why. See `checkApproval`. */
    issues: {
      /**
       * ⚠️⚠️ `D8`, AND IT IS THE ONE SENTENCE IN THIS FILE STANDING BETWEEN A
       * STAFF MEMBER AND AN APP THAT SILENTLY REFUSES HER EVERY WRITE. An
       * approved staff member with no `member_location` row is inside the shop
       * and can do nothing in it, with no message, because RLS does not explain
       * itself (ADR-035 §2.7 `D8`). The picker refuses to be empty so that
       * never happens.
       */
      locationMissing: 'Elige al menos una sucursal para esta persona.',
      /** ⚠️ Unreachable in both pilot shops and written anyway — `invite.issues`'
       *  recorded argument: the alternative to a sentence is a dead button. */
      noLocations: 'Esta tienda todavía no tiene sucursales.',
    },

    /** What the database refuses with, in the two cases it has its own word for. */
    errors: {
      /**
       * ⚠️ ONE SENTENCE FOR BOTH HALVES OF `TD003` — expired (`0029:401`) and
       * superseded by a newer ask (`0029:396`). They are one act for the person
       * holding the phone: the row is stale and what fixes it is the other
       * person asking again. Telling her which of our two bookkeeping states
       * she is in is bookkeeping we do, not her.
       */
      gone: 'Esa solicitud ya no sirve. Pídele que vuelva a escribir el código.',
      /** ⚠️ `0029:415`. Reaching this means the phone sent a store that is not
       *  this shop's, so the sentence names the store and not the tick. */
      location: 'Esa sucursal no es de esta tienda.',
    },
  },

  /**
   * ⚠️⚠️ THE TWO SENTENCES THE OFFLINE PATH SAYS OUT LOUD, AND THEY ARE THE
   * ONLY TWO IT EVER WILL (C10.1, C10.2, plan task `5c-iv-a`).
   *
   * ⚠️ `notice` IS NOT `ES.api.errors.offline`, AND THE TWO MUST NOT BE MERGED.
   * That one — *"Sin conexión a internet. Intenta de nuevo en un momento."* —
   * is what a FAILED CALL says to somebody who is waiting on it, and the second
   * sentence is an instruction. This one is a standing mark in the corner of a
   * working screen: the app is not asking her to do anything, it is admitting
   * something about itself. C10.1 gives it word for word, and adding *"intenta
   * de nuevo"* to a notice that never blocks anything would be telling a shop
   * to retry a sale that was never at risk.
   *
   * ⚠️⚠️ AND `restored` DOES NOT SAY HOW MANY — C10.2 in the owner's own words.
   * A count is the app talking about its own plumbing: the number is meaningful
   * to us and to nobody standing behind a counter, and a *"3 operaciones"* that
   * ever disagrees with what she remembers selling is worse than no number at
   * all. It also needs no acknowledgement, which is why there is no verb here.
   */
  offline: {
    /** C10.1, word for word. It never blocks and never interrupts. */
    notice: 'Sin conexión a internet',
    /** C10.2, word for word. It fades on its own. */
    restored: 'Tus últimas operaciones ya se guardaron.',
    /** The label on the tap that brushes the notice away for this screen. */
    dismiss: 'Entendido',

    /**
     * ⚠️ `8g`, 2026-10-20 — THE OFFLINE REPORT'S ROUND 3, ruled by the owner
     * (*"Do all the fixes"*). What a card or page says IN PLACE of a spinner
     * that would never stop, or of a *nothing* that is not true, when the read
     * it waits for needs the server and there is no signal. It turns into the
     * figure by itself when the signal returns — no button.
     */
    whenSignal: 'Se ve cuando haya señal',
    /** Te lo compro's door, offline: it does not open a form she cannot send. */
    collectNeedsSignal: 'Para pedir que pasemos necesitas internet',
    /** *Guardar solicitud* while the signal is gone: the request waits, and goes by itself. */
    sendsWithSignal: 'Se envía cuando haya señal',
    /**
     * The FIRST time the signal drops on this phone, the notice says a little
     * more, once (the report's *"Teaching it, quietly"*). Every time after, it
     * is `notice` above.
     */
    firstNotice: 'Sin internet: puedes seguir vendiendo',
    /** Under the first sale's confirmation, once on this phone. */
    firstSale: 'Wera Tienda funciona sin internet: si se va la señal, tus ventas se guardan en el teléfono y se envían solas.',

    /**
     * C11.9 — THE DEAD-LETTER BANNER (5c-iv-b), AND IT IS THE ONE SURFACE IN
     * THIS APP THAT SAYS HOW MANY.
     *
     * ⚠️⚠️ THAT LOOKS LIKE A CONTRADICTION OF `restored` ABOVE AND IS NOT, SO
     * IT IS WRITTEN DOWN RATHER THAN LEFT TO BE RE-ARGUED. The toast's count is
     * refused because it is shown to EVERYBODY about writes that are FINE — the
     * app talking about its own plumbing to a person at a counter. This one is
     * shown only to a manager (§2.7, 1.3a, C10.5) about writes that will never
     * land without us, and the count is the entire reason it exists: it is what
     * turns *"something went wrong"* into a thing somebody can ask us to fix.
     *
     * ⚠️ IT NAMES NO CAUSE AND NO DOCUMENT. No `error_code`, no list, no
     * *"venta"* or *"compra"* — C10.5 keeps the rejected write itself out of the
     * shop, and [[users-dont-do-bookkeeping]] is why the sentence stops at how
     * many and how much.
     *
     * ⚠️ AND IT ENDS BY ASKING FOR US, WHICH IS THE ONLY TRUE NEXT STEP.
     * `replay_failed_write` is manager-fenced on the server (`0030`) and run by
     * hand, one row at a time (ruling of 2026-09-05) — so a button here would
     * be a promise this app cannot keep.
     */
    deadLetters: {
      count: (n: number) =>
        n === 1 ? 'Una operación no se guardó' : `${n} operaciones no se guardaron`,
      /** ⚠️ The amount arrives already rendered by `formatMXN` (`R5`). */
      value: (amount: string) => `Valor: ${amount}`,
      hint: (n: number) =>
        n === 1 ? 'Avísanos para recuperarla.' : 'Avísanos para recuperarlas.',
    },
  },

  /**
   * THE TEN UNITS `0001` SEEDS, AS A SHOPKEEPER READS THEM. Plan task 5d-i.
   *
   * ⚠️⚠️ THE CODE AND THE WORD ARE NOT THE SAME STRING, WHICH IS THE WHOLE
   * REASON THIS MAP EXISTS. `0002` calls a quarter kilo `250g`; C3.10 writes the
   * price as `$9.00 / 250 gr`, in the owner's own words. Rendering the code
   * would put database spelling on a shelf label.
   *
   * ⚠️ THE LIST IS CLOSED AND IT IS NOT OURS. `0001`'s comment is explicit —
   * *"users pick from this list; they never define their own factors"* — so
   * there are exactly ten, and an eleventh is a migration before it is a word.
   * `priceLabel` still falls back to the code rather than to nothing, because a
   * unit this map has not learned yet is a price a shopkeeper can still read.
   *
   * ⚠️ THE FACTORS ARE NOT HERE. They come from the `unit` table over the wire
   * (`@/api/catalog`), for the reason `5c-iv-b` recorded: two homes for *how
   * many grams in a kilo* is one home too many.
   */
  /**
   * VENDER — the counter, and every word on the highest-traffic surface in the
   * app. Plan task `5f-ii`.
   *
   * ⚠️ IT REUSES `ES.catalog`'s SEARCH WORDS RATHER THAN SPELLING ITS OWN.
   * C3.1 puts the SAME list on Vender and Comprar as on Productos — *"there are
   * no buy-only or sell-only subsets"* — so *Buscar producto*, *Limpiar* and the
   * three empty states are one set of words about one list. A second spelling
   * here would be two answers to *what is this box for*, drifting apart the
   * first time one of them is reworded.
   *
   * ⚠️⚠️ AND THE TWO AMBER WORDS BELOW ARE WHY `R11` EXISTS. §2.11 fences the
   * `atención` colour to C3.17's unpriced row and gives it no second job, and it
   * says no state is ever announced by colour ALONE — the users are old and the
   * shop is bright. So the colour never travels without one of these.
   */
  /**
   * ⚠️⚠️ WHAT BOTH COUNTERS SAY IDENTICALLY — split out of `sell` by `5g-ii`,
   * and it is §2.8's own sentence applied to the words rather than to the markup:
   * *"three capture screens that feel like distinct modes, sharing one engine
   * underneath."* Comprar draws the same basket, the same stepper and the same
   * emptying question as Vender, so a second copy of `Vaciar carrito` would be two
   * strings that can disagree about one control.
   *
   * ⚠️ WHAT STAYED BEHIND IS WHAT GENUINELY DIFFERS: the verb on the slide, the
   * confirmation after it, and what an unpriced row MEANS on each side — a sale
   * goes through loudly (C3.14) and a delivery is blocked (C3.13), which is two
   * sentences and not one.
   */
  counter: {
    /** C3.4's sticky bar. The one total in this app that is not a day's takings. */
    total: 'Total',
    /**
     * What the bar says under `Total` with nothing rung up yet.
     *
     * ⚠️ THE BAR IS DRAWN ANYWAY, WHICH IS WHY THIS WORD EXISTS. A bar that
     * appeared on the first tap would move the list under a thumb that is
     * already reaching for the second one.
     */
    emptyCart: 'Sin nada en el carrito',
    /** How many products are in the basket — never how many UNITS of them. */
    lines: (n: number) => (n === 1 ? '1 producto' : `${n} productos`),
    /** The `−` and the `+`, to a screen reader. C12.1: never an icon with no word. */
    less: 'Menos',
    more: 'Más',
    /** The quantity box, to a screen reader — the unit is read out beside it. */
    qty: 'Cantidad',
    /** Under the search box at a computer, when the number before the star is past what a line holds. */
    tooMany: 'Hasta 99,999 por producto. Revisa la cantidad.',
    /**
     * ⚠️⚠️ THE WAY OFF THE NUMBER PAD, AND IT IS IN `counter` BECAUSE BOTH SCREENS
     * NEED IT — the owner's own report of 2026-09-25: *"The numerical Keypad isn't
     * easy to hide when you're done typing."*
     *
     * ⚠️ `keyboardType="decimal-pad"` DRAWS NO RETURN KEY ON EITHER PLATFORM, which
     * `nuevo.tsx` measured — so the `returnKeyType="done"` both quantity boxes carry
     * is inert and always was. **This word is the actual exit**, on the bar
     * `InputAccessoryView` draws above the keyboard.
     */
    done: 'Listo',

    /**
     * ⚠️⚠️ `14.1`, LA BÁSCULA — the counter's own number pad, which replaced the
     * phone's on Vender (the owner's ruling of 2026-11-27). It reads like the
     * scale: 7, 3, 0 is *0.730 kg* (`@/cart/bascula`). Its chips are the best
     * guesses, written with the fractions a counter says.
     */
    pad: {
      /** Its one act on a product not yet in the basket. On a line, `done`. */
      add: 'Agregar',
      /** The key that clears the whole figure, and the one that erases a digit. */
      clear: 'Borrar todo',
      erase: 'Borrar',
      /** The owner's and a manager's door to the price sheet, from inside the pad. */
      changePrice: 'Cambiar precio',
      /** `14.3`: Comprar's decimal point, to a screen reader. */
      point: 'Punto',
      /** The pad, to a screen reader. */
      title: (name: string) => `Cantidad de ${name}`,
      /** The line's total while she keys, beside the figure. */
      total: 'Son',
      fraccion: { cuarto: '¼', medio: '½', tresCuartos: '¾' },
    },

    /**
     * ⚠️ `14.2`, LA VITRINA — a product as a tile on the counter, to a screen
     * reader: its name, its price, and what of it is in the basket. The tap that
     * adds one is the tile itself (C3.3), so only `−` is a button of its own.
     */
    tile: {
      /** What of it is in the basket — *en el carrito: 2 pza*. */
      inCart: (qty: string) => `en el carrito: ${qty}`,
      /** The `−` on a tile in the basket. */
      less: (name: string) => `Uno menos de ${name}`,
      /** What a long press does, said once to a screen reader. */
      hint: 'Mantén presionado para escribir la cantidad',
    },

    /**
     * ⚠️⚠️ ADR-035 §2.8's THIRD GUARD — THE MAGNITUDE WARNING (`5f.5`). The amber
     * word beside a line whose quantity or cost is beyond ~3× what this shop
     * usually buys. Which of the three applies is `magnitudeNote`'s
     * (`@/api/magnitude`), never a ternary in a screen.
     *
     * ⚠️ THEY ARE IN `counter` BECAUSE BOTH CAPTURE SCREENS DRAW THEM — the
     * quantity half on Vender and Comprar, the price half on Comprar alone,
     * because a sale has no typed price to get wrong (see that module's header).
     *
     * ⚠️⚠️ *habitual* AND DELIBERATELY NOT *normal*, WHICH IS THE ONE WORD CHOICE
     * HERE THAT IS NOT TASTE. In Spanish *fuera de lo normal* carries a shade of
     * *not right*; *habitual* is purely about how often — it says **this is not
     * what you usually buy** and stops, which is all this guard knows. §2.8 is
     * explicit that the warning never blocks, and C3.9 is why: *precision is the
     * shop's, not ours*. A shopkeeper who really did take three cases this month
     * must not be told she made a mistake.
     *
     * ⚠️ SHORT ENOUGH TO SIT BESIDE A PRICE ON ONE LINE. The rows that carry
     * these are `numberOfLines={1}`, so a sentence would truncate into a
     * half-warning — worse than none.
     */
    outsizedQty: 'Más de lo habitual',
    outsizedPrice: 'Más caro de lo habitual',
    /** Both at once — one cause more often than two (`Outsized`). */
    outsizedBoth: 'Fuera de lo habitual',

    /**
     * ⚠️ C3.5's BASKET SHEET (`5f-iii-a`) — the review before the commit, and
     * one of the three guards §2.8 calls *Error prevention*. Comprar's sheet is
     * the same sheet, which is why these words are here rather than in `sell`.
     */
    cart: {
      /** The sheet's own heading. One word, because the total is right there. */
      title: 'Carrito',
      /** `8g` round 4: the line under it on Comprar — *Don Chuy · 3 productos*. */
      withDetail: (detail: string, count: string) => `${detail} · ${count}`,
      /**
       * ⚠️ WHAT OPENS IT, WRITTEN ON THE BAR RATHER THAN LEFT TO A GUESS. The
       * whole sticky bar is the tap target — a strip the width of the screen —
       * but a strip a shopkeeper has not been told is tappable is a strip she
       * does not tap, and C12.1 refuses a glyph with no word beside it.
       */
      open: 'Ver carrito',
      /** ⚠️ *Cerrar* and not *Volver*: the list was never left. */
      close: 'Cerrar',
      /**
       * ⚠️ ONE LINE, GONE IMMEDIATELY — ruled by the owner 2026-09-17 against a
       * session's own recommendation of a timed *Deshacer*. The recovery is
       * re-adding the item on the list behind this sheet, and a dialog on every
       * removal is book-keeping handed to a shopkeeper (C3.18).
       */
      remove: 'Quitar',
      /**
       * ⚠️ THE WHOLE BASKET, AND THIS ONE KEEPS ITS CONFIRMATION — emptying is a
       * different act from removing one line, and its recovery is not two taps.
       */
      empty: 'Vaciar carrito',
      /**
       * ⚠️ THE QUESTION THE CENTRED BOX ASKS — the owner's own wording, 2026-09-24:
       * *"it should be a separate box in the center of the screen with it's scrim
       * with a confirmation message."* An inline strip at the foot of the sheet was
       * what shipped first and he refused it.
       */
      emptyAsk: '¿Seguro de que quieres vaciar el carrito?',
      /**
       * ⚠️ THE CONFIRM STEP IS A DIFFERENT WORD FROM THE ONE THAT OPENS IT, for
       * `approvals.confirm`'s reason: two taps that read the same are two taps a
       * shopkeeper cannot tell apart afterwards.
       */
      /** `8g`: the line under the question, so the box says what it will take. */
      emptyCount: (n: number) => (n === 1 ? 'Se quita 1 producto.' : `Se quitan los ${n} productos.`),
      emptyConfirm: 'Sí, vaciar',
      emptyCancel: 'Cancelar',
      /**
       * ⚠️ `8g` (2026-10-20), THE OWNER'S WORDING: emptying a CORRECTION is not
       * emptying a cart — the original was voided before it was handed back, so
       * an emptied correction is a document gone for good. The box says so.
       */
      correctionAsk: '¿Vaciar la corrección?',
      correctionGone: (what: string) => `${what} ya se borró. Si vacías el carrito no se vuelve a registrar.`,
      correctionConfirm: 'Vaciar',
      correctionKeep: 'Seguir corrigiendo',
      /** Which document the box is about: *Esta venta*. */
      correctionWhat: { sale: 'Esta venta', purchase: 'Esta compra', waste: 'Esta merma' },
      /**
       * ⚠️ THE WORD THE OWNER'S CONFIRMATION ANIMATION CARRIES — *"another one
       * if we empty the carrito"* (2026-09-21). The motion is `transform` and
       * `opacity` only (§2.11); the WORD is here because motion alone is a
       * state announced without language, which is `R11`'s argument about
       * colour applied to the other channel that has no text in it.
       */
      emptied: 'Carrito vacío',
      /**
       * ⚠️⚠️ A LINE WHOSE PRODUCT HAS LEFT THE CATALOG — a manager retiring it
       * on another phone while this basket is open. `draftOf` refuses the whole
       * basket for it, and this sheet is the ONLY surface that can remove it,
       * because the list behind it is the catalog and the catalog no longer has
       * the row. So it is named rather than hidden.
       */
      gone: 'Ya no está en el catálogo',
      /** What that row is called, since the catalog can no longer say. */
      goneName: 'Producto retirado',
    },
  },

  /**
   * ⚠️ VENDER'S OWN WORDS — what is left once `counter` holds everything Comprar
   * says too. Three things, and each of them is a place the two counters differ
   * on purpose.
   */
  sell: {
    /**
     * ⚠️⚠️ THE AMBER WORD ON A ROW, AND IT IS SHOWN ONLY ON A ROW THAT IS IN THE
     * BASKET — see `vender.tsx` for the argument, which is `5d-ii`'s *"an alarm
     * on a hundred rows is the alarm nobody can silence"* applied rather than
     * overruled. C3.12's dash is still what the price itself reads.
     * ⚠️ IT IS NOT IN `counter` BECAUSE COMPRAR'S EQUIVALENT NAMES A DIFFERENT
     * FACT: here a price is missing from the shelf, there a COST is missing from
     * a delivery note in somebody's hand — and only one of the two blocks.
     */
    noPrice: 'Sin precio',
    /**
     * ⚠️ `5R-k`'s day, the owner's ruling of 2026-10-14: *Sin precio* becomes this
     * for the owner and a manager, who can fix it from the counter. A cashier
     * still reads *Sin precio*: `price_list` is manager-and-above (2026-09-23).
     */
    setPrice: 'Poner precio',
    /** The sheet a tap on a row's price opens, over Vender, for the same two roles. */
    priceSheet: {
      title: (name: string) => `Precio de ${name}`,
      now: (price: string) => `Ahora: ${price}`,
      /** `8g`: the line under the name when the product has no price yet. */
      first: 'Todavía sin precio',
      /** `8g`: the question above the box — asked, never pre-filled. */
      ask: '¿A cómo lo vendes?',
      askAgain: '¿A cómo lo vendes ahora?',
      save: 'Guardar precio',
      /** `8g`: opened by `+` on an unpriced product, saving also puts one in the basket. */
      saveAndAdd: 'Guardar y agregar al carrito',
      cancel: 'Cancelar',
    },
    /**
     * ⚠️ `8g`, THE OWNER'S RULING OF 2026-10-15: a cashier's `+` on a product
     * with no price says why and who can fix it, and nothing goes in the basket.
     */
    refused: {
      title: (name: string) => `${name} no tiene precio`,
      body: 'Solo el dueño o un encargado le pone precio. Lo demás del carrito sí se cobra.',
    },
    /** `8g`: the word under a price on Vender's row — *$45* / *por pza*. */
    per: (unit: string) => `por ${unit}`,
    /** `8g`: the same place on a row with no price, under C3.12's dash. */
    unpriced: 'sin precio',
    /** The same fact about the basket, beside the total the bar is withholding part of. */
    someUnpriced: 'Falta un precio',

    /**
     * ⚠️⚠️ C3.6's SLIDE — *"commit is a SLIDE, not a tap"* (`5f-iii-b`).
     */
    slide: {
      /**
       * ⚠️⚠️ ONE WORD, AND IT IS THE VERB — ruled by the owner 2026-09-24:
       * *"Let's change the legend of the slicer to 'Cobrar' in both cases."*
       *
       * ⚠️ IT REPLACES *Desliza para cobrar* / *Desliza*, AND THE OBJECTION THAT
       * PUT THOSE THERE IS NOW MOOT RATHER THAN OVERRULED. The argument was that
       * a verb alone reads as a button, and a button is what C3.6 refused: a
       * thumb that brushes one has committed a sale. **In the same message he
       * made the track TAPPABLE** — a tap opens the basket — so the control is
       * now honestly both, and the word no longer has to carry the instruction.
       * ⚠️ **What still stops a brush committing a sale is `COMMIT_AT`**, not
       * the wording, and that has not changed.
       */
      word: 'Cobrar',
      /**
       * To a screen reader, which has no track to look at and no thumb to see
       * move (C12.1). ⚠️ It names BOTH gestures, because the control has two.
       */
      label: 'Cobrar — desliza para confirmar la venta, o toca para ver el carrito',
      /**
       * ⚠️⚠️ THE SAME CONTROL INSIDE THE SHEET, WHERE A TAP NO LONGER NAVIGATES —
       * ruled 2026-09-25: *"do not close the carrito."* A screen reader is the one user
       * for whom the two surfaces are otherwise indistinguishable, so the sentence that
       * promised *toca para ver el carrito* may not be read out where that is no longer
       * true (C12.1).
       */
      labelInCart: 'Cobrar — desliza para confirmar la venta',
    },

    /**
     * ⚠️⚠️ THE SALE'S OWN CONFIRMATION — the first of the owner's two animations
     * (2026-09-21), and it fires when the sale enters the QUEUE, never when the
     * server answers. See `vender.tsx`.
     */
    sold: 'Venta registrada',
  },

  /**
   * ⚠️⚠️ COMPRAR — plan task `5g-ii`, and every word here is about something
   * Vender does not have: a counterparty, a cost somebody types, and a commit
   * that REFUSES.
   */
  buy: {
    /** The picker's own heading, once it is open. */
    pickProvider: 'Comprando a',
    /** ⚠️ *Cerrar* and not *Cancelar*: closing the picker chooses nothing. */
    pickClose: 'Cerrar',
    /**
     * ⚠️⚠️ WHAT THE CATCH-ALL ROW IS FOR, BESIDE ITS NAME — and it is the owner's
     * own sentence of 2026-09-24, kept because the word alone does not carry it:
     * *"we don't have a Provider for that purchase so we buy it from a generic
     * provider… a way to allow the user to make purchases from a non-recurrent
     * provider if he wants."*
     */
    genericHint: 'Para una compra sin proveedor fijo',
    /** The list still coming back. There is no screen at all without it. */
    loadingProviders: 'Cargando proveedores…',
    /**
     * ⚠️⚠️ THE PICKER'S HEADING WHEN IT OPENS THE SCREEN RATHER THAN CHANGING IT —
     * the owner, 2026-09-25: *"When opening Comprar, show a small menu that let's
     * you pick the Proveedor."* It is a question because at that moment nothing has
     * been chosen; `pickProvider` is the same window reopened from the drop-down,
     * where something has.
     */
    pickFirst: '¿A quién le estás comprando?',
    /** Under it, so the window says why it is in the way. One line, no jargon. */
    pickWhy: 'Los costos que verás son los de este proveedor.',

    // ⚠️ THE SORTER PILLS (*Recientes / A-Z*, 2026-09-25) WENT WITH ROUND 4's
    // CARD GRID (2026-10-16): one order — this provider's, most recent first —
    // and the search for anything else. `sortedForBuying` keeps both orders.

    /**
     * ⚠️ THE COST BOX, TO A SCREEN READER AND AS ITS LABEL. *Costo* and not
     * *Precio*: a price is what the shop charges and a cost is what the shop
     * paid, and `purchase_line.unit_price_net_per_base` is the second one.
     */
    cost: 'Costo',
    /**
     * ⚠️⚠️ §2.8's MIDDLE STATE, SAID IN WORDS — *you have bought this, but never
     * from THIS provider.* **It is the state that matters**, and it must be
     * *"visibly distinct from a prefill"*, so the empty box travels with this
     * sentence rather than with a colour alone (`R11`).
     * ⚠️ IT IS THE SAME SENTENCE FOR A BRAND-NEW PRODUCT, because the ADR's own
     * table gives both states the *"same treatment"* — and `memoryState` cannot
     * tell them apart either, which is the honest reason as well as the specified
     * one.
     */
    newPairing: 'Primera vez con este proveedor',
    /**
     * ⚠️ ROUND 4 OF `8g` (2026-10-16): THE SAME SENTENCE WITH THE PROVIDER'S NAME,
     * as the owner's card grid drew it — *Primera vez con Don Chuy*. The generic
     * row keeps `newPairing`: *Primera vez con Genérico* names nobody.
     */
    newPairingWith: (provider: string) => `Primera vez con ${provider}`,
    /**
     * ⚠️ WHEN THE PREFILLED COST WAS PAID — the owner's *"Anterior · hace N días"*,
     * 2026-10-16. `hoy` and `ayer` are not *hace 0 días* and *hace 1 días*, for
     * `dates.waiting`'s reason; `@/format/date` picks which.
     */
    lastBought: {
      today: 'Anterior · hoy',
      yesterday: 'Anterior · ayer',
      daysAgo: (days: number) => `Anterior · hace ${days} días`,
      /** A memory row with no date on it — rare, and still the last cost. */
      undated: 'Anterior',
    },
    /**
     * ⚠️ THE PRICE PILL — the owner's ruling of 2026-10-16 replaced round 4's
     * *Margen $18 / kg*: *"Replace it with simply 'Tu Precio: ' … The user would
     * read and understand himself what's the margin. Colour it depending if the
     * margin is positive or negative, but the phrasing is the same."* So it
     * shows the SHELF price, written exactly as he wrote it, and the margin is
     * only its colour: solid red below the cost.
     */
    yourPrice: (amount: string, unit: string) => `Tu Precio: ${amount} / ${unit}`,
    /** ⚠️ `R11`: the red never travels alone — a screen reader hears it said. */
    belowCost: 'por debajo de lo que te costó',
    /** A product with no shelf price has no margin to show — said, not hidden. */
    noSalePrice: 'Sin precio de venta',
    /**
     * The supplier card — who is delivering, in its own blue. ⚠️ `14.3`: its
     * magnifier left with the search's own box, which is on the counter now.
     */
    supplier: {
      label: 'Te entrega',
      change: 'Cambiar',
    },
    /**
     * ⚠️⚠️ `14.3`, COMPRAR'S PAD — round 4's cost box and stepper moved into it
     * (call 9). Two boxes: what arrived and what it cost, the cost filled with
     * this provider's last one. The question is round 4's cost-first sheet's,
     * kept: *"to add something to the carrito, a price must be entered first."*
     */
    pad: {
      arrived: 'Llegaron',
      ask: '¿Cuánto te costó?',
      /** The two boxes, to a screen reader. */
      arrivedOf: (name: string) => `Lo que llegó de ${name}`,
      costOf: (name: string) => `Costo de ${name}`,
      /**
       * ⚠️ `14.5`, HOW IT ARRIVED (call 10): the switch between the pack and the
       * product's own unit, the box of what one pack holds, and what enters the
       * shop. *Llegaron 2 cajas · Trae cada caja 13 kg · $209.30 por caja*, then
       * *Entran 26 kg · a $16.10 por kg*.
       */
      byPack: 'Cómo llegó',
      loose: { kg: 'Kilos', g: 'Gramos', l: 'Litros', ml: 'Mililitros', pza: 'Piezas', manojo: 'Manojos' },
      holds: (word: string) => `Trae cada ${word}`,
      holdsOf: (word: string, name: string) => `Lo que trae cada ${word} de ${name}`,
      /** Beside *Trae cada caja*: where the figure came from. */
      holdsGuess: 'Aproximado',
      holdsLast: 'La última vez',
      enters: (qty: string, unit: string, price: string, priceUnit: string) =>
        `Entran ${qty} ${unit} · a ${price} por ${priceUnit}`,
      /** A line keyed in packs, on its tile and in the Carrito — *2 cajas de 13 kg*. */
      line: (count: number, word: string, holds: string, unit: string) => `${count} ${word} de ${holds} ${unit}`,
    },
    /**
     * `14.3`: a tile's line under the name — when this provider last brought it,
     * short (`formatLastBoughtShort`: the tag above is the cost), what it cost
     * before once she keyed another, or that he never has.
     */
    tile: {
      today: 'Hoy',
      yesterday: 'Ayer',
      daysAgo: (days: number) => `Hace ${days} días`,
      before: (price: string) => `Antes ${price}`,
      firstTime: 'Primera vez',
      hint: 'Toca para escribir lo que llegó y su costo',
    },
    /**
     * ⚠️ WHERE A PREFILLED FIGURE CAME FROM, KEPT BESIDE THE BOX RATHER THAN
     * REPLACING IT. It stays true after she edits the box, which a label reading
     * *último costo* over an edited field would not — and it is the comparison she
     * actually wants: *they have put it up again.*
     * ⚠️ THE FIGURE IS C3.10's OWN SENTENCE (`memoryFor`'s `price`), so it arrives
     * with its unit and this file never assembles one.
     */
    lastPaid: (price: string) => `Antes ${price}`,
    /**
     * ⚠️ THE AMBER WORD ON A ROW WITH NO COST — `R11`'s companion to the hue, and
     * it names the COST rather than *a price* because the shelf price may be sitting
     * right there and is not the missing number.
     */
    costMissing: 'Falta el costo',
    /**
     * ⚠️⚠️ C3.13's BANNER, AND IT IS THE OPPOSITE OF VENDER'S. A sale with an
     * unpriced line goes through loudly (C3.14); a DELIVERY is **blocked**, because
     * a delivery recorded at no cost is a margin that is wrong for ever and nothing
     * downstream can tell. So this sentence is the reason a control is missing, and
     * it says what to do rather than what happened.
     */
    blocked: (n: number) =>
      n === 1 ? 'Falta el costo de 1 producto' : `Falta el costo de ${n} productos`,

    /**
     * ⚠️ THE SAME SLIDE AND A DIFFERENT VERB. *Registrar* and not *Cobrar*:
     * nobody is paying at this counter, and *Pagar* would be a lie about a
     * delivery that may be on credit.
     */
    slide: {
      word: 'Registrar',
      label: 'Registrar — desliza para confirmar la entrada, o toca para ver el carrito',
      /**
       * ⚠️⚠️ THE SAME CONTROL INSIDE THE SHEET, WHERE A TAP NO LONGER NAVIGATES —
       * ruled 2026-09-25: *"do not close the carrito."* A screen reader is the one user
       * for whom the two surfaces are otherwise indistinguishable, so the sentence that
       * promised *toca para ver el carrito* may not be read out where that is no longer
       * true (C12.1).
       */
      labelInCart: 'Registrar — desliza para confirmar la entrada',
    },
    /**
     * ⚠️ IT FIRES ON **ENQUEUE**, never on the server's reply — `Hecho`'s own
     * rule, and C10.3 is why: the slide must look identical offline.
     */
    recorded: 'Compra registrada',
  },

  /**
   * ==========================================================================
   * DESPERDICIO — the third capture screen. Plan task `6a-i`.
   * ==========================================================================
   * ⚠️⚠️ IT BORROWS `ES.counter` FOR THE BASKET AND SAYS SO, WHICH IS `5g-ii`'s
   * SPLIT APPLIED A THIRD TIME. `Carrito`, `Vaciar carrito`, `Quitar`, `Cerrar`
   * and `N productos` are all `ES.counter`'s, and *"carrito"* over a bin round is
   * not the word somebody would pick from scratch. **It is kept anyway**: a
   * shopkeeper who has learned one control on two screens has learned it on the
   * third, and a third word for one control is the drift `ES.counter` was split
   * out to end. ⚠️ What is HERE is only what genuinely differs — the cause, the
   * verb and the confirmation.
   */
  waste: {
    /** The cause window's heading — reached from the cart's *Otro* since `8l`. */
    pickReason: 'Motivo',
    // ⚠️ `8l` REMOVED `reasonFor`, `pickFirst` and `pickWhy` — the reason-first
    // window's words. The owner ruled the cause a default on the cart's foot.
    /** ⚠️ *Cerrar* and not *Cancelar*: closing the picker chooses nothing. */
    pickClose: 'Cerrar',

    /**
     * ⚠️⚠️ THE FIVE CAUSES AS A SHOPKEEPER READS THEM, KEYED BY THE WIRE VALUE.
     * `@/api/waste`'s header has the whole argument: `public.waste_reason` is the
     * one enum in this schema whose values are Spanish (`0004:49` records the
     * exception), so these keys LOOK like the sentences and are not — they are
     * wire values, the way `'staff'` is.
     *
     * ⚠️ AND THE DIFFERENCE IS VISIBLE IN ALL FIVE: every value is lower-case in
     * the database and every label is capitalised here. **A picker that rendered
     * the enum would show a column of lower-case rows**, which is the smallest
     * possible demonstration of why the indirection is written rather than
     * skipped.
     */
    reason: {
      caducado: 'Caducado',
      'dañado': 'Dañado',
      'merma de preparación': 'Merma de preparación',
      'robo o faltante': 'Robo o faltante',
      'error de captura': 'Error de captura',
    },

    /**
     * ⚠️⚠️ TWO OF THE FIVE CARRY A LINE AND THREE DO NOT — see
     * `@/api/waste`'s `reasonHint`. `0003` argues these two at length in its own
     * comments and leaves the other three to speak for themselves, and that is
     * the right split on a picker too: a hint under an obvious row is furniture.
     */
    hint: {
      /**
       * ⚠️ WHY THEFT AND A MISCOUNT ARE **ONE** VALUE, in `0003`'s own words:
       * *"a count cannot distinguish theft from a miscount, and forcing the
       * operator to guess produces a fiction."* So the row says what it means
       * rather than making her decide which of the two happened.
       */
      'robo o faltante': 'No sabemos a dónde se fue',
      /** ⚠️ THE ONE CAUSE THAT IS NOT A LOSS OFF A SHELF. `0003`: *"the loss is
       *  in the data, not on the shelf."* */
      'error de captura': 'La pérdida está en los datos, no en el estante',
    },

    /**
     * ⚠️⚠️ THE BAR COUNTS PRODUCTS AND SHOWS NO PESO FIGURE, AND THAT IS ÁREA
     * 9's RULING APPLIED RATHER THAN A SIMPLIFICATION — 2026-09-14: *"Números
     * and Desperdicio SHOW WASTE AS QUANTITY AND NOT AS COST OR AS A RATE, until
     * something fixes `0011`."*
     *
     * ⚠️ SO THERE IS NO `Total` HERE AND NO `Falta un precio` EITHER, which is
     * the half a session would leave in by copying Vender's bar. **A shop in the
     * pilot has a deliberately short catalog (C8.2)**, so a peso total on this
     * screen would read `$0.00` for exactly the products most likely to spoil —
     * the one outcome the ruling names as worse than a missing number.
     * ⚠️ The retail value IS still recorded (`waste.total_net`); what is refused
     * is reporting it here.
     */
    counted: 'Se va a tirar',

    slide: {
      /** ⚠️⚠️ `Tirar` SINCE `8l` (2026-10-16) — the owner's approved drawings
       *  name the door, the bar and the slide *Tirar*. It was `Registrar`,
       *  because two of the five causes are not a bin; the door now carries the
       *  word, and the cause beside the slide says which loss it is. */
      word: 'Tirar',
      label: 'Tirar — desliza para confirmar la merma, o toca para ver el carrito',
      /** ⚠️ NO `toca para ver el carrito`: inside the sheet a tap navigates
       *  nowhere (ruled 2026-09-25), and a screen reader is the one user for whom
       *  the two surfaces are otherwise indistinguishable (C12.1). */
      labelInCart: 'Tirar — desliza para confirmar la merma',
    },

    /**
     * ⚠️ `8l` — THE OWNER'S TWO DOORS, 2026-10-16: *Tirar* is for his numbers,
     * *Te lo compro* asks Wera to collect. A cashier never sees the doors: she
     * goes straight to *Tirar* (*"Allow to owners and managers only"*).
     */
    doors: {
      question: '¿Qué hacemos con lo que ya no se vende?',
      tirar: 'Tirar',
      tirarHint: 'Lo sacas y lo anotas. Es para tus números.',
      compro: 'Te lo compro',
      comproHint: 'Wera pasa a tu tienda por lo que ya no vendes y, si se puede, te lo compra.',
      comproClosedHint: 'Wera recoge en tu tienda lo que ya no vendes.',
      inZone: (cp: string) => `Llegamos a tu zona · C.P. ${cp}`,
      outOfZone: (cp: string) => `Todavía no llegamos a tu zona · C.P. ${cp}`,
      /** Ajustes' *Domicilio* is the owner's alone, so a manager is sent to him. */
      noAddressOwner: 'Agrega la dirección de tu tienda en Ajustes',
      noAddressManager: 'Falta la dirección de la tienda. El dueño la agrega en Ajustes.',
      checking: 'Revisando tu zona…',
      /** Back from either mode to the doors. */
      back: 'Volver',
    },

    /**
     * ⚠️ `5R-n`, THE OWNER'S RULING OF 2026-11-17: *"I need to show the Te lo
     * compro and Ofrecer feature marked as proximamente"* — names only, nothing
     * to tap; since his look at `5R-p` (2026-11-22) two shut doors among the
     * doors Merma opens on, beside *Tirar*, each tagged `title` (until then a
     * heading over two grey rows at its foot). *Te lo compro* is `doors.compro`,
     * read rather than respelled. Drawn since `5R-p` turned `PROXIMAMENTE` on
     * (`@/navigation/pausa`).
     */
    proximamente: {
      title: 'Próximamente',
      ofrecer: 'Ofrecer a las cocinas',
    },

    /** ⚠️ `8l`: a line's expiry, under its name — `Caduca hoy`, `Sin fecha`. */
    expires: (day: string) => `Caduca ${day.charAt(0).toLowerCase()}${day.slice(1)}`,
    /** ⚠️ `8l`: the cart's three new questions — per line, and in its foot. */
    expiry: 'Caducidad',
    otherDay: 'Otra…',
    when: '¿Cuándo lo tiraste?',
    reasonTitle: 'Motivo',
    otherReason: 'Otro',
    /** The calendar `Otra…` opens. */
    pickExpiry: '¿Qué día caduca?',


    /**
     * ⚠️ IT FIRES ON **ENQUEUE**, never on the server's reply — `Hecho`'s rule
     * and C10.3's: the slide must look identical offline.
     */
    recorded: 'Merma registrada',
    /** On a computer, with a keyboard. */
    confirmar: 'Confirmar la merma',
    vacio: 'Toca lo que ya no se vende, o escribe su nombre y Enter.',
  },

  /**
   * ⚠️ `8k` (`0059`): *TE LO COMPRO* — what the shop asks Wera to collect, and
   * perhaps buy. The wire values are `@/api/collection`'s; these are the words.
   * ⚠️ `magullado` IS THE WIRE VALUE (`0059`) AND *Mallugado* THE WORD — the
   * owner's ruling of 2026-10-16, the Mexican form a shopkeeper says. The
   * database keeps its spelling; nobody reads it.
   */
  collection: {
    name: 'Te lo compro',
    conditions: {
      bueno: 'Bueno',
      'por caducar': 'Por caducar',
      caducado: 'Caducado',
      magullado: 'Mallugado',
    },
    /** ⚠️ `8l`: under the heading *Empaque*, so the noun is not repeated. */
    packagings: {
      cerrado: 'Cerrado',
      abierto: 'Abierto',
    },
    keepings: {
      ambiente: 'Al ambiente',
      refrigerado: 'Refrigerado',
      congelado: 'Congelado',
    },
    statuses: {
      enviada: 'Enviada',
      confirmada: 'Confirmada',
      recogida: 'Recogida',
      cancelada: 'Cancelada',
      /** ⚠️ `0060`, the owner's 2026-10-16: Wera looked and will not collect it. */
      rechazada: 'Rechazada',
    },
    /** ⚠️ `8l`: the owner's three steps, and what each one asks. */
    steps: ['1 · Qué', '2 · Cuándo', '3 · Guardar'] as readonly string[],
    prefilled: 'Con los datos de tu solicitud anterior. Cambia lo que sea distinto.',
    pickProduct: '¿Qué producto?',
    changeProduct: 'Cambiar producto',
    condition: '¿Cómo está?',
    packaging: 'Empaque',
    keeping: '¿Cómo se guarda?',
    expiry: 'Caduca',
    whichDay: '¿Qué día pasamos?',
    whichTime: '¿A qué hora?',
    /** ⚠️ `0061`: under *¿A qué hora?*, so the missing hours explain themselves. */
    leadHint: 'Pasamos al menos 5 horas después de tu solicitud.',
    /** ⚠️ Option A's three parts of the day (2026-10-16). */
    bands: { manana: 'En la mañana', tarde: 'En la tarde', atardecer: 'Al atardecer' },
    weCome: 'Pasamos',
    when: 'Cuándo',
    where: 'Recogemos en tu tienda',
    notePlaceholder: 'Algo que debamos saber (opcional)',
    next: { que: 'Siguiente: cuándo', cuando: 'Siguiente: revisar', guardar: 'Guardar solicitud' },
    back: 'Atrás',
    saved: 'Solicitud guardada',
    another: 'Otro producto, con los mismos datos',
    tell: 'Avisar a Wera por WhatsApp',
    tellHint: 'Un solo mensaje con todo lo de hoy.',
    yours: 'Tus solicitudes',
    cancel: 'Cancelar',
    cancelAsk: '¿Cancelarla?',
    cancelYes: 'Sí, cancelar',
    cancelNo: 'No',
    /** A product and how much — `Alas de pollo · 2 kg`. */
    amount: (name: string, qty: string, unit: string) => `${name} · ${qty} ${unit}`,
    /** Under *Solicitud guardada* — `Alas de pollo · Mañana · 9:45 a 10:00`. */
    savedLine: (title: string, slot: string) => `${title} · ${slot}`,
    /** A request's three answers and its expiry, as tags on the review card. */
    expiresTag: (day: string) => `Caduca ${day.charAt(0).toLowerCase()}${day.slice(1)}`,
    /** ⚠️ The calendar's way out — closing it chooses nothing. */
    close: 'Cerrar',
    /** A pickup as one phrase — `Mañana · 9:45 a 10:00`. */
    slotShort: (day: string, from: string, to: string) => `${day} · ${from} a ${to}`,
    /** And in the box under the picker — `Mañana viernes 17, entre 9:45 y 10:00`. */
    slotLong: (day: string, from: string, to: string) => `${day}, entre ${from} y ${to}`,
    /** ⚠️ THE ONE MESSAGE, the owner's *"Un solo mensaje con todo lo de hoy"*. */
    whatsapp: {
      item: (title: string, condition: string, slot: string) => `• ${title} · ${condition} · ${slot}`,
      message: (shop: string, items: readonly string[], where: string) =>
        [`Hola Wera, soy de ${shop}. Hoy les pedí que recojan:`, ...items, where === '' ? '' : `En ${where}.`]
          .filter((line) => line !== '')
          .join('\n'),
    },
    outsideArea: 'Todavía no llegamos a tu zona.',
    /** The refusals `0059` names (`TD008`–`TD010`). */
    errors: {
      noAddress: 'Falta la dirección de tu tienda. Agrégala en Ajustes.',
      outsideArea: 'Todavía no recogemos en tu código postal.',
      tooLateToCancel: 'Ya está confirmada. Para cancelarla escríbenos por WhatsApp.',
      /** ⚠️ `0061` (`TD011`): the owner's five hours, said as the rule it is. */
      tooSoon: 'Pasamos al menos 5 horas después de tu solicitud. Elige una hora más tarde.',
      /** ⚠️ `8m`: a photo did not reach Wera, so the request was not sent either. */
      photoUpload: 'No se pudo enviar la foto. Revisa tu señal e intenta de nuevo.',
    },
    /** ⚠️ `8m`, the owner's canvas: a thumbnail per photo, then *📷 Otra foto*. */
    photo: {
      take: 'Tomar foto',
      another: 'Otra foto',
      remove: 'Quitar esta foto',
      thumb: (n: number) => `Foto ${n}`,
      denied: 'Para tomar fotos, permite la cámara en los ajustes del teléfono.',
      failed: 'No se pudo tomar la foto. Intenta de nuevo.',
    },
  },

  /**
   * ⚠️ `14.5`: THE PACKS A PRODUCT ARRIVES IN — `PACK_WORDS`' codes, one and many
   * (*1 caja*, *2 cajas*). A code the database adds later and this build does not
   * know is read as loose (`packOf`), never shown as a code.
   */
  packs: {
    caja: { one: 'caja', many: 'cajas' },
    costal: { one: 'costal', many: 'costales' },
    bulto: { one: 'bulto', many: 'bultos' },
    reja: { one: 'reja', many: 'rejas' },
    docena: { one: 'docena', many: 'docenas' },
    paquete: { one: 'paquete', many: 'paquetes' },
    manojo_grande: { one: 'manojo grande', many: 'manojos grandes' },
  },

  units: {
    kg: 'kg',
    g: 'gr',
    '500g': '500 gr',
    '250g': '250 gr',
    '100g': '100 gr',
    l: 'l',
    ml: 'ml',
    '500ml': '500 ml',
    '100ml': '100 ml',
    pza: 'pza',
    manojo: 'manojo',
  },

  /**
   * PROVEEDORES — WHO THE SHOP BUYS FROM. Plan task `6b`, and this block held
   * exactly one key until that row was taken: §2.8 put a row to Proveedores on
   * Inicio in `5d-iv-b` and drew it DEAD, so the module's word was needed a step
   * before its room was.
   *
   * ⚠️⚠️ THE CREATE DOOR IS A ROW AND NOT A BUTTON, AND THAT IS THE OWNER'S
   * RULING OF 2026-09-23 APPLIED A SECOND TIME RATHER THAN A DESIGN THIS TASK
   * INVENTED. He removed `Agregar` from Productos in his own words — *"this
   * allows us to discard partially duplicate product creation"* — and a provider
   * directory has the SAME failure and a harder version of it:
   * `provider_name_unique` is on `normalized_name` (`0002`), so *Bodega Centro*
   * and *Bodega del Centro* are two rows the database is perfectly happy with,
   * and a shop that accumulates both has two price memories for one supplier and
   * `provider_price_memory` splits down the middle. **He searches, he is shown
   * every supplier he already has under that name, and only then does the typed
   * name become a row with `create.row` under it.**
   *
   * ⚠️⚠️ THERE IS NO *Eliminar* IN THIS BLOCK AND THERE CANNOT BE ONE: `0002`
   * gives `provider` no DELETE policy at all, and `provider_protect_generic`
   * additionally raises `restrict_violation` on the generic row. So the word is
   * `edit.retire` — *Quitar proveedor* — and it is `is_active` false, which is
   * `producto/[id]`'s treatment of the identical absence one table over.
   *
   * ⚠️ AND THE WORDS A CASHIER WOULD NEED FOR A REFUSED WRITE DO EXIST HERE,
   * unlike `ES.catalog.create`, which deliberately has none. `canWriteProviders`
   * keeps the controls off her screen — but it does NOT keep her off the screen,
   * because `provider_select` admits every member of the shop (`0002`) and she is
   * the person who may need to ring a supplier. `errors.notAllowed` is what a
   * manager demoted mid-shift sees on a form she had already opened.
   */
  /**
   * ⚠️ `8g` (2026-10-20) — THE TWO QUESTIONS ASKED BEFORE WORK IS THROWN AWAY,
   * the owner's wording (*"wording is fine"*). Asked only when something was
   * typed; with nothing typed the screen leaves without a word.
   */
  leave: {
    request: {
      title: '¿Salir sin enviar la solicitud?',
      body: 'Se va a borrar lo que llevas capturado.',
      keep: 'Seguir aquí',
      go: 'Salir y borrar',
    },
    unsaved: {
      title: '¿Salir sin guardar?',
      body: 'Se van a perder los cambios.',
      keep: 'Seguir editando',
      go: 'Salir sin guardar',
    },
  },

  /**
   * ⚠️ `8g` — THE STRIP A COUNTER SHOWS WHILE IT HOLDS A CORRECTION, so a cart
   * that came back from *Corregir* is never mistaken for a new one: *Corrigiendo
   * la venta de ayer, 20:41 · $45*.
   */
  correcting: {
    line: (kind: 'sale' | 'purchase' | 'waste', day: string, time: string, amount: string | null) => {
      const what =
        kind === 'sale' ? `la venta ${day}` : kind === 'purchase' ? `la compra ${day}` : `lo que se tiró ${day}`;
      return `Corrigiendo ${what}, ${time}${amount === null ? '' : ` · ${amount}`}`;
    },
    /** *de hoy*, *de ayer*, *del 14 de octubre* — or, for a write-off, *hoy*, *ayer*, *el 14 de octubre*. */
    day: (kind: 'sale' | 'purchase' | 'waste', ago: number, date: number, month: string) => {
      const bare = ago === 0 ? 'hoy' : ago === 1 ? 'ayer' : `el ${date} de ${month}`;
      if (kind === 'waste') return bare;
      return ago === 0 ? 'de hoy' : ago === 1 ? 'de ayer' : `del ${date} de ${month}`;
    },
    cancel: 'Cancelar corrección',
    /** When the original's time could not be read — still a correction, said plainly. */
    bare: 'Corrigiendo una nota',
  },

  providers: {
    title: 'Proveedores',
    /** ⚠️ *Volver* and not *Cerrar*: a pushed screen, `ES.catalog.back`'s word
     *  for `productos.tsx`'s reason — this is somewhere you went into. */
    back: 'Volver',
    /**
     * The placeholder in the box above the list.
     *
     * ⚠️⚠️ IT EXISTS BECAUSE `Buscador` USED TO SPELL `ES.catalog.search` INSIDE
     * ITSELF, and this is `R16` rather than a tidy-up: the difference between the
     * copies becomes a PROP. Four screens search the catalog and pass that word;
     * this one searches suppliers. ⚠️ The prop is REQUIRED and carries no default
     * — a default of *Buscar producto* on a box drawn over a list of suppliers is
     * the stale-word defect with nothing able to see it.
     */
    search: 'Buscar proveedor',

    /**
     * ⚠️ THE LINE UNDER THE GENERIC ROW, AND IT IS THE ONLY ROW ON THIS SCREEN
     * THAT CARRIES ONE. `0039` seeds it as *Genérico* and F6 makes it Comprar's
     * default; its NAME therefore comes from the database like every other row's,
     * and what needs saying is what it is FOR. Without this line it reads as a
     * supplier somebody named badly.
     */
    genericNote: 'Para lo que compras sin proveedor fijo',
    /**
     * ⚠️ `8g` (2026-10-20) — a supplier's page and the list's second line. No
     * sentence explains either: the owner's ruling (*"better for things to be
     * intuitive"*).
     */
    page: {
      call: 'Llamar',
      chat: 'WhatsApp',
      edit: 'Editar',
      month: 'Este mes',
      monthLine: (deliveries: number, ago: string) =>
        `${deliveries === 1 ? '1 entrega' : `${deliveries} entregas`} · la última ${ago}`,
      monthNone: 'Nada este mes',
      lastVisit: (ago: string) => `La última entrega: ${ago}`,
      brought: 'Lo que te trae',
      broughtLast: (amount: string, perUnit: string) => `La última vez: ${amount} ${perUnit}`,
      /** ⚠️ The change against the delivery before, in pesos — never a percentage. */
      change: (centavos: number, amount: string) => (centavos > 0 ? `+${amount}` : centavos < 0 ? `−${amount}` : '='),
      ago: (days: number) =>
        days <= 0
          ? 'hoy'
          : days === 1
            ? 'ayer'
            : days < 14
              ? `hace ${days} días`
              : days < 31
                ? `hace ${Math.floor(days / 7)} semanas`
                : 'hace más de un mes',
      /** The list's line under a name: *Hace 3 días · $3,030 este mes*. */
      rowLine: (ago: string, month: string | null) => {
        const when = ago.charAt(0).toUpperCase() + ago.slice(1);
        return month === null ? when : `${when} · ${month} este mes`;
      },
    },

    create: {
      /** ⚠️⚠️ THE LEGEND UNDER THE CREATE ROW — the only door into this form, and
       *  `ES.catalog.create.row`'s ruling applied to suppliers. ⚠️ Title case is
       *  the owner's own spelling, like `Crear Nuevo Producto`. */
      row: 'Crear Nuevo Proveedor',
      /** The room's name. */
      title: 'Nuevo proveedor',
      /** ⚠️ *Cancelar* and not *Volver*, `ES.catalog.create.cancel`'s reason:
       *  this screen holds typing that will be thrown away. */
      cancel: 'Cancelar',
      submit: 'Guardar proveedor',
      working: 'Guardando…',
      /** The way off the keyboard. `ES.catalog.create.done`'s word. */
      done: 'Listo',
      /**
       * ⚠️ `8g`, 2026-10-23 — the button under the search box, the owner's ask:
       * *"We will need a Crear Nuevo Proveedor option in that screen."* His
       * spelling, the create row's words.
       */
      button: 'Crear Nuevo Proveedor',
      /** Under the name box, while it looks like suppliers she already has. */
      similar: '¿Es alguno de estos? Ya los tienes:',
      /** To a screen reader, each of them: open that supplier instead. */
      openSimilar: (name: string) => `Abrir ${name}`,
    },

    edit: {
      /** The room's name. ⚠️ The supplier's own name is the subtitle under it,
       *  because *Editar* alone does not say WHICH supplier is open — exactly
       *  `ES.catalog.edit.title`'s arrangement. */
      title: 'Editar proveedor',
      cancel: 'Cancelar',
      submit: 'Guardar cambios',
      working: 'Guardando…',
      done: 'Listo',

      /**
       * ⚠️⚠️ *Quitar* AND NOT *Eliminar*, AND THE WORD IS THE TRUTH RATHER THAN A
       * SOFTENING. `0002` gives `provider` no delete policy, so nothing is
       * deleted: the row leaves the directory and Comprar's picker, and every
       * delivery ever recorded against it stays in the ledger and in
       * `provider_price_memory`. *Eliminar* would promise a removal the database
       * refuses to perform.
       */
      retire: 'Quitar proveedor',
      /**
       * ⚠️⚠️ IT GETS A CONFIRMATION AND `Guardar cambios` DOES NOT, which is
       * `producto/[id]`'s rule: a rename is re-typed in two taps, and a supplier
       * removed by a mis-tap looks exactly like a deletion to the person who made
       * it. ⚠️ The two sentences say the two halves separately — what goes, and
       * what stays — because *"se quitará"* alone is the sentence a shopkeeper
       * reads as *my purchase history is gone*.
       */
      retireAsk: '¿Quitar este proveedor?',
      retireOnce: 'Ya no aparecerá al registrar una compra. Las compras que ya registraste no cambian.',
      /** ⚠️ NO WAY BACK, STATED RATHER THAN APOLOGISED FOR — the owner's ruling
       *  of 2026-09-23 about a retired product, and this screen offers no
       *  *Reactivar* for the same reason it offers no *Eliminar*: see
       *  `providerDirectory.ts`'s header, which parks the question for him. */
      retireConfirm: 'Quitar',
      retireWorking: 'Quitando…',
      retireKeep: 'Conservar',

      /**
       * ⚠️ WHAT AN UNTOUCHED FORM DOES, SAID ONCE — `ES.catalog.edit.priceKeep`'s
       * arrangement. Every box on this form starts holding what the shop already
       * has, so *save with nothing changed* is a legitimate gesture and it must
       * not look like a failure.
       */
      nothing: 'No cambiaste nada.',
    },

    /**
     * ⚠️ ONE SET OF LABELS FOR BOTH FORMS, WHICH IS THE OPPOSITE OF
     * `ES.catalog`'s ARRANGEMENT AND IS DELIBERATE. Over there the create form
     * and the edit form ask for genuinely different things — a family and a unit
     * on one, a new price on the other — so two sets of labels carry two
     * different meanings. Here the four fields are the same four columns in the
     * same order, and two spellings of *Teléfono* would be the stale-duplicate
     * defect waiting for one of them to be edited.
     */
    fields: {
      nameLabel: 'Nombre',
      /** ⚠️ AN INSTRUCTION AND NOT AN EXAMPLE, which is the hint ruling of
       *  2026-09-23: a real supplier name sitting in the box is indistinguishable
       *  from a supplier name somebody typed. */
      nameHint: 'Escribe el nombre del proveedor',

      contactLabel: 'Contacto',
      contactHint: 'Escribe con quién hablas ahí',

      phoneLabel: 'Teléfono',
      phoneHint: 'Escribe el teléfono',

      addressLabel: 'Dirección',
      addressHint: 'Escribe la dirección',

      /**
       * ⚠️⚠️ THREE OF THE FOUR COLUMNS ARE NULLABLE IN `0002` AND THE FORM SAYS
       * SO, because the alternative is a shopkeeper inventing a phone number to
       * get past a box. Only `name` is `not null` — and it also carries
       * `provider_name_not_blank`, so a name of spaces is refused by the database
       * as well as by `checkProvider`.
       */
      optional: 'Opcional',
      /** ⚠️ WHAT AN EMPTY COLUMN READS AS ON THE DETAIL SCREEN. C3.12's dash,
       *  pointed at a contact rather than at a price: *nothing here* and *not
       *  loaded yet* must not look the same, and the loading state is a sentence
       *  of its own in `empty`. */
      blank: '—',
    },

    /**
     * What this screen refuses BEFORE it asks the database — keys and never
     * Spanish at the call site (`R4`, `ES.catalog.editIssues`' shape).
     */
    issues: {
      /** `provider_name_not_blank` says the same thing in SQL. A form that let
       *  this through would trade a sentence for a `23514` nobody can act on. */
      nameBlank: 'Escribe el nombre del proveedor.',
      /**
       * ⚠️⚠️ THE LOCAL CHECK AND `errors.duplicate` ARE THE SAME SENTENCE ON
       * PURPOSE, `ES.catalog.errors.duplicate`'s argument: it is one fact
       * arriving from two sides, and the local half CANNOT be complete — it
       * cannot see a supplier added on another phone, nor a RETIRED one, which
       * `providersFrom` drops and the unique index still counts.
       */
      duplicate: 'Ya tienes un proveedor con ese nombre. Usa otro.',
    },

    errors: {
      /** `23505` on `provider_name_unique` — and the constraint is on
       *  `normalized_name`, so this fires on a name that merely FOLDS to one she
       *  already has. `issues.duplicate`'s sentence, for its reason. */
      duplicate: 'Ya tienes un proveedor con ese nombre. Usa otro.',
      /**
       * ⚠️⚠️ `42501`, AND IT IS NOT *"tu sesión se cerró"* — `ES.catalog.errors.notAllowed`'s
       * measured argument one table over. `provider_insert` is
       * `has_role(…, 'manager')`, so this is a cashier being refused and sending
       * her to sign in again would be a loop with no end in it.
       * ⚠️⚠️ AND ON AN **UPDATE** IT IS NOT A 42501 AT ALL: `provider_update`'s
       * `using` clause makes the row INVISIBLE, so PostgREST answers **200 with
       * `[]`** and only `.single()` turns that into something an app can act on
       * ([[rls-update-refusal-is-a-200]]). `patchProvider` asks for the row back
       * for exactly that reason, and this is the sentence it maps the empty
       * answer to.
       */
      notAllowed: 'Solo el dueño o un encargado puede cambiar los proveedores.',
      /**
       * ⚠️ `restrict_violation` FROM `provider_protect_generic` — the generic row
       * being demoted or deleted. `canRetire` makes it unreachable, so reaching
       * it is OUR mistake deployed, and this says so rather than dressing it up.
       */
      generic: 'Este proveedor no se puede quitar.',
      /** ⚠️ THE HONEST CATCH-ALL FOR A ROW WE SHOULD NEVER HAVE SENT — `23514`
       *  from the blank-name check, a `23503` from a workspace that is not hers.
       *  `checkProvider` makes both unreachable; dressing a deployed mistake in a
       *  helpful sentence hides the one class of failure that must be fixed
       *  rather than retried. `ES.catalog.errors.rejected`'s argument. */
      rejected: 'No pudimos guardar este proveedor. Inténtalo de nuevo.',
      /** ⚠️ THE DETAIL READ CAME BACK EMPTY — a supplier retired on another phone
       *  while this one held the row, which is not an error and must not read as
       *  one. */
      missing: 'Este proveedor ya no está.',
    },

    /**
     * The one line the list shows when it has no rows — three different facts
     * kept apart, `ES.catalog`'s `catalogLine` arrangement.
     */
    empty: {
      loading: 'Cargando proveedores…',
      /**
       * ⚠️⚠️ IT IS UNREACHABLE IN A SHOP `onboard_workspace` CREATED, AND IT IS KEPT
       * DELIBERATELY — the *dead, not wrong* argument `@/api/providers` makes about
       * `MemoryState.unreadable`. The generic row is seeded and `providersFrom` keeps
       * it whatever `is_active` says, so an empty box always matches at least one
       * supplier. ⚠️ **What it is NOT is the sentence a broken read shows**:
       * `providerLine` puts `failed` first, precisely so that *we could not ask* never
       * wears the words *there are none*. It exists because *always at least one* is a
       * claim about the SEED, and a list that trusted the seed would render nothing at
       * all the day a shop somehow had none.
       */
      none: 'Todavía no tienes proveedores.',
      /** ⚠️ NO *Crear Nuevo Proveedor* IS DRAWN FOR A CASHIER, so she is the only
       *  person who can reach this line: for a manager, a search that matches
       *  nothing IS the create row. */
      noMatch: 'Ningún proveedor con ese nombre.',
    },
  },

  /**
   * INICIO — §2.8's Home row, and the two numbers that sit above anything
   * tappable. Plan task `5d-iv-b`.
   *
   * ⚠️⚠️ THE MODULE WORDS ARE NOT HERE AND MUST NOT BE COPIED HERE. Vender,
   * Comprar and Desperdicio are `ES.tabs`; Productos is `ES.catalog.title`.
   * Inicio is a SECOND door onto rooms that already have names, and a second
   * spelling of a room's name is the stale-duplicate defect this repository has
   * recorded seven times — in the form where the tab says one word and the card
   * beneath it says another.
   *
   * ⚠️ NOTHING HERE DRESSES UP A ZERO, AND THAT IS ROUTED RATHER THAN DECIDED.
   * Nothing in this app writes a sale until `5f`, so every phone reads `$0.00`
   * and `0 ventas` today. Whether that reads as a quiet morning or as a broken
   * app is a question for the owner ON THE TASK THAT CREATES THE FIRST SALE —
   * asking it now is the `5c-iv-b` mistake the ruling of 2026-09-22 named.
   */
  home: {
    /**
     * The word over the figure. ⚠️ IT IS THE DAY AND NOT THE MONEY: *Hoy*
     * says which rows the number counts, which is the only thing about it a
     * shopkeeper could get wrong. *Ventas de hoy* would repeat the line
     * underneath it.
     */
    today: 'Hoy',
    /**
     * The count, under the figure. ⚠️ SINGULAR AND PLURAL, like
     * `offline.deadLetters.count` — *1 ventas* on the screen she opens between
     * customers is the app looking unfinished at the one number it is sure of.
     */
    sales: (n: number) => (n === 1 ? '1 venta' : `${n} ventas`),

    /**
     * ⚠️⚠️ THREE LINES FOR THREE DIFFERENT FACTS, AND THE DISTINCTION IS THE
     * ONE THE OWNER FOUND ON HIS OWN PHONE ON 2026-09-22. A read in flight, a
     * read that failed and a read that came back unparseable are not the same
     * thing, and `useToday` reports all three separately for exactly this.
     * ⚠️ The failed case is not in this block: it is `ES.api.errors`, chosen by
     * `apiErrorKey`, because *sin conexión* is the same sentence everywhere.
     */
    loading: 'Cargando…',
    /**
     * ⚠️⚠️ WHAT STANDS WHERE THE PESO FIGURE WOULD BE WHEN THERE IS NONE TO
     * SHOW — in flight, failed, or a row that would not parse. It is C3.12's
     * character and it is NOT `ES.catalog.noPrice`: that dash means *nobody has
     * answered this question yet* and this one means *we could not ask*. Two
     * facts, two keys, the way `ES.family.back` is its own word beside
     * `ES.catalog.back`. ⚠️ A `$0.00` here would be a number she carries to her
     * till on a phone that never reached the database.
     */
    noFigure: '—',
    /**
     * ⚠️ THE FIGURE IS WITHHELD RATHER THAN SHRUNK (`takingsFrom`), so this is
     * what stands in its place — and it says the total is missing rather than
     * naming a column or a parse. [[users-dont-do-bookkeeping]]: she cannot act
     * on *a numeric came back as a double*, and she can act on *do not trust
     * this against the till*.
     */
    partial: 'No pudimos mostrar el total de hoy.',

    /**
     * ⚠️⚠️ PROVEEDORES IS DRAWN AND IS PLAINLY DEAD, WHICH IS `5d-iii`'s RULE
     * APPLIED TO A DOOR RATHER THAN TO A BUTTON. §2.8 puts the row here and the
     * screen behind it is `6b`, unbuilt — so the row exists because a shopkeeper
     * should see what is coming, and it says so, because a door that looks live
     * and opens onto nothing is worse than one that is obviously not built.
     */
    notYet: 'Todavía no está lista.',

    /**
     * ⚠️⚠️ `8g`, THE OWNER'S INICIO OF 2026-10-16 — the hooks he left switched on
     * in the playable page: the total that rolls, *tu mejor viernes*, *la racha*,
     * *lo último en vivo*, the savings and the next pickup, over option B's
     * three coloured doors, and every other room in *Más*.
     */
    seeNumbers: 'Ver Números',
    record: {
      /** *Tu mejor viernes: $3,450 · faltan $2,210* — the weekday is `ES.dates.weekdays`'. */
      best: (weekday: string, amount: string, left: string) => `Tu mejor ${weekday}: ${amount} · faltan ${left}`,
      broken: (weekday: string, before: string) => `¡Récord de ${weekday}! Antes era ${before}`,
      toast: (weekday: string) => `¡Récord de ${weekday}!`,
    },
    streak: {
      days: (n: number) => (n === 1 ? '1 día seguido' : `${n} días seguidos`),
      sub: 'vendiendo con Wera Tienda',
      milestone: (n: number) => `¡${n} días seguidos vendiendo con Wera Tienda!`,
    },
    feed: {
      seeAll: 'Ver todo',
      more: (name: string, n: number) => `${name} y ${n} más`,
      none: 'Todavía no hay ventas esta semana.',
    },
    pickup: {
      title: 'Próxima recolección',
      minutes: (n: number) => `faltan ${n} min`,
      hours: (n: number) => `faltan ${n} h`,
      days: (n: number) => (n === 1 ? 'falta 1 día' : `faltan ${n} días`),
      /** *Mañana · 9:45 a 10:00 · faltan 20 h*. */
      line: (slot: string, until: string) => `${slot} · ${until}`,
    },
    more: 'Más',
    /** ⚠️ The owner's words of 2026-10-16, light and capitalised, as on his page. */
    savings: {
      title: 'Ahorro en compras',
      line: 'Esta semana, comprando más barato que la vez pasada.',
    },
    /** ⚠️ `8n`, the owner's words of 2026-10-16, and his ruling of 10-17: what Wera PAID. */
    rescued: {
      title: 'Rescatado',
      line: 'Que la Wera te compró.',
    },
  },

  /**
   * ⚠️ `8g`, Productos redrawn — the owner's rulings of 2026-10-17: option D (the
   * aisles across the top, list or mosaic), a page for each product, and the one
   * hook he kept, *what you would earn while you type a price*.
   */
  /** The counter with a keyboard, on the computer. */
  teclado: {
    f12: 'F12',
    enter: 'Enter',
    confirmar: 'Confirmar la venta',
    regresar: 'Regresar',
    vacio: 'Toca un producto, o escribe su nombre y Enter.',
    comoVender: 'Para poner dos: 2*cilantro. F12 cobra.',
  },

  /** Comprar on the computer: the supplier's note, copied in a table. */
  nota: {
    columnas: { producto: 'Producto', llegaron: 'Llegaron', costo: 'Costo', precio: 'Tu Precio', importe: 'Importe' },
    masProveedores: 'Más proveedores',
    ultima: (when: string) => `La última, ${when.charAt(0).toLowerCase()}${when.slice(1)}`,
    primera: 'Tu primera compra con este proveedor',
    igual: 'Igual que la última vez',
    suma: 'Suma de la nota',
    comparala: 'Compárala con la del papel.',
    confirmar: 'Confirmar la compra',
    todos: 'Ver todos mis productos',
    soloSuyos: 'Ver solo lo que te trae',
    vacia: 'Busca el producto y apunta cuánto llegó.',
    de: 'de',
    cambiar: (word: string) => `Contar por ${word}`,
    subio: (amount: string) => `Subió ${amount}`,
    bajo: (amount: string) => `Bajó ${amount}`,
    a: (price: string, unit: string) => `a ${price} por ${unit}`,
    quitar: (name: string) => `Quitar ${name} de la nota`,
    subieron: 'Te subieron',
    revisar: 'Toca uno para revisar su precio.',
    deA: (before: string, now: string, unit: string) => `De ${before} a ${now} por ${unit}`,
  },

  /** Her own list of products, pasted or from a file, on the computer. */
  suLista: {
    traer: 'Traer mi lista',
    pega: 'Pega aquí tus productos',
    pegaTexto: 'De Excel, de otra app o escritos: nombre y precio, uno por renglón.',
    pegaTelefono: 'De un mensaje, de tus notas o de Excel: nombre y precio, uno por renglón.',
    archivo: 'Abrir un archivo',
    archivoTexto: 'De Excel (.xlsx) o CSV',
    archivoMal: 'No pudimos leer ese archivo. Ábrelo, copia tus productos y pégalos aquí.',
    ejemplo: 'Tortilla de maíz 24 kg\nServilletas 18 pza',
    asiQuedan: 'Así quedan',
    vacia: 'Aquí vas a ver cómo queda cada producto antes de guardar.',
    sinUnidad: 'Los que no dicen se venden por:',
    antes: (price: string) => `Antes ${price}`,
    estado: {
      nuevo: 'Nuevo',
      cambia: 'Cambia de precio',
      igual: 'Ya lo tienes',
      sinPrecio: 'Le falta el precio',
      ilegible: 'No se entiende el precio',
      otraUnidad: 'Lo vendes por otra unidad',
      retirado: 'Lo quitaste de tus productos',
      repetido: 'Está dos veces',
      dudoso: '¿Cuál es?',
    },
    /** Hers is written another way, by an accent. */
    esTu: (nombre: string) => `Es tu ${nombre}`,
    /** *18 nuevos · 4 cambian de precio · 2 se quedan fuera*. */
    nuevos: (n: number) => (n === 1 ? '1 nuevo' : `${n} nuevos`),
    cambian: (n: number) => (n === 1 ? '1 cambia de precio' : `${n} cambian de precio`),
    fuera: (n: number) => (n === 1 ? '1 se queda fuera' : `${n} se quedan fuera`),
    crear: (n: number) => (n === 1 ? 'Crear 1 producto' : `Crear ${n} productos`),
    cambiar: (n: number) => (n === 1 ? 'Cambiar 1 precio' : `Cambiar ${n} precios`),
    guardar: 'Guardar mi lista',
    cancelar: 'Cancelar',
    listo: (n: number) => (n === 1 ? '1 producto nuevo.' : `${n} productos nuevos.`),
    aMedias: 'No se guardó completa. Toca otra vez para terminar.',
  },

  /** The computer's Inicio, and the first screen of a new shop there. */
  inicioAncho: {
    rapido: 'Más rápido aquí que en el teléfono',
    puertas: {
      precios: { titulo: 'Cambiar precios', texto: 'Muchos de una vez, en una tabla' },
      letreros: { titulo: 'Imprimir letreros', texto: 'Con el precio que ya tienes' },
      nota: { titulo: 'Copiar una nota', texto: 'Lo que te trajo un proveedor' },
    },
    tusProductos: 'Tus productos',
    tusProductosTexto: 'Quita lo que no vendes. Sus precios los cambias después, todos juntos.',
    eligeGiro: 'Elige qué vendes y aquí aparecen tus productos.',
    abrirCon: (n: number) => (n === 1 ? 'Abrir mi tienda con 1 producto' : `Abrir mi tienda con ${n} productos`),
  },

  /** The price signs, on the computer (`@/letreros/hoja`). */
  letreros: {
    pestanas: { lista: 'Lista', letreros: 'Letreros' },
    /** What the price is for, on the sign itself. */
    unidad: {
      kg: 'el kilo',
      g: 'el gramo',
      '500g': 'medio kilo',
      '250g': 'el cuarto',
      '100g': 'los 100 gramos',
      l: 'el litro',
      ml: 'el mililitro',
      '500ml': 'medio litro',
      '100ml': 'los 100 ml',
      pza: 'la pieza',
      manojo: 'el manojo',
    },
    lista: 'Lista de precios',
    deCuales: '¿De cuáles?',
    cambiaron: (n: number) => `Los que cambiaron (${n})`,
    todosEstos: 'Elegir todos estos',
    ninguno: 'Quitar todos',
    tamano: 'Tamaño',
    tamanos: { grande: 'Grande', mediano: 'Mediano', chico: 'Chico', anaquel: 'Para anaquel', lista: 'Lista de precios' },
    porHoja: (n: number) => `${n} por hoja`,
    hastaPorHoja: (n: number) => `Hasta ${n} por hoja`,
    letra: 'Letra',
    letras: { mano: 'A mano', mostrador: 'Mostrador', lisa: 'Lisa' },
    papel: 'Hoja',
    papeles: { blanco: 'Blanca', amarillo: 'Amarilla', naranja: 'Naranja', verde: 'Verde', rosa: 'Rosa' },
    papelNota: 'Se imprime en negro: el color lo pone la hoja.',
    vaquita: 'Con la vaquita de Wera',
    asiSale: 'Así sale la hoja',
    vacia: 'Elige los productos y aquí ves cómo sale la hoja.',
    cuantos: (n: number, hoja: number, hojas: number) => `${n === 1 ? '1 letrero' : `${n} letreros`} · hoja ${hoja} de ${hojas}`,
    anterior: 'Hoja anterior',
    siguiente: 'Hoja siguiente',
    pdf: 'Guardar PDF para la papelería',
    archivo: 'letreros-de-precios.pdf',
    imprimir: 'Imprimir aquí',
    fallo: 'No se pudo preparar la hoja. Intenta de nuevo.',
    guardarYSacar: 'Guardar y sacar sus letreros',
    suLetrero: 'Su letrero',
    sacarlos: 'Sacar sus letreros',
  },

  /** The computer's Productos: every price in a table, and many changed at once. */
  tablaPrecios: {
    columnas: { producto: 'Producto', cuesta: 'Te cuesta', precio: 'Precio', deja: 'Te deja', semana: 'Esta semana' },
    porDebajo: 'Menos de lo que te costó',
    precioDe: (name: string) => `Precio de ${name}`,
    grupo: {
      cambiar: (n: number, todos: boolean) => (todos ? `Cambiar los ${n}:` : `Cambiar estos ${n}:`),
      sentido: { subir: 'Subir', bajar: 'Bajar' },
      medida: { porciento: '%', pesos: '$' },
      cuanto: 'Cuánto',
      ver: 'Ver cómo quedan',
    },
    cambiaste: (n: number) => (n === 1 ? 'Cambiaste 1 precio' : `Cambiaste ${n} precios`),
    ilegibles: (n: number) => (n === 1 ? 'Hay 1 precio que no se entiende.' : `Hay ${n} precios que no se entienden.`),
    verlos: 'Verlos',
    verTodos: 'Ver todos',
    deshacer: 'Deshacer',
    guardar: 'Guardar',
    guardados: (n: number) => (n === 1 ? '1 precio guardado.' : `${n} precios guardados.`),
    teLoTrae: 'Te lo trae',
    verFicha: 'Ver todo',
  },

  products: {
    /** The first aisle, every product. */
    all: 'Todo',
    /** The switch in the band, to a screen reader. */
    asList: 'Ver en lista',
    asMosaic: 'Ver en mosaico',
    /** Cambiar precio's line under the box. */
    earns: (cost: string, amount: string, unit: string) => `Te cuesta ${cost} · ganarías ${amount} por ${unit}`,
    loses: (cost: string, amount: string, unit: string) => `Te cuesta ${cost} · perderías ${amount} por ${unit}`,
    page: {
      /** *Refrescos · por pza*. */
      sub: (aisle: string, unit: string) => `${aisle} · por ${unit}`,
      noPrice: 'Sin precio',
      changePrice: 'Cambiar precio',
      costTitle: 'Te cuesta',
      costWhen: (provider: string, day: string) => `${provider} · ${day}`,
      costNone: 'Todavía no lo has comprado',
      /** When it was last bought — Comprar's *Anterior* is a word for its box, not this one. */
      when: { today: 'hoy', yesterday: 'ayer', daysAgo: (days: number) => `hace ${days} días` },
      earnTitle: 'Ganas',
      loseTitle: 'Pierdes',
      perUnit: (amount: string, unit: string) => `${amount} por ${unit}`,
      perHundred: (n: number) => `${n} de cada $100`,
      weekTitle: 'Esta semana',
      week: (quantity: string, amount: string) => `${quantity} · ${amount}`,
      weekNone: 'No se ha vendido esta semana',
      bestDay: (weekday: string) => `Tu mejor día: el ${weekday}`,
      moreOf: (aisle: string) => `Más de ${aisle}`,
      seeAll: (n: number) => `Ver los ${n}`,
      prices: 'Precios',
      costs: 'Costos',
      edit: 'Editar',
      /**
       * ⚠️ `14.5`: HOW IT ARRIVES, on its page — what Comprar's pad offers at every
       * delivery, changed here by the owner or a manager (call 10).
       */
      arrives: {
        title: 'Te llega',
        packed: (word: string, holds: string, unit: string) => `En ${word} de ${holds} ${unit}`,
        loose: 'Suelto',
        change: 'Cambiar',
        ask: '¿Cómo te llega?',
        looseChoice: 'Suelto',
        save: 'Guardar',
        saving: 'Guardando…',
        failed: 'No se pudo guardar. Revisa tu señal e intenta de nuevo.',
        offline: 'Se puede cambiar cuando haya señal.',
        hint: 'Comprar lo ofrece cuando llega: Llegaron 2 cajas.',
      },
      /** Monday first: the seven bars' letters. */
      days: ['L', 'M', 'M', 'J', 'V', 'S', 'D'],
    },
    /** Editar, for the shop's own product. */
    aisleLabel: 'Pasillo',
    aisleChange: 'Cambiar',
    aisleAsk: '¿A qué pasillo va?',
    /**
     * ⚠️ `8o`: the photo on Crear and Editar — the owner's canvas (*Productos ·
     * la final*, *"As proposed"*): the square, *📷 Tomar foto*, the line under
     * it, and on Editar *Quitar foto*. A product from Wera's catalog has no
     * Editar at all, so none of these is ever drawn on one.
     */
    photo: {
      label: 'Foto',
      take: 'Tomar foto',
      retake: 'Tomar otra foto',
      optional: 'Opcional. Sin foto, lleva sus iniciales.',
      remove: 'Quitar foto',
      /** The product is made; only its photo did not go up. Editar can try again. */
      failedAfterCreate: 'El producto quedó creado, pero la foto no se pudo subir. Tómala otra vez en Editar.',
      failed: 'No se pudo subir la foto. Revisa tu señal e intenta de nuevo.',
      denied: 'Para tomar fotos, permite la cámara en los ajustes del teléfono.',
      cameraFailed: 'No se pudo tomar la foto. Intenta de nuevo.',
      /** The button while a product waits on its photo. */
      saving: 'Subiendo la foto…',
      /** After *El producto quedó creado…*: back to the list, where it blinks. */
      toList: 'Ver en Productos',
    },
  },

  /** Productos — the catalog, read. Plan tasks 5d-i to 5d-iii. */
  catalog: {
    /**
     * C3.12 — A PRODUCT WITH NO PRICE SHOWS A DASH, NEVER `$0.00`.
     * `0008`'s own instruction, and it overrides the Power Apps screen, which
     * showed `Precio: $0.00` on rows nobody had priced. A zero is a price the
     * owner set and sells at; the dash is a question nobody has answered yet.
     */
    noPrice: '—',
    /** C3.10's separator: `$35.00 / kg`. The price is never shown alone. */
    per: '/',

    /** The room's name — the module word, never translated (see this file's header). */
    title: 'Productos',
    /**
     * The way back out. ⚠️ *Volver* and not *Cerrar*: this is a screen you went
     * INTO, where `Ajustes` and `Solicitudes` are sheets you came back FROM.
     */
    back: 'Volver',

    /** The search box's placeholder — and its label to a screen reader. */
    search: 'Buscar producto',
    /**
     * ⚠️ A WORD AND NOT A CROSS. `clearButtonMode` is iOS-only and C1.1 puts two
     * Androids among the pilot's four phones; C12.1 refuses an icon with no word
     * beside it, so the control that works on both is a labelled one.
     */
    clear: 'Limpiar',

    /**
     * ⚠️⚠️ THREE EMPTY STATES AND THEY ARE THREE DIFFERENT FACTS. A shop with a
     * hundred products that mistypes a name must not be told its catalog is
     * empty — she is the merchant C8.2 describes, whose catalog is deliberately
     * incomplete and who is being encouraged to add to it. And a read that has
     * not landed is neither: saying *"no products"* for the second before the
     * rows arrive is a screen that lies on every cold open.
     */
    loading: 'Cargando productos…',
    empty: 'Todavía no hay productos.',
    noMatches: 'Ningún producto coincide con esa búsqueda.',

    /**
     * `Agregar` — THE FORM ITSELF, AND EVERY WORD ON IT. Plan task `5e-ii`, and
     * it is pilot-critical rather than a convenience: C8.2 has the owner seeding
     * the catalog DELIBERATELY SHORT, *"to encourage him to create some on his
     * own"*, so the first product this shop makes is made here, by a shopkeeper,
     * with nobody watching.
     *
     * ⚠️ FOUR FIELDS AND NOTHING ELSE (C8.9). There is no tax rate here, no pack
     * size, no store, no photo and no expiry — `5e-iii` owns the first two,
     * `location_id` is null by the decision `5e-i` recorded, and the owner ruled
     * out expiry capture entirely on 2026-09-22.
     *
     * ⚠️⚠️ AND THERE IS NO SENTENCE HERE FOR A CASHIER BEING REFUSED, WHICH IS
     * THE FENCE BEING DRAWN RATHER THAN DISCOVERED. `canWriteCatalog` keeps her
     * off this screen, so the words she would have needed do not exist;
     * `ES.catalog.errors.notAllowed` is the belt to that braces — what a manager
     * demoted mid-shift sees, on a form she had already opened.
     */
    create: {
      /**
       * ⚠️⚠️ THE LEGEND UNDER THE CREATE ROW, AND IT IS THE ONLY DOOR INTO THIS
       * FORM FROM PRODUCTOS SINCE 2026-09-23. The `Agregar` button is gone: the
       * shopkeeper searches, and when nothing matches, what he typed becomes a row
       * with this line under it. ⚠️ The point is not fewer buttons — it is that he
       * has just been shown everything the shop already sells under that name,
       * which is when a partial duplicate gets noticed instead of created.
       *
       * ⚠️ TITLE CASE IS THE OWNER'S OWN SPELLING, like `Agregar Variante` one
       * screen over. It reads as the name of an action rather than as a sentence.
       */
      row: 'Crear Nuevo Producto',

      /** The room's name. ⚠️ The control inside a family says what it makes —
       *  `ES.family.addVariant`. */
      title: 'Nuevo producto',
      /**
       * ⚠️ *Cancelar* AND NOT *Volver*, WHICH IS THE ONE PLACE THIS APP BREAKS
       * THAT HABIT AND IT IS DELIBERATE. Productos and La Familia are screens you
       * went into and came back from; this one holds typing that will be thrown
       * away, and *Volver* would understate what the tap costs.
       */
      cancel: 'Cancelar',

      /**
       * ⚠️⚠️ THE THREE FIELDS BELOW ALL CARRY A HINT AND NOT A VALUE, AND THAT IS
       * ONE RULING APPLIED THREE TIMES — 2026-09-23, after the owner held the first
       * version. The family showed a family it had matched for him, and the price
       * box looked answered; both *"look as a decision already made"*. A hint is
       * drawn in `tintaApagada` and is not the field's value: nothing is saved from
       * it, and the moment he types, the text becomes `tinta` and his.
       */
      nameLabel: 'Nombre',
      /**
       * ⚠️⚠️ AN INSTRUCTION AND NOT AN EXAMPLE, RULED 2026-09-23 — *"the hint is
       * not looking as a hint in Nombre, do it the same way as we're doing in
       * Familia"*. It used to read `Pechuga sin hueso`, which is a real product
       * from C8.5's despiece and taught something; **but a real product name sitting
       * in the box is indistinguishable from a product name somebody typed**, which
       * is the same complaint he made about the family and the price. An imperative
       * cannot be mistaken for a value.
       */
      nameHint: 'Escribe el nombre del producto',

      familyLabel: 'Familia',
      /**
       * ⚠️⚠️ A HINT ON WHAT TO TYPE, WHICH IS THE OWNER'S CORRECTION IN ITS
       * SHORTEST FORM. The box used to show a family the app had chosen; it now
       * shows the product's own name MIRRORED, in hint ink, and this line is what
       * it says when there is no name yet. Neither is a value until he touches it.
       */
      familyHint: 'Escribe la familia del producto',
      /** ⚠️ THE GESTURE C8.11 ASKS FOR, and it is a WORD: C12.1 refuses an icon
       *  with nothing beside it, and *Cambiar* is what the override is. */
      familyChange: 'Cambiar',
      /** The family search's own box — scenario 3, the one he goes looking for. */
      familySearch: 'Busca una familia',
      /**
       * ⚠️ WHAT THE MIRROR WILL DO, SAID PLAINLY, because attaching to `Pollo` and
       * creating `Pollo` are not the same event: one changes nothing about the shop
       * and the other adds a row he will see for ever.
       */
      familyCreate: 'Crear esta familia',
      /** The families the shop already has, under the search box. */
      familyExisting: 'Familias que ya tienes',
      /** ⚠️ Back to the mirror after a wrong turn in the search. */
      familyMirror: 'Usar el nombre del producto',

      /**
       * ⚠️ THE QUESTION IS ABOUT SELLING AND NOT ABOUT MEASURING, which is what
       * `ES.catalog.issues.unitMissing` already says: C8.10 writes the one answer
       * into all four columns, so a shopkeeper is never asked four times.
       */
      unitLabel: 'Unidad',
      /**
       * ⚠️⚠️ THE OWNER'S OWN SENTENCE, AND IT FIRES ONLY WHEN THE FAMILY WAS
       * ACTUALLY LET GO. C8.5 holds a family to one kind of measurement, and
       * nothing in the database enforces it across variants — so when he picks a
       * unit the chosen family cannot hold, the family goes back to mirroring the
       * product and this says why, then fades. ⚠️ It is a BANNER AND NOT A REFUSAL:
       * nothing was rejected, one field moved, and `PALETTE.error` would be a lie
       * about that.
       */
      unitReleased: 'Una familia de productos debe tener la misma unidad de medida.',

      priceLabel: 'Precio',
      /**
       * ⚠️ THE SAME TWO-DECIMAL SHAPE `ES.catalog.issues.priceUnreadable` SHOWS
       * HIM WHEN HE GETS IT WRONG. Two spellings of one example is how a
       * placeholder and a refusal end up disagreeing about what this app accepts,
       * and the refusal is the one he reads second.
       */
      priceHint: '35.50',

      submit: 'Guardar producto',
      working: 'Guardando…',

      /**
       * ⚠️⚠️ THE WAY OFF THE KEYBOARD, RULED 2026-09-23 — *"display the keyboard
       * with the hide option where the search/enter button usually is"*. Every text
       * box in this app either searches LIVE or is confirmed by a button on the
       * screen, so the return key has no job of its own; making it *Listo* gives it
       * the one job a person actually wants from it.
       *
       * ⚠️⚠️ AND IT IS A REAL STRING BECAUSE ONE KEYBOARD HAS NO RETURN KEY AT ALL.
       * `decimal-pad` — which the price box needs, because C12.2 puts the point in
       * `35.50` and a pad with no point is a shopkeeper who cannot type half a peso
       * — draws no return key on either platform. On iOS that box gets an accessory
       * bar carrying this word; on Android the system's own dismiss control does the
       * job. So `returnKeyType` covers the other three boxes and this covers the one
       * it cannot reach.
       */
      done: 'Listo',
    },

    /**
     * `Editar` — THE FORM, AND EVERY WORD ON IT. Plan task `5e-iii-b`, and it is
     * everything the four-field create form (C8.9) deliberately pushed behind it:
     * the rename, the price, the IVA, the pack size and retiring a product the
     * shop has stopped selling.
     *
     * ⚠️⚠️ EVERY BOX STARTS EMPTY AND CARRIES AN INSTRUCTION, WHICH IS THE
     * OWNER'S RULING OF 2026-09-23 APPLIED TO AN EDIT RATHER THAN TO A CREATE:
     * *a proposal must not look like a decision already made.* A box PREFILLED
     * with the figure the shop already has is worse than a proposal — it makes
     * *leave it alone* look like *set it to this*, and `variantSettings` would
     * then send a column back on a save made for a different field entirely. So
     * an empty box means **leave it**, and the figure the shop holds today is
     * printed BESIDE the box under `current`, where it cannot be mistaken for
     * something somebody typed.
     *
     * ⚠️ THE NAME IS THE ONE EXCEPTION AND IT IS NOT AN EXCEPTION TO THE RULE:
     * `product_variant.name` is `not null`, so there is no *leave it empty* state
     * to confuse it with, and the box holds the product's own name because that
     * is what a rename edits.
     *
     * ⚠️⚠️ AND THERE IS NO WORD HERE FOR `enforce_stock` (C8.8). C8.6
     * guarantees permanent drift in both directions, and this is the one screen in
     * the pilot that would ever have been tempted to offer the switch — a column
     * with no sentence is a control nobody can draw by accident.
     */
    edit: {
      /** The room's name. ⚠️ The product's own name is the subtitle under it,
       *  because *Editar* alone does not say WHICH product is open. */
      title: 'Editar producto',
      /** ⚠️ *Cancelar* and not *Volver*, for `create.cancel`'s reason: this
       *  screen holds typing that will be thrown away. */
      cancel: 'Cancelar',

      /**
       * ⚠️ ONE WORD FOR ALL THREE FIGURES THE SHOP ALREADY HOLDS — the price,
       * the IVA and the pack size. It labels a FACT printed beside a box, never
       * the box's own content, which is the whole of the hint ruling applied here.
       */
      current: 'Actual',

      nameLabel: 'Nombre',
      /** ⚠️ `create.nameHint`'s sentence, for its measured reason: an
       *  instruction cannot be mistaken for a product name somebody typed. */
      nameHint: 'Escribe el nombre del producto',

      priceLabel: 'Precio',
      /**
       * ⚠️⚠️ AN INSTRUCTION AND NOT THE OLD FIGURE. `35.50` sitting in the
       * box is indistinguishable from a price a shopkeeper typed — and here it
       * would be worse than on the create form, because leaving it alone would
       * rewrite the shop's price history with a change that never happened.
       */
      priceHint: 'Escribe el precio nuevo',
      /**
       * ⚠️ WHAT AN UNTOUCHED PRICE BOX DOES, SAID ONCE. C3.12 makes *no price*
       * a legitimate state, so *leave it* and *remove it* have to be visibly
       * different — and nothing on this form removes a price at all.
       */
      priceKeep: 'Si lo dejas vacío, el precio no cambia.',

      /** ⚠️ THE BOX IS A PERCENTAGE AND THE COLUMN IS A RATE — `0002`'s own
       *  *"0.1600, not 16"*. `editIssues.taxUnreadable` shows the shape. */
      taxLabel: 'IVA',
      taxHint: 'Escribe el IVA como porcentaje',

      packLabel: 'Piezas por paquete',
      packHint: 'Escribe cuántas piezas trae el paquete',

      submit: 'Guardar cambios',
      working: 'Guardando…',
      /** The way off the number pad. `create.done`'s word and its reason. */
      done: 'Listo',

      /**
       * RETIRING A PRODUCT — `is_active` false, and never a DELETE.
       * `product_family` and `product_variant` have no delete policy at all in
       * `0002`: *"a family with ledger history is deactivated, never deleted"*.
       */
      /** ⚠️ `8g`: the owner's plainer words of 2026-10-17. */
      retire: 'Ya no lo vendo',
      retireAsk: '¿Ya no vendes este producto?',
      /**
       * ⚠️ WHAT IT COSTS, IN THE TWO HALVES A SHOPKEEPER CARES ABOUT: it goes
       * off the screens he uses, and the money he has already taken stays where it
       * is. The second half is what stops this reading as *delete*.
       */
      retireWhy: 'Dejará de aparecer en Productos y ya no podrás venderlo. Lo que ya vendiste no se borra.',
      /**
       * ⚠️⚠️ IT IS THE DESIGN AND NO LONGER AN APOLOGY — RULED 2026-09-23.
       * ~~*"Por ahora no se puede volver a activar desde la app."*~~ *Por ahora*
       * described a gap waiting to be closed, and the owner ruled that it is not
       * one: a shopkeeper deletes a product he made, **it leaves the catalog and
       * stays in the transactions**, and nothing brings it back. So the sentence
       * states the fact instead of promising a later fix that is not coming.
       *
       * ⚠️ IT IS THE SECOND HALF OF A PAIR AND MUST NOT BE READ ALONE:
       * `retireWhy` above is what says the sales are kept, which is the whole
       * reason this is safe to be irreversible ([[users-dont-do-bookkeeping]]).
       *
       * ⚠️⚠️ AND IT WILL NEED A THIRD STATE THE DAY PREBUILT CATALOGS LAND: the
       * same ruling says **a default product cannot be deleted at all**, so the
       * control is absent rather than confirmed for those rows. Nothing marks one
       * today — no column, no seeded row anywhere in `supabase/migrations/` — so
       * there is nothing yet to draw differently. See `6c`.
       */
      retireOnce: 'Esto no se puede deshacer.',
      retireYes: 'Sí, ya no lo vendo',
      retireNo: 'Cancelar',
    },

    /**
     * WHAT IS WRONG WITH THE FOUR FIELDS BEFORE POSTGRES IS ASKED. Plan task
     * `5e-i`, rendered by the form `5e-ii` builds. `checkProduct` in
     * `@/api/catalogWrite` chooses; nothing here is chosen at a call site.
     *
     * ⚠️ EACH ONE NAMES THE FIELD AND NOT THE RULE. *"Escribe el nombre"* is
     * something a person does; *"el nombre no puede estar vacío"* is a
     * constraint talking about itself, and `product_variant_name_not_blank` is
     * ours to know ([[users-dont-do-bookkeeping]]).
     */
    issues: {
      nameMissing: 'Escribe el nombre del producto.',
      /**
       * ⚠️⚠️ IT DOES NOT SAY *"en esta familia"*, AND THAT IS THE MEASUREMENT
       * RATHER THAN THE WORDING. `product_variant_name_unique` is
       * `(workspace_id, normalized_name)` — SHOP-WIDE — so `Pierna` under Pollo
       * really does refuse `Pierna` under Cerdo, and a sentence that blamed the
       * family would send a shopkeeper to change the family and be refused
       * again. It names what she can act on: pick another name.
       */
      duplicate: 'Ya tienes un producto con ese nombre. Usa otro.',
      familyMissing: 'Elige o escribe una familia para este producto.',
      unitMissing: 'Elige la unidad en la que vendes este producto.',
      /**
       * ⚠️⚠️ THIS IS THE UNREADABLE BOX AND NO LONGER THE EMPTY ONE — the
       * owner's ruling of 2026-09-22 split what had been one key. An EMPTY
       * price is now a legitimate product (`ES.catalog.notice.noPrice` is what
       * it gets instead); `35,5,5` and `gratis` are still refused, because a
       * price this app guessed at is a price the shop charges.
       *
       * ⚠️ IT SHOWS THE SHAPE RATHER THAN NAMING THE RULE. *"No se permiten
       * exponentes"* is a parser talking about itself; an example is something
       * a person can copy ([[users-dont-do-bookkeeping]]).
       */
      priceUnreadable: 'Ese precio no se entiende. Escríbelo así: 35.50',
    },

    /**
     * WHAT STOPS AN EDIT, AS OPPOSED TO A CREATE. Plan task `5e-iii-a`.
     * `checkEdit` in `@/api/catalogEdit` chooses.
     *
     * ⚠️⚠️ IT IS ITS OWN BLOCK BESIDE `issues` AND NOT MORE KEYS INSIDE IT, and
     * the reason is `ProductIssue`: that type is `keyof typeof issues`, so a key
     * added there is a refusal `checkProduct` claims it can return and never
     * does. Two forms, two sets of right answers, two keyed blocks — and three
     * of the sentences below are deliberately the SAME STRING as their `issues`
     * twin, because they are the same fact said to the same person.
     */
    editIssues: {
      nameMissing: 'Escribe el nombre del producto.',
      /** ⚠️ The same sentence as `issues.duplicate` — `checkEdit` is what makes
       *  it mean something different, by excluding the product being edited. */
      duplicate: 'Ya tienes un producto con ese nombre. Usa otro.',
      /**
       * ⚠️⚠️ IT SAYS WHAT THE BOX IS AND SHOWS THE SHAPE, because the column is
       * a RATE and the box is a PERCENTAGE — `0002`'s own *"0.1600, not 16"*.
       * A shopkeeper typing `0.16` here means sixteen hundredths of a percent
       * and would be told nothing at all by *"revisa el IVA"*.
       */
      taxUnreadable: 'Escribe el IVA como porcentaje, así: 16',
      /** ⚠️ Zero is refused as well as a negative: `pack_size > 0`, and a case
       *  of nothing is not a case. The example is `0002`'s own. */
      packUnreadable: 'Escribe cuántas piezas trae el paquete, así: 24',
      /** ⚠️ `issues.priceUnreadable`'s sentence, for its reason — an example is
       *  something a person can copy ([[users-dont-do-bookkeeping]]). */
      priceUnreadable: 'Ese precio no se entiende. Escríbelo así: 35.50',
    },

    /**
     * WHAT A SHOPKEEPER IS TOLD ABOUT A CREATE THAT IS ALLOWED BUT WORTH
     * KNOWING ABOUT. Plan task `5e-i`, reopened by the owner's ruling of
     * 2026-09-22. `noPriceNoticeKey` in `@/api/catalogWrite` chooses.
     *
     * ⚠️ IT IS ITS OWN BLOCK BESIDE `issues` AND NOT INSIDE IT, and the
     * distinction is the ruling's substance: an `issue` STOPS the save and this
     * does not. Folding them would put a sentence that means *go on* in the
     * table of sentences that mean *you cannot*, and the next person to render
     * the block would treat them alike.
     *
     * ⚠️⚠️ IT IS `notice` AND NOT `confirm`, AND THE RENAME IS A SECOND RULING
     * OF THE SAME DAY: **no extra tap.** A block called `confirm` describes a
     * thing the shopkeeper dismisses, and the owner ruled against exactly that —
     * a line under the empty price box instead. The word was wrong for one
     * afternoon and is corrected here rather than left to mislead the screen
     * that renders it.
     */
    notice: {
      /**
       * ⚠️⚠️ REWRITTEN BY THE OWNER ON 2026-09-23, IN HIS OWN WORDS, AFTER HE READ
       * THE FIRST ONE ON HIS PHONE: *"Si no agregas el precio del producto ahora,
       * lo tendrás que agregar al momento de vender."* One grammatical fix only
       * (*agregar* → *agregas* in the conditional). ⚠️ **It is shorter and it moves
       * the cost to the end of the sentence** — the old one opened by restating
       * what he had just done (*"este producto no tendrá precio"*) before getting
       * to the part he cannot see, which is that Vender will stop and ask him.
       * ⚠️ It disappears the moment the price box has something in it, which is
       * `noPriceNoticeKey`'s doing and was already true.
       *
       * ~~his words were *"Si quieres comprar/vender tendrás que poner un precio al
       * llevar a cabo la operación."*~~ Three changes, and each is small: the slash becomes two
       * verbs, because `comprar/vender` is a construction nobody says out loud;
       * *la operación* becomes *lo compres o lo vendas*, because a shopkeeper
       * does not have operations, he buys and sells; and the first half names
       * what is about to happen so the sentence works whether `5e-ii` draws it
       * as a confirmation he taps through or as a line under an empty box.
       *
       * ⚠️ WHY IT NAMES A CONSEQUENCE AND NOT A STATE. *"Este producto no tiene
       * precio"* is what he just typed. C3.12 is the owner's own earlier ruling
       * — *"impossible to concrete a transaction without a price"* — so the
       * thing he cannot see from this form is that Vender and Comprar will both
       * stop and ask him. That is the part worth a sentence.
       */
      noPrice:
        'Si no agregas el precio del producto ahora, lo tendrás que agregar al momento de vender.',
    },

    /**
     * WHAT THE DATABASE REFUSES THE WRITE WITH. Plan task `5e-i`, and every one
     * of these was measured against the applied schema on 2026-09-22 rather
     * than recalled.
     *
     * ⚠️ THEY ARE HERE AND NOT IN `ES.api.errors` FOR `inviteErrorMessage`'s
     * RECORDED REASON: that map's contract is that every value is an API-WIDE
     * code's sentence, and these are three tables' own refusals. The general
     * path is still `apiErrorMessage`, so *sin conexión* stays the one sentence
     * this app gives for a lost link — and offline is the pilot store's normal
     * write path, so it is the one that will actually be read.
     */
    errors: {
      /** `23505` on `product_variant_name_unique`. `issues.duplicate`'s sentence,
       *  because it is the same fact arriving from the other side — the local
       *  check can miss a product added on another phone, or a DEACTIVATED one,
       *  which `catalogFrom` drops and the unique index still counts. */
      duplicate: 'Ya tienes un producto con ese nombre. Usa otro.',
      /**
       * `23505` on `product_family_name_unique` — and it is NOT the same
       * sentence. She named a product, not a family; the family was suggested.
       * Telling her the product name is taken when it is not would send her to
       * change the one thing that was right.
       */
      familyExists: 'Esa familia ya existe. Elígela de la lista.',
      /**
       * ⚠️⚠️ `42501`, AND IT IS NOT *"tu sesión se cerró"*. The three INSERT
       * policies are `has_role(…, 'manager')`, so this is a CASHIER being
       * refused — measured as HTTP 403 on all three tables. Sending her to sign
       * in again would be a loop with no end in it. ⚠️ `5e-ii` draws the fence
       * instead of discovering it, so this is the belt to that screen's braces:
       * what a manager demoted mid-shift sees.
       */
      notAllowed: 'Solo el dueño o un encargado puede agregar productos.',
      /**
       * ⚠️ THE HONEST CATCH-ALL FOR A ROW WE SHOULD NEVER HAVE SENT — `23514`
       * from the blank-name check or the dimension trigger, `23503` from a unit
       * code the `unit` table does not have. `checkProduct` makes all three
       * unreachable, so reaching one is OUR mistake, deployed; dressing it in a
       * helpful sentence would hide the one class of failure that must be fixed
       * rather than retried. `@/api/errors` makes the same argument about
       * `PGRST202` in its own header.
       */
      rejected: 'No pudimos guardar este producto. Inténtalo de nuevo.',
      /**
       * ⚠️⚠️ THE PRODUCT SAVED AND ITS PRICE DID NOT, which is the one partial
       * state a shopkeeper can SEE. PostgREST has no transaction, so a failure
       * on the third of three rows leaves a real product on Productos wearing
       * C3.12's dash. Saying *"no se pudo guardar"* here would send her to type
       * it all again and the second attempt is refused by the row the first one
       * made — so the sentence says what happened and what is left to do.
       */
      priceNotSaved: 'Guardamos el producto, pero no su precio. Ponle precio desde el producto.',
      /**
       * ⚠️⚠️ `42501` ON AN EDIT, AND THE VERB IS WHY IT IS NOT `notAllowed`.
       * That sentence says *agregar productos*, which is true of a create and
       * wrong of a rename: a manager demoted mid-shift, looking at a product she
       * is trying to RENAME, would be given an accurate sentence about something
       * she was not doing. Plan task `5e-iii-a`, and the policies are
       * `product_variant_update`, `price_list_update` and `price_list_insert`.
       */
      notAllowedEdit: 'Solo el dueño o un encargado puede cambiar un producto.',
      /**
       * ⚠️⚠️ `23001` — `0042`'s FENCE, AND IT IS THE ONE SENTENCE IN THIS BLOCK A
       * SHOPKEEPER SHOULD NEVER SEE. `canRetireProduct` keeps the control off a
       * product he did not create; this is what he gets if the read under the screen
       * went stale between drawing the button and his tapping it.
       *
       * ⚠️⚠️ AND IT SAYS WHAT HE *CAN* STILL DO, WHICH IS THE HALF THAT STOPS IT
       * READING AS A PERMISSION PROBLEM. `notAllowedEdit` above says *only an owner or
       * a manager can change a product* — true of a role and FALSE here, because the
       * same manager may rename this product and reprice it and may not remove it.
       * ⚠️ AND IT NEVER SAYS *prebuilt*, *is_prebuilt* OR *catalog we maintain*: where
       * a row came from is ours to know ([[users-dont-do-bookkeeping]]). *"Vino con la
       * app"* is the shortest true thing a person recognises.
       */
      notYours: 'Este producto vino con la app, así que no se puede quitar. Sí puedes cambiarle el nombre y el precio.',
    },
  },

  /** La Familia — the one surface where family and variant are both visible.
   *  Plan task 5d-iii. */
  family: {
    /**
     * ⚠️ THE BANDA PRINTS THE FAMILY'S OWN NAME, and this word is what it
     * prints when there isn't one. The family is an EMBEDDED resource, so a
     * row that does not come back leaves `familyName` empty — on Productos
     * that is one missing line under a name, and here it would be a screen
     * with no heading. `familyTitle` in `@/api/catalog` is what chooses.
     */
    title: 'Familia',
    /** ⚠️ *Volver* and not *Cerrar*, for `ES.catalog.back`'s reason: this is a
     *  screen you went INTO, pushed on top of Productos. */
    back: 'Volver',

    /**
     * ⚠️⚠️ THE THREE AFFORDANCES, IN THE OWNER'S OWN WORDS — AND AS OF `5e-ii`
     * THE FIRST OF THEM WORKS. Every one of them WRITES: `product_variant_insert`
     * and `product_family_insert` are both `has_role(…, 'manager')` in `0002`,
     * which is why `5d-iii` drew all three dead while the catalog was only being
     * read. `Agregar Variante` now opens the form — and only for a manager or
     * the owner, because `canWriteCatalog` keeps a cashier from seeing a control
     * she would be refused silently.
     *
     * ⚠️⚠️ ALL THREE ARE LIVE AS OF `5g-iii` (2026-09-25), AND `Costos` WAS THE
     * LAST ONE. *"Leave Costos dead until `5g`"* (2026-09-22) was a ruling about
     * WHEN — nothing wrote a purchase until Comprar existed, so a costs view
     * built earlier would have shown an empty list on every product in the shop,
     * for ever. Comprar shipped with `5g-ii` on 2026-09-25 and this is the row
     * that spends the ruling. ⚠️ Deleting the dead ones was refused all along for
     * `5d-iv-b`'s Proveedores reason — an affordance a shop has seen and then
     * seen vanish reads as an app getting smaller — and none of them had to be.
     *
     * ⚠️⚠️ `Costos` CARRIES THE **VARIANT** AND NOT THE FAMILY, SO IT FOLLOWS
     * `edit`'s ABSENCE RULE RATHER THAN `addVariant`'S. §2.9 measures price over
     * time *per variant*, the owner said *"for that product"*, and a family
     * mixes base units — `product_purchases_daily`'s own comment says a price
     * across them is *"money over a meaningless total"*. So *costs of which
     * one?* has no answer until a row is marked, exactly as *edit which one?*
     * has none, and the control is absent rather than disabled.
     *
     * ⚠️ AND IT IS THE ONE OF THE THREE THAT IS **NOT** FENCED TO A MANAGER.
     * `addVariant` and `edit` both WRITE and stay behind `canWriteCatalog`;
     * `Costos` only READS, and `0040` dropped the role gate from
     * `purchase_select` and `purchase_line_select` on the owner's ruling of
     * 2026-09-25. **A cashier sees Costos and sees neither of the others**,
     * which is three states on one row and is the reason that row wraps.
     */
    addVariant: 'Agregar Variante',
    costs: 'Costos',
    edit: 'Editar',
    /**
     * ⚠️⚠️ `notYet` IS DELETED HERE, BY THE ROW THAT MADE THE LAST DEAD BUTTON
     * WORK — AND ITS HISTORY IS KEPT BECAUSE IT IS THE CLEANEST RECORD OF A
     * DEFECT THIS REPOSITORY KEEPS PRODUCING. It said *"solo puedes ver;
     * todavía no se puede agregar ni editar"* at `5d-iii` (three dead buttons),
     * dropped *agregar* at `5e-ii`, dropped *editar* at `5e-iii-b`, and read
     * *"Todavía no puedes ver los costos de un producto"* until today. **Each
     * rewording was due because a sentence naming a control that works is false
     * while still rendering green**, and nothing in this repository can see that
     * — no check reads a Spanish sentence against a button's handler.
     *
     * ⚠️ IT IS DELETED AND NOT REWORDED, which is what `ES.approvals.notYet`
     * did at `5b-iii-d-1` and is the only ending this shape has: there is no
     * fourth control to be still-missing about. ⚠️ **The line under the row is
     * gone from the screen too** — a paragraph explaining three working buttons
     * is furniture, and §2.8's argument against dialogs is the same argument.
     */

    /**
     * ⚠️⚠️ TWO STATES AND THEY ARE NOT THE SAME FACT. This screen is reached by
     * TAPPING a row, so a cold open with the link out would otherwise tell a
     * shopkeeper that the product in her hand has been deleted. See
     * `familyLineKey`.
     */
    loading: 'Cargando…',
    missing: 'Este producto ya no está en el catálogo.',
  },

  /**
   * COSTOS — what each provider has charged for one product, through time. Plan
   * task `5g-iii`, and the screen behind the button `5d-iii` drew dead.
   *
   * ⚠️⚠️ THE OWNER SPECIFIED THIS SCREEN IN ONE SENTENCE AND IT ASKED FOR MORE
   * THAN THE QUESTION OFFERED: *"I'm picturing a small Costos History, that
   * shows a small line chart with the time and the price that each provider
   * (colors) is charging you for that product. As a collapsable you can get the
   * matrix that shows this data. You can share the 'view' as a PDF."* Three
   * surfaces over one read, and the brief had recommended DEFERRING the time
   * axis. ⚠️ **He did not dispute that a chart over three deliveries says
   * little — he decided the screen is worth having anyway**, so the thin and
   * empty states below are the deliverable rather than a caveat on it.
   *
   * ⚠️ NO SENTENCE HERE NAMES A ROLE OR A FENCE. `0040` widened
   * `purchase_select` and `purchase_line_select` to every member on his ruling
   * of 2026-09-25 — *"Empleada should be able to see the both the purchase
   * records and the prices"* — so there is no *you may not see this* state to
   * word, and inventing one would be the boundary `costNote` refuses to
   * mention for [[users-dont-do-bookkeeping]]'s reason.
   */
  costs: {
    /** The banda. ⚠️ The PRODUCT's name sits beside it — see the screen. */
    title: 'Costos',
    /** ⚠️ *Volver* and not *Cerrar*, `ES.family.back`'s rule: you went INTO it. */
    back: 'Volver',

    /**
     * ⚠️ WHAT THE CHART IS OF, ABOVE IT. A chart with no sentence is a picture
     * whose units a reader has to infer, and the one thing this picture must
     * not be confused with is the SHELF price — which is the number on every
     * other screen in this app.
     */
    subtitle: 'Lo que has pagado, por proveedor',

    /**
     * ⚠️⚠️ THE EMPTY STATE IS THE COMMON CASE IN THE PILOT'S FIRST WEEK AND IT
     * MUST NOT READ AS BROKEN. C8.2 has the owner seeding the catalog
     * deliberately short and `5g-ii` shipped Comprar days ago, so most products
     * have no delivery behind them yet. ⚠️ It says what would FILL the screen —
     * a purchase — rather than apologising, because the shopkeeper is the one
     * who can fill it and the next delivery does.
     */
    nothing: 'Todavía no has registrado compras de este producto.',

    /**
     * ⚠️⚠️ ONE DELIVERY IS A DOT AND THIS IS THE SENTENCE THAT KEEPS IT FROM
     * LOOKING LIKE A FLAT PRICE. A single point drawn in the middle of a box is
     * indistinguishable from a price that has not moved, and *it has not moved*
     * is a claim a shopkeeper would act on. ⚠️ It names the number so she can
     * see the gap closing: two deliveries make a line.
     */
    single: 'Una sola compra. Con la segunda verás cómo se mueve el precio.',

    /**
     * ⚠️ SEVERAL DELIVERIES AND STILL NO LINE, BECAUSE NO SUPPLIER HAS TWO. It
     * is a different fact from `single` and a more interesting one — she has
     * shopped around — and it is why a segment is not drawn: a line between two
     * providers would draw a negotiation that never happened.
     */
    unlinked: 'Cada proveedor te ha vendido esto una vez. Aún no hay una línea que trazar.',

    /**
     * ⚠️⚠️ *CUÁNTO HA CAMBIADO* — `5R-t`, drawn with the owner on 2026-11-23: five
     * rows over the chart, pesos and percent, for every provider together or
     * one. The heading names the unit (*el kilo*, `ES.numbers.descubre.perUnit`),
     * so a row's pesos need not repeat it. ⚠️ Sentence case, as Step 11's
     * restyle writes every heading.
     */
    change: {
      title: (perUnit: string) => `Cuánto ha cambiado ${perUnit}`,
      /** The first button: what she pays, whoever sold it. */
      all: 'Todos',
      window: {
        d15: '15 días',
        m1: '1 mes',
        m3: '3 meses',
        m6: '6 meses',
        y1: '1 año',
      } as Readonly<Record<'d15' | 'm1' | 'm3' | 'm6' | 'y1', string>>,
      /** ⚠️ A sign, not a colour: on this screen every figure is a purchase, so *+* is *you pay more*. */
      morePesos: (amount: string) => `+${amount}`,
      lessPesos: (amount: string) => `−${amount}`,
      morePercent: (figure: string) => `+${figure} %`,
      lessPercent: (figure: string) => `−${figure} %`,
      same: 'Sin cambio',
      none: '—',
      /** Said once under the rows, and only when one of them is a dash — Precios' `dash`, for purchases. */
      dash: '— quiere decir que no hay compras para comparar en ese plazo.',
    },

    /**
     * ⚠️ THE CHART, ONE PERIOD AT A TIME — `5R-t`, after the owner's first look.
     * The buttons are `change.window`'s words; these are the chart's own.
     */
    chart: {
      /** Under the plot's right edge. */
      today: 'Hoy',
      /** A point at 3 or 6 meses stands for a week from its Monday. */
      week: (date: string) => `Semana del ${date}`,
      /** A point at 1 año stands for a month. */
      month: (month: string, year: string) => `${month.slice(0, 1).toUpperCase()}${month.slice(1)} de ${year}`,
      /** A period she picked with no delivery in it — the plot stays, empty, and says why. */
      empty: 'Sin compras en este plazo.',
      /** The chart's first day when it falls in another year. */
      withYear: (date: string, year: string) => `${date} de ${year}`,
    },

    /** The collapsible, shut. ⚠️ A word and never a glyph alone (C12.1). */
    showMatrix: 'Ver la tabla',
    /** The collapsible, open. */
    hideMatrix: 'Ocultar la tabla',
    /** The matrix's corner cell — what its rows are. */
    providerColumn: 'Proveedor',

    /**
     * ⚠️ THE EXPORT, IN HIS WORDS' TERMS: *"You can share the 'view' as a
     * PDF."* The control says what LEAVES the phone and not what happens
     * inside it — *Compartir* is the share sheet she already knows from every
     * other app, and *Exportar* is a word a shopkeeper has no use for.
     */
    share: 'Compartir en PDF',
    /** While the PDF is being made. ⚠️ It is not instant on a low-end Android. */
    sharing: 'Preparando el PDF…',
    /**
     * ⚠️ WHEN THE SHARE SHEET CANNOT OPEN AT ALL. `expo-sharing` answers
     * `isAvailableAsync() === false` on a platform with no share sheet, and
     * this app's own web target is one of them. ⚠️ It says what she can still
     * do — read the table — rather than naming a library or a platform.
     */
    cannotShare: 'Este teléfono no puede compartir archivos. La tabla de abajo tiene los mismos datos.',
    /**
     * ⚠️ AND WHEN MAKING THE FILE FAILS. ⚠️⚠️ **NO `error_code` AND NO
     * *avísanos***: §2.8 fences the dead-letter receipt to Inicio and this is
     * not a failed WRITE — nothing was lost, a file was not made, and the rows
     * are still on the screen behind the message.
     */
    shareFailed: 'No se pudo crear el PDF. Vuelve a intentarlo.',

    /**
     * ⚠️ THE PDF'S OWN HEADING LINE, WHICH IS NOT THE SCREEN'S. A shared file
     * is read away from the phone and away from the banda that named the
     * product, so the document has to name itself. `costsHtml` builds it.
     */
    fileTitle: 'Historial de costos',
    /** ⚠️ The day the file was made, so a PDF found in a folder can be placed. */
    fileMadeOn: 'Generado el',
    /** The PDF's filename stem. ⚠️ ASCII only — it becomes a path. */
    fileName: 'costos',

    /**
     * ⚠️ A PROVIDER THE DIRECTORY CANNOT NAME. `costsFrom` builds the legend
     * from the LEDGER and names it from the provider read, so a delivery whose
     * supplier row is slow, retired or unreadable still draws — and a line with
     * no name at all would be a colour nobody can match to anything.
     * ⚠️ It is NOT *Genérico*: that is a real row with a real name (`0039`), and
     * borrowing its word here would put the market run and an unnameable
     * supplier under one label.
     */
    unnamedProvider: 'Proveedor sin nombre',
    /**
     * ⚠️ HOW THE CATCH-ALL ROW IS MARKED IN THE LEGEND, beside its own name and
     * never instead of it. *"Genérico is fine, that means we don't have a
     * Provider for that purchase so we buy it from a generic provider"*
     * (2026-09-24) — and on this screen that is worth one word, because a market
     * run and a supplier relationship are different kinds of line.
     */
    generic: 'compra directa',
  },

  /**
   * PRECIOS — how one product's prices have moved. Plan task `7b`.
   *
   * ⚠️ BOTH LINES ARE WITH IVA — the forty-first ruling, 2026-09-28 — so the
   * screen says so, and says where the net figure lives.
   */
  prices: {
    /** The banda's fallback — the PRODUCT's name sits there when the catalog has it. */
    title: 'Precios',
    /** ⚠️ *Volver* and not *Cerrar*, `ES.costs.back`'s rule: you went INTO it. */
    back: 'Volver',
    subtitle: 'Cómo se han movido tus precios, con IVA',
    /** The legend's words, beside each colour — never the colour alone (§2.11). */
    side: {
      venta: 'Venta',
      compra: 'Compra',
    } as Readonly<Record<'venta' | 'compra', string>>,
    /** A side with no traded day at all. */
    noSide: {
      venta: 'Sin ventas todavía',
      compra: 'Sin compras todavía',
    } as Readonly<Record<'venta' | 'compra', string>>,
    /** ⚠️ The grammar lives here, not at the call site — `members.shareMessage`'s rule. */
    lastOn: (day: string) => `último: ${day}`,
    /** Under the chart, left and right. */
    from: (day: string) => `desde el ${day}`,
    to: (day: string) => `hasta el ${day}`,
    /** Área 9's six cards: the current month, 1, 3, 6, 9 months and the year so far. */
    window: {
      mes: 'Este mes',
      m1: '1 mes',
      m3: '3 meses',
      m6: '6 meses',
      m9: '9 meses',
      anio: 'En el año',
    } as Readonly<Record<'mes' | 'm1' | 'm3' | 'm6' | 'm9' | 'anio', string>>,
    /**
     * ⚠️ WORDS AND NOT A SIGN — a rising sale price is good news and a rising
     * purchase price is not, so neither a colour nor an arrow can carry it.
     */
    rises: (figure: string) => `Sube ${figure} %`,
    falls: (figure: string) => `Baja ${figure} %`,
    same: 'Sin cambio',
    /**
     * ⚠️ WHAT THE DASH MEANS, SAID ONCE UNDER THE CARDS. In the pilot's first
     * months most cards are a dash, and a dash nobody explains reads as broken.
     */
    dash: '— quiere decir que todavía no hay un precio de antes para comparar.',
    /**
     * ⚠️⚠️ THE SAME DELIVERY READS ~16% LOWER ON `Costos`, which shows the invoice
     * NET to agree with Comprar. Said here so the two screens are not two
     * answers with nothing to reconcile them.
     */
    costsNote: 'En Costos, lo que pagas se ve sin IVA y por proveedor.',
    nothing: 'Todavía no hay ventas ni compras de este producto.',
  },

  /**
   * LO ÚLTIMO — what the shop bought and sold lately, as a list you can open.
   * Plan task `5h-ii-a`.
   *
   * ⚠️⚠️ THE WORDS EXIST BECAUSE OF A SENTENCE THE OWNER SAID IN `5h-i`: *"Most
   * likely the user will realize if he looks at his purchase history for the
   * last week/couple of days."* This screen is that look, and `5h-ii-b` hangs
   * `Corregir` and `Eliminar` off its rows.
   *
   * ⚠️⚠️ NOTHING HERE SAYS *cancelar*, *reversa*, *anular* OR *documento*, AND
   * THAT IS [[users-dont-do-bookkeeping]] APPLIED TO THE VOCABULARY BEFORE A
   * BUTTON EXISTS TO NEED IT. A shopkeeper looks at *what she bought*; she does
   * not audit a ledger. ⚠️ The word for the thing is `compra` and `venta` — the
   * two the tabs already use — and never a third noun for the same object.
   */
  documents: {
    /** The banda. ⚠️ Not *Historial*: it is what just happened, not an archive. */
    title: 'Lo último',
    /** ⚠️ *Volver* and not *Cerrar*, `ES.costs.back`'s rule: you went INTO it. */
    back: 'Volver',

    /**
     * ⚠️⚠️ THE SWITCH — TWO-WAY UNTIL `6a-ii-a` AND NOW THREE — AND ITS WORDS
     * ARE `ES.tabs`' OWN RATHER THAN NEW ONES. ⚠️ **It is a `Record` keyed by
     * `DocumentKind` since that row**, so a fourth kind is a TypeScript error
     * rather than a button rendering `undefined`; it was two flat keys and a
     * ternary in the screen, and a third would have nested that ternary. A screen that says *Compras* over a tab that says *Comprar* is this
     * repository's stale-duplicate defect in its cheapest form — but these are
     * not the same part of speech: the tab is *what you do*, this is *what you
     * did*. So they are spelled here, once, as the nouns.
     */
    tab: {
      purchase: 'Compras',
      sale: 'Ventas',
      /**
       * ⚠️⚠️ THE THIRD, AND IT IS THE ONE WORD THAT IS THE SAME AS ITS TAB.
       * *Comprar → Compras* and *Vender → Ventas* are a verb and its noun; the
       * module above `desperdicio.tsx` is a noun already, so there is no second
       * form to reach for. ⚠️ **Since the owner's ruling of 2026-10-20 that noun
       * is *Merma*, everywhere** — *"the word is easier to promote since is not
       * actual waste"* — and so is this tab. It was *Desperdicio*, and this
       * comment had argued against *Mermas* because `0003` names `merma de
       * preparación` as one CAUSE among five; the cause keeps its own wording.
       */
      waste: 'Merma',
    },

    /**
     * ⚠️ WHAT THE LIST IS OF, under the banda. It names the WINDOW, because a
     * list with a silent bound is one a shopkeeper reads as complete — and the
     * delivery she is looking for may be eight days old.
     */
    subtitle: 'Los últimos siete días',

    /**
     * ⚠️ IN FLIGHT, AND IT IS THE `Cargando productos…` SHAPE THE OWNER FOUND ON
     * HIS OWN PHONE ON 2026-09-22 — so it says what it is waiting for and never
     * sits there looking like an answer.
     */
    loading: 'Buscando…',

    /**
     * ⚠️⚠️ TWO EMPTY STATES AND NOT ONE, BECAUSE THEY ARE DIFFERENT FACTS. In
     * the pilot's first week a shop has deliveries and few sales, or the
     * reverse, and *no hay nada* under the wrong tab reads as the app having
     * lost the thing she keyed an hour ago.
     *
     * ⚠️ NEITHER APOLOGISES AND NEITHER SUGGESTS A FIX, `ES.costs.nothing`'s
     * rule: the shopkeeper is the one who fills this screen and the next
     * delivery does it.
     */
    /**
     * ⚠️⚠️ A `Record` OVER `DocumentKind` SINCE `6a-ii-a`, AND IT IS KEYED BY THE
     * WIRE WORD RATHER THAN BY A SPANISH ONE — so a fourth kind is a TypeScript
     * error in `documentsLine` rather than a screen that renders `undefined`.
     * ~~noPurchases / noSales~~ were two flat keys and a ternary picked between
     * them; a third would have made that ternary a nested one in `@/api/documents`.
     */
    nothing: {
      purchase: 'No hay compras de los últimos siete días.',
      sale: 'No hay ventas de los últimos siete días.',
      /**
       * ⚠️ IT DOES NOT SAY *nada que reportar* OR CONGRATULATE HER. A week with
       * no write-offs is a good week AND a week where nobody keyed one, and this
       * screen cannot tell which — so it states the fact and stops.
       */
      waste: 'No hay merma de los últimos siete días.',
    },

    /**
     * ⚠️ A PRODUCT THIS PHONE CANNOT NAME — the plain embed's branch in
     * `@/api/documents`. The LINE still shows, because a delivery quietly
     * missing a row is worse than one with a row it cannot name, and a uuid on
     * screen is not a name.
     */
    unknownProduct: 'Producto sin nombre',

    /**
     * ⚠️ A FIGURE THIS PHONE COULD NOT READ — `ES.home.noFigure`'s rule, and its
     * reason: a peso amount that went through a float is the one thing `R5`
     * forbids near the ledger, so an unparseable total is withheld rather than
     * approximated. ⚠️ The ROW still stands: this list has no sum to spoil, and
     * dropping it would hide the delivery somebody came here to find.
     */
    noFigure: 'Sin dato',

    /* ----------------------------------------------------------------------
     * PUTTING A DOCUMENT RIGHT — plan task `5h-ii-b`, ruled by the owner in
     * `5h-i`'s simulation round on 2026-09-26.
     *
     * ⚠️⚠️ NOT ONE OF THESE WORDS IS *cancelar*, *anular*, *reversa* OR
     * *nota de crédito*, AND THAT IS THE RULE RATHER THAN A PREFERENCE. The
     * ledger cancels a document by writing a mirror image of it; the shopkeeper
     * corrects a mistake. **She is never handed our internal state**
     * ([[users-dont-do-bookkeeping]]).
     * -------------------------------------------------------------------- */

    /**
     * ⚠️ THE TWO BUTTONS. `Corregir` because it takes her somewhere to fix it,
     * and `Eliminar` because the case he named is a delivery keyed twice —
     * *"yes, delete for a duplicate"* — where there is nothing to fix.
     */
    correct: 'Corregir',
    remove: 'Eliminar',

    /**
     * ⚠️⚠️ TWO DIFFERENT QUESTIONS AND NOT ONE WITH A NOUN SWAPPED IN, because
     * the two acts end in different places. `Corregir` says where she is going,
     * so the capture screen opening is expected rather than startling;
     * `Eliminar` says the thing is going away, which is the whole of it.
     *
     * ⚠️ NEITHER PROMISES THAT NOTHING IS WRITTEN, because something is: the
     * ledger keeps both halves for ever. They describe what she will SEE.
     */
    correctAsk: '¿Corregir esta nota? Se va a borrar y la vuelves a capturar.',
    removeAsk: '¿Eliminar esta nota? Ya no va a aparecer aquí.',

    /** ⚠️ THE CONFIRM WORD IS THE VERB AND NOT *Sí*, C3.16's rule: a person
     *  reading only the button must know what it does. */
    correctConfirm: 'Sí, corregir',
    removeConfirm: 'Sí, eliminar',
    cancel: 'Cancelar',

    /** ⚠️ THE WRITE IS IN FLIGHT. It is a sentence and not a spinner alone,
     *  `loading`'s rule: it says what it is waiting for. */
    working: 'Un momento…',

    /**
     * ⚠️⚠️ A SECOND LINE ON THE `Corregir` QUESTION, AND ONLY WHEN THE CART IT IS
     * ABOUT TO REPLACE IS NOT EMPTY. `load` replaces rather than merges — two
     * documents in one cart is not a thing anybody asked for — so the one way
     * this loses work is a delivery she started, walked away from and never
     * committed. **She is told before it happens rather than after.**
     */
    correctBusy: 'Lo que tienes sin terminar en esa pantalla se va a perder.',

    /** ⚠️ WHAT CLOSES A REFUSAL. Not `Cancelar`: there is nothing left to
     *  cancel, and the only thing to do is read it and go. */
    gotIt: 'Entendido',

    /* ----------------------------------------------------------------------
     * ⚠️⚠️ THE AUDIT TRAIL, AND THESE TWO ARE THE ONLY STRINGS IN THIS FILE THE
     * SHOPKEEPER NEVER SEES. They land in `reversal_reason` on the compensating
     * document and they are the only record of WHY it was written — *"Of course
     * we will have a history of any of these changes for audit reasons."*
     *
     * ⚠️ THEY LIVE HERE RATHER THAN IN `@/api/corrections` SO THE TRAIL AND THE
     * BUTTON THAT WRITES IT CANNOT DRIFT: rename the button and the reason is
     * one line away, not one module away. The OWNER is the reader, so they are
     * in Spanish like everything else on this page.
     * -------------------------------------------------------------------- */
    reasonCorrected: 'Corregida desde Lo último',
    reasonDeleted: 'Eliminada desde Lo último',

    /* ----------------------------------------------------------------------
     * THE DOCUMENT THAT HAS NOT BEEN SENT YET — plan task `5h-ii-c`, ruled by
     * the owner on 2026-09-26: she fixes it now rather than waiting for it to
     * land.
     *
     * ⚠️⚠️ NOT ONE OF THESE WORDS IS *cola*, *outbox*, *pendiente*, *sincronizar*
     * OR *estado*, AND THAT IS THE RULE RATHER THAN A PREFERENCE. The queue is
     * ours; what she has is a note that is still on her phone because there was
     * no signal. **She is never handed our internal state**
     * ([[users-dont-do-bookkeeping]]) — and she is never told a delivery failed,
     * because it has not.
     * -------------------------------------------------------------------- */

    /**
     * ⚠️ THE GROUP'S HEADING, ABOVE THE SERVER'S LIST. *Sin enviar* and not
     * *Sin conexión*: the notice at the bottom of the screen already says
     * whether there is signal, and these rows are about the NOTES rather than
     * about the link — they are still here after the signal comes back, for the
     * second it takes to drain.
     */
    unsent: 'Sin enviar',
    /**
     * ⚠️ `8g` (2026-10-19), LO ÚLTIMO BY DAY: how many a day holds, beside its
     * name in small capitals; what a closed line says under its title; and the
     * empty week, said plainly with what will appear there.
     */
    count: {
      sale: (n: number) => (n === 1 ? '1 venta' : `${n} ventas`),
      purchase: (n: number) => (n === 1 ? '1 compra' : `${n} compras`),
      waste: (n: number) => (n === 1 ? '1 registro' : `${n} registros`),
    },
    moreLines: (n: number) => (n === 1 ? 'y 1 producto más' : `y ${n} productos más`),
    products: (n: number) => (n === 1 ? '1 producto' : `${n} productos`),
    emptyWeek: {
      sale: { title: 'Esta semana no hay ventas', hint: 'Lo que cobres en Vender aparece aquí durante siete días, para corregirlo si hace falta.' },
      purchase: { title: 'Esta semana no hay compras', hint: 'Lo que registres en Comprar aparece aquí durante siete días, para corregirlo si hace falta.' },
      waste: { title: 'Esta semana no se tiró nada', hint: 'Lo que registres en Merma aparece aquí durante siete días, para corregirlo si hace falta.' },
    },

    /**
     * ⚠️⚠️ WHAT IT MEANS, IN ONE LINE, AND IT PROMISES WHAT THE APP ACTUALLY
     * DOES. The drain is automatic — a reconnect, an app wake or the next commit
     * triggers it — so there is nothing for her to press and the sentence must
     * not imply there is. ⚠️ *Solas* rather than a time: nothing in this app can
     * honestly say WHEN, because that is the shop's signal and not ours.
     */
    unsentNote: 'Todavía están en este teléfono. Se envían solas cuando vuelve la señal.',

    /**
     * ⚠️⚠️ TWO QUESTIONS OF THEIR OWN AND NOT THE LANDED ONES REWORDED, BECAUSE
     * THE ANSWER IS GENUINELY DIFFERENT. `removeAsk` says a note *ya no va a
     * aparecer aquí* — true of a voided document, which stays in the ledger
     * behind a mirror image of itself. An unsent note was never sent, so
     * **nothing is recorded at all**, and that is the one fact this pair exists
     * to say out loud: it is the difference the owner was shown before he ruled.
     *
     * ⚠️ NEITHER MENTIONS THE QUEUE and neither apologises. *Todavía no se
     * envía* is a fact about her phone that she can already see at the bottom of
     * the screen.
     */
    unsentCorrectAsk: '¿Corregir esta nota? Todavía no se envía, así que la borramos y la vuelves a capturar.',
    unsentRemoveAsk: '¿Eliminar esta nota? Todavía no se envía, así que no va a quedar registrada.',

    /**
     * ⚠️⚠️ THE ONE REFUSAL ON THIS PATH, AND IT IS GOOD NEWS DRESSED AS A
     * REFUSAL. Between her tap and the delete, the drain claimed the row and sent
     * it — so the note is fine, it is in the shop's records, and the thing to do
     * is correct it the way every landed note is corrected. **It tells her where
     * it went rather than that something failed**, and the list below it is
     * already the place it names.
     */
    unsentGone: 'Esta nota ya se envió. Corrígela en la lista de abajo.',
  },

  /**
   * NÚMEROS — WHAT AM I SELLING, AND WHAT DID IT BRING IN (`7a`).
   *
   * ⚠️ `Números` IS THE MODULE'S NAME AND NOT A TRANSLATION — the header of
   * this file. Área 9, 2026-09-14: *"charts and tables about their
   * transactions … it doesn't have to be very robust nor sophisticated for
   * now."* So the words are few and plain.
   */
  numbers: {
    title: 'Números',
    /** ⚠️ *Volver* and not *Cerrar*, `ES.costs.back`'s rule: you went INTO it. */
    back: 'Volver',
    /** The question the screen answers, under its name. §2.9's first row. */
    subtitle: 'Qué vendiste y cuánto te dejó',
    /** Día / Semana / Mes — the switch the owner named. */
    period: {
      dia: 'Día',
      semana: 'Semana',
      mes: 'Mes',
    },
    grouping: {
      producto: 'Por producto',
      familia: 'Por familia',
    },
    /** The heading when the period on screen is the one happening now. */
    current: {
      dia: 'Hoy',
      semana: 'Esta semana',
      mes: 'Este mes',
    },
    /** ⚠️ The grammar lives here, not at the call site — `members.shareMessage`'s rule. */
    weekOf: (day: string) => `Semana del ${day}`,
    /**
     * ⚠️ *CON IVA* IS SAID, because it is the ruling and a shopkeeper who has
     * kept a notebook will check it against one: §2.9, 2026-09-14 — revenue is
     * GROSS, the number that reconciles against the cash in the till.
     */
    total: 'Ventas, con IVA',
    /** The window holds no sale at all — six months, not only the period on screen. */
    nothing: 'Todavía no hay ventas que contar. Aparecerán aquí en cuanto vendas.',
    /** The period on screen holds none, but others do. */
    emptyPeriod: 'No hubo ventas en este periodo.',
    /**
     * ⚠️ THE MARK ON A PRODUCT ROW THAT OPENS `Precios` (`7b`) — `monthExport.nextMark`'s
     * glyph, so the app has one way of saying *there is more this way*. A family
     * row carries none: it opens nothing. The hint is what a screen reader says.
     */
    opens: '›',
    opensHint: 'Ver cómo se han movido sus precios',
    /** ⚠️ `8g` (2026-10-20): the sales page, opened from *Vendiste*. */
    salesTitle: 'Ventas',
    /**
     * ⚠️ `8g` — TU MES, the owner's rulings of 2026-10-20: the month in the three
     * counters' colours, and every comparison in PESOS AND WORDS, never a
     * percentage. The grammar lives here (`members.shareMessage`'s rule).
     */
    mes: {
      title: 'Tu mes',
      sold: 'Vendiste',
      bought: 'Compraste',
      thrown: 'Se tiró',
      previousMonth: 'Mes anterior',
      nextMonth: 'Mes siguiente',
      /**
       * Against last month. ⚠️ The month under way is compared with the SAME DAYS
       * of the last one (`monthSales`), and the sentence says so. A fall is said
       * plainly and in ink, never in red: it is information, not an alarm.
       */
      compare: (delta: number, amount: string, month: string, sameDays: boolean) => {
        const against = sameDays ? `en los mismos días de ${month}` : month;
        if (delta === 0) return sameDays ? `Igual que en los mismos días de ${month}` : `Igual que ${month}`;
        return delta > 0 ? `${amount} más que ${against}` : `${amount} menos que ${against}`;
      },
      purchases: (deliveries: number, top: string | null) => {
        const count = deliveries === 1 ? '1 entrega' : `${deliveries} entregas`;
        return top === null ? count : `${count} · ${top} el que más`;
      },
      noPurchases: 'Ninguna entrega este mes',
      pieces: (n: string) => (n === '1' ? '1 pieza' : `${n} piezas`),
      nothingThrown: 'Nada este mes',
      topReason: (cause: string) => `${cause}, lo que más`,
      download: 'Descargar el mes',
      /** A figure that could not be read: a dash and this, never a smaller number. */
      unreadable: 'No se pudo leer ahora',
      opensHint: 'Ver tus ventas, día por día y producto por producto',
    },
    /** ⚠️ `8g`: a shop's first week — never an empty screen on day one. */
    firstWeek: {
      title: 'Tu primera semana',
      days: (n: number) => (n === 1 ? 'Hoy empezaste con Wera Tienda' : `Llevas ${n} días con Wera Tienda`),
      encourage: 'Cada venta que registras hace tus números más útiles.',
    },
    /**
     * ⚠️ `8g` — DESCUBRE: what her own numbers say, each with one line of what it
     * is FOR. ⚠️ A TIP IS ABOUT HER OWN PATTERN AND NEVER AN ORDER QUANTITY OR A
     * SUPPLIER — the owner's ruling of 2026-10-20: a wrong tip costs trust.
     */
    descubre: {
      title: 'Descubre',
      hoursTitle: '¿A qué hora vendes más?',
      hoursWindow: (from: number, to: number) => {
        const twelve = (h: number) => (h % 12 === 0 ? 12 : h % 12);
        const part = (h: number) =>
          h < 5 || h >= 24 ? 'de la madrugada' : h < 12 ? 'de la mañana' : h < 19 ? 'de la tarde' : 'de la noche';
        return part(from) === part(to)
          ? `De ${twelve(from)} a ${twelve(to)} ${part(to)}`
          : `De ${twelve(from)} ${part(from)} a ${twelve(to)} ${part(to)}`;
      },
      hoursTip: (from: number) =>
        `Ten la tienda lista antes de las ${from % 12 === 0 ? 12 : from % 12}: el refri lleno y cambio en la caja.`,
      hoursBasis: 'Con tus ventas de las últimas cuatro semanas.',
      dayTitle: 'Tu mejor día',
      dayBig: (weekday: string) => `Los ${weekday.endsWith('s') ? weekday : `${weekday}s`}`,
      dayDetail: (best: string, bestAmount: string, worst: string, worstAmount: string) =>
        `Un ${best} vendes ${bestAmount}; un ${worst}, ${worstAmount}.`,
      dayTip: (best: string) => `Que no te falte nada el ${best}: es el día que más vendes.`,
      quincenaTitle: 'El efecto quincena',
      /** ⚠️ Pesos and words, never a percentage — the owner's ruling for Números. */
      quincenaBig: (way: 'mas' | 'igual' | 'menos', amount: string) =>
        way === 'igual'
          ? 'En quincena vendes casi igual'
          : `En quincena vendes ${amount} ${way === 'mas' ? 'más' : 'menos'} al día`,
      quincenaDetail: (quincena: string, other: string) => `Un día de quincena: ${quincena}. Otro día: ${other}.`,
      quincenaBasis: 'Cuenta como quincena el 15 y el 16, y del 30 al 1.',
      quincenaTip: (way: 'mas' | 'igual' | 'menos') =>
        way === 'mas'
          ? 'La gente cobra el 15 y el 30. Ten más de lo que más vendes esos días.'
          : way === 'igual'
            ? 'En tu tienda la quincena casi no se nota: vendes parejo todo el mes.'
            : 'Entre quincenas vendes más: que entonces no te falte nada.',
      /** The date axis under the quincena's bars: the 1st, the middle, the end. */
      quincenaAxis: ['1', '15', '30'],
      ticketTitle: 'Cada cliente te deja',
      ticketBig: (amount: string) => `${amount} en promedio`,
      ticketNow: 'Estas 2 semanas',
      ticketBefore: 'Las 2 anteriores',
      ticketDetail: (sales: number, biggest: string) =>
        `${sales} ventas en estas 2 semanas. La más grande: ${biggest}.`,
      ticketTip: 'Sube cuando, al cobrar, ofreces algo más: «¿le doy también su refresco?»',
      /** *el 3 de junio* — the month passed in, the grammar here. */
      dayWords: (date: number, month: string) => `el ${date} de ${month}`,
      risesTitle: 'Lo que más subió de precio',
      /** ⚠️ Per the product's own price unit, and never a percentage. */
      perUnit: (unit: string) =>
        unit === 'kg' ? 'el kilo' : unit === 'pza' ? 'la pieza' : unit === 'l' ? 'el litro' : unit === 'manojo' ? 'el manojo' : `por ${unit}`,
      risesBig: (name: string, amount: string, perUnit: string) => `${name}: +${amount} ${perUnit}`,
      risesDetail: (from: string, to: string, since: string) => `Lo comprabas a ${from} ${since}; ahora, a ${to}.`,
      risesMore: (amount: string, perUnit: string) => `+${amount} ${perUnit}`,
      risesTip: 'Eso es la inflación: lo que compras sube. Si tu precio de venta no sube igual, cada venta te deja menos.',
      risesNone: 'Nada te ha subido de precio',
      risesNoneDetail: (since: string) => `Desde ${since}, lo que compras te cuesta igual o menos.`,
      risesNoneTip: 'Cuando algo te suba, aquí lo vas a ver primero.',
      risesOpen: 'Ver cómo ha cambiado',
      yearTitle: 'Tu año en cuadritos',
      yearBig: 'Cada cuadrito es un día',
      yearDetail: 'Entre más oscuro, más vendiste. Los blancos: días sin ventas.',
      yearTip: 'Con el tiempo vas a ver tus temporadas: quincenas, regreso a clases, diciembre.',
    },
    /**
     * ⚠️ `8g`, round 4 — *Tu semana*, last week as four cards on Mondays. The
     * fourth is not the canvas's: tips about a supplier or an order quantity were
     * ruled out the same day (`@/api/semana`).
     */
    semana: {
      range: (from: string, to: string) => `${from} al ${to}`,
      title: (range: string) => `Tu semana · ${range}`,
      sold: 'Vendiste',
      compare: (centavos: number, amount: string) =>
        centavos === 0
          ? 'Lo mismo que la semana pasada'
          : `${amount} ${centavos > 0 ? 'más' : 'menos'} que la semana pasada`,
      bestTitle: 'Tu día más fuerte',
      bestBig: (weekday: string) => `El ${weekday}`,
      bestDetail: (amount: string, sales: number | null) =>
        sales === null ? amount : `${amount} en ${sales} ${sales === 1 ? 'venta' : 'ventas'}`,
      bestRecord: (weekday: string) => `Tu mejor ${weekday} desde que usas Wera Tienda.`,
      starTitle: 'La estrella de la semana',
      thrownTitle: 'Para esta semana',
      thrownBig: (quantity: string, name: string) => `Se tiró ${quantity} de ${name}`,
      /** ⚠️ About her own shop, never a supplier or how much to order. */
      thrownTip: (reason: string | null) =>
        reason === 'caducado'
          ? 'Revisa las fechas al acomodar: lo más viejo, adelante.'
          : reason === 'dañado'
            ? 'Revisa cómo se guarda y cómo se acomoda.'
            : 'Anotar lo que se tira es la mitad de cuidarlo.',
      nothingThrown: 'No se tiró nada',
      nothingTip: 'Lo que no se tira es dinero que se queda contigo.',
      open: 'Ver mis números',
      close: 'Cerrar',
      ready: 'Tu semana está lista',
      readyLine: (range: string) => `Lo que pasó del ${range}`,
      someProduct: 'Un producto',
      piece: (n: string) => (n === '1' ? '1 pieza' : `${n} piezas`),
      bunch: (n: string) => (n === '1' ? '1 manojo' : `${n} manojos`),
    },
    /** ⚠️ `7c` — *Se tiró*, opened: the month's write-offs product by product, in quantity and never in money. */
    tirado: {
      title: 'Lo que se tiró',
      subtitle: 'Primero, lo que tiraste más veces',
      times: (n: number) => (n === 1 ? '1 vez' : `${n} veces`),
      opensHint: 'Ver qué se tiró, producto por producto',
    },
    /** ⚠️ `8g` — what opens as a shop builds its history, and how long until it does. */
    pronto: {
      title: 'Se abren pronto',
      hours: '¿A qué hora vendes más?',
      hoursWhen: (left: number) => (left === 1 ? 'Te falta 1 venta' : `Te faltan ${left} ventas`),
      day: 'Tu mejor día de la semana',
      dayWhen: (left: number) => (left === 1 ? 'Mañana' : `En ${left} días`),
      quincena: 'El efecto quincena',
      /** ⚠️ The month is named once it is not this one — *después del 15* on the 20th is ambiguous. */
      quincenaWhen: (date: number, month: string | null) => `Después del ${date}${month === null ? '' : ` de ${month}`}`,
      tomorrow: 'Mañana',
      ticket: 'Cuánto te deja cada cliente',
      rises: 'Cómo cambian tus precios',
      risesWhen: (left: number) =>
        left === 1 ? 'Te falta 1 compra del mismo producto' : `Te faltan ${left} compras del mismo producto`,
      year: 'Tu año en cuadritos',
    },
  },

  /**
   * THE MONTH, AS A FILE — plan task `7d`, on Números. ⚠️ Drawn for a manager
   * and the owner only: `0033` gives a cashier zero rows (ruled 2026-09-28).
   */
  monthExport: {
    heading: 'Descargar un mes',
    /** Under the heading — what is in the file, said once so nobody has to guess. */
    subtitle: 'El PDF es el estado de cuenta de tu mes. La hoja de cálculo trae cada venta, compra y merma, línea por línea.',
    previous: 'Mes anterior',
    next: 'Mes siguiente',
    /** The two marks the picker draws; the words above are what a screen reader says. */
    previousMark: '‹',
    nextMark: '›',
    csv: 'Hoja de cálculo (CSV)',
    pdf: 'PDF',
    preparing: 'Preparando…',
    /** ⚠️ The month is passed in, the grammar lives here (`members.shareMessage`'s rule). */
    nothing: (month: string) => `No hubo movimientos en ${month}.`,
    cannotShare: 'Este teléfono no puede compartir archivos.',
    failed: 'No se pudo preparar el archivo. Intenta de nuevo.',
    /** ⚠️ Lower case, no accent — it becomes a filename on somebody else's computer. */
    fileStem: 'movimientos',
    /** The share sheet's title. */
    shareTitle: 'Movimientos',
    kind: {
      sale: 'Venta',
      purchase: 'Compra',
      waste: 'Merma',
    },
    section: {
      sale: 'Ventas',
      purchase: 'Compras',
    },
    noneOfKind: {
      sale: 'No hubo ventas este mes.',
      purchase: 'No hubo compras este mes.',
      waste: 'No se tiró nada este mes.',
    },
    yes: 'Sí',
    /**
     * ⚠️ THE CSV'S HEADER ROW, IN THIS ORDER — `monthCsv` writes each row in the
     * same order, and the suite asserts the lengths agree.
     */
    columns: {
      day: 'Fecha',
      hour: 'Hora',
      kind: 'Tipo',
      document: 'Documento',
      product: 'Producto',
      family: 'Familia',
      qty: 'Cantidad',
      unit: 'Unidad',
      unitPrice: 'Precio por unidad',
      net: 'Sin IVA',
      tax: 'IVA',
      gross: 'Total',
      provider: 'Proveedor',
      reason: 'Motivo',
      expiry: 'Caducidad',
      reversal: 'Cancelación',
      who: 'Quién',
      store: 'Tienda',
    },
    /** The name `0039` stores on the row every shop is born with, and what the file says for it. */
    genericStored: 'Genérico',
    direct: 'Compra directa',
  },

  /** THE MONTH'S STATEMENT, ON PAPER (`@/export/estadoHtml`). The words are the approved sample's. */
  statement: {
    title: 'Estado de cuenta',
    /** ⚠️ ASCII and lower case: it becomes a filename. */
    fileStem: 'estado-de-cuenta',
    period: 'Periodo',
    periodDays: (end: number, month: string, year: string) =>
      end === 1 ? `1 de ${month} de ${year}` : `1 al ${end} de ${month} de ${year}`,
    madeOn: 'Hecho el',
    fullDay: (day: number, month: string, year: string) => `${day} de ${month} de ${year}`,
    bestDay: 'Tu mejor día',
    bestDayWas: (weekday: string, day: number, amount: string) => `${weekday} ${day}, ${amount}`,
    salesLine: (n: number, count: string, each: string) =>
      n === 1 ? '1 venta' : `${count} ventas · ${each} cada una, en promedio`,
    boughtLine: (deliveries: number, suppliers: number, direct: boolean) => {
      const count = deliveries === 1 ? '1 entrega' : `${deliveries} entregas`;
      if (suppliers === 0) return `${count} de compra directa`;
      return `${count} de ${suppliers === 1 ? '1 proveedor' : `${suppliers} proveedores`}${direct ? ' y compra directa' : ''}`;
    },
    /** What follows the first unit's figure: *40 pza y 92 manojos, en 16 productos*. */
    thrownLine: (rest: readonly string[], products: number) => {
      const where = products === 1 ? 'en 1 producto' : `en ${products} productos`;
      const last = rest.at(-1);
      if (last === undefined) return where;
      return `${rest.length === 1 ? last : `${rest.slice(0, -1).join(', ')} y ${last}`}, ${where}`;
    },
    nothing: 'Nada',
    summary: 'Resumen',
    untilDay: (day: number, month: string) => (day === 1 ? `1 de ${month}` : `1 al ${day} de ${month}`),
    top: 'Lo que más vendiste',
    from: 'A quién le compraste',
    byDay: 'Día por día',
    byDayNote: 'Lo que entró y lo que salió cada día. Una raya es un día sin ventas o sin entregas.',
    sold: 'Lo que vendiste',
    soldNote: 'Cada producto, del que más vendiste en pesos al que menos.',
    bought: 'Lo que compraste',
    boughtNote: 'Cada entrega, por proveedor.',
    thrown: 'Lo que se tiró',
    thrownNote: 'En cantidad y por motivo.',
    totalMonth: 'Total del mes',
    totalSold: 'Total vendido',
    totalBought: 'Total comprado',
    totalThrown: 'Total tirado',
    deliveries: (n: number) => (n === 1 ? '1 entrega' : `${n} entregas`),
    more: (n: number) => `y ${n} más`,
    continues: 'continúa',
    /** A day with none, a cause with nothing: never a zero. */
    none: '—',
    bunches: 'manojos',
    /** `waste.reason`'s words, short enough to head a column. */
    reasons: {
      caducado: 'Caducado',
      'dañado': 'Dañado',
      'merma de preparación': 'Preparación',
      'robo o faltante': 'Robo o faltante',
      'error de captura': 'Error',
    },
    columns: {
      day: 'Día',
      date: 'Fecha',
      sales: 'Ventas',
      sold: 'Vendiste',
      deliveries: 'Entregas',
      bought: 'Compraste',
      product: 'Producto',
      products: 'Productos',
      supplier: 'Proveedor',
      qty: 'Cantidad',
      timesSold: 'En cuántas ventas',
      net: 'Sin IVA',
      tax: 'IVA',
      total: 'Total',
      change: 'Diferencia',
    },
    madeWith: 'Hecho con Wera Tienda',
    notAnInvoice: 'No es una factura ni un comprobante fiscal.',
    sheet: (n: number, of: number) => `Hoja ${n} de ${of}`,
  },

  /**
   * ⚠️ §5's READINGS, FOR THE OWNER ALONE — plan task `5P-a`. Reached by a long
   * press on Ajustes' title, on a build made with `EXPO_PUBLIC_PILOT`, by the
   * owner; nobody else can open it (rulings 42 and 45). No shopkeeper reads
   * any word in this block.
   */
  pilot: {
    title: 'Lecturas del piloto',
    close: 'Cerrar',
    build: (label: string) => `Versión ${label}`,
    period: {
      hoy: 'Hoy',
      semana: 'Últimos 7 días',
    } as Readonly<Record<'hoy' | 'semana', string>>,
    screen: {
      vender: 'Vender',
      comprar: 'Comprar',
      desperdicio: 'Merma',
    } as Readonly<Record<'vender' | 'comprar' | 'desperdicio', string>>,
    measure: {
      commit_ms: 'Deslizar → confirmación',
      round_trip_ms: 'Envío al servidor',
      open_ms: 'Abrir la app → Vender',
      taps: 'Toques por registro',
    } as Readonly<Record<'commit_ms' | 'round_trip_ms' | 'open_ms' | 'taps', string>>,
    /** A time against its budget: the p95, the ceiling, and how many readings. */
    ms: (value: number, ceiling: number, n: number) =>
      `${value} ms (p95) · meta ${ceiling} ms · ${n} ${n === 1 ? 'lectura' : 'lecturas'}`,
    /** Taps against theirs: the median. */
    count: (value: number, ceiling: number, n: number) =>
      `${value} (mediana) · meta ${ceiling} · ${n} ${n === 1 ? 'lectura' : 'lecturas'}`,
    verdict: {
      within: 'Dentro',
      over: 'Fuera',
      none: 'Sin lecturas',
    } as Readonly<Record<'within' | 'over' | 'none', string>>,
    /** Abandonment: started and left, out of every start. The rate arrives in tenths of a percent. */
    gaveUp: (gaveUp: number, whole: number, rate: string) =>
      `Abandonos: ${gaveUp} de ${whole} (${rate} %)`,
    passedThrough: (n: number) => `Solo de paso, sin tocar nada: ${n}`,
    loading: 'Leyendo…',
  },

  /**
   * ⚠️ SCAFFOLDING, AND IT IS DELETED BY THE TASK THAT BUILDS EACH SCREEN.
   * 5a-ii ships the shell — the tab bar, the scale and the formatter — and
   * three of its four routes are empty rooms with the right name on the door.
   * The screens themselves are 5d–5h.
   */
  placeholder: {
    pending: 'Esta pantalla todavía no existe.',
  },
} as const;
