// The rules, with no page and no storage, so they can be tested on their own.

const DAY = 86400000;

/** One line in the log. Each line carries the hash of the one before it. */
const FIELDS = ["seq", "id", "at", "kind", "badge", "course", "right", "of", "language", "by", "note", "prev"];

async function hash(entry) {
  const bytes = new TextEncoder().encode(JSON.stringify(FIELDS.map((f) => entry[f] ?? null)));
  const out = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(out)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Adds an event. The same id sent twice is kept once, so a phone can safely retry. */
export async function append(log, event) {
  if (!event.id) throw new Error("An event needs an id.");
  if (log.some((e) => e.id === event.id)) return { log, added: false };
  const entry = { ...event, seq: log.length + 1, prev: log.at(-1)?.hash ?? "" };
  entry.hash = await hash(entry);
  return { log: [...log, entry], added: true };
}

/** Returns 0 if every line is as it was written, or the number of the first line that isn't. */
export async function firstChanged(log) {
  let prev = "";
  for (const [i, entry] of log.entries()) {
    if (entry.seq !== i + 1 || entry.prev !== prev || entry.hash !== (await hash(entry))) return i + 1;
    prev = entry.hash;
  }
  return 0;
}

/** Every critical question right, and at least 75% overall. */
export function mark(questions, answers) {
  const right = questions.filter((q, i) => answers[i] === q.answer).length;
  const missedCritical = questions.some((q, i) => q.critical && answers[i] !== q.answer);
  return { right, of: questions.length, passed: !missedCritical && right / questions.length >= 0.75 };
}

function addMonths(ms, months) {
  const d = new Date(ms);
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + months);
  d.setUTCDate(Math.min(day, new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate()));
  return d.getTime();
}

/** Where one person stands on one course. The latest pass or withdrawal decides; a failed retake doesn't cancel a valid pass. */
export function standing(log, badge, course, now) {
  const mine = log.filter((e) => e.badge === badge && e.course === course.id).sort((a, b) => a.at - b.at || a.seq - b.seq);
  const last = mine.findLast((e) => e.kind === "passed" || e.kind === "withdrawn");
  if (!last) return { state: mine.length ? "failed" : "missing" };
  if (last.kind === "withdrawn") return { state: "withdrawn", note: last.note };
  const until = addMonths(last.at, course.months);
  if (now >= until) return { state: "expired", until };
  return { state: until - now <= 30 * DAY ? "ending" : "valid", until };
}

/** Can this person start today's work? Lists what is in the way. */
export function gate(log, person, courses, now) {
  const checks = person.needs.map((id) => {
    const course = courses.find((c) => c.id === id);
    return { course, ...standing(log, person.badge, course, now) };
  });
  return { open: checks.every((c) => c.state === "valid" || c.state === "ending"), checks };
}

/** CSV for the client. Cells that a spreadsheet would run as a formula are turned back into text. */
export function csv(log) {
  const cols = ["seq", "at", "kind", "badge", "course", "right", "of", "language", "by", "note", "hash"];
  const cell = (v) => {
    let s = v === undefined || v === null ? "" : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return /[",\n\r]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
  };
  return [cols.join(","), ...log.map((e) => cols.map((c) => cell(c === "at" ? new Date(e.at).toISOString() : e[c])).join(","))].join("\r\n");
}
