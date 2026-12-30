import { randomInt } from "node:crypto";
import nodemailer from "nodemailer";

/** Is sending sign-in codes by email configured on this server? */
export const emailConfigured = () =>
  Boolean(process.env.EMAIL_SERVER && process.env.EMAIL_FROM);

/** How long a code works. */
export const CODE_MINUTES = 10;

/** A 6-digit code. */
export const newCode = () => String(randomInt(0, 1_000_000)).padStart(6, "0");

/** Sends the code (Gmail with an app password, Brevo, or any SMTP server in EMAIL_SERVER). */
export async function sendCodeEmail(to: string, code: string) {
  const transport = nodemailer.createTransport(process.env.EMAIL_SERVER);
  const result = await transport.sendMail({
    to,
    from: process.env.EMAIL_FROM,
    subject: `${code} is your Yapsplain sign-in code`,
    text: `Your Yapsplain sign-in code is ${code}\n\nIt works for ${CODE_MINUTES} minutes. If you didn't ask for it, you can ignore this email.`,
    html: `<div style="font-family:Arial,sans-serif;font-size:16px;color:#111"><p>Your Yapsplain sign-in code is</p><p style="font-size:32px;font-weight:bold;letter-spacing:6px">${code}</p><p>It works for ${CODE_MINUTES} minutes. If you didn't ask for it, you can ignore this email.</p></div>`,
  });
  if (result.rejected?.length) throw new Error("The email couldn't be sent.");
}
