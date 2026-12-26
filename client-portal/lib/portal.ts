import type { PGlite } from "@electric-sql/pglite";
import { as } from "./db.ts";

export type Draft = {
  id: number; job_id: number; title: string; company: string; version: number; body: string; sent_at: Date;
  approved: boolean | null; note: string | null; answered_by: string | null; newest: boolean;
};
export type Result = { error?: string };

/** No "where company = ..." here on purpose. The database decides which rows this person gets. */
export const listDrafts = (db: PGlite, person: number) =>
  as(db, person, async (tx) => (await tx.query<Draft>(`
    select d.id, d.job_id, j.title, c.name as company, d.version, d.body, d.sent_at, a.approved, a.note, p.name as answered_by,
           d.version = max(d.version) over (partition by d.job_id) as newest
    from drafts d join jobs j on j.id = d.job_id join companies c on c.id = j.company_id
    left join answers a on a.draft_id = d.id left join people p on p.id = a.person_id
    order by j.id, d.version desc`)).rows);

const code = (e: unknown) => (e as { code?: string }).code;

export async function answer(db: PGlite, person: number, draft: number, approved: boolean, note: string): Promise<Result> {
  if (!approved && !note.trim()) return { error: "Say what should change, so the studio knows what to do." };
  try {
    await as(db, person, (tx) => tx.query("insert into answers (draft_id, person_id, approved, note) values ($1, $2, $3, $4)", [draft, person, approved, note.trim()]));
    return {};
  } catch (e) {
    if (code(e) === "23505") return { error: "Someone on your team has already answered this one." };
    if (code(e) === "42501") return { error: "There is a newer version of this draft. Reload the page to see it." };
    if (code(e) === "23514") return { error: "That note is too long. Keep it under 1,000 characters." };
    throw e;
  }
}

export async function sendDraft(db: PGlite, person: number, job: number, seen: number, body: string): Promise<Result> {
  if (!body.trim()) return { error: "Write the new version first." };
  try {
    await as(db, person, (tx) => tx.query("insert into drafts (job_id, version, body) values ($1, $2, $3)", [job, seen + 1, body.trim()]));
    return {};
  } catch (e) {
    if (code(e) === "23505") return { error: "Someone else has just sent a version. Reload the page before sending yours." };
    if (code(e) === "42501") return { error: "Only the studio can send a version." };
    if (code(e) === "23514") return { error: "That version is too long. Keep it under 4,000 characters." };
    throw e;
  }
}
