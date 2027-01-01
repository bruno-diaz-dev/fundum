import { z } from 'astro/zod';
import { Prose, Slug } from './common';

export const ModuleSchema = z.object({
  id: Slug,
  order: z.int().positive(),
  title: z.string().trim().min(2),
  /** What the module covers and why it comes at this point of the route. */
  summary: Prose(40),
});

export type Module = z.infer<typeof ModuleSchema>;
