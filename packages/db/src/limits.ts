import type { Db } from "mongodb";

/** Storyboards one person may start per day (each is a Gemini request or two). Admins aren't limited. */
export const STORYBOARDS_PER_DAY = 20;

/** Today's date in India, so daily allowances reset at midnight IST. */
export function istDay(now = new Date()) {
  return new Date(now.getTime() + 5.5 * 3600_000).toISOString().slice(0, 10);
}

/**
 * Uses one of today's `limit` allowances for `what` (e.g. "storyboards") for this person.
 * Returns false when today's are used up. Counts live in rateLimits and expire on their own.
 */
export async function takeDailyAllowance(
  db: Db,
  what: string,
  userId: string,
  limit: number,
  now = new Date(),
) {
  if (limit <= 0) return false;
  const key = `${what}:${userId}:${istDay(now)}`;
  try {
    await db
      .collection("rateLimits")
      .updateOne(
        { key, count: { $lt: limit } },
        {
          $inc: { count: 1 },
          $setOnInsert: {
            key,
            expiresAt: new Date(now.getTime() + 2 * 86400_000),
          },
        },
        { upsert: true },
      );
    return true;
  } catch (err) {
    // At the limit the filter matches nothing, so the upsert tries to insert a second document
    // with the same key, which the unique index refuses.
    if ((err as { code?: number }).code === 11000) return false;
    throw err;
  }
}

/** Gives one allowance back (when the action it was taken for didn't happen). */
export async function returnDailyAllowance(
  db: Db,
  what: string,
  userId: string,
  now = new Date(),
) {
  await db
    .collection("rateLimits")
    .updateOne(
      { key: `${what}:${userId}:${istDay(now)}`, count: { $gt: 0 } },
      { $inc: { count: -1 } },
    );
}
