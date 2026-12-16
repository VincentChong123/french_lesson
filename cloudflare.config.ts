import { bindings, defineConfig } from "cf/config";

export default defineConfig({
	worker: {
		name: "french-lesson",
		compatibilityDate: "2026-04-01",
		compatibilityFlags: ["nodejs_compat"],
		entrypoint: "@astrojs/cloudflare/entrypoints/server",
		domains: ["french.vincentchong.dev"],
		workersDev: true,
		observability: {
			enabled: true,
			traces: {
				enabled: true,
			},
		},
		env: {
			AUTH_ORIGIN: bindings.text("https://french.vincentchong.dev"),
			GOOGLE_CLIENT_ID: bindings.secret(),
			GOOGLE_CLIENT_SECRET: bindings.secret(),
			SESSION_SECRET: bindings.secret(),
		},
	},
});
