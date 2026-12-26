import { createHmac, timingSafeEqual } from "node:crypto";

/** The sample lets you pick a person instead of logging in. The cookie is signed, so nobody can edit it to become someone else. */
function key() {
  const k = process.env.SESSION_SECRET;
  if (!k && process.env.NODE_ENV === "production") throw new Error("Set SESSION_SECRET before running in production.");
  return k ?? "only for local development";
}
const mark = (v: string) => createHmac("sha256", key()).update(v).digest("base64url");

export const seal = (person: number) => `${person}.${mark(String(person))}`;

export function unseal(cookie: string | undefined) {
  const [person, sign] = (cookie ?? "").split(".");
  if (!person || !sign) return null;
  const a = Buffer.from(sign), b = Buffer.from(mark(person));
  return a.length === b.length && timingSafeEqual(a, b) ? Number(person) : null;
}
