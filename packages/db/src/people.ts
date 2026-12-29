import { ObjectId, type Db } from "mongodb";
import { FREE_VIDEO_LIMIT, newWorkspace, type Invite, type User } from "./schemas";

export const normalizeEmail = (email: string) => email.trim().toLowerCase();

/** The first admin: whoever's email is in ADMIN_EMAIL may always sign in. */
export function adminEmail(): string | undefined {
  const e = process.env.ADMIN_EMAIL;
  return e ? normalizeEmail(e) : undefined;
}

export type SignInDecision = "allowed" | "notInvited" | "removed";

/** Invite-only: the admin, an active member, or someone with a pending, unexpired invite. */
export async function canSignIn(db: Db, rawEmail: string, now = new Date()): Promise<SignInDecision> {
  const email = normalizeEmail(rawEmail);
  const user = await db.collection<User>("users").findOne({ email });
  if (user) return user.status === "active" ? "allowed" : "removed";
  if (email === adminEmail()) return "allowed";
  const invite = await db
    .collection<Invite>("invites")
    .findOne({ email, status: "pending", expiresAt: { $gt: now } });
  return invite ? "allowed" : "notInvited";
}

export interface NewPerson {
  email: string;
  name?: string | null;
  image?: string | null;
  emailVerified?: Date | null;
}

/** Creates the user and their private workspace on first sign-in, and uses up their invite. */
export async function createUserWithWorkspace(db: Db, person: NewPerson, now = new Date()): Promise<User> {
  const email = normalizeEmail(person.email);
  const invite = await db
    .collection<Invite>("invites")
    .findOne({ email, status: "pending", expiresAt: { $gt: now } }, { sort: { createdAt: -1 } });
  const userId = new ObjectId();
  const workspace = newWorkspace(userId, now);
  const user: User = {
    _id: userId,
    email,
    name: person.name ?? null,
    image: person.image ?? null,
    emailVerified: person.emailVerified ?? null,
    role: email === adminEmail() ? "admin" : "member",
    status: "active",
    workspaceId: workspace._id,
    dailyVideoLimit: invite?.dailyVideoLimit ?? 10,
    plan: "free",
    freeVideosUsed: 0,
    founderPriceInr: null,
    lastSeenAt: now,
    createdAt: now,
    updatedAt: now,
  };
  // Workspace first: a user document never points at a workspace that doesn't exist.
  await db.collection("workspaces").insertOne(workspace);
  try {
    await db.collection<User>("users").insertOne(user);
  } catch (err) {
    await db.collection("workspaces").deleteOne({ _id: workspace._id });
    throw err;
  }
  if (invite) {
    await db.collection<Invite>("invites").updateOne(
      { _id: invite._id },
      { $set: { status: "used", acceptedAt: now, updatedAt: now } },
    );
  }
  return user;
}

/** Uses up one free video. Admins and paid plans aren't limited. Returns false when none are left. */
export async function useFreeVideo(db: Db, userId: ObjectId) {
  const users = db.collection<User>("users");
  const user = await users.findOne({ _id: userId });
  if (!user) return false;
  if (user.role === "admin" || user.plan !== "free") return true;
  const r = await users.updateOne({ _id: userId, plan: "free", freeVideosUsed: { $lt: FREE_VIDEO_LIMIT } }, { $inc: { freeVideosUsed: 1 } });
  return r.modifiedCount === 1;
}

/** Gives a free video back (when queueing failed after it was used up). */
export async function refundFreeVideo(db: Db, userId: ObjectId) {
  await db.collection<User>("users").updateOne({ _id: userId, plan: "free", freeVideosUsed: { $gt: 0 } }, { $inc: { freeVideosUsed: -1 } });
}
