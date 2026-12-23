import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { existsSync } from "node:fs";
import { registerHooks } from "node:module";
import { describe, test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";

// Resolve extensionless relative imports inside workspace TypeScript packages under Node 26.
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (
      (specifier.startsWith("./") || specifier.startsWith("../")) &&
      !/\.[a-z]+$/i.test(specifier) &&
      context.parentURL?.startsWith("file:")
    ) {
      const candidate = new URL(`${specifier}.ts`, context.parentURL);
      if (existsSync(fileURLToPath(candidate))) {
        return { url: pathToFileURL(fileURLToPath(candidate)).href, shortCircuit: true };
      }
    }
    return nextResolve(specifier, context);
  },
});

const { signAccessToken, verifyAccessToken } = await import("../packages/auth/src/jwt.ts");
const { welcomeEmail } = await import("../packages/email/src/templates/welcome.ts");
const { passwordResetEmail } = await import("../packages/email/src/templates/password-reset.ts");

function signCustomAlg(payload, secret, alg) {
  const now = Math.floor(Date.now() / 1000);
  const header = Buffer.from(JSON.stringify({ alg, typ: "JWT" }), "utf8").toString("base64url");
  const body = Buffer.from(
    JSON.stringify({
      ...payload,
      iss: "shipyard",
      aud: "shipyard-app",
      iat: now,
      exp: now + 900,
    }),
    "utf8"
  ).toString("base64url");
  if (alg === "none") return `${header}.${body}.`;
  const digest = alg === "HS384" ? "sha384" : "sha512";
  const sig = createHmac(digest, secret).update(`${header}.${body}`).digest("base64url");
  return `${header}.${body}.${sig}`;
}

describe("auth jwt algorithm check", () => {
  const secret = "jwt-unit-test-secret-0123456789abcdef";

  test("verifyAccessToken accepts HS256 and rejects HS384, HS512, none, and wrong secret", async () => {
    const valid = await signAccessToken({ sub: "u1", role: "admin" }, secret);
    const verified = await verifyAccessToken(valid, secret);
    assert.ok(verified);
    assert.equal(verified.sub, "u1");
    assert.equal(verified.role, "admin");

    const hs384 = signCustomAlg({ sub: "u1", role: "admin" }, secret, "HS384");
    assert.equal(await verifyAccessToken(hs384, secret), null, "HS384 must be rejected");

    const hs512 = signCustomAlg({ sub: "u1", role: "admin" }, secret, "HS512");
    assert.equal(await verifyAccessToken(hs512, secret), null, "HS512 must be rejected");

    const none = signCustomAlg({ sub: "u1", role: "admin" }, secret, "none");
    assert.equal(await verifyAccessToken(none, secret), null, "alg=none must be rejected");

    assert.equal(await verifyAccessToken(valid, "different-secret-0123456789abcdef"), null);
  });
});

describe("email template escaping", () => {
  test("welcomeEmail escapes interpolated values and rejects non-http(s) URLs", () => {
    const html = welcomeEmail({
      name: `<script>alert("x")</script> & 'Bob'`,
      plan: `pro<b>plan</b>`,
      loginUrl: `javascript:alert(1)" onclick="evil()`,
      tempPassword: `<img src=x onerror=alert(1)>`,
    });

    assert.ok(!html.includes("<script>"), "raw <script> must not appear");
    assert.ok(!html.includes("<b>plan</b>"), "raw HTML in plan must not appear");
    assert.ok(!html.includes("<img src=x"), "raw HTML in tempPassword must not appear");
    assert.ok(!html.includes(`" onclick="evil()`), "attribute breakout must not appear");
    assert.ok(!html.includes("javascript:"), "javascript: URL must not appear");
    assert.ok(html.includes("&lt;script&gt;"));
    assert.ok(html.includes("&amp; &#39;Bob&#39;"));
    assert.ok(html.includes(`href="#"`));

    const safeHtml = welcomeEmail({
      name: "Alice",
      plan: "starter",
      loginUrl: "https://app.example.test/login?a=1&b=2",
      tempPassword: "pw&<1>",
    });
    assert.ok(safeHtml.includes(`href="https://app.example.test/login?a=1&amp;b=2"`));
    assert.ok(safeHtml.includes("pw&amp;&lt;1&gt;"));
  });

  test("passwordResetEmail escapes interpolated values and rejects non-http(s) URLs", () => {
    const html = passwordResetEmail({
      name: `<svg onload=alert(1)> & "Alice"`,
      resetUrl: `javascript:alert('x')`,
      expiresIn: `1 hour <script>x</script>`,
    });

    assert.ok(!html.includes("<svg"), "raw <svg> must not appear");
    assert.ok(!html.includes("<script>"), "raw <script> must not appear");
    assert.ok(!html.includes("javascript:"), "javascript: URL must not appear");
    assert.ok(html.includes("&lt;svg onload=alert(1)&gt; &amp; &quot;Alice&quot;"));
    assert.ok(html.includes(`href="#"`));

    const safeHtml = passwordResetEmail({
      name: "Alice",
      resetUrl: "https://app.example.test/reset?t=abc&lang=en",
      expiresIn: "30 minutes",
    });
    assert.ok(safeHtml.includes(`href="https://app.example.test/reset?t=abc&amp;lang=en"`));
  });
});
