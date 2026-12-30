import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ObjectId, type Db } from "mongodb";
import { closeClient, getClient } from "./client";
import {
  createExplainer,
  failPlan,
  failStalePlanning,
  getExplainer,
  listExplainers,
  restartPlanning,
  savePlan,
  titleFromIdea,
} from "./explainers";
import { ensureDatabase } from "./setup";

describe("titleFromIdea", () => {
  it("uses the first sentence, shortened", () => {
    expect(titleFromIdea("Why is the sky blue? Explain for class 8.")).toBe(
      "Why is the sky blue?",
    );
    expect(titleFromIdea("a".repeat(100))).toHaveLength(80);
  });
});

const url = process.env.MONGODB_URI_TEST;
describe.skipIf(!url)("explainers (real MongoDB)", () => {
  let db: Db;
  const dbName = `yap_explainers_${Date.now()}`;
  const me = { workspaceId: new ObjectId(), userId: new ObjectId() };
  const other = { workspaceId: new ObjectId(), userId: new ObjectId() };
  beforeAll(async () => {
    db = (await getClient(url)).db(dbName);
    await ensureDatabase(db);
  });
  afterAll(async () => {
    await db.dropDatabase();
    await closeClient();
  });

  it("refuses ideas that are too short", async () => {
    await expect(createExplainer(db, me, "short")).rejects.toThrow();
  });

  it("only the owner's workspace can see an explainer", async () => {
    const e = await createExplainer(
      db,
      me,
      "  How do rainbows form after rain?  ",
    );
    expect(e).toMatchObject({
      status: "planning",
      idea: "How do rainbows form after rain?",
    });
    expect(
      await getExplainer(db, me.workspaceId, e._id.toHexString()),
    ).not.toBeNull();
    expect(
      await getExplainer(db, other.workspaceId, e._id.toHexString()),
    ).toBeNull();
    expect(await getExplainer(db, me.workspaceId, "not-an-id")).toBeNull();
    expect((await listExplainers(db, other.workspaceId)).length).toBe(0);
  });

  it("goes planning -> failed -> retry -> ready", async () => {
    const e = await createExplainer(db, me, "Why do we have day and night?");
    await failPlan(db, e._id, "busy");
    expect(await restartPlanning(db, other.workspaceId, e._id)).toBe(false);
    expect(await restartPlanning(db, me.workspaceId, e._id)).toBe(true);
    await savePlan(db, e._id, {
      plan: { title: "Day and night", scenes: [] },
      title: "Day and night",
      attempts: 1,
      model: "m",
    });
    const saved = await getExplainer(db, me.workspaceId, e._id.toHexString());
    expect(saved).toMatchObject({
      status: "planReady",
      title: "Day and night",
      planError: null,
      planAttempts: 1,
    });
  });

  it("marks interrupted planning as failed", async () => {
    const e = await createExplainer(
      db,
      me,
      "What causes the seasons on Earth?",
      new Date(Date.now() - 60_000),
    );
    expect(await failStalePlanning(db, new Date())).toBeGreaterThanOrEqual(1);
    expect(
      (await getExplainer(db, me.workspaceId, e._id.toHexString()))?.status,
    ).toBe("planFailed");
  });
});

describe.skipIf(!url)("video queue (real MongoDB)", () => {
  let db: Db;
  const dbName = `yap_queue_${Date.now()}`;
  const me = { workspaceId: new ObjectId(), userId: new ObjectId() };
  beforeAll(async () => {
    db = (await getClient(url)).db(dbName);
    await ensureDatabase(db);
  });
  afterAll(async () => {
    await db.dropDatabase();
    await closeClient();
  });

  it("queues only ready storyboards, oldest first, and finishes", async () => {
    const { queueVideo, claimNextVideo, finishRender, reportRender } =
      await import("./explainers");
    const a = await createExplainer(
      db,
      me,
      "First idea about rainbows and light",
    );
    expect(
      await queueVideo(db, me.workspaceId, a._id, {
        voice: "sarah",
        theme: "light",
      }),
    ).toBe(false); // still planning
    await savePlan(db, a._id, { plan: {}, attempts: 1 });
    const b = await createExplainer(
      db,
      me,
      "Second idea about magnets and poles",
    );
    await savePlan(db, b._id, { plan: {}, attempts: 1 });
    expect(
      await queueVideo(db, new ObjectId(), a._id, {
        voice: "sarah",
        theme: "light",
      }),
    ).toBe(false); // someone else's
    expect(
      await queueVideo(
        db,
        me.workspaceId,
        a._id,
        { voice: "george", theme: "dark" },
        new Date(1000),
      ),
    ).toBe(true);
    expect(
      await queueVideo(
        db,
        me.workspaceId,
        b._id,
        { voice: "sarah", theme: "light" },
        new Date(2000),
      ),
    ).toBe(true);
    expect(
      await queueVideo(db, me.workspaceId, a._id, {
        voice: "sarah",
        theme: "light",
      }),
    ).toBe(false); // already queued
    const job = await claimNextVideo(db);
    expect(job?._id.equals(a._id)).toBe(true);
    await reportRender(db, a._id, "Animating", 0.5);
    await finishRender(db, a._id, { file: "x/video.mp4", seconds: 70 });
    expect(
      await getExplainer(db, me.workspaceId, a._id.toHexString()),
    ).toMatchObject({
      status: "videoReady",
      videoSeconds: 70,
      voice: "george",
    });
  });

  it("frees renders whose worker stopped", async () => {
    const { claimNextVideo, failStaleRenders } = await import("./explainers");
    const job = await claimNextVideo(db, new Date(Date.now() - 10 * 60_000));
    expect(job).not.toBeNull();
    expect(await failStaleRenders(db)).toBe(1);
  });

  it("free videos run out after the limit, admins are never limited", async () => {
    const { useFreeVideo, refundFreeVideo } = await import("./people");
    const users = db.collection("users");
    const free = new ObjectId(),
      admin = new ObjectId();
    await users.insertMany([
      {
        _id: free,
        email: "f@x.com",
        role: "member",
        plan: "free",
        freeVideosUsed: 0,
      },
      {
        _id: admin,
        email: "a@x.com",
        role: "admin",
        plan: "free",
        freeVideosUsed: 0,
      },
    ]);
    expect([
      await useFreeVideo(db, free),
      await useFreeVideo(db, free),
      await useFreeVideo(db, free),
      await useFreeVideo(db, free),
    ]).toEqual([true, true, true, false]);
    await refundFreeVideo(db, free);
    expect(await useFreeVideo(db, free)).toBe(true);
    for (let i = 0; i < 5; i++)
      expect(await useFreeVideo(db, admin)).toBe(true);
  });
});

describe.skipIf(!url)("storyboard review (real MongoDB)", () => {
  let db: Db;
  const dbName = `yap_review_${Date.now()}`;
  const me = { workspaceId: new ObjectId(), userId: new ObjectId() };
  beforeAll(async () => {
    db = (await getClient(url)).db(dbName);
    await ensureDatabase(db);
  });
  afterAll(async () => {
    await db.dropDatabase();
    await closeClient();
  });

  it("edits and AI changes only when the storyboard isn't busy, and a failed change keeps the old one", async () => {
    const { saveEditedPlan, startRevision, saveRevision, failRevision } =
      await import("./explainers");
    const e = await createExplainer(
      db,
      me,
      "How do bees make honey from flowers?",
    );
    expect(await saveEditedPlan(db, me.workspaceId, e._id, { v: 1 })).toBe(
      false,
    ); // still planning
    await savePlan(db, e._id, { plan: { v: 1 }, attempts: 1 });
    expect(await saveEditedPlan(db, new ObjectId(), e._id, { v: 2 })).toBe(
      false,
    ); // someone else's
    expect(await saveEditedPlan(db, me.workspaceId, e._id, { v: 2 })).toBe(
      true,
    );
    const before = await startRevision(
      db,
      me.workspaceId,
      e._id,
      "Make it shorter",
    );
    expect(before?.plan).toEqual({ v: 2 });
    expect(await startRevision(db, me.workspaceId, e._id, "again")).toBeNull(); // already changing
    await failRevision(db, e._id, before!.jobId, "busy");
    expect(
      await getExplainer(db, me.workspaceId, e._id.toHexString()),
    ).toMatchObject({
      status: "planReady",
      plan: { v: 2 },
      revisionError: "busy",
    });
    const job = await startRevision(
      db,
      me.workspaceId,
      e._id,
      "Make it shorter",
    );
    await saveRevision(db, e._id, before!.jobId, {
      plan: { v: 99 },
      attempts: 1,
    }); // a late answer to the old request
    expect(
      (await getExplainer(db, me.workspaceId, e._id.toHexString()))?.status,
    ).toBe("revising");
    await saveRevision(db, e._id, job!.jobId, {
      plan: { v: 3 },
      title: "Bees",
      attempts: 1,
    });
    expect(
      await getExplainer(db, me.workspaceId, e._id.toHexString()),
    ).toMatchObject({
      status: "planReady",
      plan: { v: 3 },
      title: "Bees",
      revisionError: null,
    });
  });

  it("stores a change request or error starting with $ as plain text", async () => {
    const { startRevision, failRevision } = await import("./explainers");
    const e = await createExplainer(
      db,
      me,
      "How do bees make honey from flowers?",
    );
    await savePlan(db, e._id, { plan: { v: 1 }, attempts: 1 });
    for (const text of ["$500 example please", "$idea", "$$ROOT"]) {
      const job = await startRevision(db, me.workspaceId, e._id, text);
      expect(
        (await getExplainer(db, me.workspaceId, e._id.toHexString()))
          ?.revisionRequest,
      ).toBe(text);
      await failRevision(db, e._id, job!.jobId, text);
      expect(
        (await getExplainer(db, me.workspaceId, e._id.toHexString()))
          ?.revisionError,
      ).toBe(text);
    }
  });

  it("a failed change puts back a finished video's status, and a failed video's next try stays free", async () => {
    const {
      startRevision,
      failRevision,
      saveEditedPlan,
      queueVideo,
      claimNextVideo,
      failRender,
      finishRender,
    } = await import("./explainers");
    const e = await createExplainer(
      db,
      me,
      "How does a rainbow form in the sky?",
    );
    await savePlan(db, e._id, { plan: { v: 1 }, attempts: 1 });
    await queueVideo(db, me.workspaceId, e._id, {
      voice: "sarah",
      theme: "light",
    });
    await claimNextVideo(db);
    await finishRender(db, e._id, { file: "f.mp4", seconds: 70 });
    const job = await startRevision(db, me.workspaceId, e._id, "Simpler");
    await failRevision(db, e._id, job!.jobId, "busy");
    expect(
      (await getExplainer(db, me.workspaceId, e._id.toHexString()))?.status,
    ).toBe("videoReady");
    await queueVideo(db, me.workspaceId, e._id, {
      voice: "sarah",
      theme: "light",
    });
    await claimNextVideo(db);
    await failRender(db, e._id, "oops");
    await saveEditedPlan(db, me.workspaceId, e._id, { v: 2 });
    expect(
      await getExplainer(db, me.workspaceId, e._id.toHexString()),
    ).toMatchObject({ status: "planReady", freeRetry: true });
    await queueVideo(db, me.workspaceId, e._id, {
      voice: "sarah",
      theme: "light",
    });
    expect(
      (await getExplainer(db, me.workspaceId, e._id.toHexString()))?.freeRetry,
    ).toBe(false);
  });

  it("an interrupted change goes back to the storyboard it started from", async () => {
    const { startRevision } = await import("./explainers");
    const e = await createExplainer(db, me, "Why does ice float on water?");
    await savePlan(db, e._id, { plan: { v: 1 }, attempts: 1 });
    await startRevision(
      db,
      me.workspaceId,
      e._id,
      "Simpler",
      new Date(Date.now() - 60_000),
    );
    await failStalePlanning(db, new Date());
    expect(
      await getExplainer(db, me.workspaceId, e._id.toHexString()),
    ).toMatchObject({ status: "planReady", plan: { v: 1 } });
  });
});
