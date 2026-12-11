import type { APIRoute } from 'astro';
import { getSessionUser } from '../../../lib/auth';

export const prerender = false;

export const GET: APIRoute = async ({ request, locals }) => {
  const user = await getSessionUser(request, locals);
  return new Response(
    JSON.stringify({
      user: user
        ? {
            sub: user.sub,
            email: user.email,
            name: user.name,
            picture: user.picture,
          }
        : null,
    }),
    {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store',
      },
    }
  );
};
