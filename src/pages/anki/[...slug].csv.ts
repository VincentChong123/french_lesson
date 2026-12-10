import type { APIRoute, GetStaticPaths } from 'astro';
import { getCollection } from 'astro:content';
import { cardsToAnkiCsv, extractCardsFromMarkdown } from '../../lib/extractCards';

export const prerender = true;

export const getStaticPaths: GetStaticPaths = async () => {
  const lessons = await getCollection('lessons');
  return lessons.map((lesson) => ({
    params: { slug: lesson.id },
    props: { body: lesson.body ?? '' },
  }));
};

export const GET: APIRoute = async ({ props }) => {
  const body = (props as { body?: string }).body ?? '';
  const cards = extractCardsFromMarkdown(body);
  const csv = cardsToAnkiCsv(cards);

  return new Response(csv, {
    status: 200,
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
};
