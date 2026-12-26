import { FILM } from "./film.ts";
import type { Editor } from "./useEditor.ts";

/** Stands in for the video: the tide comes in as the film runs. */
export function Scene({ editor }: { editor: Editor }) {
  const part = editor.time / FILM.length;
  const sea = 150 + part * 34;
  const walker = 150 + part * 330;
  return (
    <div className="tw:relative tw:aspect-video tw:overflow-hidden tw:bg-[#f3c9a2]">
      <svg viewBox="0 0 640 360" className="tw:absolute tw:inset-0 tw:block tw:size-full" aria-hidden="true">
        <rect width="640" height="360" fill="#f6d5b2" />
        <rect y="70" width="640" height="90" fill="#f0b48c" />
        <circle cx="470" cy="118" r="34" fill="#fff1dc" />
        <path d="M0 158 L70 128 L150 146 L230 112 L330 150 L420 158 Z" fill="#7b6a86" />
        <rect y="150" width="640" height={sea - 142} fill="#4f7f8c" />
        <rect y={sea} width="640" height="220" fill="#8a7a6b" />
        {[0, 1, 2, 3].map((row) => (
          <g key={row} fill="#4a4038">
            {Array.from({ length: 9 }, (_, i) => (
              <rect key={i} x={20 + i * 72 - row * 12} y={208 + row * 38} width={46 + row * 5} height={9 + row * 3} rx="3" />
            ))}
          </g>
        ))}
        <path d={`M0 ${sea} Q160 ${sea + 8} 320 ${sea} T640 ${sea} V${sea - 6} H0 Z`} fill="#dbe9e6" opacity=".75" />
        <g transform={`translate(${walker} 176)`} fill="#1f2733">
          <circle cx="0" cy="0" r="8" />
          <path d="M-9 10 h18 l4 34 h-26 z" fill="#c4502b" />
          <path d="M-8 44 h6 v26 h-8 z M2 44 h6 l2 26 h-8 z" />
        </g>
      </svg>
      <div className="tw:absolute tw:inset-x-0 tw:bottom-[6%] tw:flex tw:flex-col tw:items-center tw:gap-1 tw:px-4" lang="pt-BR">
        {editor.onScreen.map((cue) => (
          <p key={cue.id} className="tw:m-0 tw:whitespace-pre-line tw:rounded-sm tw:bg-black/80 tw:px-2.5 tw:py-1 tw:text-center tw:text-[clamp(.85rem,2.2vw,1.15rem)] tw:leading-snug tw:text-white">
            {cue.target}
          </p>
        ))}
      </div>
    </div>
  );
}
