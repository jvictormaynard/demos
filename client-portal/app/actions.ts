"use server";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { database } from "../lib/db.ts";
import { answer, sendDraft, type Result } from "../lib/portal.ts";
import { seal, unseal } from "../lib/session.ts";

export async function enter(form: FormData) {
  const person = Number(form.get("person"));
  if (![1, 2, 3, 4].includes(person)) return;
  (await cookies()).set("who", seal(person), { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/" });
  revalidatePath("/");
}

const who = async () => unseal((await cookies()).get("who")?.value);
const gone: Result = { error: "Pick a person first." };

export async function reply(_: Result, form: FormData): Promise<Result> {
  const person = await who();
  if (!person) return gone;
  const done = await answer(await database(), person, Number(form.get("draft")), form.get("approved") === "yes", String(form.get("note") ?? ""));
  if (!done.error) revalidatePath("/");
  return done;
}

export async function send(_: Result, form: FormData): Promise<Result> {
  const person = await who();
  if (!person) return gone;
  const done = await sendDraft(await database(), person, Number(form.get("job")), Number(form.get("seen")), String(form.get("body") ?? ""));
  if (!done.error) revalidatePath("/");
  return done;
}
