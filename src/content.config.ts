import { defineCollection } from 'astro:content';
import { file, glob } from 'astro/loaders';
import { LabSchema } from './schema/lab';
import { LessonSchema } from './schema/lesson';
import { ModuleSchema } from './schema/module';
import { LabTextSchema, LessonTextSchema, ModuleTextSchema } from './schema/translation';

export const collections = {
  modules: defineCollection({ loader: file('src/content/modules.yaml'), schema: ModuleSchema }),
  lessons: defineCollection({ loader: glob({ pattern: '*/*.md', base: 'src/content/lessons' }), schema: LessonSchema }),
  labs: defineCollection({ loader: glob({ pattern: '*/*.yaml', base: 'src/content/labs' }), schema: LabSchema }),
  modulesEn: defineCollection({ loader: file('src/content/en/modules.yaml'), schema: ModuleTextSchema }),
  lessonsEn: defineCollection({
    loader: glob({ pattern: '*/*.md', base: 'src/content/en/lessons' }),
    schema: LessonTextSchema,
  }),
  labsEn: defineCollection({
    loader: glob({ pattern: '*/*.yaml', base: 'src/content/en/labs' }),
    schema: LabTextSchema,
  }),
};
