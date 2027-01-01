export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

export interface EmailDeliveryResult {
  delivered: boolean;
  skippedReason?: "NOT_CONFIGURED" | "DELIVERY_FAILED";
}

/**
 * Env-gated Resend adapter. When unconfigured it safely skips and never logs
 * recipient addresses, tokens, or message bodies.
 */
export async function sendTransactionalEmail(message: EmailMessage): Promise<EmailDeliveryResult> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.EMAIL_FROM?.trim();
  if (!apiKey || !from) return { delivered: false, skippedReason: "NOT_CONFIGURED" };
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [message.to],
        subject: message.subject,
        text: message.text,
        ...(message.html ? { html: message.html } : {}),
      }),
      signal: AbortSignal.timeout(5000),
    });
    return response.ok
      ? { delivered: true }
      : { delivered: false, skippedReason: "DELIVERY_FAILED" };
  } catch {
    return { delivered: false, skippedReason: "DELIVERY_FAILED" };
  }
}

export async function sendMagicLinkEmail(input: {
  to: string;
  supervisorName: string;
  link: string;
  purposeLabel: string;
}): Promise<EmailDeliveryResult> {
  const text = [
    `Hello ${input.supervisorName},`,
    "",
    `Use this secure Smart OJET link to ${input.purposeLabel}. It expires in 7 days and does not require a password account.`,
    input.link,
    "",
    "If you were not expecting this message, you can ignore it.",
  ].join("\n");
  return sendTransactionalEmail({
    to: input.to,
    subject: `Smart OJET: ${input.purposeLabel}`,
    text,
  });
}
