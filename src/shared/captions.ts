/** Official subtitle files (SRT or WebVTT) → short text to write a lesson digest from. */
import { clock } from "./note-templates";

export interface Cue {
  /** Start, whole seconds. */
  t: number;
  text: string;
}

const TIMING = /(?:(\d+):)?(\d{2}):(\d{2})[.,]\d{3}\s+-->/;

export function parseCaptions(content: string): Cue[] {
  const cues: Cue[] = [];
  for (const block of content.replace(/\r\n?/g, "\n").split(/\n{2,}/)) {
    const lines = block.split("\n");
    const at = lines.findIndex((line) => TIMING.test(line));
    const match = TIMING.exec(lines[at] ?? "");
    if (!match) continue;
    const text = lines
      .slice(at + 1)
      .join(" ")
      .replace(/<[^>]*>/g, "")
      .replace(/&nbsp;/g, " ")
      .replace(/&amp;/g, "&")
      .replace(/\s+/g, " ")
      .trim();
    const [, hours = "0", minutes, seconds] = match;
    if (text) cues.push({ t: Number(hours) * 3600 + Number(minutes) * 60 + Number(seconds), text });
  }
  return cues;
}

/** One line per `step` seconds: `[12:34] text …`. */
export function compactTranscript(cues: readonly Cue[], step = 30): string {
  const lines: string[] = [];
  let start = -Infinity;
  for (const cue of cues) {
    if (cue.t - start >= step) {
      start = cue.t;
      lines.push(`[${clock(cue.t)}] ${cue.text}`);
    } else {
      lines[lines.length - 1] += ` ${cue.text}`;
    }
  }
  return lines.join("\n");
}
