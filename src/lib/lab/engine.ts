import { firstMatch, normalize, type Lab } from '../../schema/lab';

/** What the learner sees after each input. */
export type Entry =
  | { kind: 'command'; input: string; output: string; why: string; found?: string }
  | { kind: 'unhelpful'; input: string }
  | { kind: 'help'; input: string };

export interface LabState {
  /** Finding ids, in the order they were found. */
  found: string[];
  history: Entry[];
  /** Inputs that did not match any command. */
  unhelpful: number;
  /** Hints opened so far. */
  hints: number;
  solved: boolean;
}

export const UNHELPFUL = 'Ese comando no aporta en este caso. Prueba con algo que mire el recurso que está fallando.';

export const HELP =
  'Escribe como en una terminal de verdad. Lo que ya encontraste está a la izquierda y las pistas se abren una por una. «clear» limpia la pantalla.';

export function initialState(): LabState {
  return { found: [], history: [], unhelpful: 0, hints: 0, solved: false };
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

  const id = firstMatch(lab.commands, input);
  const command = lab.commands.find((c) => c.id === id);
  if (!command) {
    return {
      ...state,
      unhelpful: state.unhelpful + 1,
      history: [...state.history, { kind: 'unhelpful', input }],
    };
  }

  const isBlocked = command.requires !== undefined && !state.found.includes(command.requires);
  const output = isBlocked
    ? (command.blocked ?? '')
    : ([...command.after].reverse().find((v) => state.found.includes(v.when))?.output ?? command.output);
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
    solved: lab.findings.every((f) => found.includes(f.id)),
  };
}

/** Opens the next hint, if there is one left. */
export function openHint(lab: Lab, state: LabState): LabState {
  return { ...state, hints: Math.min(state.hints + 1, lab.hints.length) };
}
