import { describe, expect, it } from "vitest";
import { compactTranscript, parseCaptions } from "./captions";

const srt = `1
00:00:01,500 --> 00:00:03,000
Hello,
world.

2
00:00:20,000 --> 00:00:22,000
Second line.

3
01:00:05,000 --> 01:00:06,000
Much later.
`;

describe("captions", () => {
  it("reads SRT and VTT cues with their start second", () => {
    expect(parseCaptions(srt)[0]).toEqual({ t: 1, text: "Hello, world." });
    const vtt = "WEBVTT\r\n\r\n00:12.000 --> 00:13.000\r\n<c>Tagged</c> &amp; text\r\n";
    expect(parseCaptions(vtt)).toEqual([{ t: 12, text: "Tagged & text" }]);
  });

  it("joins cues into paragraphs that start with a timecode", () => {
    expect(compactTranscript(parseCaptions(srt), 30)).toBe(
      "[0:01] Hello, world. Second line.\n[1:00:05] Much later.",
    );
  });
});
