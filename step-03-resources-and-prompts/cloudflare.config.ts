import { bindings, defineConfig } from "cf/config";

export default defineConfig({
	worker: {
		name: "learn-mcp-step-03",
		compatibilityDate: "2026-12-07",
		entrypoint: "src/index.ts",
		env: {
			NOTES: bindings.kv({
				id: "d6600d57792b4bcc9df721548c318c60",
			}),
		},
	},
});
