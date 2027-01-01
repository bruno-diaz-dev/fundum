import { defineCollection } from 'astro:content';
import { file, glob } from 'astro/loaders';
import { LabSchema } from './schema/lab';
import { LessonSchema } from './schema/lesson';
import { ModuleSchema } from './schema/module';

export const collections = {
  modules: defineCollection({ loader: file('src/content/modules.yaml'), schema: ModuleSchema }),
  lessons: defineCollection({ loader: glob({ pattern: '*/*.md', base: 'src/content/lessons' }), schema: LessonSchema }),
  labs: defineCollection({ loader: glob({ pattern: '*/*.yaml', base: 'src/content/labs' }), schema: LabSchema }),
};
