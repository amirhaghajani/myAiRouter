import pg from "pg";
import { afterAll, describe, expect, it } from "vitest";
import { config } from "../src/config";
import { ensureDatabase } from "../src/ensure-db";

const url = new URL(config.DATABASE_URL);
const tempName = `airouter_test_${Date.now()}`;

function adminClient() {
  return new pg.Client({
    host: url.hostname,
    port: url.port ? Number(url.port) : 5432,
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    database: "postgres",
  });
}

afterAll(async () => {
  const client = adminClient();
  await client.connect();
  await client.query(`DROP DATABASE IF EXISTS "${tempName}"`);
  await client.end();
});

describe("ensureDatabase", () => {
  it("creates a missing database and is idempotent", async () => {
    const target = `postgresql://${url.username}:${url.password}@${url.host}/${tempName}`;

    await ensureDatabase(target);

    const client = adminClient();
    await client.connect();
    const res = await client.query("SELECT 1 FROM pg_database WHERE datname = $1", [tempName]);
    await client.end();
    expect(res.rowCount).toBe(1);

    await expect(ensureDatabase(target)).resolves.toBeUndefined();
  }, 20000);
});