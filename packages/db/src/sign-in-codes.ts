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

/** Stores a new code, replacing any earlier one for the same person. */
export async function saveSignInCode(db: Db, identifier: string, tokenHash: string, expires: Date) {
  await codes(db).deleteMany({ identifier });
  await codes(db).insertOne({ identifier, tokenHash, expires, attempts: 0 });
}

/** Uses up the code if it matches. A wrong guess counts against the live code. */
export async function useSignInCode(db: Db, identifier: string, tokenHash: string) {
  const hit = await codes(db).findOneAndDelete({ identifier, tokenHash, attempts: { $lt: CODE_ATTEMPTS } });
  if (hit) return { identifier: hit.identifier, token: hit.tokenHash, expires: hit.expires };
  const live = await codes(db).findOneAndUpdate({ identifier }, { $inc: { attempts: 1 } }, { returnDocument: "after" });
  if (live && live.attempts >= CODE_ATTEMPTS) await codes(db).deleteMany({ identifier });
  return null;
}
