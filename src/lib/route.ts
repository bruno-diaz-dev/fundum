import { getCollection, type CollectionEntry } from 'astro:content';

export type Kind = 'lesson' | 'lab';

export interface Item {
  kind: Kind;
  /** `linux/permisos`, also the progress key. */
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
  entry: CollectionEntry<'lessons'> | CollectionEntry<'labs'>;
}

export interface RouteModule {
  id: string;
  order: number;
  title: string;
  summary: string;
  href: string;
  items: Item[];
  minutes: number;
}

export const KIND_LABEL: Record<Kind, string> = { lesson: 'lección', lab: 'lab' };

/** Modules in order, each with its lessons and labs in order. */
export async function getRoute(): Promise<RouteModule[]> {
  const [modules, lessons, labs] = await Promise.all([
    getCollection('modules'),
    getCollection('lessons'),
    getCollection('labs'),
  ]);

  const items = [...lessons.map((entry) => toItem('lesson', entry)), ...labs.map((entry) => toItem('lab', entry))];

  return modules
    .map((m) => m.data)
    .sort((a, b) => a.order - b.order)
    .map((m) => {
      const own = items
        .filter((i) => i.module === m.id)
        .sort((a, b) => a.order - b.order)
        .map((i) => ({ ...i, number: `${m.order}.${i.order}` }));
      return {
        ...m,
        href: `/${m.id}/`,
        items: own,
        minutes: own.reduce((sum, i) => sum + i.minutes, 0),
      };
    });
}

function toItem(kind: Kind, entry: CollectionEntry<'lessons'> | CollectionEntry<'labs'>): Item {
  const [module, slug] = entry.id.split('/') as [string, string];
  const { order, title, minutes, summary } = entry.data;
  return {
    kind,
    id: entry.id,
    module,
    slug,
    order,
    number: '',
    title,
    minutes,
    summary,
    href: `/${module}/${slug}/`,
    entry,
  };
}

/** «unas 6 h» or «45 min». */
export function duration(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.round(minutes / 30) / 2;
  return `unas ${String(hours).replace('.', ',')} h`;
}
