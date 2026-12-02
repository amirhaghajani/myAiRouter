import { countActiveKeys, createApiKey } from "./keys";
import { pool } from "./db";
import { createUser, findUserByEmail } from "./users";

const ADMIN_EMAIL = "admin@local";
const ADMIN_PASSWORD = "admin1234";
const USER_EMAIL = "user@local";
const USER_PASSWORD = "user1234";

async function main() {
  if (!(await findUserByEmail(ADMIN_EMAIL))) {
    await createUser({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD, isAdmin: true });
    console.log(`Created admin: ${ADMIN_EMAIL} / ${ADMIN_PASSWORD}`);
  }

  if (!(await findUserByEmail(USER_EMAIL))) {
    await createUser({ email: USER_EMAIL, password: USER_PASSWORD, isAdmin: false });
    console.log(`Created user: ${USER_EMAIL} / ${USER_PASSWORD}`);
  }

  const user = await findUserByEmail(USER_EMAIL);
  if (user && (await countActiveKeys(user.id)) === 0) {
    const raw = await createApiKey(user.id);
    console.log("\nGenerated API key for the user (shown once, save it):");
    console.log(raw);
  }

  await pool.end();
}

main().catch(async (err) => {
  console.error(err);
  await pool.end();
  process.exit(1);
});