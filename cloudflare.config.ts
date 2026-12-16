import { defineConfig } from "cf/config";

export default defineConfig({
	worker: {
		name: "french-lesson",
		compatibilityDate: "2026-04-01",
		observability: {
			enabled: true,
			traces: {
				enabled: true,
			},
		},
	},
});
