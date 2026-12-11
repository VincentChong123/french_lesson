import type { APIRoute } from 'astro';
import {
  OAUTH_STATE_COOKIE,
  createPkcePair,
  createStateExpiration,
  getAuthEnv,
  getCallbackOrigin,
  randomBase64Url,
  sanitizeRedirectTo,
  serializeCookie,
  signPayload,
} from '../../../lib/auth';

export const prerender = false;

export const GET: APIRoute = async ({ url, locals }) => {
  const env = getAuthEnv(locals);
  if (!env) {
    return new Response(
      JSON.stringify({ error: 'Google OAuth is not configured on the server.' }),
      {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  }

  const origin = getCallbackOrigin(url, env.authOrigin);
  const redirectUri = `${origin}/api/auth/callback/google`;
  const redirectTo = sanitizeRedirectTo(url.searchParams.get('redirect'));

  const state = randomBase64Url(24);
  const { codeVerifier, codeChallenge } = await createPkcePair();

  const stateCookieValue = await signPayload(
    {
      state,
      codeVerifier,
      redirectTo,
      exp: createStateExpiration(),
    },
    env.sessionSecret
  );

  const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  authUrl.searchParams.set('client_id', env.googleClientId);
  authUrl.searchParams.set('redirect_uri', redirectUri);
  authUrl.searchParams.set('response_type', 'code');
  authUrl.searchParams.set('scope', 'openid email profile');
  authUrl.searchParams.set('state', state);
  authUrl.searchParams.set('code_challenge', codeChallenge);
  authUrl.searchParams.set('code_challenge_method', 'S256');
  authUrl.searchParams.set('prompt', 'select_account');

  const isSecure = origin.startsWith('https://');
  const headers = new Headers({
    Location: authUrl.toString(),
    'Cache-Control': 'no-store',
  });
  headers.append(
    'Set-Cookie',
    serializeCookie(OAUTH_STATE_COOKIE, stateCookieValue, {
      maxAge: 600,
      secure: isSecure,
    })
  );

  return new Response(null, { status: 302, headers });
};
