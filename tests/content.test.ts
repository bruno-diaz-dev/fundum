import { readdirSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { guideStep, initialState, run } from '../src/lib/lab/engine';
import { LabSchema } from '../src/schema/lab';
import { LessonSchema } from '../src/schema/lesson';
import { ModuleSchema } from '../src/schema/module';
import { LabTextSchema, LessonTextSchema, ModuleTextSchema, translateLab } from '../src/schema/translation';

const root = join(import.meta.dirname, '..', 'src', 'content');
const files = (dir: string, ext: string) =>
  readdirSync(join(root, dir), { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .flatMap((d) =>
      readdirSync(join(root, dir, d.name))
        .filter((f) => f.endsWith(ext))
        .map((f) => ({ module: d.name, slug: basename(f, ext), path: join(root, dir, d.name, f) })),
    );

const modules = ModuleSchema.array().parse(parse(readFileSync(join(root, 'modules.yaml'), 'utf8')));
const moduleIds = modules.map((m) => m.id);

const frontMatter = (text: string) => {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n/.exec(text);
  if (!match) throw new Error('sin front matter');
  return parse(match[1]!);
};

/** Everything a lesson shows as code, in blocks or inline. */
const codeOf = (text: string) => (text.match(/```[\s\S]*?```|`[^`\n]+`/g) ?? []).join('\n');

const lessons = files('lessons', '.md').map((f) => {
  const text = readFileSync(f.path, 'utf8');
  return { ...f, data: LessonSchema.parse(frontMatter(text)), code: codeOf(text) };
});
const labs = files('labs', '.yaml').map((f) => ({ ...f, data: LabSchema.parse(parse(readFileSync(f.path, 'utf8'))) }));

/** Every lab in both languages: a translation must play exactly like its original. */
const labEntries = labs.flatMap((l) => {
  const path = join(root, 'en', 'labs', l.module, `${l.slug}.yaml`);
  const text = LabTextSchema.parse(parse(readFileSync(path, 'utf8')));
  return [
    [`${l.module}/${l.slug}`, l.data],
    [`en/${l.module}/${l.slug}`, translateLab(l.data, text)],
  ] as const;
});

describe('route', () => {
  it('has unique module ids and orders', () => {
    expect(new Set(moduleIds).size).toBe(modules.length);
    expect(new Set(modules.map((m) => m.order)).size).toBe(modules.length);
  });

  it('puts every lesson and lab in a module that exists', () => {
    for (const item of [...lessons, ...labs]) expect(moduleIds, item.path).toContain(item.module);
  });

  it('gives every item of a module its own position and slug', () => {
    for (const id of moduleIds) {
      const items = [...lessons, ...labs].filter((i) => i.module === id);
      expect(new Set(items.map((i) => i.data.order)).size, id).toBe(items.length);
      expect(new Set(items.map((i) => i.slug)).size, id).toBe(items.length);
    }
  });
});

describe('disk-full lab', () => {
  const lab = labs.find((l) => l.slug === 'disco-lleno')!.data;

  it.each([
    'du -sh /dev/root',
    'du',
    'du -sh',
    'du -sh/dev/root/*',
    'du -sh /*',
    'sudo du -sh /* | sort -h',
    'df -h /',
  ])('answers what a learner tries: %s', (input) => {
    expect(run(lab, initialState(), input).history.at(-1)?.kind).toBe('command');
  });
});

describe('service-down lab', () => {
  const lab = labs.find((l) => l.slug === 'servicio-no-arranca')!.data;
  const last = (...inputs: string[]) => inputs.reduce((s, i) => run(lab, s, i), initialState()).history.at(-1)!;
  const firstFix = [
    'journalctl -u reportes',
    'ls -l /etc/reportes',
    'sudo chown root:reportes /etc/reportes/reportes.conf',
  ];

  it.each([
    'sudo journalctl -u reportes.service -n 20 --no-pager',
    'journalctl -u reportes --since today',
    'journalctl -u reportes -p err',
    'sudo chmod 644 /etc/reportes/reportes.conf',
    'sudo chmod 777 /etc/reportes/reportes.conf',
    'sudo chgrp reportes /etc/reportes/reportes.conf',
    'sudo apt install -y jq',
    'sudo -u reportes /opt/reportes/run.sh',
  ])('answers what a learner tries: %s', (input) => {
    expect(last(input).kind).toBe('command');
  });

  it('shows the second failure only after the first one is fixed and the service restarted', () => {
    expect(last(...firstFix, 'systemctl status reportes')).not.toHaveProperty('found');
    expect(last(...firstFix, 'sudo systemctl restart reportes', 'systemctl status reportes')).toMatchObject({
      found: 'segundo-error',
    });
  });

  it('does not accept opening the file to everyone as a fix', () => {
    const open = [...firstFix.slice(0, 2), 'sudo chmod 644 /etc/reportes/reportes.conf'];
    expect(last(...open, 'sudo -u reportes cat /etc/reportes/reportes.conf')).toMatchObject({
      output: 'cat: /etc/reportes/reportes.conf: Permission denied',
    });
  });
});

describe('labs only ask for what was taught', () => {
  const moduleOrder = new Map(modules.map((m) => [m.id, m.order]));
  const position = (i: { module: string; data: { order: number } }) => moduleOrder.get(i.module)! * 1000 + i.data.order;
  /** `sudo systemctl restart app` needs `systemctl restart`; `df -h` needs `df`. */
  const skill = (example: string) => {
    const [tool, next] = example.replace(/^sudo /, '').split(' ');
    return tool === 'systemctl' ? `${tool} ${next}` : tool!;
  };

  it.each(labs.map((l) => [`${l.module}/${l.slug}`, l] as const))('%s', (_, lab) => {
    const taught = lessons
      .filter((l) => position(l) < position(lab))
      .map((l) => l.code)
      .join('\n');
    const asked = [...lab.data.solution, ...lab.data.findings.flatMap((f) => f.guide.steps)];
    const missing = asked
      .map((id) => skill(lab.data.commands.find((c) => c.id === id)!.example))
      .filter((name) => !new RegExp(`(^|[^\\w/.-])${name}(?![\\w/.-])`, 'm').test(taught));
    expect([...new Set(missing)], 'comandos de la solución que ninguna lección anterior enseña').toEqual([]);
  });
});

describe('English', () => {
  const key = (f: { module: string; slug: string }) => `${f.module}/${f.slug}`;
  const blocks = (text: string) => text.match(/^ *```[\s\S]*?^ *```$/gm) ?? [];
  const count = (text: string, pattern: RegExp) => text.replace(/```[\s\S]*?```/g, '').match(pattern)?.length ?? 0;
  const spanish = /[áéíóúñü¿¡«»]/i;

  it('has every module, lesson and lab, and nothing else', () => {
    const text = ModuleTextSchema.array().parse(parse(readFileSync(join(root, 'en', 'modules.yaml'), 'utf8')));
    expect(text.map((m) => m.id)).toEqual(moduleIds);
    expect(files('en/lessons', '.md').map(key)).toEqual(lessons.map(key));
    expect(files('en/labs', '.yaml').map(key)).toEqual(labs.map(key));
  });

  it.each(files('en/lessons', '.md').map((f) => [key(f), f] as const))('follows the original in %s', (id, file) => {
    const text = readFileSync(file.path, 'utf8');
    const original = readFileSync(lessons.find((l) => key(l) === id)!.path, 'utf8');
    LessonTextSchema.parse(frontMatter(text));
    expect(text).not.toMatch(spanish);
    for (const part of [/^## /gm, /^\|/gm, /^- /gm, /^\d+\. /gm])
      expect(count(text, part), `${part}`).toBe(count(original, part));
    const lines = (t: string) => blocks(t).map((b) => b.split('\n').length);
    expect(lines(text)).toEqual(lines(original));
  });

  it.each(labEntries.filter((l) => l[0].startsWith('en/')))('leaves no Spanish in %s', (_, lab) => {
    expect(JSON.stringify(lab)).not.toMatch(spanish);
  });
});

describe.each(labEntries)('lab %s', (_, lab) => {
  const byId = (id: string) => lab.commands.find((c) => c.id === id)!;

  it('is solved by its own solution', () => {
    const state = lab.solution.reduce((s, id) => run(lab, s, byId(id).example), initialState());
    expect(state.found.sort()).toEqual(lab.findings.map((f) => f.id).sort());
    expect(state.solved).toBe(true);
    expect(state.unhelpful).toBe(0);
  });

  it('is solved by doing only what guided mode says', () => {
    let state = initialState();
    for (let i = 0; i < 50 && !state.solved; i++) state = run(lab, state, guideStep(lab, state)!.command);
    expect(state.solved).toBe(true);
    expect(state.unhelpful).toBe(0);
  });

  it('can always be finished with the guide, whatever was typed before', () => {
    let seed = 7;
    const random = (n: number) => (seed = (seed * 16807) % 2147483647) % n;
    for (let round = 0; round < 200; round++) {
      let state = initialState();
      for (let i = random(25); i > 0; i--) {
        state = run(lab, state, lab.commands[random(lab.commands.length)]!.example);
      }
      const typed = state.history.map((e) => e.input).join('\n');
      for (let i = 0; i < 50 && !state.solved; i++) state = run(lab, state, guideStep(lab, state)!.command);
      expect(state.solved, typed).toBe(true);
    }
  });

  it('runs every example without an unhelpful answer', () => {
    for (const command of lab.commands) {
      const state = run(lab, initialState(), command.example);
      expect(state.unhelpful, command.example).toBe(0);
    }
  });

  it('answers unrelated commands as unhelpful', () => {
    for (const input of ['rm -rf /', 'echo hola', 'exit', 'vim']) {
      expect(run(lab, initialState(), input).unhelpful, input).toBe(1);
    }
  });

  it('keeps blocked commands from revealing anything before their requirement', () => {
    for (const command of lab.commands.filter((c) => c.requires)) {
      const state = run(lab, initialState(), command.example);
      expect(state.found, command.id).toEqual([]);
    }
  });
});
