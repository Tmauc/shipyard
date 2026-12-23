import { escapeHtml, sanitizeUrl } from "./escape";

export interface WelcomeEmailData {
  name: string;
  loginUrl: string;
  tempPassword: string;
  plan: string;
}

export function welcomeEmail(data: WelcomeEmailData): string {
  const name = escapeHtml(data.name);
  const plan = escapeHtml(data.plan);
  const loginUrl = sanitizeUrl(data.loginUrl);
  const tempPassword = escapeHtml(data.tempPassword);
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
    .card { background: #18181b; border: 1px solid #27272a; border-radius: 12px; padding: 24px; margin: 24px 0; }
    .card label { font-size: 12px; text-transform: uppercase; letter-spacing: 0.05em; color: #71717a; display: block; margin-bottom: 4px; }
    .card .value { font-size: 15px; color: #fafafa; font-family: monospace; margin-bottom: 16px; }
    .card .value:last-child { margin-bottom: 0; }
    .btn { display: inline-block; background: #fafafa; color: #09090b; padding: 12px 32px; border-radius: 8px; text-decoration: none; font-weight: 600; font-size: 14px; margin-top: 8px; }
    .footer { margin-top: 48px; padding-top: 24px; border-top: 1px solid #27272a; font-size: 13px; color: #52525b; }
  </style>
</head>
<body>
  <div class="container">
    <div class="logo">SHIPYARD</div>
    <h1>Welcome aboard, ${name}</h1>
    <p>Your ${plan} workspace is live and ready. Here are your credentials to get started:</p>
    <div class="card">
      <label>Login URL</label>
      <div class="value">${loginUrl}</div>
      <label>Temporary Password</label>
      <div class="value">${tempPassword}</div>
    </div>
    <p>Please change your password after your first login.</p>
    <a href="${loginUrl}" class="btn">Open your workspace</a>
    <div class="footer">
      <p>This email was sent by Shipyard. If you didn't create this account, you can ignore this email.</p>
    </div>
  </div>
</body>
</html>`;
}
