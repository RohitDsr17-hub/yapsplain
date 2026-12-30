import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { CODE_MINUTES } from "@/lib/email-code";
import { CODE_BACK_COOKIE, CODE_EMAIL_COOKIE } from "./shared";
import { CodeInput } from "./code-input";

export const metadata: Metadata = { title: "Enter your code · Yapsplain.ai" };

/** After "Send me a code": type the 6-digit code from the email. */
export default async function CodePage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  if (await auth()) redirect("/");
  const jar = await cookies();
  const email = jar.get(CODE_EMAIL_COOKIE)?.value;
  const back = jar.get(CODE_BACK_COOKIE)?.value ?? "/";
  if (!email) redirect("/signin");

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-5 py-10">
      <p className="font-display text-2xl uppercase tracking-wide">
        Yapsplain<span className="text-primary">.ai</span>
      </p>
      <h1 className="mt-10 font-display text-[clamp(40px,7vw,56px)] uppercase leading-[0.95]">
        Check your email.
      </h1>
      <p className="mt-4 text-muted [overflow-wrap:anywhere]">
        If this email is invited, we&apos;ve sent a 6-digit code to{" "}
        <strong className="text-ink">{email}</strong>. It works for{" "}
        {CODE_MINUTES} minutes. Check spam if you can&apos;t see it.
      </p>
      {/* A plain form: the browser goes straight to Auth.js, which checks the code, signs the person in
          and returns to the page they wanted. */}
      {error === "wrong" && (
        <p
          role="alert"
          className="mt-6 rounded-md border border-danger bg-surface px-4 py-3 text-[15px] text-ink"
        >
          That code didn&apos;t work. Check it and try again, or ask for a new
          one.
        </p>
      )}
      <form
        method="get"
        action="/api/auth/callback/nodemailer"
        className="mt-8 flex flex-col gap-3"
      >
        <input type="hidden" name="email" value={email} />
        <label htmlFor="code" className="font-semibold">
          Your code
        </label>
        <CodeInput />
        <button
          type="submit"
          className="h-12 rounded-lg bg-primary text-[15px] font-bold uppercase tracking-[0.02em] text-on-primary hover:opacity-90"
        >
          Sign in
        </button>
      </form>
      <a
        href={
          back !== "/"
            ? `/signin?callbackUrl=${encodeURIComponent(back)}`
            : "/signin"
        }
        className="mt-6 inline-flex min-h-11 items-center self-start text-[15px] text-muted underline hover:text-ink"
      >
        Use a different email, or send a new code
      </a>
    </main>
  );
}
