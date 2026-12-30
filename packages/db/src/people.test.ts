import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { ObjectId, type Db } from "mongodb";
import { closeClient, getClient } from "./client";
import {
  canSignIn,
  createUserWithWorkspace,
  endSessionOfOtherPerson,
  prepareSignIn,
} from "./people";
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
    await Promise.all(
      ["users", "workspaces", "invites", "authAccounts", "sessions"].map((c) =>
        db.collection(c).deleteMany({}),
      ),
    );
    process.env.ADMIN_EMAIL = "Boss@Example.com";
  });
  afterAll(async () => {
    await db.dropDatabase();
    await closeClient();
  });

  const invite = (email: string, days: number, status = "pending") =>
    db.collection("invites").insertOne({
      email,
      tokenHash: new ObjectId().toHexString().padEnd(64, "0"),
      invitedBy: new ObjectId(),
      dailyVideoLimit: 7,
      status,
      expiresAt: new Date(Date.now() + days * 864e5),
      acceptedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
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
    const user = await createUserWithWorkspace(db, {
      email: "New@Example.com",
      name: "New",
    });
    expect(user).toMatchObject({
      email: "new@example.com",
      role: "member",
      status: "active",
      dailyVideoLimit: 7,
      plan: "free",
    });
    expect(
      await db.collection("workspaces").findOne({ _id: user.workspaceId }),
    ).toMatchObject({ ownerId: user._id, timeZone: "Asia/Kolkata" });
    expect(
      await db.collection("invites").findOne({ email: "new@example.com" }),
    ).toMatchObject({ status: "used" });
    expect(await canSignIn(db, "new@example.com")).toBe("allowed");
  });

  it("the admin email becomes an admin; a removed person can't sign in", async () => {
    const boss = await createUserWithWorkspace(db, {
      email: "boss@example.com",
    });
    expect(boss.role).toBe("admin");
    await db
      .collection("users")
      .updateOne({ _id: boss._id }, { $set: { status: "removed" } });
    expect(await canSignIn(db, "boss@example.com")).toBe("removed");
  });

  const google = (email: string, id = email) => ({
    email,
    provider: "google",
    providerAccountId: id,
  });

  it("ends another person's session before a different Google account signs in", async () => {
    const boss = await createUserWithWorkspace(db, {
      email: "boss@example.com",
    });
    await db.collection("sessions").insertOne({
      sessionToken: "t1",
      userId: boss._id,
      expires: new Date(Date.now() + 864e5),
    });
    expect(await endSessionOfOtherPerson(db, "t1", "Boss@example.com")).toBe(
      false,
    ); // same person: keep it
    expect(await endSessionOfOtherPerson(db, "t1", "friend@example.com")).toBe(
      true,
    );
    expect(
      await db.collection("sessions").countDocuments({ sessionToken: "t1" }),
    ).toBe(0);
    expect(
      await endSessionOfOtherPerson(db, undefined, "friend@example.com"),
    ).toBe(false);
  });

  it("the role follows ADMIN_EMAIL at every sign-in", async () => {
    await invite("pat@example.com", 3);
    const pat = await createUserWithWorkspace(db, { email: "pat@example.com" });
    expect(pat.role).toBe("member");
    process.env.ADMIN_EMAIL = "pat@example.com";
    expect(await prepareSignIn(db, google("pat@example.com"))).toBe("allowed");
    expect((await db.collection("users").findOne({ _id: pat._id }))?.role).toBe(
      "admin",
    );
    process.env.ADMIN_EMAIL = "boss@example.com";
    await prepareSignIn(db, google("pat@example.com"));
    expect((await db.collection("users").findOne({ _id: pat._id }))?.role).toBe(
      "member",
    );
  });

  it("a removed person comes back with a new invite, and a linked account works after an email change", async () => {
    await invite("sam@example.com", 3);
    const sam = await createUserWithWorkspace(db, { email: "sam@example.com" });
    await db
      .collection("users")
      .updateOne({ _id: sam._id }, { $set: { status: "removed" } });
    expect(await prepareSignIn(db, google("sam@example.com"))).toBe("removed");
    await invite("sam@example.com", 3);
    expect(await prepareSignIn(db, google("sam@example.com"))).toBe("allowed");
    expect(
      (await db.collection("users").findOne({ _id: sam._id }))?.status,
    ).toBe("active");
    expect(
      await db
        .collection("invites")
        .countDocuments({ email: "sam@example.com", status: "pending" }),
    ).toBe(0);
    await db.collection("authAccounts").insertOne({
      provider: "google",
      providerAccountId: "sam-id",
      userId: sam._id,
    });
    expect(
      await prepareSignIn(db, google("sam.new@example.com", "sam-id")),
    ).toBe("allowed");
    expect(await prepareSignIn(db, google("stranger@example.com"))).toBe(
      "notInvited",
    ); // Another Google account with Sam's address isn't linked to Sam.
    expect(
      await prepareSignIn(db, google("sam@example.com", "someone-else")),
    ).toBe("notInvited");
  });
  it("only deciding (asking for a code) changes nothing", async () => {
    await invite("kim@example.com", 3);
    const kim = await createUserWithWorkspace(db, { email: "kim@example.com" });
    await db
      .collection("users")
      .updateOne({ _id: kim._id }, { $set: { status: "removed" } });
    await invite("kim@example.com", 3);
    expect(
      await prepareSignIn(db, google("kim@example.com"), new Date(), false),
    ).toBe("allowed");
    expect(
      (await db.collection("users").findOne({ _id: kim._id }))?.status,
    ).toBe("removed");
    expect(
      await db
        .collection("invites")
        .countDocuments({ email: "kim@example.com", status: "pending" }),
    ).toBe(1);
  });
});
