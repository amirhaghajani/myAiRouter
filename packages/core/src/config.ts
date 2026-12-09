import { config as loadEnv } from "dotenv";
import { existsSync } from "node:fs";
import path from "node:path";
import { z } from "zod";

function loadDotEnv() {
  let dir = process.cwd();
  for (let i = 0; i < 8; i++) {
    const candidate = path.join(dir, ".env");
    if (existsSync(candidate)) {
      loadEnv({ path: candidate });
      return;
    }
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  loadDotEnvFallback();
}

function loadDotEnvFallback() {
  loadEnv();
}

loadDotEnv();

const schema = z.object({
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  TEST_DATABASE_URL: z.string().optional(),
  JWT_SECRET: z.string().min(8, "JWT_SECRET must be at least 8 chars"),
  ENCRYPTION_KEY: z.string().min(16, "ENCRYPTION_KEY must be at least 16 chars"),
  ADMIN_PORT: z.coerce.number().int().positive().default(3001),
  USER_PORT: z.coerce.number().int().positive().default(3002),
  SMTP_URL: z.string().optional(),
  ADMIN_ALERT_EMAIL: z.string().optional(),
  REQUIRE_EMAIL_VERIFICATION: z
    .enum(["true", "false"])
    .default("false")
    .transform((v) => v === "true"),
  UPLOAD_DIR: z.string().default("uploads"),
  SEARXNG_URL: z.string().optional(),
  DEBUG_LLM_LOGS: z
    .enum(["true", "false"])
    .default("false")
    .transform((v) => v === "true"),
  UPSTREAM_TIMEOUT_MS: z.coerce.number().int().positive().default(120000),
  SEARCH_TIMEOUT_MS: z.coerce.number().int().positive().default(10000),
});

export const config = schema.parse(process.env);