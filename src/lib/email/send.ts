import "server-only";
import nodemailer from "nodemailer";

export type Email = {
  to: string | string[];
  subject: string;
  text: string;
  replyTo?: string | null;
};

export type SendResult = { sent: true; id: string } | { sent: false; reason: string };

/**
 * Sends an email. Two ways are supported, chosen by the settings that are filled in:
 *
 *  * SMTP (e.g. a Gmail account whose "Send mail as" address is Johan's):
 *    SMTP_HOST, SMTP_USER, SMTP_PASSWORD (+ optional SMTP_PORT, default 465)
 *  * Resend (resend.com): RESEND_API_KEY
 *
 * EMAIL_FROM is the sender in both cases. If email isn't set up, nothing is
 * sent and the reason is returned, so the caller can note it on the buyer's
 * timeline.
 */
export async function sendEmail(email: Email): Promise<SendResult> {
  const from = process.env.EMAIL_FROM;
  const to = Array.isArray(email.to) ? email.to : [email.to];
  try {
    if (from && process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASSWORD) {
      return await sendWithSmtp(from, to, email);
    }
    if (from && process.env.RESEND_API_KEY) {
      return await sendWithResend(process.env.RESEND_API_KEY, from, to, email);
    }
  } catch (error) {
    return { sent: false, reason: error instanceof Error ? error.message : "unknown error" };
  }
  console.info(`[email not sent: email isn't set up] to=${to.join(",")} subject="${email.subject}"`);
  return { sent: false, reason: "email isn't set up yet" };
}

async function sendWithSmtp(from: string, to: string[], email: Email): Promise<SendResult> {
  const port = Number(process.env.SMTP_PORT ?? 465);
  const transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: port === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD },
  });
  const info = await transport.sendMail({
    from,
    to,
    subject: email.subject,
    text: email.text,
    ...(email.replyTo ? { replyTo: email.replyTo } : {}),
  });
  if (info.rejected.length > 0) return { sent: false, reason: `rejected: ${info.rejected.map(String).join(", ")}` };
  return { sent: true, id: info.messageId };
}

async function sendWithResend(apiKey: string, from: string, to: string[], email: Email): Promise<SendResult> {
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from,
      to,
      subject: email.subject,
      text: email.text,
      ...(email.replyTo ? { reply_to: email.replyTo } : {}),
    }),
  });
  const body = (await response.json().catch(() => ({}))) as { id?: string; message?: string };
  if (!response.ok || !body.id) return { sent: false, reason: body.message ?? `HTTP ${response.status}` };
  return { sent: true, id: body.id };
}
