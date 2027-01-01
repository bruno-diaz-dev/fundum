import { z } from 'astro/zod';

/** Lowercase id used in URLs and cross references: `disco-lleno`, `errno-28`. */
export const Slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'usa minúsculas, números y guiones');

/** A sentence meant for a learner. Short strings are almost always placeholders. */
export const Prose = (min = 20) => z.string().trim().min(min);

/** Every lesson and lab says which versions its commands and outputs were checked against. */
export const TestedWith = z.array(z.string().trim().min(3)).min(1);

/** Official documentation the content relies on. */
export const Sources = z.array(z.url({ protocol: /^https$/ })).min(1);
