import { escapeHtml, sanitizeUrl } from "./escape";

export interface PasswordResetEmailData {
  name: string;
  resetUrl: string;
  expiresIn: string;
}

export function passwordResetEmail(data: PasswordResetEmailData): string {
  const name = escapeHtml(data.name);
  const resetUrlHref = sanitizeUrl(data.resetUrl);
  const expiresIn = escapeHtml(data.expiresIn);
  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <style>
    body { margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background: #09090b; color: #fafafa; }
    .container { max-width: 560px; margin: 0 auto; padding: 48px 24px; }
    .logo { font-size: 20px; font-weight: 700; letter-spacing: -0.02em; color: #a1a1aa; margin-bottom: 40px; }
    h1 { font-size: 28px; font-weight: 600; margin: 0 0 16px; color: #fafafa; }
    p { font-size: 15px; line-height: 1.6; color: #a1a1aa; margin: 0 0 16px; }
    .btn { display: inline-block; background: #fafafa; color: #09090b; padding: 12px 32px; border-radius: 8px; text-decoration: none; font-weight: 600; font-size: 14px; }
    .footer { margin-top: 48px; padding-top: 24px; border-top: 1px solid #27272a; font-size: 13px; color: #52525b; }
  </style>
</head>
<body>
  <div class="container">
    <div class="logo">SHIPYARD</div>
    <h1>Reset your password</h1>
    <p>Hey ${name}, we received a request to reset your password. Click below to choose a new one:</p>
    <a href="${resetUrlHref}" class="btn">Reset password</a>
    <p style="margin-top: 24px;">This link expires in ${expiresIn}. If you didn't request this, ignore this email.</p>
    <div class="footer">
      <p>This email was sent by Shipyard.</p>
    </div>
  </div>
</body>
</html>`;
}
