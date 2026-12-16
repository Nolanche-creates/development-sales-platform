import "server-only";

export type Email = {
  to: string | string[];
  subject: string;
  text: string;
  replyTo?: string | null;
};

export type SendResult = { sent: true; id: string } | { sent: false; reason: string };

/**
 * Sends an email through Resend (https://resend.com). If email isn't set up
 * yet (no RESEND_API_KEY or EMAIL_FROM), nothing is sent and the reason is
 * returned, so the caller can note it on the buyer's timeline.
 */
export async function sendEmail(email: Email): Promise<SendResult> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!apiKey || !from) {
    console.info(`[email not sent: email isn't set up] to=${String(email.to)} subject="${email.subject}"`);
    return { sent: false, reason: "email isn't set up yet" };
  }
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from,
        to: Array.isArray(email.to) ? email.to : [email.to],
        subject: email.subject,
        text: email.text,
        ...(email.replyTo ? { reply_to: email.replyTo } : {}),
      }),
    });
    const body = (await response.json().catch(() => ({}))) as { id?: string; message?: string };
    if (!response.ok || !body.id) return { sent: false, reason: body.message ?? `HTTP ${response.status}` };
    return { sent: true, id: body.id };
  } catch (error) {
    return { sent: false, reason: error instanceof Error ? error.message : "unknown error" };
  }
}
