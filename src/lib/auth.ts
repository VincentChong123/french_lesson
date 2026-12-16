import { env as cfEnv } from 'cloudflare:workers';

export const SESSION_COOKIE = 'fl_session';
export const OAUTH_STATE_COOKIE = 'fl_oauth_state';
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
const STATE_TTL_MS = 10 * 60 * 1000; // 10 minutes

export interface SessionUser {
  sub: string;
  email: string;
  name: string;
  picture?: string;
  exp: number;
}

export interface OAuthStatePayload {
  state: string;
  codeVerifier: string;
  redirectTo: string;
  exp: number;
}

export interface AuthEnv {
  googleClientId: string;
  googleClientSecret: string;
  sessionSecret: string;
  authOrigin?: string;
}

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(str: string): Uint8Array {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function importHmacKey(secret: string, usage: 'sign' | 'verify'): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    [usage]
  );
}

export async function signPayload(payload: object, secret: string): Promise<string> {
  const body = toBase64Url(encoder.encode(JSON.stringify(payload)));
  const key = await importHmacKey(secret, 'sign');
  const sig = await crypto.subtle.sign('HMAC', key, encoder.encode(body));
  return `${body}.${toBase64Url(new Uint8Array(sig))}`;
}

export async function verifyPayload<T extends { exp: number }>(
  token: string | undefined,
  secret: string
): Promise<T | null> {
  if (!token || !secret) return null;
  const dot = token.indexOf('.');
  if (dot <= 0) return null;
  const body = token.slice(0, dot);
  const sigPart = token.slice(dot + 1);
  if (!body || !sigPart) return null;

  try {
    const key = await importHmacKey(secret, 'verify');
    const sigBytes = fromBase64Url(sigPart);
    const valid = await crypto.subtle.verify(
      'HMAC',
      key,
      sigBytes.buffer as ArrayBuffer,
      encoder.encode(body)
    );
    if (!valid) return null;

    const parsed = JSON.parse(decoder.decode(fromBase64Url(body))) as T;
    if (!parsed || typeof parsed.exp !== 'number' || parsed.exp <= Date.now()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function randomBase64Url(byteLength = 32): string {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return toBase64Url(bytes);
}

export async function createPkcePair(): Promise<{ codeVerifier: string; codeChallenge: string }> {
  const codeVerifier = randomBase64Url(32);
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(codeVerifier));
  const codeChallenge = toBase64Url(new Uint8Array(digest));
  return { codeVerifier, codeChallenge };
}

function readEnvString(key: 'GOOGLE_CLIENT_ID' | 'GOOGLE_CLIENT_SECRET' | 'SESSION_SECRET' | 'AUTH_ORIGIN'): string {
  const runtimeVal = cfEnv?.[key];
  if (typeof runtimeVal === 'string' && runtimeVal) {
    return runtimeVal;
  }
  const procEnv = typeof process !== 'undefined' ? process.env : undefined;
  return procEnv?.[key] || '';
}

export function getAuthOrigin(_locals?: App.Locals): string | undefined {
  const val = readEnvString('AUTH_ORIGIN');
  return val || undefined;
}

export function getAuthEnv(_locals?: App.Locals): AuthEnv | null {
  const googleClientId = readEnvString('GOOGLE_CLIENT_ID');
  const googleClientSecret = readEnvString('GOOGLE_CLIENT_SECRET');
  const sessionSecret = readEnvString('SESSION_SECRET');
  const authOrigin = getAuthOrigin();

  if (!googleClientId || !googleClientSecret || !sessionSecret) {
    return null;
  }

  return {
    googleClientId,
    googleClientSecret,
    sessionSecret,
    authOrigin,
  };
}

export function getCallbackOrigin(requestUrl: URL, envOrigin?: string): string {
  if (requestUrl.hostname === 'localhost' || requestUrl.hostname === '127.0.0.1') {
    return requestUrl.origin;
  }
  return (envOrigin || requestUrl.origin).replace(/\/+$/, '');
}

export function sanitizeRedirectTo(raw: string | null): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//')) {
    return '/';
  }
  return raw;
}

export function parseCookies(request: Request): Record<string, string> {
  const header = request.headers.get('cookie');
  if (!header) return {};
  const result: Record<string, string> = {};
  for (const part of header.split(';')) {
    const eq = part.indexOf('=');
    if (eq <= 0) continue;
    const key = part.slice(0, eq).trim();
    const val = part.slice(eq + 1).trim();
    if (key) {
      result[key] = decodeURIComponent(val);
    }
  }
  return result;
}

export function serializeCookie(
  name: string,
  value: string,
  options: { maxAge: number; secure: boolean }
): string {
  const parts = [
    `${name}=${encodeURIComponent(value)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${options.maxAge}`,
  ];
  if (options.secure) {
    parts.push('Secure');
  }
  return parts.join('; ');
}

export async function getSessionUser(request: Request, _locals?: App.Locals): Promise<SessionUser | null> {
  const sessionSecret = readEnvString('SESSION_SECRET');
  if (!sessionSecret) return null;

  const cookies = parseCookies(request);
  return verifyPayload<SessionUser>(cookies[SESSION_COOKIE], sessionSecret);
}

export function createSessionExpiration(): number {
  return Date.now() + SESSION_TTL_MS;
}

export function createStateExpiration(): number {
  return Date.now() + STATE_TTL_MS;
}
