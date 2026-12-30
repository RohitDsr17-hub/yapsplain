import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Db } from "mongodb";
import { closeClient, getClient } from "./client";
import { ensureDatabase } from "./setup";
import {
  CODE_ATTEMPTS,
  hasLiveSignInCode,
  saveSignInCode,
  useSignInCode,
} from "./sign-in-codes";

const url = process.env.MONGODB_URI_TEST;
describe.skipIf(!url)("sign-in codes (real MongoDB)", () => {
  const dbName = `yap_codes_${Date.now()}`;
  let db: Db;
  beforeAll(async () => {
    db = (await getClient(url)).db(dbName);
    await ensureDatabase(db);
  });
  afterAll(async () => {
    await db.dropDatabase();
    await closeClient();
  });
  const later = () => new Date(Date.now() + 600_000);

  it("a code works once, and only the newest code works", async () => {
    await saveSignInCode(db, "a@example.com", "old", later());
    await saveSignInCode(db, "a@example.com", "new", later());
    expect(await useSignInCode(db, "a@example.com", "old")).toBeNull();
    expect(await useSignInCode(db, "a@example.com", "new")).toMatchObject({
      identifier: "a@example.com",
    });
    expect(await useSignInCode(db, "a@example.com", "new")).toBeNull();
  });

  it(`${CODE_ATTEMPTS} wrong guesses use the code up`, async () => {
    await saveSignInCode(db, "b@example.com", "right", later());
    for (let i = 0; i < CODE_ATTEMPTS - 1; i++)
      expect(await useSignInCode(db, "b@example.com", "wrong")).toBeNull();
    expect(await useSignInCode(db, "b@example.com", "right")).not.toBeNull(); // still works after 4
    await saveSignInCode(db, "b@example.com", "right", later());
    for (let i = 0; i < CODE_ATTEMPTS; i++)
      await useSignInCode(db, "b@example.com", "wrong");
    expect(await useSignInCode(db, "b@example.com", "right")).toBeNull();
  });

  it("someone else's code doesn't work for this email", async () => {
    await saveSignInCode(db, "c@example.com", "c-code", later());
    expect(await useSignInCode(db, "d@example.com", "c-code")).toBeNull();
  });

  it("many guesses at the same time still get only 5 tries between them", async () => {
    // Before the fix the right code, sent with 40 wrong ones, won about 7 times in 8. With 5 counted
    // tries out of 41 guesses it should win about 1 time in 8.
    let wins = 0;
    for (let run = 0; run < 20; run++) {
      await saveSignInCode(db, "e@example.com", "right", later());
      const guesses = [...Array(40).fill("wrong"), "right"].sort(
        () => Math.random() - 0.5,
      );
      const results = await Promise.all(
        guesses.map((g) => useSignInCode(db, "e@example.com", g)),
      );
      expect(results.filter(Boolean).length).toBeLessThanOrEqual(1);
      wins += results.filter(Boolean).length;
    }
    expect(wins).toBeLessThan(10);
  });

  it("asking many times at once leaves one live code", async () => {
    await Promise.all(
      Array.from({ length: 10 }, (_, i) =>
        saveSignInCode(db, "f@example.com", `c${i}`, later()),
      ),
    );
    expect(
      await db
        .collection("signInCodes")
        .countDocuments({ identifier: "f@example.com" }),
    ).toBe(1);
    expect(await hasLiveSignInCode(db, "f@example.com")).toBe(true);
  });
});
