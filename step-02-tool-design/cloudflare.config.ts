import { bindings, defineConfig } from "cf/config";

export default defineConfig({
	worker: {
		name: "learn-mcp-step-02",
		compatibilityDate: "2026-12-07",
		entrypoint: "src/index.ts",
		env: {
			NOTES: bindings.kv({
				id: "a63ccdfa342542dba480f2c79a104dba",
			}),
		},
	},
});
