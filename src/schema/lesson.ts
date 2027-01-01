import { z } from 'astro/zod';
import { Prose, Sources, TestedWith } from './common';

/** Front matter of a lesson. The module and slug come from its path: `linux/permisos.md`. */
export const LessonSchema = z.object({
  order: z.int().positive(),
  title: z.string().trim().min(3),
  minutes: z.int().positive().max(90),
  /** One line for the route: what this lesson answers. */
  summary: Prose(),
  /** Why it matters, shown in its own box before the lesson. */
  why: Prose(40),
  testedWith: TestedWith,
  sources: Sources,
});

export type Lesson = z.infer<typeof LessonSchema>;
