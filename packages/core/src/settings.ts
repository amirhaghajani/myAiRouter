import { eq } from "drizzle-orm";
import { db } from "./db";
import { pricingSettings, profitHistory } from "./schema";

export async function getPricingSettings() {
  const rows = await db
    .select()
    .from(pricingSettings)
    .where(eq(pricingSettings.id, 1))
    .limit(1);
  if (rows[0]) return rows[0];

  const [created] = await db
    .insert(pricingSettings)
    .values({ id: 1, profitPercent: "0" })
    .onConflictDoNothing()
    .returning();
  if (created) return created;

  const again = await db
    .select()
    .from(pricingSettings)
    .where(eq(pricingSettings.id, 1))
    .limit(1);
  return again[0];
}

export async function updateProfitPercent(profitPercent: string) {
  return db.transaction(async (tx) => {
    const now = new Date();
    const [row] = await tx
      .insert(pricingSettings)
      .values({ id: 1, profitPercent, updatedAt: now })
      .onConflictDoUpdate({
        target: pricingSettings.id,
        set: { profitPercent, updatedAt: now },
      })
      .returning();

    await tx.insert(profitHistory).values({ profitPercent });
    return row;
  });
}