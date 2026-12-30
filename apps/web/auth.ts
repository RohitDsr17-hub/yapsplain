import NextAuth, { type DefaultSession } from "next-auth";
import Google from "next-auth/providers/google";
import { cookies } from "next/headers";
import { endSessionOfOtherPerson, getDb, prepareSignIn } from "@yap/db";
import { mongoAdapter, type AppUser } from "@/lib/auth-adapter";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      role: "admin" | "member";
      workspaceId: string;
    } & DefaultSession["user"];
  }
}

/** Is Google sign-in configured on this server? */
export const googleConfigured = () =>
  Boolean(process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET);

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: mongoAdapter(),
  // Google proves the email is the person's, so an existing user with that email is linked to their
  // Google account automatically. This also recovers a first sign-in that created the user but
  // failed before the Google account was linked (otherwise Auth.js would refuse them for good).
  providers: [Google({ allowDangerousEmailAccountLinking: true })],
  session: {
    strategy: "database",
    maxAge: 30 * 24 * 60 * 60,
    updateAge: 24 * 60 * 60,
  },
  pages: { signIn: "/signin", error: "/signin" },
  trustHost: true,
  callbacks: {
    // Invite-only: anyone else gets sent back to /signin with an explanation.
    async signIn({ user, account, profile }) {
      const email = (profile?.email ?? user.email ?? "").toString();
      // Google must say the email is verified.
      if (!email || !account || profile?.email_verified !== true)
        return "/signin?error=notInvited";
      const db = await getDb();
      const decision = await prepareSignIn(db, {
        email,
        provider: account.provider,
        providerAccountId: account.providerAccountId,
      });
      if (decision !== "allowed") return `/signin?error=${decision}`;
      // Signed in as someone else in this browser: end that session, so this Google account is
      // never linked to the other person.
      const jar = await cookies();
      const token =
        jar.get("__Secure-authjs.session-token")?.value ??
        jar.get("authjs.session-token")?.value;
      await endSessionOfOtherPerson(db, token, email);
      return true;
    },
    session({ session, user }) {
      const u = user as AppUser;
      session.user.id = u.id;
      session.user.role = u.role;
      session.user.workspaceId = u.workspaceId;
      return session;
    },
  },
});
