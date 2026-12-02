import pg from "pg";
import { config } from "./config";

function parseTarget(url: URL): { target: string; maintenance: string } {
  const fromPath = decodeURIComponent(url.pathname.replace(/^\//, ""));
  const target = fromPath || decodeURIComponent(url.username) || "postgres";
  return { target, maintenance: "postgres" };
}

function quoteIdent(name: string): string {
  return `"${name.replace(/"/g, '""')}"`;
}

export async function ensureDatabase(databaseUrl: string = config.DATABASE_URL): Promise<void> {
  const url = new URL(databaseUrl);
  const { target, maintenance } = parseTarget(url);
  if (target === maintenance) return;

  const sslMode = url.searchParams.get("sslmode");
  const client = new pg.Client({
    host: url.hostname,
    port: url.port ? Number(url.port) : 5432,
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    database: maintenance,
    ssl:
      sslMode === "require" || sslMode === "no-verify"
        ? { rejectUnauthorized: sslMode !== "no-verify" }
        : undefined,
  });

  await client.connect();
  try {
    const existing = await client.query("SELECT 1 FROM pg_database WHERE datname = $1", [target]);
    if (existing.rowCount && existing.rowCount > 0) return;

    await client.query(`CREATE DATABASE ${quoteIdent(target)}`);
    console.log(`Created database: ${target}`);
  } catch (err) {
    if ((err as { code?: string })?.code === "42P04") return;
    throw err;
  } finally {
    await client.end();
  }
}