import { useEffect, useMemo, useState } from "react";
import { problems } from "./checks.ts";
import { CUES, FILM, type Cue } from "./film.ts";

/** Everything the screen knows. The Bootstrap parts and the Tailwind parts share this and nothing else. */
export function useEditor() {
  const [cues, setCues] = useState<Cue[]>(CUES);
  const [selectedId, setSelectedId] = useState(3);
  const [time, setTime] = useState(9.4);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const passed = (now - last) / 1000;
      last = now;
      setTime((before) => Math.min(FILM.length, before + passed));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing]);

  useEffect(() => {
    if (time >= FILM.length) setPlaying(false);
  }, [time]);

  const rows = useMemo(() => cues.map((cue, i) => ({ cue, problems: problems(cue, cues[i + 1]) })), [cues]);
  const index = rows.findIndex((row) => row.cue.id === selectedId);

  const select = (id: number) => {
    const cue = cues.find((c) => c.id === id);
    if (!cue) return;
    setSelectedId(id);
    setPlaying(false);
    setTime(cue.start + 0.1);
  };
  /** Changing a caption takes its approval back: someone has to read the new version. */
  const change = (id: number, patch: Partial<Cue>) =>
    setCues((all) => all.map((cue) => (cue.id === id ? { ...cue, approved: false, ...patch } : cue)));

  return {
    rows,
    time,
    playing,
    selected: rows[index],
    onScreen: cues.filter((cue) => cue.target.trim() && time >= cue.start && time < cue.end),
    approvedCount: cues.filter((cue) => cue.approved).length,
    select,
    step: (by: 1 | -1) => rows[index + by] && select(rows[index + by].cue.id),
    hasNext: index < rows.length - 1,
    hasPrevious: index > 0,
    change,
    seek: (to: number) => setTime(Math.max(0, Math.min(FILM.length, to))),
    toggle: () => {
      if (!playing && time >= FILM.length) setTime(0);
      setPlaying(!playing);
    },
  };
}

export type Editor = ReturnType<typeof useEditor>;
export type Row = Editor["rows"][number];
