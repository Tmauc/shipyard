import { cookies } from "next/headers";
import { verifyAccessToken, type TokenPayload } from "./jwt.js";

const ACCESS_COOKIE = "shipyard_access";
const REFRESH_COOKIE = "shipyard_refresh";

export interface SessionOptions {
  cookieName?: string;
  secure?: boolean;
  sameSite?: "strict" | "lax" | "none";
  maxAge?: number;
  path?: string;
}

const defaultOptions: SessionOptions = {
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
  path: "/",
};

export async function getSession(
  secret: string
): Promise<TokenPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(ACCESS_COOKIE)?.value;
  if (!token) return null;
  return verifyAccessToken(token, secret);
}

export async function setAccessCookie(
  token: string,
  opts?: SessionOptions
): Promise<void> {
  const o = { ...defaultOptions, ...opts };
  const cookieStore = await cookies();
  cookieStore.set(ACCESS_COOKIE, token, {
    httpOnly: true,
    secure: o.secure,
    sameSite: o.sameSite,
    maxAge: o.maxAge ?? 15 * 60, // 15 min
    path: o.path,
  });
}

export async function setRefreshCookie(
  token: string,
  opts?: SessionOptions
): Promise<void> {
  const o = { ...defaultOptions, ...opts };
  const cookieStore = await cookies();
  cookieStore.set(REFRESH_COOKIE, token, {
    httpOnly: true,
    secure: o.secure,
    sameSite: o.sameSite,
    maxAge: o.maxAge ?? 30 * 24 * 60 * 60, // 30 days
    path: o.path,
  });
}

export async function getRefreshToken(): Promise<string | null> {
  const cookieStore = await cookies();
  return cookieStore.get(REFRESH_COOKIE)?.value ?? null;
}

export async function clearAuthCookies(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(ACCESS_COOKIE);
  cookieStore.delete(REFRESH_COOKIE);
}
