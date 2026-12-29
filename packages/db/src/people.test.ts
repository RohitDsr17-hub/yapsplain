import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { ObjectId, type Db } from "mongodb";
import { closeClient, getClient } from "./client";
import { canSignIn, createUserWithWorkspace } from "./people";
import { ensureDatabase } from "./setup";

const url = process.env.MONGODB_URI_TEST;
describe.skipIf(!url)("people (real MongoDB)", () => {
  const dbName = `yap_people_${Date.now()}`;
  let db: Db;
  beforeAll(async () => {
    db = (await getClient(url)).db(dbName);
    await ensureDatabase(db);
  });
  beforeEach(async () => {
    await Promise.all(["users", "workspaces", "invites"].map((c) => db.collection(c).deleteMany({})));
    process.env.ADMIN_EMAIL = "Boss@Example.com";
  });
  afterAll(async () => {
    await db.dropDatabase();
    await closeClient();
  });

  const invite = (email: string, days: number, status = "pending") =>
    db.collection("invites").insertOne({
      email, tokenHash: new ObjectId().toHexString().padEnd(64, "0"), invitedBy: new ObjectId(), dailyVideoLimit: 7,
      status, expiresAt: new Date(Date.now() + days * 864e5), acceptedAt: null, createdAt: new Date(), updatedAt: new Date(),
    });

  it("lets the admin in, and nobody uninvited", async () => {
    expect(await canSignIn(db, "boss@example.com")).toBe("allowed");
    expect(await canSignIn(db, "stranger@example.com")).toBe("notInvited");
  });

  it("accepts a pending invite but not an expired or cancelled one", async () => {
    await invite("new@example.com", 3);
    await invite("late@example.com", -1);
    await invite("gone@example.com", 3, "cancelled");
    expect(await canSignIn(db, "New@Example.com")).toBe("allowed");
    expect(await canSignIn(db, "late@example.com")).toBe("notInvited");
    expect(await canSignIn(db, "gone@example.com")).toBe("notInvited");
  });

  it("first sign-in creates the user with their own workspace and uses up the invite", async () => {
    await invite("new@example.com", 3);
    const user = await createUserWithWorkspace(db, { email: "New@Example.com", name: "New" });
    expect(user).toMatchObject({ email: "new@example.com", role: "member", status: "active", dailyVideoLimit: 7, plan: "free" });
    expect(await db.collection("workspaces").findOne({ _id: user.workspaceId })).toMatchObject({ ownerId: user._id, timeZone: "Asia/Kolkata" });
    expect(await db.collection("invites").findOne({ email: "new@example.com" })).toMatchObject({ status: "used" });
    expect(await canSignIn(db, "new@example.com")).toBe("allowed");
  });

  it("the admin email becomes an admin; a removed person can't sign in", async () => {
    const boss = await createUserWithWorkspace(db, { email: "boss@example.com" });
    expect(boss.role).toBe("admin");
    await db.collection("users").updateOne({ _id: boss._id }, { $set: { status: "removed" } });
    expect(await canSignIn(db, "boss@example.com")).toBe("removed");
  });
});
