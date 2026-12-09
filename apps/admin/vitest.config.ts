import { config } from "dotenv";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

config({ path: fileURLToPath(new URL("../../.env", import.meta.url)) });

export default defineConfig({
  test: {
    fileParallelism: false,
    env: {
      DATABASE_URL: process.env.TEST_DATABASE_URL ?? "",
      REQUIRE_EMAIL_VERIFICATION: "true",
      SEARXNG_URL: "",
      DEBUG_LLM_LOGS: "true",
    },
  },
});