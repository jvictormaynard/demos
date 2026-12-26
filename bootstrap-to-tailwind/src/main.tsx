import { useState } from "react";
import { createRoot } from "react-dom/client";
import * as after from "./after/index.tsx";
import * as before from "./before/index.tsx";
import "./styles.css";
import { useEditor } from "./useEditor.ts";

const PARTS = [
  ["Toolbar", "Top bar"],
  ["CueList", "Caption list"],
  ["CueEditor", "Caption form"],
  ["Player", "Player"],
] as const;
type Part = (typeof PARTS)[number][0];

function App() {
  const editor = useEditor();
  const [moved, setMoved] = useState<Part[]>(["CueList"]);
  const pick = (part: Part) => (moved.includes(part) ? after : before)[part];
  const Toolbar = pick("Toolbar");
  const Player = pick("Player");
  const CueList = pick("CueList");
  const CueEditor = pick("CueEditor");
  const all = moved.length === PARTS.length;

  return (
    <div className="tw:mx-auto tw:max-w-[76rem] tw:px-4 tw:py-8 tw:font-sans tw:text-ink tw:sm:px-6">
      <h1 className="tw:m-0 tw:max-w-[22ch] tw:text-[clamp(1.9rem,4.5vw,3rem)] tw:font-bold tw:leading-[1.08] tw:tracking-tight tw:text-balance">Bootstrap to Tailwind, one part at a time</h1>
      <p className="tw:mt-3 tw:mb-6 tw:max-w-[60ch] tw:text-lg tw:leading-relaxed tw:text-soft">This caption editor runs on both. Switch any part over, or back, in the middle of your work. Your captions stay where they are, because only the look moves.</p>

      <div className="tw:mb-4 tw:flex tw:flex-wrap tw:items-center tw:gap-2" role="group" aria-label="Parts moved to Tailwind">
        {PARTS.map(([part, name]) => {
          const on = moved.includes(part);
          return (
            <button key={part} type="button" role="switch" aria-checked={on} onClick={() => setMoved(on ? moved.filter((p) => p !== part) : [...moved, part])}
              className={`tw:flex tw:min-h-11 tw:cursor-pointer tw:items-center tw:gap-2.5 tw:rounded-lg tw:border tw:bg-panel tw:px-3.5 tw:text-left tw:text-ink ${on ? "tw:border-sea" : "tw:border-line tw:hover:border-soft"}`}>
              <span className="tw:font-semibold">{name}</span>
              <span className={`tw:text-sm ${on ? "tw:font-semibold tw:text-sea" : "tw:text-soft"}`}>{on ? "Tailwind" : "Bootstrap"}</span>
            </button>
          );
        })}
        <button type="button" onClick={() => setMoved(all ? [] : PARTS.map(([part]) => part))}
          className="tw:min-h-11 tw:cursor-pointer tw:border-0 tw:bg-transparent tw:px-3 tw:font-semibold tw:text-sea tw:underline tw:underline-offset-4">
          {all ? "Move everything back" : "Move everything"}
        </button>
      </div>

      <main className="tw:overflow-hidden tw:rounded-2xl tw:border tw:border-line tw:bg-[#f7f8fb]">
        <Toolbar editor={editor} />
        <div className="tw:grid tw:items-start tw:gap-4 tw:p-4 tw:lg:grid-cols-2">
          <div className="tw:grid tw:min-w-0 tw:gap-4">
            <Player editor={editor} />
            <CueEditor key={editor.selected.cue.id} editor={editor} />
          </div>
          <div className="tw:min-w-0"><CueList editor={editor} /></div>
        </div>
      </main>

      <section className="tw:mt-10 tw:grid tw:gap-x-10 tw:gap-y-6 tw:md:grid-cols-3">
        {[
          ["Neither one breaks the other", "Bootstrap sits in its own CSS layer below Tailwind, and Tailwind's classes carry a prefix. Its reset stays off until the last Bootstrap part is gone."],
          ["Each part ships by itself", "The old and new versions take the same data, so a part can go live alone. If something is wrong, it goes back with one switch."],
          ["Some things changed on purpose", "In the old screen you press Validate to learn a caption is too fast. In the new one you see it while you type, and the button at the top takes you to the next problem."],
        ].map(([title, text]) => (
          <div key={title}>
            <h2 className="tw:m-0 tw:mb-1.5 tw:text-lg tw:font-bold">{title}</h2>
            <p className="tw:m-0 tw:leading-relaxed tw:text-soft">{text}</p>
          </div>
        ))}
      </section>
      <p className="tw:mt-10 tw:mb-0 tw:max-w-[70ch] tw:text-sm tw:leading-relaxed tw:text-soft">
        A sample by Victor Maynard, built with Claude Code. The film is invented and both screens were made for this page. <a className="tw:text-sea" href="https://github.com/jvictormaynard/demos/tree/main/bootstrap-to-tailwind">Read the code</a>
      </p>
    </div>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
