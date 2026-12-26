import { toVtt } from "./checks.ts";
import type { Editor } from "./useEditor.ts";

export function download(editor: Editor) {
  const url = URL.createObjectURL(new Blob([toVtt(editor.rows.map((row) => row.cue))], { type: "text/vtt" }));
  const link = Object.assign(document.createElement("a"), { href: url, download: "low-tide-at-skerra.pt-BR.vtt" });
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
