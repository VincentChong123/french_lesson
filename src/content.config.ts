import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const lessons = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/lessons' }),
  schema: z.object({
    title: z.string(),
    category: z.enum(['vocabulary', 'grammar']).default('vocabulary'),
    order: z.number().default(99),
  }),
});

export const collections = { lessons };
