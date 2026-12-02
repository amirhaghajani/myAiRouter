import { eq, inArray } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { grantTestBudget, reserveProviderBudget, reserveUserCredit } from "../src/accounting";
import { recoverStalePendingRequests } from "../src/completion";
import { db, pool } from "../src/db";
import { createProviderModel } from "../src/provider-models";
import { createProvider } from "../src/providers";
import { providers, requests, users } from "../src/schema";
import { createUser } from "../src/users";

const EMAIL = "recover@core.test";
let userId: string;
let providerId: string;
let providerModelId: string;

beforeEach(async () => {
  await db.delete(requests);
  await db.delete(providers);
  await db.delete(users).where(inArray(users.email, [EMAIL]));
  const user = await createUser({ email: EMAIL, password: "x", isAdmin: false });
  userId = user.id;
  await grantTestBudget(userId, "0.01");
  const provider = await createProvider({
    name: "Recover Provider",
    baseUrl: "https://recover.test/v1",
    apiKey: "sk-recover",
    budgetRemaining: "10",
    currency: "USD",
    status: "active",
  });
  providerId = provider.id;
  const model = await createProviderModel(provider.id, {
    upstreamModelId: "recover-model",
    clientModelName: "recover-client",
    costIn: "1",
    costCache: "1",
    costOut: "1",
    priority: 1,
    enabled: true,
    status: "active",
  });
  providerModelId = model.id;
});

afterAll(async () => {
  await pool.end();
});

describe("recoverStalePendingRequests", () => {
  it("refunds user and provider holds for a crashed pending request", async () => {
    await reserveUserCredit(userId, "0.01");
    await reserveProviderBudget(providerId, "0.005");

    await db.insert(requests).values({
      userId,
      surface: "api",
      clientModelName: "recover-client",
      providerModelId,
      providerId,
      status: "pending",
      estimateSell: "0.010000",
      estimateCost: "0.005000",
      createdAt: new Date(Date.now() - 60_000),
    });

    const recovered = await recoverStalePendingRequests(1_000);
    expect(recovered).toBe(1);

    const [user] = await db.select().from(users).where(eq(users.id, userId));
    expect(Number(user.creditBalance)).toBe(0.01);

    const [provider] = await db.select().from(providers).where(eq(providers.id, providerId));
    expect(Number(provider.budgetRemaining)).toBe(10);

    const [row] = await db.select().from(requests);
    expect(row.status).toBe("failed");
    expect(row.error).toBe("stale pending recovered");
  });

  it("leaves fresh pending requests alone", async () => {
    await reserveUserCredit(userId, "0.01");
    await db.insert(requests).values({
      userId,
      surface: "api",
      clientModelName: "recover-client",
      status: "pending",
      estimateSell: "0.010000",
      estimateCost: "0.000000",
      createdAt: new Date(),
    });

    const recovered = await recoverStalePendingRequests(60_000);
    expect(recovered).toBe(0);

    const [user] = await db.select().from(users).where(eq(users.id, userId));
    expect(Number(user.creditBalance)).toBe(0);
  });
});