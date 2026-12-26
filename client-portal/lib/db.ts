import { PGlite, type Transaction } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import path from "node:path";

const sql = (name: string) => readFileSync(path.join(process.cwd(), "db", name), "utf8");

/** Real Postgres, compiled to WebAssembly, so the sample runs without installing a database. */
export async function open(folder?: string) {
  const db = new PGlite(folder);
  const { rows } = await db.query("select to_regclass('public.jobs') as t");
  if (!(rows[0] as { t: string | null }).t) await db.transaction(async (tx) => { await tx.exec(sql("schema.sql")); await tx.exec(sql("seed.sql")); });
  return db;
}

const kept = globalThis as unknown as { portalDb?: Promise<PGlite> };
export const database = () => (kept.portalDb ??= open(process.env.DATA_DIR ?? ".data"));

/** Runs the work as one person. The role has no way around the row rules, and both settings end with the transaction. */
export function as<T>(db: PGlite, person: number, work: (tx: Transaction) => Promise<T>) {
  return db.transaction(async (tx) => {
    await tx.query("select set_config('app.person', $1, true)", [String(person)]);
    await tx.exec("set local role portal");
    return work(tx);
  });
}
