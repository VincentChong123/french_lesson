import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';

export const prerender = true;

function toPlainText(markdown: string): string {
  return markdown
    .replace(/^---[\s\S]*?---\s*/m, '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[#>*_|~-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export const GET: APIRoute = async () => {
  const lessons = await getCollection('lessons');
  const sorted = [...lessons].sort((a, b) => a.data.order - b.data.order);

  const entries = sorted.map((lesson) => ({
    id: lesson.id,
    title: lesson.data.title,
    category: lesson.data.category,
    text: toPlainText(lesson.body ?? ''),
  }));

  return new Response(JSON.stringify(entries), {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
};
