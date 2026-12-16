/// <reference types="astro/client" />

interface CloudflareRuntimeEnv {
  DB?: {
    prepare(query: string): {
      bind(...values: unknown[]): {
        all<T = unknown>(): Promise<{ results: T[] }>;
        run(): Promise<unknown>;
      };
    };
  };
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  SESSION_SECRET?: string;
  AUTH_ORIGIN?: string;
}

declare module 'cloudflare:workers' {
  export const env: CloudflareRuntimeEnv;
}
