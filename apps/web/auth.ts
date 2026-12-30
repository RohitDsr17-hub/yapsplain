import NextAuth, { type DefaultSession } from "next-auth";
import Google from "next-auth/providers/google";
import Nodemailer from "next-auth/providers/nodemailer";
import {
  CODE_MINUTES,
  emailConfigured,
  newCode,
  sendCodeEmail,
} from "@/lib/email-code";
import { cookies } from "next/headers";
import {
  endSessionOfOtherPerson,
  getDb,
  normalizeEmail,
  prepareSignIn,
  takeDailyAllowance,
} from "@yap/db";
import { safeLocalPath } from "@/lib/safe-path";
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
  providers: [
    Google({ allowDangerousEmailAccountLinking: true }),
    // Sign in with a one-time code by email (F44). Only shown when email sending is set up.
    ...(emailConfigured()
      ? [
          Nodemailer({
            server: process.env.EMAIL_SERVER,
            from: process.env.EMAIL_FROM,
            maxAge: CODE_MINUTES * 60,
            generateVerificationToken: newCode,
            sendVerificationRequest: ({ identifier, token }) =>
              sendCodeEmail(identifier, token),
          }),
        ]
      : []),
  ],
  session: {
    strategy: "database",
    maxAge: 30 * 24 * 60 * 60,
    updateAge: 24 * 60 * 60,
  },
  pages: { signIn: "/signin", error: "/signin", verifyRequest: "/signin/code" },
  trustHost: true,
  callbacks: {
    // Invite-only: anyone else gets sent back to /signin with an explanation.
    async signIn({ user, account, profile, email: emailStep }) {
      const jar = await cookies();
      // A refused sign-in still remembers the page the person wanted.
      const wanted =
        jar.get("__Secure-authjs.callback-url")?.value ??
        jar.get("authjs.callback-url")?.value;
      let back = "";
      try {
        const u = wanted ? new URL(wanted, "http://local.invalid") : null;
        back = u ? safeLocalPath(u.pathname + u.search, "") : "";
      } catch {}
      const refuse = (why: string) =>
        `/signin?error=${why}${back && back !== "/" ? `&callbackUrl=${encodeURIComponent(back)}` : ""}`;
      const email = (profile?.email ?? user.email ?? "").toString();
      if (!email || !account) return refuse("notInvited");
      const byCode = account.provider === "nodemailer";
      // Google must say the email is verified; with a code, the code proves it.
      if (!byCode && profile?.email_verified !== true)
        return refuse("notInvited");
      const db = await getDb();
      const decision = await prepareSignIn(db, {
        email,
        provider: account.provider,
        providerAccountId: account.providerAccountId,
      });
      if (decision !== "allowed") return refuse(decision);
      if (byCode && emailStep?.verificationRequest) {
        // Asking for a code: at most 10 a day for one address, so nobody is flooded with emails.
        if (
          !(await takeDailyAllowance(
            db,
            "signInCodes",
            normalizeEmail(email),
            10,
          ))
        )
          return refuse("tooManyCodes");
        return true;
      }
      // Signed in as someone else in this browser: end that session, so this Google account is
      // never linked to the other person.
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
