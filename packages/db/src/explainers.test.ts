import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ObjectId, type Db } from "mongodb";
import { closeClient, getClient } from "./client";
import { createExplainer, failPlan, failStalePlanning, getExplainer, listExplainers, restartPlanning, savePlan, titleFromIdea } from "./explainers";
import { ensureDatabase } from "./setup";

describe("titleFromIdea", () => {
  it("uses the first sentence, shortened", () => {
    expect(titleFromIdea("Why is the sky blue? Explain for class 8.")).toBe("Why is the sky blue?");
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
    const e = await createExplainer(db, me, "  How do rainbows form after rain?  ");
    expect(e).toMatchObject({ status: "planning", idea: "How do rainbows form after rain?" });
    expect(await getExplainer(db, me.workspaceId, e._id.toHexString())).not.toBeNull();
    expect(await getExplainer(db, other.workspaceId, e._id.toHexString())).toBeNull();
    expect(await getExplainer(db, me.workspaceId, "not-an-id")).toBeNull();
    expect((await listExplainers(db, other.workspaceId)).length).toBe(0);
  });

  it("goes planning -> failed -> retry -> ready", async () => {
    const e = await createExplainer(db, me, "Why do we have day and night?");
    await failPlan(db, e._id, "busy");
    expect(await restartPlanning(db, other.workspaceId, e._id)).toBe(false);
    expect(await restartPlanning(db, me.workspaceId, e._id)).toBe(true);
    await savePlan(db, e._id, { plan: { title: "Day and night", scenes: [] }, title: "Day and night", attempts: 1, model: "m" });
    const saved = await getExplainer(db, me.workspaceId, e._id.toHexString());
    expect(saved).toMatchObject({ status: "planReady", title: "Day and night", planError: null, planAttempts: 1 });
  });

  it("marks interrupted planning as failed", async () => {
    const e = await createExplainer(db, me, "What causes the seasons on Earth?", new Date(Date.now() - 60_000));
    expect(await failStalePlanning(db, new Date())).toBeGreaterThanOrEqual(1);
    expect((await getExplainer(db, me.workspaceId, e._id.toHexString()))?.status).toBe("planFailed");
  });
});
