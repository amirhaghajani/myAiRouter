import { execSync } from "node:child_process";
import { config } from "./config";
import { ensureDatabase } from "./ensure-db";

const testUrl = config.TEST_DATABASE_URL;
if (!testUrl) {
  console.error("TEST_DATABASE_URL is not set (add it to .env)");
  process.exit(1);
}

await ensureDatabase(testUrl);

execSync("pnpm exec drizzle-kit push", {
  cwd: process.cwd(),
  env: { ...process.env, DATABASE_URL: testUrl },
  stdio: "inherit",
});

console.log(`Test database ready: ${testUrl}`);