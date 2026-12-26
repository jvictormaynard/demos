import { cookies } from "next/headers";
import { database } from "../lib/db.ts";
import { listDrafts, type Draft } from "../lib/portal.ts";
import { unseal } from "../lib/session.ts";
import { enter } from "./actions";
import { Answer, NewVersion } from "./forms";

const PEOPLE = [[2, "Marta", "Harbour Lane Bakery"], [3, "Colm", "Harbour Lane Bakery"], [4, "Dr. Osei", "Kite & Oak Vets"], [1, "Ines", "The studio"]] as const;

function status(d: Draft) {
  if (d.approved === null) return <span className="st wait">Waiting for an answer</span>;
  return d.approved ? <span className="st ok">Approved by {d.answered_by}</span> : <span className="st change">{d.answered_by} asked for a change</span>;
}

export default async function Page() {
  const person = unseal((await cookies()).get("who")?.value);
  const me = PEOPLE.find(([id]) => id === person);
  const drafts = me ? await listDrafts(await database(), me[0]) : [];
  const jobs = [...new Set(drafts.map((d) => d.job_id))].map((id) => drafts.filter((d) => d.job_id === id));
  const staff = me?.[0] === 1;

  return (
    <main>
      <header>
        <h1>{me ? (staff ? "Every client's drafts" : `Drafts for ${me[2]}`) : "Whose drafts do you want to see?"}</h1>
        <form action={enter} className="who">
          {PEOPLE.map(([id, name, company]) => (
            <button key={id} name="person" value={id} aria-pressed={id === person}>{name}<small>{company}</small></button>
          ))}
        </form>
      </header>
      {jobs.map(([d, ...old]) => (
        <section key={d.job_id} aria-labelledby={`t${d.job_id}`}>
          <div className="sheet"><p>{d.body}</p></div>
          <div>
            <h2 id={`t${d.job_id}`}>{d.title}</h2>
            <p className="meta">{staff ? `${d.company}, version` : "Version"} {d.version}</p>
            <p>{status(d)}</p>
            {d.note && <blockquote>{d.note}</blockquote>}
            {!staff && d.approved === null && <Answer key={d.id} draft={d.id} />}
            {staff && d.approved === false && <NewVersion key={d.id} job={d.job_id} seen={d.version} body={d.body} />}
            {old.length > 0 && (
              <details>
                <summary>{old.length === 1 ? "One earlier version" : `${old.length} earlier versions`}</summary>
                {old.map((o) => <div key={o.id} className="old"><p className="meta">Version {o.version}. {status(o)}</p><p className="was">{o.body}</p>{o.note && <blockquote>{o.note}</blockquote>}</div>)}
              </details>
            )}
          </div>
        </section>
      ))}
      <footer>The companies and people are invented. This is a sample, so you pick a person instead of logging in.</footer>
    </main>
  );
}
