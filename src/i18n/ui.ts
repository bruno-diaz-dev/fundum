/** Languages of the site. Spanish is the original and lives at the root; English lives under `/en/`. */
export const LANGS = ['es', 'en'] as const;
export type Lang = (typeof LANGS)[number];

/** `/linux/permisos/` in Spanish is `/en/linux/permisos/` in English. */
export const localize = (path: string, lang: Lang): string => (lang === 'en' ? `/en${path}` : path);

/** Path without its language, and the language it was in. */
export function splitPath(path: string): { lang: Lang; path: string } {
  return /^\/en(\/|$)/.test(path) ? { lang: 'en', path: path.slice(3) || '/' } : { lang: 'es', path };
}

/** `[...lang]` routes: no prefix for Spanish, `en` for English. */
export const LANG_PATHS = LANGS.map((lang) => ({ lang, param: lang === 'es' ? undefined : lang }));

const es = {
  site: {
    tagline: 'Fundum · DevOps desde la base',
    skip: 'Ir al contenido',
    license: 'Código con licencia MIT · Contenido con licencia CC BY-SA 4.0',
  },
  nav: {
    home: 'Fundum, inicio',
    main: 'Principal',
    route: 'Ruta',
    labs: 'Labs',
    about: 'Acerca',
    theme: 'Tema',
    themeHint: 'Cambiar tema (T)',
    switchLang: 'Read in English',
  },
  home: {
    description:
      'Una ruta guiada de DevOps que empieza en Linux, explica el porqué de cada comando y termina cada tema en un lab.',
    eyebrow: 'DevOps desde la base',
    heading: 'Aprende a operar sistemas reales, un porqué a la vez.',
    lead: 'Una ruta guiada que empieza en Linux y llega a Kubernetes. Cada comando viene con su explicación, y cada tema termina en un lab donde tú encuentras la falla.',
    start: 'Empezar por',
    see: 'Ver la ruta',
    note: 'gratis · español e inglés · sin cuenta',
    sample: 'lab · el disco lleno',
    how: 'Cómo se aprende aquí',
    steps: [
      {
        title: 'Primero el porqué',
        text: 'Lecciones cortas que explican qué resuelve cada herramienta antes de enseñarte a usarla.',
      },
      {
        title: 'Después lo rompes',
        text: 'Labs en una terminal simulada con fallas reales, con una guía paso a paso o como reto, solo con pistas.',
      },
      {
        title: 'Al final lo fijas',
        text: 'Cada módulo cierra con un reto que junta todo lo que viste, para que se quede en las manos.',
      },
    ],
    modules: 'Módulos de la ruta',
    count: 'módulos',
  },
  route: {
    title: 'La ruta',
    description:
      'Los doce módulos de Fundum, de Linux a seguridad e incidentes, en el orden en que conviene aprenderlos.',
    heading: 'De Linux a Kubernetes, en orden.',
    lead: 'Cada módulo se apoya en el anterior. Puedes saltar al que necesites, pero si empiezas desde cero, ve en orden.',
    soon: 'pronto',
    module: 'Módulo',
    modules: 'Módulos',
    total: 'en total',
    about: 'unas',
  },
  kind: { lesson: 'lección', lab: 'lab' },
  labs: {
    description: 'Todos los labs de Fundum: fallas reales en una terminal simulada, con guía paso a paso o como reto.',
    heading: 'Encuentra la falla.',
    lead: 'Cada lab es un caso real en una terminal simulada. Escribe comandos como en un servidor de verdad: cada uno te explica por qué sirve. Puedes ir con la guía, una pregunta a la vez, o resolverlo como reto.',
  },
  lesson: {
    why: 'Por qué importa',
    done: 'Leída ✓',
    markDone: 'Marcar como leída',
    next: 'Siguiente:',
    outline: 'En esta lección',
    tested: 'Probado con',
    sources: 'Fuentes',
  },
  lab: {
    mode: 'Modo del lab',
    guided: 'Guiado',
    challenge: 'Reto',
    step: 'Paso',
    of: 'de',
    show: 'Ver el comando',
    known: 'Lo que ya sabes',
    findings: 'Hallazgos',
    hints: 'Pistas',
    hint: 'Pista',
    open: 'abrir',
    reset: 'Empezar de nuevo',
    terminal: 'Terminal',
    unhelpful: 'sin aporte',
    solved: 'Lab resuelto',
    shortPath: 'El camino corto',
    tested: 'Salidas escritas para',
    user: 'usuario',
    found: '+ hallazgo',
  },
  /** What the lab's terminal answers on its own. */
  notes: {
    help: 'Escribe como en una terminal de verdad. Si te atoras, el modo guiado te muestra el comando de cada paso y el modo reto tiene pistas. «clear» limpia la pantalla.',
    place:
      'En este lab no te mueves de tu carpeta personal. Escribe la ruta completa en cada comando, por ejemplo «ls /var/log».',
    close: (tool: string) =>
      `«${tool}» sí sirve en este caso, pero escrito así este lab no tiene una respuesta. Revisa los espacios, las opciones y la ruta o el servicio que le pasas.`,
    unhelpful: 'Ese comando no aporta en este caso. Prueba con algo que mire el recurso que está fallando.',
  },
  about: {
    description: 'Qué es Fundum, cómo se escribe su contenido y cómo se comprueba que lo que enseña es correcto.',
    heading: 'Una ruta para aprender DevOps, desde la base.',
  },
  missing: {
    title: 'No encontrado',
    heading: 'Esta página no existe.',
    back: 'Volver a la ruta',
  },
};

export type Ui = typeof es;

const en: Ui = {
  site: {
    tagline: 'Fundum · DevOps from the ground up',
    skip: 'Skip to content',
    license: 'Code under the MIT license · Content under CC BY-SA 4.0',
  },
  nav: {
    home: 'Fundum, home',
    main: 'Main',
    route: 'Path',
    labs: 'Labs',
    about: 'About',
    theme: 'Theme',
    themeHint: 'Change theme (T)',
    switchLang: 'Leer en español',
  },
  home: {
    description:
      'A guided DevOps path that starts with Linux, explains the why behind every command and ends each topic in a lab.',
    eyebrow: 'DevOps from the ground up',
    heading: 'Learn to operate real systems, one why at a time.',
    lead: 'A guided path that starts with Linux and reaches Kubernetes. Every command comes with its explanation, and every topic ends in a lab where you find the failure.',
    start: 'Start with',
    see: 'See the path',
    note: 'free · English and Spanish · no account',
    sample: 'lab · the full disk',
    how: 'How you learn here',
    steps: [
      {
        title: 'First the why',
        text: 'Short lessons that explain what each tool solves before teaching you to use it.',
      },
      {
        title: 'Then you break it',
        text: 'Labs in a simulated terminal with real failures, with a step by step guide or as a challenge, with only hints.',
      },
      {
        title: 'Finally it sticks',
        text: 'Each module closes with a challenge that brings together everything you saw, so it stays in your hands.',
      },
    ],
    modules: 'Modules of the path',
    count: 'modules',
  },
  route: {
    title: 'The path',
    description:
      'The twelve modules of Fundum, from Linux to security and incidents, in the order worth learning them.',
    heading: 'From Linux to Kubernetes, in order.',
    lead: 'Each module builds on the previous one. You can jump to the one you need, but if you are starting from zero, go in order.',
    soon: 'soon',
    module: 'Module',
    modules: 'Modules',
    total: 'in total',
    about: 'about',
  },
  kind: { lesson: 'lesson', lab: 'lab' },
  labs: {
    description:
      'Every Fundum lab: real failures in a simulated terminal, with a step by step guide or as a challenge.',
    heading: 'Find the failure.',
    lead: 'Each lab is a real case in a simulated terminal. Type commands as you would on a real server: each one explains why it helps. You can follow the guide, one question at a time, or solve it as a challenge.',
  },
  lesson: {
    why: 'Why it matters',
    done: 'Read ✓',
    markDone: 'Mark as read',
    next: 'Next:',
    outline: 'In this lesson',
    tested: 'Tested with',
    sources: 'Sources',
  },
  lab: {
    mode: 'Lab mode',
    guided: 'Guided',
    challenge: 'Challenge',
    step: 'Step',
    of: 'of',
    show: 'Show the command',
    known: 'What you know so far',
    findings: 'Findings',
    hints: 'Hints',
    hint: 'Hint',
    open: 'open',
    reset: 'Start over',
    terminal: 'Terminal',
    unhelpful: 'unhelpful',
    solved: 'Lab solved',
    shortPath: 'The short path',
    tested: 'Outputs written for',
    user: 'user',
    found: '+ finding',
  },
  notes: {
    help: 'Type as you would in a real terminal. If you get stuck, guided mode shows you the command for each step and challenge mode has hints. "clear" clears the screen.',
    place:
      'In this lab you never leave your home folder. Type the full path in each command, for example "ls /var/log".',
    close: (tool: string) =>
      `"${tool}" does help in this case, but this lab has no answer for it written like that. Check the spaces, the options and the path or service you give it.`,
    unhelpful: "That command doesn't help in this case. Try something that looks at the resource that is failing.",
  },
  about: {
    description: 'What Fundum is, how its content is written and how what it teaches is checked.',
    heading: 'A path to learn DevOps, from the ground up.',
  },
  missing: {
    title: 'Not found',
    heading: 'This page does not exist.',
    back: 'Back to the path',
  },
};

export const UI: Record<Lang, Ui> = { es, en };
