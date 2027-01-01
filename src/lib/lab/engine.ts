import { firstMatch, normalize, type Lab, type LabCommand } from '../../schema/lab';

/** What the learner sees after each input. */
export type Entry =
  | { kind: 'command'; input: string; output: string; why: string; found?: string }
  | { kind: 'unhelpful'; input: string }
  /** The right tool, written in a way this lab has no answer for. */
  | { kind: 'close'; input: string; tool: string }
  /** `cd` or `pwd`: labs have no current folder. */
  | { kind: 'place'; input: string }
  | { kind: 'help'; input: string };

export interface LabState {
  /** Finding ids, in the order they were found. */
  found: string[];
  history: Entry[];
  /** Ids of the commands that worked, in order. Unlike `history`, `clear` keeps them. */
  ran: string[];
  /** Inputs that did not match any command. */
  unhelpful: number;
  /** Hints opened so far. */
  hints: number;
  solved: boolean;
}

export const UNHELPFUL = 'Ese comando no aporta en este caso. Prueba con algo que mire el recurso que está fallando.';

export const PLACE =
  'En este lab no te mueves de tu carpeta personal. Escribe la ruta completa en cada comando, por ejemplo «ls /var/log».';

export const closeText = (tool: string) =>
  `«${tool}» sí sirve en este caso, pero escrito así este lab no tiene una respuesta. Revisa los espacios, las opciones y la ruta o el servicio que le pasas.`;

export const HELP =
  'Escribe como en una terminal de verdad. Si te atoras, el modo guiado te muestra el comando de cada paso y el modo reto tiene pistas. «clear» limpia la pantalla.';

export function initialState(): LabState {
  return { found: [], history: [], ran: [], unhelpful: 0, hints: 0, solved: false };
}

/**
 * Runs one input and returns the next state. It never mutates `state`, so the
 * page can keep every step and tests can replay a path.
 */
export function run(lab: Lab, state: LabState, raw: string): LabState {
  const input = normalize(raw);
  if (input === '') return state;
  if (input === 'clear') return { ...state, history: [] };
  if (input === 'help') return { ...state, history: [...state.history, { kind: 'help', input }] };

  const available = lab.commands.filter((c) => isAvailable(c, state));
  const exact = firstMatch(available, input);
  const unsorted = exact === undefined ? /^((?:sudo )?du .+?) ?\| ?sort -(h|hr|rh)$/.exec(input) : null;
  const id = unsorted ? firstMatch(available, unsorted[1]!) : exact;
  const command = lab.commands.find((c) => c.id === id);
  if (!command) {
    const tool = toolOf(input);
    if (tool === 'cd' || tool === 'pwd') {
      return { ...state, history: [...state.history, { kind: 'place', input }] };
    }
    if (lab.commands.some((c) => toolOf(c.example) === tool)) {
      return { ...state, history: [...state.history, { kind: 'close', input, tool }] };
    }
    return {
      ...state,
      unhelpful: state.unhelpful + 1,
      history: [...state.history, { kind: 'unhelpful', input }],
    };
  }

  const isBlocked = command.requires !== undefined && !state.found.includes(command.requires);
  const plain = isBlocked
    ? (command.blocked ?? '')
    : ([...command.after].reverse().find((v) => state.found.includes(v.when))?.output ?? command.output);
  const output = unsorted ? sortSizes(plain, unsorted[2] !== 'h') : plain;
  const isNew = !isBlocked && command.reveals !== undefined && !state.found.includes(command.reveals);
  const found = isNew ? [...state.found, command.reveals!] : state.found;
  const entry: Entry = {
    kind: 'command',
    input,
    output,
    why: isBlocked ? (command.blockedWhy ?? command.why) : command.why,
    ...(isNew ? { found: command.reveals! } : {}),
  };

  return {
    ...state,
    found,
    history: [...state.history, entry],
    ran: isBlocked ? state.ran : [...state.ran, command.id],
    solved: lab.findings.every((f) => found.includes(f.id)),
  };
}

function isAvailable(command: LabCommand, state: LabState): boolean {
  const { found = [], ran = [] } = command.given ?? {};
  return found.every((id) => state.found.includes(id)) && ran.every((id) => state.ran.includes(id));
}

export interface GuideStep {
  /** Position of the question, starting at 1. */
  number: number;
  question: string;
  help: string;
  /** The next command to type, as its example. */
  command: string;
}

/** The first question without an answer, and the next command towards it. Undefined once the lab is solved. */
export function guideStep(lab: Lab, state: LabState): GuideStep | undefined {
  const index = lab.findings.findIndex((f) => !state.found.includes(f.id));
  const finding = lab.findings[index];
  if (!finding) return undefined;
  const { question, help, steps } = finding.guide;
  const reached = Math.max(...steps.map((id, i) => (state.ran.includes(id) ? i : -1)));
  const next = steps[Math.min(reached + 1, steps.length - 1)];
  return { number: index + 1, question, help, command: lab.commands.find((c) => c.id === next)!.example };
}

/** `sudo du -sh /var` uses `du`. */
function toolOf(input: string): string {
  return input.replace(/^sudo /, '').split(' ')[0]!;
}

/** What `sort -h` does to the output of `du`. Errors go to stderr, so they skip the pipe and come first. */
function sortSizes(output: string, reverse: boolean): string {
  const lines = output.split('\n');
  const errors = lines.filter((l) => l.startsWith('du: '));
  const size = (line: string) => {
    const [, n, unit] = /^([\d.]+)([KMGT]?)/.exec(line) ?? [];
    return [' KMGT'.indexOf(unit || ' '), Number(n ?? 0)] as const;
  };
  const sizes = lines
    .filter((l) => !l.startsWith('du: '))
    .sort((a, b) => {
      const [ua, na] = size(a);
      const [ub, nb] = size(b);
      return ua - ub || na - nb || (a < b ? -1 : 1);
    });
  return [...errors, ...(reverse ? sizes.reverse() : sizes)].join('\n');
}

/** Opens the next hint, if there is one left. */
export function openHint(lab: Lab, state: LabState): LabState {
  return { ...state, hints: Math.min(state.hints + 1, lab.hints.length) };
}
