import { ObjectId } from "mongodb";
import { afterAll, describe, expect, it } from "vitest";
import { closeClient, getClient } from "./client";
import { checkDatabase, resetSetupState } from "./health";
import {
  FREE_VIDEO_LIMIT,
  hasFreeVideosLeft,
  inviteSchema,
  newWorkspace,
  userSchema,
} from "./schemas";
import { COLLECTIONS, ensureDatabase } from "./setup";

describe("schemas", () => {
  it("a new workspace gets India-first defaults", () => {
    const ws = newWorkspace(new ObjectId());
    expect(ws.timeZone).toBe("Asia/Kolkata");
    expect(ws.defaultVoiceId).toBe("sarah");
    expect(ws.appTheme).toBe("system");
  });

  it("rejects an upper-case email", () => {
    const now = new Date();
    const result = userSchema.safeParse({
      _id: new ObjectId(),
      email: "Someone@Example.com",
      role: "member",
      status: "active",
      workspaceId: new ObjectId(),
      createdAt: now,
      updatedAt: now,
    });
    expect(result.success).toBe(false);
  });

  it("invites also require a lower-case email", () => {
    const now = new Date();
    const result = inviteSchema.safeParse({
      _id: new ObjectId(),
      email: "Someone@Example.com",
      tokenHash: "a".repeat(64),
      invitedBy: new ObjectId(),
      dailyVideoLimit: 10,
      status: "pending",
      expiresAt: now,
      acceptedAt: null,
      createdAt: now,
      updatedAt: now,
    });
    expect(result.success).toBe(false);
  });
});

describe("free videos", () => {
  it("free users get 3 videos, paid and founder plans aren't held by that limit", () => {
    expect(FREE_VIDEO_LIMIT).toBe(3);
    expect(hasFreeVideosLeft({ plan: "free", freeVideosUsed: 2 })).toBe(true);
    expect(hasFreeVideosLeft({ plan: "free", freeVideosUsed: 3 })).toBe(false);
    expect(hasFreeVideosLeft({ plan: "founder", freeVideosUsed: 3 })).toBe(
      true,
    );
  });
});

describe("health check", () => {
  it("hides the error detail when the database can't be reached", async () => {
    const before = process.env.MONGODB_URI;
    process.env.MONGODB_URI = "mongodb://127.0.0.1:1";
    await closeClient();
    resetSetupState();
    try {
      const health = await checkDatabase();
      expect(health).toEqual({
        status: "error",
        error: "database unreachable or not set up",
      });
    } finally {
      if (before === undefined) delete process.env.MONGODB_URI;
      else process.env.MONGODB_URI = before;
      await closeClient().catch(() => {});
      resetSetupState();
    }
  }, 15000);
});

// Needs a real MongoDB. CI starts one; locally: docker run -d -p 27017:27017 mongo:8
const url = process.env.MONGODB_URI_TEST;
describe.skipIf(!url)("database setup (real MongoDB)", () => {
  const dbName = `yap_test_${Date.now()}`;
  afterAll(async () => {
    const client = await getClient(url);
    await client.db(dbName).dropDatabase();
    await closeClient();
  });

  it("creates every collection and index, and is safe to run twice", async () => {
    const db = (await getClient(url)).db(dbName);
    const first = await ensureDatabase(db);
    expect(first.created.sort()).toEqual(Object.keys(COLLECTIONS).sort());
    const second = await ensureDatabase(db);
    expect(second.created).toEqual([]);

    const userIndexes = await db.collection("users").indexes();
    expect(userIndexes.find((i) => i.name === "email_unique")?.unique).toBe(
      true,
    );
    expect(
      await db.collection("appSettings").findOne({ _id: "global" as never }),
    ).toMatchObject({ maxActiveRenders: 3 });
  });

  it("refuses two users with the same email", async () => {
    const db = (await getClient(url)).db(dbName);
    await db.collection("users").insertOne({ email: "a@b.com" });
    await expect(
      db.collection("users").insertOne({ email: "a@b.com" }),
    ).rejects.toThrow(/duplicate key/);
  });
});
