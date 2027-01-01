import { getCollection, type CollectionEntry } from 'astro:content';
import { UI, localize, type Lang } from '../i18n/ui';
import type { Lab } from '../schema/lab';
import type { Lesson } from '../schema/lesson';
import { translateLab } from '../schema/translation';

export type Kind = 'lesson' | 'lab';

interface Common {
  /** `linux/permisos`, also the progress key. It is the same in every language. */
  id: string;
  module: string;
  slug: string;
  order: number;
  /** `1.2`: module order and item order. */
  number: string;
  title: string;
  minutes: number;
  summary: string;
  href: string;
}
export interface LessonItem extends Common {
  kind: 'lesson';
  lesson: Lesson;
  /** The Markdown to render, in the language of the route. */
  body: CollectionEntry<'lessons'> | CollectionEntry<'lessonsEn'>;
}
export interface LabItem extends Common {
  kind: 'lab';
  lab: Lab;
}
export type Item = LessonItem | LabItem;

export interface RouteModule {
  id: string;
  order: number;
  title: string;
  summary: string;
  href: string;
  items: Item[];
  minutes: number;
}

/** Modules in order, each with its lessons and labs in order. A missing translation fails the build. */
export async function getRoute(lang: Lang): Promise<RouteModule[]> {
  const [modules, lessons, labs, modulesEn, lessonsEn, labsEn] = await Promise.all([
    getCollection('modules'),
    getCollection('lessons'),
    getCollection('labs'),
    getCollection('modulesEn'),
    getCollection('lessonsEn'),
    getCollection('labsEn'),
  ]);

  const items: Item[] = [
    ...lessons.map((entry): Item => {
      const body = lang === 'en' ? translated(lessonsEn, entry.id) : entry;
      const lesson = { ...entry.data, ...body.data };
      return { kind: 'lesson', ...common(entry.id, lesson, lang), lesson, body };
    }),
    ...labs.map((entry): Item => {
      const lab = lang === 'en' ? translateLab(entry.data, translated(labsEn, entry.id).data) : entry.data;
      return { kind: 'lab', ...common(entry.id, lab, lang), lab };
    }),
  ];

  return modules
    .map((m) => (lang === 'en' ? { ...m.data, ...translated(modulesEn, m.id).data } : m.data))
    .sort((a, b) => a.order - b.order)
    .map((m) => {
      const own = items
        .filter((i) => i.module === m.id)
        .sort((a, b) => a.order - b.order)
        .map((i) => ({ ...i, number: `${m.order}.${i.order}` }));
      return {
        ...m,
        href: localize(`/${m.id}/`, lang),
        items: own,
        minutes: own.reduce((sum, i) => sum + i.minutes, 0),
      };
    });
}

function translated<T extends { id: string }>(entries: T[], id: string): T {
  const entry = entries.find((e) => e.id === id);
  if (!entry) throw new Error(`Falta la traducción al inglés de ${id} en src/content/en`);
  return entry;
}

function common(id: string, data: Pick<Lesson, 'order' | 'title' | 'minutes' | 'summary'>, lang: Lang): Common {
  const [module, slug] = id.split('/') as [string, string];
  const { order, title, minutes, summary } = data;
  return { id, module, slug, order, number: '', title, minutes, summary, href: localize(`/${module}/${slug}/`, lang) };
}

/** «unas 6,5 h», "about 6.5 h" or «45 min». */
export function duration(minutes: number, lang: Lang): string {
  if (minutes < 60) return `${minutes} min`;
  const hours = String(Math.round(minutes / 30) / 2);
  return `${UI[lang].route.about} ${lang === 'es' ? hours.replace('.', ',') : hours} h`;
}
