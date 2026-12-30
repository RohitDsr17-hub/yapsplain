import type { Db } from "mongodb";

/**
 * One-time sign-in codes (email now; a phone number later uses the same store, with the
 * number as the identifier). Only a hash of each code is kept. A person has one live code at a
 * time, and a few wrong guesses use it up, so a 6-digit code can't be guessed.
 */
export const CODE_ATTEMPTS = 5;

export interface SignInCode {
  identifier: string;
  tokenHash: string;
  expires: Date;
  attempts: number;
}

const codes = (db: Db) => db.collection<SignInCode>("signInCodes");

/** Stores a new code, replacing any earlier one for the same person (one document per person). */
export async function saveSignInCode(
  db: Db,
  identifier: string,
  tokenHash: string,
  expires: Date,
) {
  await codes(db).updateOne(
    { identifier },
    { $set: { identifier, tokenHash, expires, attempts: 0 } },
    { upsert: true },
  );
}

/**
 * Uses up the code if it matches. Every guess is counted first, in one step, so many guesses sent
 * at the same time still get only CODE_ATTEMPTS chances between them.
 */
export async function useSignInCode(
  db: Db,
  identifier: string,
  tokenHash: string,
) {
  const live = await codes(db).findOneAndUpdate(
    { identifier, attempts: { $lt: CODE_ATTEMPTS } },
    { $inc: { attempts: 1 } },
    { returnDocument: "after" },
  );
  if (!live) return null;
  if (live.tokenHash === tokenHash) {
    const gone = await codes(db).deleteOne({ _id: live._id, tokenHash });
    return gone.deletedCount === 1
      ? {
          identifier: live.identifier,
          token: live.tokenHash,
          expires: live.expires,
        }
      : null;
  }
  if (live.attempts >= CODE_ATTEMPTS)
    await codes(db).deleteOne({
      _id: live._id,
      attempts: { $gte: CODE_ATTEMPTS },
    });
  return null;
}

/** Is there still a usable code for this person? (After a wrong guess: try again, or ask for a new one.) */
export async function hasLiveSignInCode(
  db: Db,
  identifier: string,
  now = new Date(),
) {
  return Boolean(
    await codes(db).findOne({
      identifier,
      attempts: { $lt: CODE_ATTEMPTS },
      expires: { $gt: now },
    }),
  );
}
