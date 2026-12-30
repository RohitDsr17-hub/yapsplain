// For testing without Google: signs in as <email> by creating the user (if needed) and a session,
// then prints the browser cookie to set. Usage: MONGODB_URI=... pnpm db:dev-session you@example.com [admin]
// Do not use on the production database.
import { randomBytes } from "node:crypto";
import { closeClient, getDb } from "../src/client";
import { createUserWithWorkspace, normalizeEmail } from "../src/people";
import { ensureDatabase } from "../src/setup";
import type { User } from "../src/schemas";

const [rawEmail, role] = process.argv.slice(2);
if (!rawEmail) {
  console.error("Usage: pnpm db:dev-session <email> [admin]");
  process.exit(1);
}
try {
  const db = await getDb();
  await ensureDatabase(db);
  const email = normalizeEmail(rawEmail);
  if (role === "admin") process.env.ADMIN_EMAIL = email;
  const user = (await db.collection<User>("users").findOne({ email })) ?? (await createUserWithWorkspace(db, { email, name: email.split("@")[0] }));
  const sessionToken = randomBytes(32).toString("hex");
  await db.collection("sessions").insertOne({ sessionToken, userId: user._id, expires: new Date(Date.now() + 7 * 864e5) });
  console.log(`Signed in ${email} (${user.role}). Set this cookie for the app's address:`);
  console.log(`  name:  authjs.session-token   (on https: __Secure-authjs.session-token)`);
  console.log(`  value: ${sessionToken}`);
} finally {
  await closeClient();
}
