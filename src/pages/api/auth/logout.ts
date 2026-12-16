import type { APIRoute } from 'astro';
import { SESSION_COOKIE, getAuthOrigin, getCallbackOrigin, serializeCookie } from '../../../lib/auth';

export const prerender = false;

function buildClearCookie(url: URL, locals: App.Locals): string {
  const origin = getCallbackOrigin(url, getAuthOrigin(locals));
  return serializeCookie(SESSION_COOKIE, '', {
    maxAge: 0,
    secure: origin.startsWith('https://'),
  });
}

export const POST: APIRoute = async ({ url, locals }) => {
  return new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
      'Set-Cookie': buildClearCookie(url, locals),
    },
  });
};

export const GET: APIRoute = async ({ url, locals }) => {
  return new Response(null, {
    status: 302,
    headers: {
      Location: '/',
      'Cache-Control': 'no-store',
      'Set-Cookie': buildClearCookie(url, locals),
    },
  });
};
