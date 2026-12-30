import type { Metadata } from "next";
import { safeLocalPath } from "@/lib/safe-path";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { normalizeEmail } from "@yap/db";
import { emailConfigured } from "@/lib/email-code";
import { CODE_BACK_COOKIE, CODE_EMAIL_COOKIE } from "./code/shared";
import { auth, googleConfigured, signIn } from "@/auth";

export const metadata: Metadata = { title: "Sign in · Yapsplain.ai" };

const ERRORS: Record<string, string> = {
  notInvited: "This account isn't invited yet. Ask your admin for an invite.",
  removed:
    "This account no longer has access. Ask your admin if that's a mistake.",
  AccessDenied: "This account isn't invited yet. Ask your admin for an invite.",
  Verification:
    "That code has expired or had too many wrong tries. Ask for a new one.",
  tooManyCodes:
    "Too many codes for this email today. Try again tomorrow, or use Google.",
  badEmail: "Please type a full email address.",
  otherBrowser:
    "Codes only work in the browser that asked for them. Ask for a new code here.",
  Configuration:
    "Sign-in isn't working on the server right now. Try again in a minute.",
};

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; callbackUrl?: string }>;
}) {
  const { error, callbackUrl } = await searchParams;
  if (await auth()) redirect(safeLocalPath(callbackUrl));
  // A wrong code: back to the code page while the code still has tries left.
  let shown = error;
  if (error === "Verification") {
    const asked = (await cookies()).get(CODE_EMAIL_COOKIE)?.value;
    if (!asked) shown = "otherBrowser";
    // Same page for everyone, invited or not, so it doesn't reveal who is invited.
    else redirect("/signin/code?error=wrong");
  }

  const message = shown
    ? (ERRORS[shown] ?? "Sign-in didn't work. Please try again.")
    : null;
  const ready = googleConfigured();
  const byEmail = emailConfigured();

  async function sendCode(form: FormData) {
    "use server";
    const email = normalizeEmail(String(form.get("email") ?? ""));
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200)
      redirect("/signin?error=badEmail");
    const jar = await cookies();
    const opts = {
      httpOnly: true,
      sameSite: "lax" as const,
      secure: process.env.NODE_ENV === "production",
      maxAge: 15 * 60,
      // "/" so the sign-in step under /api/auth can check it is the same browser.
      path: "/",
    };
    jar.set(CODE_EMAIL_COOKIE, email, opts);
    jar.set(CODE_BACK_COOKIE, safeLocalPath(callbackUrl), opts);
    const url = String(
      await signIn("nodemailer", {
        email,
        redirectTo: safeLocalPath(callbackUrl),
        redirect: false,
      }),
    );
    // A refusal comes back as a link to /signin with the reason; otherwise the code was sent.
    const refused = new URL(url, "http://local.invalid");
    if (refused.pathname === "/signin")
      redirect(refused.pathname + refused.search);
    redirect("/signin/code");
  }

  async function continueWithGoogle() {
    "use server";
    await signIn("google", { redirectTo: safeLocalPath(callbackUrl) });
  }

  return (
    <main className="grid min-h-dvh lg:grid-cols-2">
      {/* Poster panel: always dark, like a cinema screen. Short banner on phone. */}
      <section
        aria-hidden
        className="relative flex h-56 items-end overflow-hidden bg-poster px-6 pb-6 text-poster-ink sm:h-72 lg:h-auto lg:px-12 lg:pb-12 lg:[clip-path:polygon(0_0,100%_0,92%_100%,0_100%)]"
      >
        <svg
          viewBox="0 0 400 400"
          className="absolute -right-10 top-1/2 w-[340px] -translate-y-1/2 opacity-90 lg:right-10 lg:w-[460px]"
        >
          <circle
            cx="200"
            cy="200"
            r="150"
            fill="none"
            stroke="#2A2A2E"
            strokeWidth="2"
            strokeDasharray="4 10"
          />
          <circle
            cx="200"
            cy="200"
            r="90"
            fill="none"
            stroke="#2A2A2E"
            strokeWidth="2"
          />
          <circle cx="200" cy="200" r="42" fill="#FF5B1F" />
          <circle cx="350" cy="200" r="16" fill="#22D3EE" />
          <circle cx="137" cy="137" r="10" fill="#F5F3EF" />
        </svg>
        <div className="relative">
          <p className="font-mono text-[11px] font-medium uppercase tracking-[0.1em] text-[#22D3EE]">
            Now playing · Ep. 214
          </p>
          <p className="mt-2 font-display text-4xl uppercase leading-none lg:text-6xl">
            Why planets orbit
          </p>
        </div>
      </section>

      <section className="flex flex-col justify-between px-5 pt-8 pb-[max(env(safe-area-inset-bottom),24px)] sm:px-8 lg:justify-center lg:px-16">
        <div className="mx-auto w-full max-w-md">
          <p className="font-display text-2xl uppercase tracking-wide">
            Yapsplain<span className="text-primary">.ai</span>
          </p>
          <h1 className="mt-10 font-display text-[clamp(44px,7vw,64px)] uppercase leading-[0.95]">
            Welcome back.
          </h1>
          <p className="mt-4 text-muted">Yapsplain is invite-only for now.</p>

          {message && (
            <p
              role="alert"
              className="mt-6 rounded-md border border-danger bg-surface px-4 py-3 text-[15px] text-ink"
            >
              {message}
            </p>
          )}
          {!ready && (
            <p className="mt-6 rounded-md border border-warning bg-surface px-4 py-3 text-[15px] text-ink">
              Google sign-in isn&apos;t set up on this server yet.
            </p>
          )}
        </div>

        <form
          action={continueWithGoogle}
          className="mx-auto mt-10 w-full max-w-md"
        >
          <button
            type="submit"
            disabled={!ready}
            className="flex h-13 w-full items-center justify-center gap-3 rounded-lg bg-primary text-[15px] font-bold uppercase tracking-[0.02em] text-on-primary transition-opacity duration-[120ms] ease-premiere hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40 lg:h-12"
          >
            <svg aria-hidden width="20" height="20" viewBox="0 0 48 48">
              <path
                fill="currentColor"
                d="M44.5 20H24v8.5h11.8C34.7 33.9 30.1 37 24 37c-7.2 0-13-5.8-13-13s5.8-13 13-13c3.1 0 5.9 1.1 8.1 2.9l6.4-6.4C34.6 4.1 29.6 2 24 2 11.8 2 2 11.8 2 24s9.8 22 22 22c11 0 21-8 21-22 0-1.3-.2-2.7-.5-4z"
              />
            </svg>
            Continue with Google
          </button>
          <p className="mt-4 text-center font-mono text-[11px] uppercase tracking-[0.1em] text-muted">
            We only use your name, email and photo to sign you in.
          </p>
        </form>
        {byEmail && (
          <form action={sendCode} className="mx-auto mt-8 w-full max-w-md">
            <p className="mb-3 flex items-center gap-3 font-mono text-[11px] uppercase tracking-[0.1em] text-muted">
              <span className="h-px flex-1 bg-line" /> or get a code by email{" "}
              <span className="h-px flex-1 bg-line" />
            </p>
            <label htmlFor="email" className="sr-only">
              Your email
            </label>
            <div className="flex flex-col gap-3 sm:flex-row">
              <input
                id="email"
                name="email"
                type="email"
                required
                autoComplete="email"
                inputMode="email"
                placeholder="you@example.com"
                className="h-12 min-w-0 rounded-lg sm:flex-1 border border-line bg-surface px-4 text-[16px] text-ink placeholder:text-muted focus:border-primary focus:outline-none"
              />
              <button
                type="submit"
                className="h-12 rounded-lg border border-line px-5 text-[15px] font-semibold hover:border-primary"
              >
                Send me a code
              </button>
            </div>
          </form>
        )}
      </section>
    </main>
  );
}
