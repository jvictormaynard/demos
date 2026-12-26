"use client";
import { useActionState } from "react";
import { reply, send } from "./actions";

export function Answer({ draft }: { draft: number }) {
  const [state, act, busy] = useActionState(reply, {});
  return (
    <form action={act} className="answer">
      <input type="hidden" name="draft" value={draft} />
      <label htmlFor={`n${draft}`}>Anything to change?</label>
      <textarea id={`n${draft}`} name="note" rows={2} maxLength={1000} />
      <div className="row">
        <button name="approved" value="yes" disabled={busy}>Approve it</button>
        <button name="approved" value="no" className="quiet" disabled={busy}>Ask for the change</button>
      </div>
      <p role="alert">{state.error}</p>
    </form>
  );
}

export function NewVersion({ job, seen, body }: { job: number; seen: number; body: string }) {
  const [state, act, busy] = useActionState(send, {});
  return (
    <form action={act} className="answer">
      <input type="hidden" name="job" value={job} />
      <input type="hidden" name="seen" value={seen} />
      <label htmlFor={`j${job}`}>Version {seen + 1}</label>
      <textarea id={`j${job}`} name="body" rows={4} maxLength={4000} defaultValue={body} />
      <div className="row"><button disabled={busy}>Send version {seen + 1}</button></div>
      <p role="alert">{state.error}</p>
    </form>
  );
}
