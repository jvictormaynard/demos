/* The same four parts in Tailwind. The props are the same, so the app does not know which one it is showing. */
import { useEffect, useRef, type ButtonHTMLAttributes } from "react";
import { clock, LIMITS, speed } from "../checks.ts";
import { download } from "../download.ts";
import { FILM } from "../film.ts";
import { Scene } from "../Scene.tsx";
import type { Editor } from "../useEditor.ts";

const looks = {
  main: "tw:border-sea tw:bg-sea tw:text-white tw:hover:bg-sea-dark",
  quiet: "tw:border-line tw:bg-panel tw:text-ink tw:hover:border-soft",
};
function Button({ look = "quiet", ...props }: { look?: keyof typeof looks } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" {...props} className={`tw:min-h-10 tw:cursor-pointer tw:rounded-lg tw:border tw:px-3.5 tw:text-[.95rem] tw:font-semibold tw:disabled:cursor-not-allowed tw:disabled:opacity-45 ${looks[look]}`} />;
}
const panel = "tw:overflow-hidden tw:rounded-xl tw:border tw:border-line tw:bg-panel tw:font-sans tw:text-ink";

export function Toolbar({ editor }: { editor: Editor }) {
  const wrong = editor.rows.filter((row) => row.problems.length);
  return (
    <header className="tw:flex tw:flex-wrap tw:items-center tw:gap-x-6 tw:gap-y-3 tw:border-b tw:border-line tw:bg-panel tw:px-4 tw:py-3 tw:font-sans tw:text-ink">
      <div className="tw:mr-auto">
        <p className="tw:m-0 tw:text-lg tw:font-bold tw:leading-tight">{FILM.title}</p>
        <p className="tw:m-0 tw:text-sm tw:text-soft">{FILM.from} to {FILM.to}</p>
      </div>
      <p className="tw:m-0 tw:text-sm tw:tabular-nums">{editor.approvedCount} of {editor.rows.length} approved</p>
      {wrong.length > 0 ? (
        <button type="button" onClick={() => editor.select((wrong.find((row) => row.cue.id > editor.selected.cue.id) ?? wrong[0]).cue.id)}
          className="tw:min-h-10 tw:cursor-pointer tw:rounded-lg tw:border tw:border-transparent tw:bg-warn-pale tw:px-3.5 tw:text-[.95rem] tw:font-semibold tw:text-warn tw:hover:border-warn">
          {wrong.length} to fix, go to next
        </button>
      ) : <p className="tw:m-0 tw:text-sm tw:font-semibold tw:text-sea">Nothing to fix</p>}
      <Button onClick={() => download(editor)}>Download VTT</Button>
    </header>
  );
}

export function Player({ editor }: { editor: Editor }) {
  const at = (value: number) => `${(value / FILM.length) * 100}%`;
  return (
    <section className={panel} aria-label="Video">
      <Scene editor={editor} />
      <div className="tw:p-3">
        {/* The captions sit on the timeline, so a gap or an overlap can be seen. */}
        <div className="tw:relative tw:h-9 tw:rounded-md tw:bg-page">
          {editor.rows.map(({ cue, problems }) => (
            <span key={cue.id} style={{ left: at(cue.start), width: at(cue.end - cue.start) }}
              className={`tw:absolute tw:inset-y-1.5 tw:rounded-sm tw:border tw:border-panel ${problems.length ? "tw:bg-[#e58a63]" : cue.approved ? "tw:bg-sea" : "tw:bg-[#8fbcc0]"} ${cue.id === editor.selected.cue.id ? "tw:outline-2 tw:outline-ink" : ""}`} />
          ))}
          <span className="tw:absolute tw:-inset-y-1 tw:w-0.5 tw:-translate-x-px tw:bg-ink" style={{ left: at(editor.time) }} />
          <input type="range" min={0} max={FILM.length} step={0.1} value={editor.time} onChange={(event) => editor.seek(Number(event.target.value))}
            aria-label="Position in the video" aria-valuetext={clock(editor.time)} className="tw:peer tw:absolute tw:inset-0 tw:m-0 tw:size-full tw:cursor-pointer tw:opacity-0" />
          <span className="tw:pointer-events-none tw:absolute tw:-inset-1 tw:hidden tw:rounded-lg tw:outline-3 tw:outline-sea tw:peer-focus-visible:block" />
        </div>
        <div className="tw:mt-3 tw:flex tw:items-center tw:justify-between">
          <Button look="main" onClick={editor.toggle}>{editor.playing ? "Pause" : "Play"}</Button>
          <span className="tw:text-sm tw:tabular-nums tw:text-soft">{clock(editor.time)} / {clock(FILM.length)}</span>
        </div>
      </div>
    </section>
  );
}

export function CueList({ editor }: { editor: Editor }) {
  const list = useRef<HTMLOListElement>(null);
  const id = editor.selected.cue.id;
  useEffect(() => {
    const box = list.current;
    const row = box?.querySelector<HTMLElement>('[aria-current="true"]')?.parentElement;
    if (!box || !row) return;
    if (row.offsetTop < box.scrollTop) box.scrollTop = row.offsetTop;
    else if (row.offsetTop + row.offsetHeight > box.scrollTop + box.clientHeight) box.scrollTop = row.offsetTop + row.offsetHeight - box.clientHeight;
  }, [id]);
  return (
    <section className={panel} aria-label="Captions">
      <ol ref={list} className="tw:relative tw:m-0 tw:max-h-[42rem] tw:list-none tw:overflow-y-auto tw:p-0">
        {editor.rows.map(({ cue, problems }) => (
          <li key={cue.id} className="tw:border-b tw:border-line tw:last:border-b-0">
            <button type="button" onClick={() => editor.select(cue.id)} aria-current={cue.id === id}
              className={`tw:grid tw:w-full tw:cursor-pointer tw:grid-cols-[3.4rem_1fr] tw:gap-x-3 tw:border-0 tw:px-4 tw:py-3 tw:text-left tw:-outline-offset-3! ${cue.id === id ? "tw:bg-sea-pale" : "tw:bg-panel tw:hover:bg-page"}`}>
              <span className="tw:text-sm tw:tabular-nums tw:leading-6 tw:text-soft">{clock(cue.start)}</span>
              <span>
                <span className="tw:block tw:leading-6" lang={cue.target.trim() ? "pt-BR" : "en"}>{cue.target.trim() || <span className="tw:text-soft">{cue.source}</span>}</span>
                {problems.map((problem) => <span key={problem.rule} className="tw:block tw:text-sm tw:font-medium tw:text-warn">{problem.text}</span>)}
                {cue.approved && <span className="tw:block tw:text-sm tw:font-medium tw:text-sea">Approved</span>}
              </span>
            </button>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function CueEditor({ editor }: { editor: Editor }) {
  const { cue, problems } = editor.selected;
  const pace = Math.round(speed(cue));
  const tooFast = speed(cue) > LIMITS.charsPerSecond;
  const nudge = (side: "start" | "end", by: number) => {
    const value = Math.round((cue[side] + by) * 10) / 10;
    const ok = side === "start" ? value >= 0 && value < cue.end : value > cue.start && value <= FILM.length;
    if (ok) editor.change(cue.id, { [side]: value });
  };
  const approve = () => {
    if (problems.length) return;
    editor.change(cue.id, { approved: true });
    editor.step(1);
  };
  return (
    <section className={panel} aria-label={`Caption ${cue.id}`}>
      <div className="tw:grid tw:gap-4 tw:p-4">
        <p className="tw:m-0 tw:text-lg tw:leading-snug">{cue.source}</p>
        <div>
          <label htmlFor="a-text" className="tw:mb-1.5 tw:block tw:text-sm tw:font-semibold">Caption {cue.id} in Portuguese</label>
          <textarea id="a-text" rows={3} lang="pt-BR" value={cue.target} onChange={(event) => editor.change(cue.id, { target: event.target.value })}
            onKeyDown={(event) => { if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) { event.preventDefault(); approve(); } }}
            className="tw:block tw:w-full tw:resize-y tw:rounded-lg tw:border tw:border-[#8592aa] tw:bg-panel tw:px-3 tw:py-2 tw:text-lg tw:leading-snug tw:text-ink" />
          <div className="tw:mt-2 tw:flex tw:items-center tw:gap-3">
            <span className="tw:h-1.5 tw:flex-1 tw:overflow-hidden tw:rounded-full tw:bg-page" aria-hidden="true">
              <span className={`tw:block tw:h-full tw:rounded-full ${tooFast ? "tw:bg-warn" : "tw:bg-sea"}`} style={{ width: `${Math.min(100, (speed(cue) / LIMITS.charsPerSecond) * 100)}%` }} />
            </span>
            <span className={`tw:text-sm tw:tabular-nums ${tooFast ? "tw:font-semibold tw:text-warn" : "tw:text-soft"}`}>{pace} characters a second, limit {LIMITS.charsPerSecond}</span>
          </div>
        </div>
        <div className="tw:flex tw:flex-wrap tw:gap-x-6 tw:gap-y-3">
          {(["start", "end"] as const).map((side) => (
            <div key={side} role="group" aria-label={side === "start" ? "Starts at" : "Ends at"} className="tw:flex tw:items-center tw:gap-2">
              <span className="tw:text-sm tw:text-soft">{side === "start" ? "Starts" : "Ends"}</span>
              <Button aria-label="0.1 second earlier" onClick={() => nudge(side, -0.1)}>−</Button>
              <span className="tw:w-14 tw:text-center tw:font-semibold tw:tabular-nums" aria-live="polite">{clock(cue[side])}</span>
              <Button aria-label="0.1 second later" onClick={() => nudge(side, 0.1)}>+</Button>
            </div>
          ))}
        </div>
        <ul className="tw:m-0 tw:list-none tw:p-0 tw:font-medium tw:text-warn" aria-live="polite">
          {problems.map((problem) => <li key={problem.rule}>{problem.text}</li>)}
        </ul>
        <div className="tw:flex tw:flex-wrap tw:gap-2">
          <Button look="main" onClick={approve} disabled={problems.length > 0}>{editor.hasNext ? "Approve and go to next" : "Approve"}</Button>
          <Button onClick={() => editor.step(-1)} disabled={!editor.hasPrevious}>Previous</Button>
          <Button onClick={() => editor.step(1)} disabled={!editor.hasNext}>Next</Button>
        </div>
      </div>
    </section>
  );
}
