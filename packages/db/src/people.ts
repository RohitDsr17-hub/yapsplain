import { ObjectId, type Db } from "mongodb";
import {
  FREE_VIDEO_LIMIT,
  newWorkspace,
  type Invite,
  type User,
} from "./schemas";

export const normalizeEmail = (email: string) => email.trim().toLowerCase();

/** The first admin: whoever's email is in ADMIN_EMAIL may always sign in. */
export function adminEmail(): string | undefined {
  const e = process.env.ADMIN_EMAIL;
  return e ? normalizeEmail(e) : undefined;
}

export type SignInDecision = "allowed" | "notInvited" | "removed";

/** Invite-only: the admin, an active member, or someone with a pending, unexpired invite. */
export async function canSignIn(
  db: Db,
  rawEmail: string,
  now = new Date(),
): Promise<SignInDecision> {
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
export async function createUserWithWorkspace(
  db: Db,
  person: NewPerson,
  now = new Date(),
): Promise<User> {
  const email = normalizeEmail(person.email);
  const invite = await db
    .collection<Invite>("invites")
    .findOne(
      { email, status: "pending", expiresAt: { $gt: now } },
      { sort: { createdAt: -1 } },
    );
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
    await db
      .collection<Invite>("invites")
      .updateOne(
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
  const r = await users.updateOne(
    { _id: userId, plan: "free", freeVideosUsed: { $lt: FREE_VIDEO_LIMIT } },
    { $inc: { freeVideosUsed: 1 } },
  );
  return r.modifiedCount === 1;
}

/** Gives a free video back (when queueing failed after it was used up). */
export async function refundFreeVideo(db: Db, userId: ObjectId) {
  await db
    .collection<User>("users")
    .updateOne(
      { _id: userId, plan: "free", freeVideosUsed: { $gt: 0 } },
      { $inc: { freeVideosUsed: -1 } },
    );
}

/**
 * Decides a Google sign-in and brings the person's record up to date. An already-linked Google
 * account is judged by the user it belongs to (so a changed Google email still works); otherwise
 * by email. A removed person with a new pending invite comes back. The role follows ADMIN_EMAIL.
 */
export async function prepareSignIn(
  db: Db,
  login: { email: string; provider: string; providerAccountId: string },
  now = new Date(),
  /** false: only decide, change nothing (used when someone merely asks for a code). */
  apply = true,
): Promise<SignInDecision> {
  const users = db.collection<User>("users");
  const email = normalizeEmail(login.email);
  const linked = await db
    .collection<{
      provider: string;
      providerAccountId: string;
      userId: ObjectId;
    }>("authAccounts")
    .findOne({
      provider: login.provider,
      providerAccountId: login.providerAccountId,
    });
  const user = linked
    ? await users.findOne({ _id: linked.userId })
    : await users.findOne({ email });
  if (!user) return canSignIn(db, email, now);
  // The email's user already has a different Google account linked: don't link a second one
  // (an address can later be handed to someone else).
  if (
    !linked &&
    (await db
      .collection("authAccounts")
      .findOne({ userId: user._id, provider: login.provider }))
  )
    return "notInvited";
  const set: Partial<User> = {};
  if (user.status !== "active") {
    const invite = await db.collection<Invite>("invites").findOne({
      email: user.email,
      status: "pending",
      expiresAt: { $gt: now },
    });
    if (!invite) return "removed";
    if (!apply) return "allowed";
    set.status = "active";
    set.dailyVideoLimit = invite.dailyVideoLimit;
    await db
      .collection<Invite>("invites")
      .updateOne(
        { _id: invite._id },
        { $set: { status: "used", acceptedAt: now, updatedAt: now } },
      );
  }
  if (!apply) return "allowed";
  const admin = adminEmail();
  const role =
    user.email === admin
      ? "admin"
      : admin && user.role === "admin"
        ? "member"
        : user.role;
  if (role !== user.role) set.role = role;
  if (Object.keys(set).length)
    await users.updateOne(
      { _id: user._id },
      { $set: { ...set, updatedAt: now } },
    );
  return "allowed";
}

/**
 * A browser already signed in as someone else is finishing a Google sign-in for a different email.
 * End that session first, so Auth.js signs in the new person instead of linking their Google
 * account to the person already signed in.
 */
export async function endSessionOfOtherPerson(
  db: Db,
  sessionToken: string | undefined,
  email: string,
) {
  if (!sessionToken) return false;
  const session = await db
    .collection<{ sessionToken: string; userId: ObjectId }>("sessions")
    .findOne({ sessionToken });
  if (!session) return false;
  const user = await db
    .collection<User>("users")
    .findOne({ _id: session.userId });
  if (user && user.email === normalizeEmail(email)) return false;
  await db.collection("sessions").deleteOne({ sessionToken });
  return true;
}
