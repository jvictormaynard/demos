/* The starting point: ordinary Bootstrap 5 markup, no custom CSS. */
import { useState } from "react";
import { clock } from "../checks.ts";
import { download } from "../download.ts";
import { FILM } from "../film.ts";
import { Scene } from "../Scene.tsx";
import type { Editor } from "../useEditor.ts";

export function Toolbar({ editor }: { editor: Editor }) {
  const [report, setReport] = useState(false);
  const wrong = editor.rows.filter((row) => row.problems.length);
  return (
    <>
      <nav className="navbar bg-dark px-3" data-bs-theme="dark">
        <span className="navbar-brand">{FILM.title}</span>
        <div className="btn-group btn-group-sm">
          <button type="button" className="btn btn-outline-light" onClick={() => setReport(!report)} aria-expanded={report}>Validate</button>
          <button type="button" className="btn btn-outline-light" onClick={() => download(editor)}>Export</button>
        </div>
      </nav>
      {report && (
        <div className="alert alert-danger alert-dismissible rounded-0 mb-0" role="alert">
          <strong>{wrong.length} captions with errors</strong>
          <ul className="mb-0">
            {wrong.map((row) => <li key={row.cue.id}>#{row.cue.id}: {row.problems.map((problem) => problem.text).join("; ")}</li>)}
          </ul>
          <button type="button" className="btn-close" aria-label="Close" onClick={() => setReport(false)} />
        </div>
      )}
    </>
  );
}

export function Player({ editor }: { editor: Editor }) {
  return (
    <div className="card">
      <div className="card-header">Video</div>
      <Scene editor={editor} />
      <div className="card-body d-flex align-items-center gap-3">
        <button type="button" className="btn btn-primary btn-sm" onClick={editor.toggle}>{editor.playing ? "Pause" : "Play"}</button>
        <input type="range" className="form-range" min={0} max={FILM.length} step={0.1} value={editor.time}
          onChange={(event) => editor.seek(Number(event.target.value))} aria-label="Position in the video" />
        <small className="text-body-secondary text-nowrap">{clock(editor.time)}</small>
      </div>
    </div>
  );
}

export function CueList({ editor }: { editor: Editor }) {
  return (
    <div className="card">
      <div className="card-header">Captions</div>
      <div className="table-responsive">
        <table className="table table-striped table-sm mb-0 align-middle">
          <thead><tr><th>#</th><th>Start</th><th>End</th><th>Text</th><th>Status</th><th /></tr></thead>
          <tbody>
            {editor.rows.map(({ cue }) => (
              <tr key={cue.id} className={cue.id === editor.selected.cue.id ? "table-primary" : ""}>
                <td>{cue.id}</td><td>{clock(cue.start)}</td><td>{clock(cue.end)}</td>
                <td lang="pt-BR">{cue.target}</td>
                <td><span className={`badge ${cue.approved ? "text-bg-success" : "text-bg-secondary"}`}>{cue.approved ? "Approved" : "Draft"}</span></td>
                <td><button type="button" className="btn btn-link btn-sm p-0" onClick={() => editor.select(cue.id)} aria-label={`Edit caption ${cue.id}`}>Edit</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function CueEditor({ editor }: { editor: Editor }) {
  const { cue } = editor.selected;
  const [draft, setDraft] = useState({ start: String(cue.start), end: String(cue.end), target: cue.target });
  const start = Number(draft.start);
  const end = Number(draft.end);
  const valid = draft.start !== "" && draft.end !== "" && start >= 0 && end > start && end <= FILM.length;
  return (
    <form className="card" onSubmit={(event) => { event.preventDefault(); if (valid) editor.change(cue.id, { start, end, target: draft.target }); }}>
      <div className="card-header">Edit caption #{cue.id}</div>
      <div className="card-body">
        <p className="mb-2">{cue.source}</p>
        <div className="row g-2 mb-2">
          <div className="col"><label className="form-label" htmlFor="b-start">Start</label>
            <input id="b-start" type="number" step="0.1" className="form-control form-control-sm" value={draft.start} onChange={(e) => setDraft({ ...draft, start: e.target.value })} /></div>
          <div className="col"><label className="form-label" htmlFor="b-end">End</label>
            <input id="b-end" type="number" step="0.1" className="form-control form-control-sm" value={draft.end} onChange={(e) => setDraft({ ...draft, end: e.target.value })} /></div>
        </div>
        <label className="form-label" htmlFor="b-text">Translation</label>
        <textarea id="b-text" className="form-control mb-3" rows={3} lang="pt-BR" value={draft.target} onChange={(e) => setDraft({ ...draft, target: e.target.value })} />
        {!valid && <p className="text-danger small">The end must come after the start and inside the video.</p>}
        <div className="d-flex gap-2">
          <button type="submit" className="btn btn-primary btn-sm" disabled={!valid}>Save</button>
          <button type="button" className="btn btn-success btn-sm" onClick={() => editor.change(cue.id, { approved: true })}>Approve</button>
        </div>
      </div>
    </form>
  );
}
