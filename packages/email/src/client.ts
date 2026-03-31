import { Resend } from "resend";

let resendInstance: Resend | null = null;

function getResend(): Resend {
  if (!resendInstance) {
    const apiKey = process.env.RESEND_API_KEY;
    if (!apiKey) throw new Error("RESEND_API_KEY is required");
    resendInstance = new Resend(apiKey);
  }
  return resendInstance;
}

const FROM = process.env.RESEND_FROM_EMAIL || "Shipyard <noreply@shipyard.dev>";

export interface SendEmailOptions {
  to: string;
  subject: string;
  html: string;
  from?: string;
}

export async function sendEmail(options: SendEmailOptions) {
  const resend = getResend();
  const { data, error } = await resend.emails.send({
    from: options.from || FROM,
    to: options.to,
    subject: options.subject,
    html: options.html,
  });

  if (error) {
    console.error("[email] Failed to send:", error);
    throw new Error(`Failed to send email: ${error.message}`);
  }

  return data;
}
