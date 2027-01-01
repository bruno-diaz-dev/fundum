import { z } from 'astro/zod';
import { Prose, Slug, Sources, TestedWith } from './common';

/** A regular expression source. It is matched against the whole normalized command. */
const Pattern = z
  .string()
  .min(1)
  .refine((source) => compile(source) !== undefined, 'no es una expresión regular válida');

const Variant = z.object({
  /** Finding that must already be found for this output to apply. */
  when: Slug,
  output: z.string(),
});

const Command = z.object({
  id: Slug,
  /**
   * What must have happened for this command to exist. Until then it is skipped, so the same
   * input can mean different things, like `status` before and after a first fix.
   */
  given: z
    .object({
      /** Findings already found. */
      found: z.array(Slug).default([]),
      /** Commands that already worked. */
      ran: z.array(Slug).default([]),
    })
    .optional(),
  /** Inputs this command accepts. The first command with a matching pattern wins. */
  match: z.array(Pattern).min(1),
  /** The canonical way to type it. It must resolve to this same command. */
  example: z.string().trim().min(1),
  /** What the terminal prints. Some commands, like `truncate`, print nothing. */
  output: z.string(),
  /** Output once a finding has been made, for example `df` after freeing space. The last one that applies wins. */
  after: z.array(Variant).default([]),
  /** Finding this command reveals. */
  reveals: Slug.optional(),
  /** Finding that must be found first, as with restarting a service before freeing space. */
  requires: Slug.optional(),
  /** What it prints while `requires` is missing. It reveals nothing then. */
  blocked: z.string().optional(),
  /** Replaces `why` while `requires` is missing: `why` explains the success, which has not happened yet. */
  blockedWhy: Prose().optional(),
  /** Why someone would run this here. Shown under the output. */
  why: Prose(),
});

const Finding = z.object({
  id: Slug,
  /** Shown before it is found: points the direction without giving it away. */
  prompt: Prose(10),
  /** Shown once found. */
  text: Prose(10),
  /** Guided mode: the question this finding answers, how to approach it, and the commands that get there, in order. */
  guide: z.object({
    question: z.string().trim().min(10).endsWith('?'),
    help: Prose(40),
    steps: z.array(Slug).min(1),
  }),
});

export const LabSchema = z
  .object({
    /** Position inside its module, shared with lessons. The module comes from the folder. */
    order: z.int().positive(),
    title: z.string().trim().min(3),
    minutes: z.int().positive().max(120),
    summary: Prose(),
    scenario: Prose(40),
    /** Mode the lab opens in. Learners can switch at any time. */
    opensIn: z.enum(['guided', 'challenge']).default('guided'),
    /** Shown in the prompt, as in `admin@vm-jobs-01`. */
    host: z.string().regex(/^[a-z][a-z0-9-]*@[a-z0-9-]+$/),
    findings: z.array(Finding).min(2),
    commands: z.array(Command).min(2),
    hints: z.array(Prose()).min(1).max(3),
    /** Command ids, in order, that solve the lab. Tests replay it. */
    solution: z.array(Slug).min(1),
    /** Shown when the lab is solved, to compare paths. */
    shortPath: Prose(40),
    testedWith: TestedWith,
    sources: Sources,
  })
  .superRefine((lab, ctx) => {
    const issue = (message: string, path: (string | number)[]) => ctx.addIssue({ code: 'custom', message, path });

    const findingIds = lab.findings.map((f) => f.id);
    const commandIds = lab.commands.map((c) => c.id);
    duplicates(findingIds).forEach((id) => issue(`hallazgo repetido: ${id}`, ['findings']));
    duplicates(commandIds).forEach((id) => issue(`comando repetido: ${id}`, ['commands']));

    lab.commands.forEach((command, i) => {
      if (command.reveals && !findingIds.includes(command.reveals)) {
        issue(`revela un hallazgo que no existe: ${command.reveals}`, ['commands', i, 'reveals']);
      }
      if (command.requires !== undefined && !findingIds.includes(command.requires)) {
        issue(`requiere un hallazgo que no existe: ${command.requires}`, ['commands', i, 'requires']);
      }
      const gate = [command.requires, command.blocked, command.blockedWhy];
      if (gate.some((v) => v === undefined) && gate.some((v) => v !== undefined)) {
        issue('requires, blocked y blockedWhy van juntos', ['commands', i]);
      }
      command.after.forEach((variant, j) => {
        if (!findingIds.includes(variant.when)) {
          issue(`depende de un hallazgo que no existe: ${variant.when}`, ['commands', i, 'after', j]);
        }
      });
      command.given?.found.forEach((id) => {
        if (!findingIds.includes(id)) issue(`depende de un hallazgo que no existe: ${id}`, ['commands', i, 'given']);
      });
      command.given?.ran.forEach((id) => {
        if (!commandIds.includes(id)) issue(`depende de un comando que no existe: ${id}`, ['commands', i, 'given']);
      });
      const always = lab.commands.filter((c) => c.given === undefined || c === command);
      const resolved = firstMatch(always, normalize(command.example));
      if (resolved !== command.id) {
        issue(`el ejemplo «${command.example}» lo toma ${resolved ?? 'ningún comando'}, no ${command.id}`, [
          'commands',
          i,
          'example',
        ]);
      }
    });

    findingIds.forEach((id, i) => {
      if (!lab.commands.some((c) => c.reveals === id)) {
        issue(`ningún comando revela este hallazgo: ${id}`, ['findings', i]);
      }
    });

    lab.findings.forEach((finding, i) => {
      finding.guide.steps.forEach((id, j) => {
        if (!commandIds.includes(id)) {
          issue(`la guía usa un comando que no existe: ${id}`, ['findings', i, 'guide', 'steps', j]);
        }
      });
      const last = lab.commands.find((c) => c.id === finding.guide.steps.at(-1));
      if (last && last.reveals !== finding.id) {
        issue(`el último paso de la guía no revela ${finding.id}`, ['findings', i, 'guide', 'steps']);
      }
    });

    lab.solution.forEach((id, i) => {
      if (!commandIds.includes(id)) issue(`la solución usa un comando que no existe: ${id}`, ['solution', i]);
    });
    const solved = new Set(lab.solution.map((id) => lab.commands.find((c) => c.id === id)?.reveals).filter(Boolean));
    findingIds.filter((id) => !solved.has(id)).forEach((id) => issue(`la solución no encuentra: ${id}`, ['solution']));
  });

export type Lab = z.infer<typeof LabSchema>;
export type LabCommand = Lab['commands'][number];

/** Trim and collapse runs of whitespace, so `df  -h` and `df -h` are the same command. */
export function normalize(input: string): string {
  return input.trim().replace(/\s+/g, ' ');
}

/** Id of the first command whose pattern matches the whole input. Invalid patterns never match. */
export function firstMatch(commands: readonly Pick<LabCommand, 'id' | 'match'>[], input: string): string | undefined {
  return commands.find((c) => c.match.some((source) => compile(source)?.test(input) ?? false))?.id;
}

const compiled = new Map<string, RegExp | undefined>();

/** Anchors a pattern to the whole input. Returns undefined when it is not a valid expression. */
function compile(source: string): RegExp | undefined {
  if (!compiled.has(source)) {
    let re: RegExp | undefined;
    try {
      re = new RegExp(`^(?:${source})$`);
    } catch {
      re = undefined;
    }
    compiled.set(source, re);
  }
  return compiled.get(source);
}

function duplicates(values: string[]): string[] {
  return [...new Set(values.filter((v, i) => values.indexOf(v) !== i))];
}
