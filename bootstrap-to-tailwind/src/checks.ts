import type { Cue } from "./film.ts";

/** Limits a linguist would set per client. */
export const LIMITS = { charsPerSecond: 17, charsPerLine: 42, lines: 2, minSeconds: 1 };

export type Problem = { rule: "empty" | "speed" | "line" | "lines" | "short" | "overlap"; text: string };

export const seconds = (cue: Cue) => Math.round((cue.end - cue.start) * 1000) / 1000;

/** Line breaks are not read, so they do not count. */
export const speed = (cue: Cue) => {
  const length = seconds(cue);
  return length > 0 ? cue.target.trim().replace(/\n/g, "").length / length : 0;
};

export function problems(cue: Cue, next?: Cue): Problem[] {
  const found: Problem[] = [];
  const lines = cue.target.trim().split("\n");
  const longest = Math.max(...lines.map((line) => line.length));
  if (!cue.target.trim()) found.push({ rule: "empty", text: "No translation yet" });
  if (seconds(cue) < LIMITS.minSeconds) found.push({ rule: "short", text: `On screen for less than ${LIMITS.minSeconds} second` });
  if (speed(cue) > LIMITS.charsPerSecond)
    found.push({ rule: "speed", text: `Too fast to read: ${Math.round(speed(cue))} characters a second, limit ${LIMITS.charsPerSecond}` });
  if (longest > LIMITS.charsPerLine) found.push({ rule: "line", text: `Line of ${longest} characters, limit ${LIMITS.charsPerLine}` });
  if (lines.length > LIMITS.lines) found.push({ rule: "lines", text: `${lines.length} lines, limit ${LIMITS.lines}` });
  if (next && cue.end > next.start) found.push({ rule: "overlap", text: `Still on screen when caption ${next.id} starts` });
  return found;
}

/** 65.25 becomes 1:05.2, the way it reads on a timeline. */
export function clock(value: number) {
  const tenths = Math.round(value * 10);
  return `${Math.floor(tenths / 600)}:${String(Math.floor((tenths % 600) / 10)).padStart(2, "0")}.${tenths % 10}`;
}

export function toVtt(cues: Cue[]) {
  const stamp = (value: number) => {
    const ms = Math.round(value * 1000);
    const part = (n: number, size = 2) => String(n).padStart(size, "0");
    return `${part(Math.floor(ms / 3600000))}:${part(Math.floor(ms / 60000) % 60)}:${part(Math.floor(ms / 1000) % 60)}.${part(ms % 1000, 3)}`;
  };
  const safe = (text: string) => text.trim().replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\n{2,}/g, "\n");
  return `WEBVTT\n\n${cues.filter((cue) => cue.target.trim()).map((cue) => `${cue.id}\n${stamp(cue.start)} --> ${stamp(cue.end)}\n${safe(cue.target)}\n`).join("\n")}`;
}
