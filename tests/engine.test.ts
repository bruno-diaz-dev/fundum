import { describe, expect, it } from 'vitest';
import { HELP, guideStep, initialState, openHint, run, type LabState } from '../src/lib/lab/engine';
import { LabSchema, type Lab } from '../src/schema/lab';

const lab: Lab = LabSchema.parse({
  order: 1,
  title: 'Lab de prueba',
  minutes: 5,
  summary: 'Un lab pequeño para probar el motor.',
  scenario: 'Un servicio falla por falta de espacio y hay que liberarlo antes de reiniciarlo.',
  host: 'admin@test-01',
  findings: [
    {
      id: 'lleno',
      prompt: 'Cuánto espacio queda',
      text: 'El disco está al 100%.',
      guide: {
        question: '¿Cuánto espacio queda?',
        help: 'Mide el espacio que queda en cada disco del servidor.',
        steps: ['df'],
      },
    },
    {
      id: 'libre',
      prompt: 'Liberar el espacio',
      text: 'Vaciaste el archivo grande.',
      guide: {
        question: '¿Cómo liberas el espacio?',
        help: 'Vuelve a medir y vacía el archivo grande sin borrarlo.',
        steps: ['df', 'vaciar'],
      },
    },
    {
      id: 'arriba',
      prompt: 'Levantar el servicio',
      text: 'El servicio volvió.',
      guide: {
        question: '¿Cómo vuelve el servicio?',
        help: 'Reinicia el servicio ahora que ya hay espacio libre.',
        steps: ['reiniciar'],
      },
    },
  ],
  commands: [
    {
      id: 'df',
      match: ['df( -h)?'],
      example: 'df -h',
      output: 'lleno',
      after: [{ when: 'libre', output: 'libre' }],
      reveals: 'lleno',
      why: 'df dice cuánto espacio queda.',
    },
    {
      id: 'vaciar',
      match: ['sudo truncate -s 0 big'],
      example: 'sudo truncate -s 0 big',
      output: '',
      reveals: 'libre',
      why: 'truncate vacía sin borrar.',
    },
    {
      id: 'reiniciar',
      match: ['sudo systemctl restart app'],
      example: 'sudo systemctl restart app',
      output: '',
      requires: 'libre',
      blocked: 'Job failed',
      blockedWhy: 'Sin espacio, el servicio vuelve a caer.',
      reveals: 'arriba',
      why: 'Con espacio, el servicio ya puede escribir.',
    },
  ],
  hints: ['Primero mide el espacio disponible en el disco.', 'Luego vacía el archivo grande y reinicia.'],
  solution: ['df', 'vaciar', 'reiniciar'],
  shortPath: 'df para medir, truncate para vaciar y systemctl restart para volver a levantar el servicio.',
  testedWith: ['Ubuntu 24.04 LTS'],
  sources: ['https://manpages.ubuntu.com/manpages/noble/man1/df.1.html'],
});

const play = (...inputs: string[]): LabState => inputs.reduce((s, i) => run(lab, s, i), initialState());

describe('lab engine', () => {
  it('reveals a finding once and keeps the order it was found in', () => {
    const s = play('df -h', 'df');
    expect(s.found).toEqual(['lleno']);
    expect(s.history.filter((e) => e.kind === 'command' && e.found)).toHaveLength(1);
  });

  it('normalizes spaces before matching', () => {
    expect(play('   df    -h  ').found).toEqual(['lleno']);
  });

  it('counts unknown commands as unhelpful without changing findings', () => {
    const s = play('ls', 'df');
    expect(s.unhelpful).toBe(1);
    expect(s.history[0]).toEqual({ kind: 'unhelpful', input: 'ls' });
    expect(s.found).toEqual(['lleno']);
  });

  it('does not call the right tool unhelpful when it is written another way', () => {
    const s = play('df --total', 'sudo df', 'cd /var/log');
    expect(s.unhelpful).toBe(0);
    expect(s.history.map((e) => e.kind)).toEqual(['close', 'close', 'place']);
    expect(s.found).toEqual([]);
  });

  it('sorts du sizes through sort -h, with errors first', () => {
    const du: Lab = {
      ...lab,
      commands: [
        {
          id: 'du',
          match: ['du -sh x'],
          example: 'du -sh x',
          output: "4.0K a\ndu: cannot read directory 'z': Permission denied\n39G v\n0 b\n1.2M c",
          after: [],
          why: 'du mide cada carpeta.',
        },
      ],
    };
    const sorted = (input: string) => {
      const last = run(du, initialState(), input).history.at(-1);
      return last?.kind === 'command' ? last.output.split('\n') : [];
    };
    const error = "du: cannot read directory 'z': Permission denied";
    expect(sorted('du -sh x | sort -h')).toEqual([error, '0 b', '4.0K a', '1.2M c', '39G v']);
    expect(sorted('du -sh x | sort -hr')).toEqual([error, '39G v', '1.2M c', '4.0K a', '0 b']);
  });

  it('switches to the output that applies after a finding', () => {
    const s = play('df', 'sudo truncate -s 0 big', 'df');
    const last = s.history.at(-1);
    expect(last?.kind === 'command' && last.output).toBe('libre');
  });

  it('does not reveal a finding while its requirement is missing', () => {
    const s = play('sudo systemctl restart app');
    expect(s.found).toEqual([]);
    const last = s.history.at(-1);
    expect(last?.kind === 'command' && last.output).toBe('Job failed');
    expect(last?.kind === 'command' && last.why).toBe('Sin espacio, el servicio vuelve a caer.');
  });

  it('skips a command until what it is given has happened', () => {
    const again = { ...lab.commands[0]!, id: 'df-otra-vez', output: 'otra salida', given: { found: [], ran: ['df'] } };
    const staged = { ...lab, commands: [again, ...lab.commands] };
    const first = run(staged, initialState(), 'df -h');
    expect(first.history.at(-1)).not.toMatchObject({ output: 'otra salida' });
    expect(run(staged, first, 'df -h').history.at(-1)).toMatchObject({ output: 'otra salida' });
  });

  it('guides with one question and one command at a time', () => {
    const step = (...inputs: string[]) => guideStep(lab, play(...inputs));
    expect(step()).toMatchObject({ number: 1, question: '¿Cuánto espacio queda?', command: 'df -h' });
    expect(step('df', 'clear')).toMatchObject({ number: 2, command: 'sudo truncate -s 0 big' });
    expect(step('sudo truncate -s 0 big')).toMatchObject({ number: 1, command: 'df -h' });
    expect(step('sudo systemctl restart app', 'df', 'sudo truncate -s 0 big')).toMatchObject({
      number: 3,
      command: 'sudo systemctl restart app',
    });
    expect(step('df', 'sudo truncate -s 0 big', 'sudo systemctl restart app')).toBeUndefined();
  });

  it('is solved only when every finding is found', () => {
    expect(play('df', 'sudo truncate -s 0 big').solved).toBe(false);
    expect(play('df', 'sudo truncate -s 0 big', 'sudo systemctl restart app').solved).toBe(true);
  });

  it('handles clear, help and empty input', () => {
    const s = play('df', 'clear');
    expect(s.history).toEqual([]);
    expect(s.found).toEqual(['lleno']);
    expect(play('help').history).toEqual([{ kind: 'help', input: 'help' }]);
    expect(HELP.length).toBeGreaterThan(20);
    expect(play('   ')).toEqual(initialState());
  });

  it('never mutates the state it receives', () => {
    const before = initialState();
    const frozen = JSON.stringify(before);
    run(lab, before, 'df');
    expect(JSON.stringify(before)).toBe(frozen);
  });

  it('opens hints one at a time up to the last one', () => {
    let s = initialState();
    for (let i = 0; i < 5; i++) s = openHint(lab, s);
    expect(s.hints).toBe(2);
  });
});

describe('lab schema', () => {
  const base = lab;
  const broken = (patch: (l: Lab) => unknown) => LabSchema.safeParse(patch(structuredClone(base))).success;

  it('rejects an example that another command would take', () => {
    expect(broken((l) => ({ ...l, commands: [{ ...l.commands[0], match: ['.*'] }, ...l.commands.slice(1)] }))).toBe(
      false,
    );
  });

  it('rejects a finding no command reveals', () => {
    expect(
      broken((l) => ({
        ...l,
        findings: [
          ...l.findings,
          { id: 'nadie', prompt: 'Algo sin comando', text: 'Nadie lo revela.', guide: l.findings[0]!.guide },
        ],
      })),
    ).toBe(false);
  });

  it('rejects a guide that uses an unknown command or does not end in its finding', () => {
    const withSteps = (steps: string[]) =>
      broken((l) => ({ ...l, findings: l.findings.map((f) => ({ ...f, guide: { ...f.guide, steps } })) }));
    expect(withSteps(['nadie'])).toBe(false);
    expect(withSteps(['df'])).toBe(false);
  });

  it('rejects a solution that misses a finding', () => {
    expect(broken((l) => ({ ...l, solution: ['df'] }))).toBe(false);
  });

  it('rejects requires without blocked or blockedWhy, and unknown references', () => {
    expect(broken((l) => ({ ...l, commands: l.commands.map((c) => ({ ...c, blockedWhy: undefined })) }))).toBe(false);
    expect(broken((l) => ({ ...l, commands: l.commands.map((c) => ({ ...c, blocked: undefined })) }))).toBe(false);
    expect(broken((l) => ({ ...l, commands: l.commands.map((c) => ({ ...c, reveals: c.reveals && 'otro' })) }))).toBe(
      false,
    );
  });

  it('rejects an invalid regular expression', () => {
    expect(broken((l) => ({ ...l, commands: [{ ...l.commands[0], match: ['df('] }, ...l.commands.slice(1)] }))).toBe(
      false,
    );
  });

  it('rejects a why that is too short to teach anything', () => {
    expect(broken((l) => ({ ...l, commands: [{ ...l.commands[0], why: 'porque sí' }, ...l.commands.slice(1)] }))).toBe(
      false,
    );
  });
});
