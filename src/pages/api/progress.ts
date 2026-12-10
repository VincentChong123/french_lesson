import type { APIRoute } from 'astro';

export const prerender = false;

interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  all<T = unknown>(): Promise<{ results: T[] }>;
  run(): Promise<unknown>;
}

interface D1Database {
  prepare(query: string): D1PreparedStatement;
}

function getDb(locals: App.Locals): D1Database | null {
  const runtime = (locals as unknown as { runtime?: { env?: { DB?: D1Database } } }).runtime;
  return runtime?.env?.DB ?? null;
}

export const GET: APIRoute = async ({ url, locals }) => {
  const userId = url.searchParams.get('userId')?.trim();
  const lessonId = url.searchParams.get('lessonId')?.trim();

  if (!userId || !lessonId) {
    return new Response(JSON.stringify({ error: 'userId and lessonId are required' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const db = getDb(locals);
  if (!db) {
    return new Response(JSON.stringify({ progress: {}, synced: false }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const { results } = await db
    .prepare('SELECT card_key, status FROM user_progress WHERE user_id = ? AND lesson_id = ?')
    .bind(userId, lessonId)
    .all<{ card_key: string; status: 'learning' | 'mastered' }>();

  const progress: Record<string, 'learning' | 'mastered'> = {};
  for (const row of results) {
    progress[row.card_key] = row.status;
  }

  return new Response(JSON.stringify({ progress, synced: true }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
};

export const POST: APIRoute = async ({ request, locals }) => {
  const body = (await request.json().catch(() => null)) as {
    userId?: string;
    lessonId?: string;
    cardKey?: string;
    status?: 'learning' | 'mastered';
  } | null;

  if (
    !body?.userId ||
    !body?.lessonId ||
    !body?.cardKey ||
    (body.status !== 'learning' && body.status !== 'mastered')
  ) {
    return new Response(JSON.stringify({ error: 'Invalid payload' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const db = getDb(locals);
  if (!db) {
    return new Response(JSON.stringify({ ok: true, synced: false }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  await db
    .prepare(
      `INSERT INTO user_progress (user_id, lesson_id, card_key, status, updated_at)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(user_id, lesson_id, card_key)
       DO UPDATE SET status = excluded.status, updated_at = excluded.updated_at`
    )
    .bind(body.userId, body.lessonId, body.cardKey, body.status, Date.now())
    .run();

  return new Response(JSON.stringify({ ok: true, synced: true }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
};
