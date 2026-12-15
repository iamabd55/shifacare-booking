import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";
import { db } from "./db";
import { HttpError } from "./http";
import type { Role, SessionUser } from "./types";

const COOKIE = "shifacare_session";
const ONE_DAY = 60 * 60 * 24;

function secret(): Uint8Array {
  if (!process.env.SESSION_SECRET) throw new Error("SESSION_SECRET is not set");
  return new TextEncoder().encode(process.env.SESSION_SECRET);
}

export async function login(email: string, password: string): Promise<SessionUser> {
  const { rows } = await db().query(
    "SELECT id, name, email, role, password_hash FROM users WHERE email = $1",
    [email.trim().toLowerCase()],
  );
  const row = rows[0];
  if (!row || !(await bcrypt.compare(password, row.password_hash))) {
    throw new HttpError(401, "Email or password is incorrect.");
  }
  if (row.role === "doctor") {
    throw new HttpError(403, "The doctor screen is not available in this version. Please use a patient or reception account.");
  }

  const user: SessionUser = { id: row.id, name: row.name, email: row.email, role: row.role };
  const token = await new SignJWT({ ...user })
    .setProtectedHeader({ alg: "HS256" })
    .setExpirationTime("1d")
    .sign(secret());
  (await cookies()).set(COOKIE, token, {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: ONE_DAY,
  });
  return user;
}

export async function logout(): Promise<void> {
  (await cookies()).delete(COOKIE);
}

/** The logged-in user, taken from the signed cookie and never from the request body. */
export async function requireUser(role?: Role): Promise<SessionUser> {
  const token = (await cookies()).get(COOKIE)?.value;
  const verified = token ? await jwtVerify<SessionUser>(token, secret()).catch(() => null) : null;
  if (!verified) throw new HttpError(401, "Please log in.");
  const { id, name, email, role: userRole } = verified.payload;
  if (role && role !== userRole) throw new HttpError(403, "You do not have access to this page.");
  return { id, name, email, role: userRole };
}
