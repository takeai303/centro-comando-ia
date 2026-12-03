// Compatível com Edge (middleware) e Node
import { SignJWT, jwtVerify } from "jose";

export const SESSION_COOKIE = "cc_session";

function secret() {
  const s = process.env.AUTH_SECRET;
  if (!s) throw new Error("AUTH_SECRET não definido.");
  return new TextEncoder().encode(s);
}

// sub = usuário logado. Quando o Super Admin "acessa como cliente", imp=true e org = organização do cliente.
export type SessionPayload = { sub: string; email: string; name: string; org?: string; imp?: boolean };

export async function signSession(p: SessionPayload) {
  return new SignJWT({ email: p.email, name: p.name, ...(p.org ? { org: p.org } : {}), ...(p.imp ? { imp: true } : {}) })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(p.sub)
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(secret());
}

export async function verifySession(token?: string): Promise<SessionPayload | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    return {
      sub: String(payload.sub),
      email: String(payload.email),
      name: String(payload.name),
      org: payload.org ? String(payload.org) : undefined,
      imp: payload.imp === true,
    };
  } catch {
    return null;
  }
}

export const cookieOptions = (maxAge = 60 * 60 * 24 * 7) => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge,
});
