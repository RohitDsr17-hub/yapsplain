import type {
  Adapter,
  AdapterAccount,
  AdapterSession,
  AdapterUser,
} from "next-auth/adapters";
import { ObjectId } from "mongodb";
import { cookies } from "next/headers";
import { CODE_EMAIL_COOKIE } from "@/app/signin/code/shared";
import {
  createUserWithWorkspace,
  getDb,
  normalizeEmail,
  saveSignInCode,
  useSignInCode,
  type User,
} from "@yap/db";

/** What the app adds to Auth.js's user: role and workspace come from our own users collection. */
export type AppUser = AdapterUser & { role: User["role"]; workspaceId: string };

const toAdapterUser = (u: User): AppUser => ({
  id: u._id.toHexString(),
  email: u.email,
  emailVerified: u.emailVerified ?? null,
  name: u.name ?? null,
  image: u.image ?? null,
  role: u.role,
  workspaceId: u.workspaceId.toHexString(),
});

const oid = (id: string) => (ObjectId.isValid(id) ? new ObjectId(id) : null);

interface SessionDoc {
  sessionToken: string;
  userId: ObjectId;
  expires: Date;
}

/** Auth.js storage on our MongoDB collections (users, authAccounts, sessions), so the shapes
 *  match the database design: first sign-in creates the user together with their workspace,
 *  and a removed user's sessions stop working. */
export function mongoAdapter(): Adapter {
  const users = async () => (await getDb()).collection<User>("users");
  const accounts = async () =>
    (await getDb()).collection<AdapterAccount & { userId: ObjectId }>(
      "authAccounts",
    );
  const sessions = async () =>
    (await getDb()).collection<SessionDoc>("sessions");

  return {
    async createUser(user) {
      const created = await createUserWithWorkspace(await getDb(), {
        email: user.email,
        name: user.name,
        image: user.image,
        emailVerified: user.emailVerified,
      });
      return toAdapterUser(created);
    },
    async getUser(id) {
      const _id = oid(id);
      const u = _id && (await (await users()).findOne({ _id }));
      return u ? toAdapterUser(u) : null;
    },
    async getUserByEmail(email) {
      const u = await (await users()).findOne({ email: normalizeEmail(email) });
      return u ? toAdapterUser(u) : null;
    },
    async getUserByAccount({ provider, providerAccountId }) {
      const account = await (
        await accounts()
      ).findOne({ provider, providerAccountId });
      if (!account) return null;
      const u = await (await users()).findOne({ _id: account.userId });
      return u ? toAdapterUser(u) : null;
    },
    async updateUser(user) {
      const _id = oid(user.id)!;
      const set: Partial<User> = { updatedAt: new Date() };
      if (user.name !== undefined) set.name = user.name;
      if (user.image !== undefined) set.image = user.image;
      if (user.emailVerified !== undefined)
        set.emailVerified = user.emailVerified;
      const u = await (
        await users()
      ).findOneAndUpdate({ _id }, { $set: set }, { returnDocument: "after" });
      if (!u) throw new Error("user not found");
      return toAdapterUser(u);
    },
    async linkAccount(account) {
      // Only what sign-in needs; Google's tokens are not kept.
      await (
        await accounts()
      ).updateOne(
        {
          provider: account.provider,
          providerAccountId: account.providerAccountId,
        },
        {
          $set: {
            provider: account.provider,
            providerAccountId: account.providerAccountId,
            type: account.type,
            userId: new ObjectId(account.userId),
          } as never,
        },
        { upsert: true },
      );
    },
    async createSession(session) {
      const doc = {
        sessionToken: session.sessionToken,
        userId: new ObjectId(session.userId),
        expires: session.expires,
      };
      await (await sessions()).insertOne(doc);
      return session;
    },
    async getSessionAndUser(sessionToken) {
      const s = await (await sessions()).findOne({ sessionToken });
      if (!s || s.expires < new Date()) return null;
      const u = await (await users()).findOne({ _id: s.userId });
      if (!u || u.status !== "active") return null; // removed people are signed out
      const session: AdapterSession = {
        sessionToken,
        userId: u._id.toHexString(),
        expires: s.expires,
      };
      return { session, user: toAdapterUser(u) };
    },
    async updateSession(session) {
      const set: Partial<SessionDoc> = {};
      if (session.expires) set.expires = session.expires;
      const s = await (
        await sessions()
      ).findOneAndUpdate(
        { sessionToken: session.sessionToken },
        { $set: set },
        { returnDocument: "after" },
      );
      return s
        ? {
            sessionToken: s.sessionToken,
            userId: s.userId.toHexString(),
            expires: s.expires,
          }
        : null;
    },
    // One-time email codes (F44): one live code per person, a few wrong guesses use it up.
    async createVerificationToken(token) {
      await saveSignInCode(
        await getDb(),
        normalizeEmail(token.identifier),
        token.token,
        token.expires,
      );
      return token;
    },
    async useVerificationToken({ identifier, token }) {
      const email = normalizeEmail(identifier ?? "");
      // Only the browser that asked for the code may use it. Checked before the code is touched, so
      // a code (or link) opened anywhere else doesn't use up a try or the code itself.
      const asked = (await cookies()).get(CODE_EMAIL_COOKIE)?.value;
      if (!asked || normalizeEmail(asked) !== email) return null;
      return useSignInCode(await getDb(), email, token);
    },
    async deleteSession(sessionToken) {
      await (await sessions()).deleteOne({ sessionToken });
    },
  };
}
