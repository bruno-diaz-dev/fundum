import { z } from 'astro/zod';
import { Prose, Slug } from './common';
import type { Lab } from './lab';
import { LessonSchema } from './lesson';
import { ModuleSchema } from './module';

/**
 * Translations hold only text. Order, minutes, versions, sources, commands and outputs come from the
 * Spanish original, so the two languages can never disagree about them.
 */
export const LessonTextSchema = LessonSchema.pick({ title: true, summary: true, why: true }).strict();
export const ModuleTextSchema = ModuleSchema.pick({ id: true, title: true, summary: true }).strict();

export const LabTextSchema = z.strictObject({
  title: z.string().trim().min(3),
  summary: Prose(),
  scenario: Prose(40),
  /** Words a made-up program prints in Spanish, replaced in every output, in this order. */
  outputText: z.record(z.string().min(3), z.string().min(1)).default({}),
  findings: z.record(
    Slug,
    z.strictObject({
      prompt: Prose(10),
      text: Prose(10),
      question: z.string().trim().min(10).endsWith('?'),
      help: Prose(40),
    }),
  ),
  commands: z.record(Slug, z.strictObject({ why: Prose(), blockedWhy: Prose().optional() })),
  hints: z.array(Prose()).min(1),
  shortPath: Prose(40),
});
export type LabText = z.infer<typeof LabTextSchema>;

/** The lab with its text replaced. Throws when the translation misses something or has something extra. */
export function translateLab(lab: Lab, text: LabText): Lab {
  const problems = [
    ...difference('hallazgo', Object.keys(text.findings), ids(lab.findings)),
    ...difference('comando', Object.keys(text.commands), ids(lab.commands)),
    ...lab.commands
      .filter(
        (c) => text.commands[c.id] && (c.blockedWhy === undefined) !== (text.commands[c.id]!.blockedWhy === undefined),
      )
      .map((c) => `blockedWhy no coincide en ${c.id}`),
    ...(text.hints.length === lab.hints.length ? [] : ['el número de pistas no coincide']),
  ];
  const outputs = lab.commands.flatMap((c) => [c.output, c.blocked ?? '', ...c.after.map((v) => v.output)]).join('\n');
  for (const term of Object.keys(text.outputText)) {
    if (!outputs.includes(term)) problems.push(`ninguna salida contiene «${term}»`);
  }
  if (problems.length) throw new Error(`Traducción de «${lab.title}»: ${problems.join('; ')}`);

  const output = (original: string) =>
    Object.entries(text.outputText).reduce((out, [from, to]) => out.replaceAll(from, to), original);

  return {
    ...lab,
    title: text.title,
    summary: text.summary,
    scenario: text.scenario,
    hints: text.hints,
    shortPath: text.shortPath,
    findings: lab.findings.map((f) => {
      const { prompt, text: found, question, help } = text.findings[f.id]!;
      return { ...f, prompt, text: found, guide: { ...f.guide, question, help } };
    }),
    commands: lab.commands.map((c) => ({
      ...c,
      ...text.commands[c.id]!,
      output: output(c.output),
      after: c.after.map((v) => ({ ...v, output: output(v.output) })),
      ...(c.blocked === undefined ? {} : { blocked: output(c.blocked) }),
    })),
  };
}

const ids = (items: { id: string }[]) => items.map((i) => i.id);

function difference(what: string, translated: string[], original: string[]): string[] {
  return [
    ...original.filter((id) => !translated.includes(id)).map((id) => `falta traducir el ${what} ${id}`),
    ...translated.filter((id) => !original.includes(id)).map((id) => `el ${what} ${id} no existe en el original`),
  ];
}
