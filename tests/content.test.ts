import { readdirSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { guideStep, initialState, run } from '../src/lib/lab/engine';
import { LabSchema } from '../src/schema/lab';
import { LessonSchema } from '../src/schema/lesson';
import { ModuleSchema } from '../src/schema/module';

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

describe.each(labs.map((l) => [`${l.module}/${l.slug}`, l.data] as const))('lab %s', (_, lab) => {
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
