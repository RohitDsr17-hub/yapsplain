import type { Db, IndexDescription } from "mongodb";

/** Every collection the app has so far, with its indexes (from the database design doc).
 *  Running setup is safe to repeat: existing collections and indexes are left alone. */
export const COLLECTIONS: Record<string, IndexDescription[]> = {
  users: [{ key: { email: 1 }, name: "email_unique", unique: true }],
  // Auth.js tables (sign-in, F09). Renamed from "accounts" so they can't be confused with
  // connected Instagram/YouTube accounts.
  authAccounts: [
    {
      key: { provider: 1, providerAccountId: 1 },
      name: "provider_account_unique",
      unique: true,
    },
    { key: { userId: 1 }, name: "userId" },
  ],
  sessions: [
    { key: { sessionToken: 1 }, name: "sessionToken_unique", unique: true },
    { key: { expires: 1 }, name: "expires_ttl", expireAfterSeconds: 0 },
  ],
  // One-time sign-in codes (F44); removed by MongoDB once they expire.
  signInCodes: [
    { key: { identifier: 1 }, name: "identifier_unique", unique: true },
    { key: { expires: 1 }, name: "expires_ttl", expireAfterSeconds: 0 },
  ],
  invites: [
    { key: { tokenHash: 1 }, name: "tokenHash_unique", unique: true },
    { key: { email: 1, status: 1 }, name: "email_status" },
  ],
  workspaces: [{ key: { ownerId: 1 }, name: "ownerId_unique", unique: true }],
  rateLimits: [
    { key: { key: 1 }, name: "key_unique", unique: true },
    { key: { expiresAt: 1 }, name: "expiresAt_ttl", expireAfterSeconds: 0 },
  ],
  appSettings: [],
  explainers: [
    { key: { workspaceId: 1, _id: -1 }, name: "workspace_newest" },
    { key: { status: 1, planStartedAt: 1 }, name: "status_planStarted" },
    { key: { status: 1, queuedAt: 1 }, name: "status_queued" },
  ],
};

export interface SetupReport {
  created: string[];
  indexes: number;
}

export async function ensureDatabase(
  db: Db,
  now = new Date(),
): Promise<SetupReport> {
  const existing = new Set(
    (await db.listCollections({}, { nameOnly: true }).toArray()).map(
      (c) => c.name,
    ),
  );
  const created: string[] = [];
  let indexes = 0;

  for (const [name, specs] of Object.entries(COLLECTIONS)) {
    if (!existing.has(name)) {
      await db.createCollection(name);
      created.push(name);
    }
    if (specs.length) {
      await db.collection(name).createIndexes(specs);
      indexes += specs.length;
    }
  }

  // The single settings document the admin edits.
  await db
    .collection<{ _id: string }>("appSettings")
    .updateOne(
      { _id: "global" },
      { $setOnInsert: { maxActiveRenders: 3, createdAt: now, updatedAt: now } },
      { upsert: true },
    );

  return { created, indexes };
}
