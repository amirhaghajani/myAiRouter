import { createHash, randomInt } from "node:crypto";
import { and, desc, eq, gt } from "drizzle-orm";
import { db } from "./db";
import { emailCodes, users } from "./schema";
import { config } from "./config";
import { sendEmail } from "./notify";

const hash = (code: string) => createHash("sha256").update(code).digest("hex");

export async function createEmailCode(userId: string, email: string): Promise<string> {
  const code = String(randomInt(100000, 1_000_000));
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

  await db.insert(emailCodes).values({ userId, codeHash: hash(code), expiresAt });

  const text = `کد تایید ایمیل شما: ${code}\nاین کد تا ۱۰ دقیقه معتبر است.`;
  await sendEmail(email, "کد تایید ایمیل", text);
  if (config.DEBUG_LLM_LOGS) console.log(`Verification code for ${email}: ${code}`);

  return code;
}

export async function verifyEmailCode(userId: string, code: string): Promise<boolean> {
  const rows = await db
    .select()
    .from(emailCodes)
    .where(
      and(
        eq(emailCodes.userId, userId),
        eq(emailCodes.consumed, false),
        gt(emailCodes.expiresAt, new Date()),
      ),
    )
    .orderBy(desc(emailCodes.createdAt))
    .limit(1);

  const row = rows[0];
  if (!row || row.codeHash !== hash(code.trim())) return false;

  await db.transaction(async (tx) => {
    await tx.update(emailCodes).set({ consumed: true }).where(eq(emailCodes.id, row.id));
    await tx.update(users).set({ emailVerified: true }).where(eq(users.id, userId));
  });

  return true;
}