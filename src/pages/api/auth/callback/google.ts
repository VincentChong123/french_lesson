import type { APIRoute } from 'astro';
import {
  OAUTH_STATE_COOKIE,
  SESSION_COOKIE,
  createSessionExpiration,
  getAuthEnv,
  getCallbackOrigin,
  parseCookies,
  serializeCookie,
  signPayload,
  verifyPayload,
  type OAuthStatePayload,
  type SessionUser,
} from '../../../../lib/auth';

export const prerender = false;

export const GET: APIRoute = async ({ request, url, locals }) => {
  const env = getAuthEnv(locals);
  if (!env) {
    return new Response('Google OAuth is not configured.', { status: 500 });
  }

  const origin = getCallbackOrigin(url, env.authOrigin);
  const isSecure = origin.startsWith('https://');
  const clearStateCookie = serializeCookie(OAUTH_STATE_COOKIE, '', {
    maxAge: 0,
    secure: isSecure,
  });

  const oauthError = url.searchParams.get('error');
  if (oauthError) {
    return new Response(null, {
      status: 302,
      headers: [
        ['Location', `/?auth_error=${encodeURIComponent(oauthError)}`],
        ['Set-Cookie', clearStateCookie],
      ],
    });
  }

  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  const cookies = parseCookies(request);
  const stored = await verifyPayload<OAuthStatePayload>(
    cookies[OAUTH_STATE_COOKIE],
    env.sessionSecret
  );

  if (!code || !state || !stored || stored.state !== state) {
    return new Response(null, {
      status: 302,
      headers: [
        ['Location', '/?auth_error=invalid_state'],
        ['Set-Cookie', clearStateCookie],
      ],
    });
  }

  const redirectUri = `${origin}/api/auth/callback/google`;
  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: env.googleClientId,
      client_secret: env.googleClientSecret,
      redirect_uri: redirectUri,
      grant_type: 'authorization_code',
      code_verifier: stored.codeVerifier,
    }),
  });

  if (!tokenRes.ok) {
    return new Response(null, {
      status: 302,
      headers: [
        ['Location', '/?auth_error=token_exchange_failed'],
        ['Set-Cookie', clearStateCookie],
      ],
    });
  }

  const tokenData = (await tokenRes.json()) as { access_token?: string };
  if (!tokenData.access_token) {
    return new Response(null, {
      status: 302,
      headers: [
        ['Location', '/?auth_error=missing_access_token'],
        ['Set-Cookie', clearStateCookie],
      ],
    });
  }

  const userRes = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
    headers: { Authorization: `Bearer ${tokenData.access_token}` },
  });

  if (!userRes.ok) {
    return new Response(null, {
      status: 302,
      headers: [
        ['Location', '/?auth_error=userinfo_failed'],
        ['Set-Cookie', clearStateCookie],
      ],
    });
  }

  const profile = (await userRes.json()) as {
    sub?: string;
    email?: string;
    name?: string;
    picture?: string;
  };

  if (!profile.sub || !profile.email) {
    return new Response(null, {
      status: 302,
      headers: [
        ['Location', '/?auth_error=incomplete_profile'],
        ['Set-Cookie', clearStateCookie],
      ],
    });
  }

  const sessionPayload: SessionUser = {
    sub: profile.sub,
    email: profile.email,
    name: profile.name || profile.email,
    picture: profile.picture,
    exp: createSessionExpiration(),
  };

  const sessionToken = await signPayload(sessionPayload, env.sessionSecret);
  const sessionCookie = serializeCookie(SESSION_COOKIE, sessionToken, {
    maxAge: 30 * 24 * 60 * 60,
    secure: isSecure,
  });

  const headers = new Headers({
    Location: stored.redirectTo || '/',
    'Cache-Control': 'no-store',
  });
  headers.append('Set-Cookie', clearStateCookie);
  headers.append('Set-Cookie', sessionCookie);

  return new Response(null, { status: 302, headers });
};
