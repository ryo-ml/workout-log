import { cloudflareTest, readD1Migrations } from "@cloudflare/vitest-plugin";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

// Two projects: the API tests (test/api) run in the Workers runtime with D1,
// and the frontend tests (test/ui) run in jsdom.
export default defineConfig(async () => {
    const migrations = await readD1Migrations("./migrations");

    return {
        test: {
            projects: [
                {
                    plugins: [
                        cloudflareTest({
                            wrangler: { configPath: "./wrangler.jsonc" },
                            miniflare: { bindings: { TEST_MIGRATIONS: migrations } },
                        }),
                    ],
                    test: {
                        name: "api",
                        include: ["test/api/**/*.test.ts"],
                        setupFiles: ["./test/api/setup.ts"],
                    },
                },
                {
                    plugins: [react()],
                    test: {
                        name: "ui",
                        include: ["test/ui/**/*.test.{ts,tsx}"],
                        environment: "jsdom",
                    },
                },
            ],
        },
    };
});
