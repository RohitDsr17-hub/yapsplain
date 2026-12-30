import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ObjectId, type Db } from "mongodb";
import { closeClient, getClient } from "./client";
import { istDay, returnDailyAllowance, takeDailyAllowance } from "./limits";
import {
  claimNextVideo,
  createExplainer,
  getExplainer,
  queueVideo,
  requeueVideo,
  savePlan,
} from "./explainers";
import { ensureDatabase } from "./setup";

describe("istDay", () => {
  it("changes at midnight in India, not UTC", () => {
    expect(istDay(new Date("2026-12-30T18:29:00Z"))).toBe("2026-12-30");
    expect(istDay(new Date("2026-12-30T18:31:00Z"))).toBe("2026-12-31");
  });
});

const url = process.env.MONGODB_URI_TEST;
describe.skipIf(!url)("daily allowances and requeue (real MongoDB)", () => {
  let db: Db;
  const dbName = `yap_limits_${Date.now()}`;
  beforeAll(async () => {
    db = (await getClient(url)).db(dbName);
    await ensureDatabase(db);
  });
  afterAll(async () => {
    await db.dropDatabase();
    await closeClient();
  });

  it("allows `limit` per day, gives one back, and starts again the next day", async () => {
    const day1 = new Date("2026-12-30T06:00:00Z");
    const got = [];
    for (let i = 0; i < 4; i++)
      got.push(await takeDailyAllowance(db, "videos", "u1", 3, day1));
    expect(got).toEqual([true, true, true, false]);
    await returnDailyAllowance(db, "videos", "u1", day1);
    expect(await takeDailyAllowance(db, "videos", "u1", 3, day1)).toBe(true);
    expect(await takeDailyAllowance(db, "videos", "u2", 3, day1)).toBe(true);
    expect(
      await takeDailyAllowance(
        db,
        "videos",
        "u1",
        3,
        new Date("2026-12-31T06:00:00Z"),
      ),
    ).toBe(true);
    expect(await takeDailyAllowance(db, "videos", "u1", 0, day1)).toBe(false);
  });

  it("an interrupted video goes back to the front of the queue", async () => {
    const me = { workspaceId: new ObjectId(), userId: new ObjectId() };
    const e = await createExplainer(db, me, "How do volcanoes erupt and why?");
    await savePlan(db, e._id, { plan: {}, attempts: 1 });
    await queueVideo(db, me.workspaceId, e._id, {
      voice: "sarah",
      theme: "light",
    });
    expect((await claimNextVideo(db))?._id.equals(e._id)).toBe(true);
    await requeueVideo(db, e._id);
    expect(
      (await getExplainer(db, me.workspaceId, e._id.toHexString()))?.status,
    ).toBe("videoQueued");
    expect((await claimNextVideo(db))?._id.equals(e._id)).toBe(true);
  });
});
