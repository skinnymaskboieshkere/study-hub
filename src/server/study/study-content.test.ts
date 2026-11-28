import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { readSeed } from "../catalog/seed";
import { readStudyContent } from "./study-content";

/** Checks the committed material in seed/study against the committed catalog. */
describe("seed/study", () => {
  const seedDir = path.resolve("seed");
  const study = readStudyContent(seedDir);
  const videos = new Map<string, { course: string; durationSec: number }[]>();
  for (const course of readSeed(seedDir).courses) {
    for (const video of course.units.flatMap((unit) => unit.videos)) {
      const entry = { course: course.slug, durationSec: video.durationSec };
      videos.set(video.youtubeId, [...(videos.get(video.youtubeId) ?? []), entry]);
    }
  }
  const find = (id: string, course: string) =>
    videos.get(id)?.find((video) => video.course === course);

  it("every file in the folder was read: none is broken or misnamed", () => {
    const count = (folder: string) => {
      const dir = path.join(seedDir, "study", folder);
      return existsSync(dir) ? readdirSync(dir).filter((file) => file.endsWith(".json")).length : 0;
    };
    expect(study.lessons.size).toBe(count("lessons"));
    expect(study.decks.length).toBe(count("decks"));
  });

  it("skips a broken file instead of failing the start", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "seed-"));
    mkdirSync(path.join(dir, "study/lessons"), { recursive: true });
    writeFileSync(path.join(dir, "study/lessons/broken00000.json"), "{", "utf8");
    expect(readStudyContent(dir).lessons.size).toBe(0);
    rmSync(dir, { recursive: true, force: true });
  });

  it("every digest belongs to a lesson and its timecodes fit the video", () => {
    const problems: string[] = [];
    for (const lesson of study.lessons.values()) {
      const video = find(lesson.videoId, lesson.courseSlug);
      if (!video) {
        problems.push(`${lesson.videoId}: not in ${lesson.courseSlug}`);
        continue;
      }
      const duration = lesson.source.videoId ? lesson.source.durationSec : video.durationSec;
      if (!duration) problems.push(`${lesson.videoId}: source.durationSec is missing`);
      else if (lesson.timeline.some((moment) => moment.t >= duration))
        problems.push(`${lesson.videoId}: a timecode is after the end`);
    }
    expect(problems).toEqual([]);
  });

  it("every deck covers lessons of its course, and no video is in two decks", () => {
    const problems: string[] = [];
    const seen = new Set<string>();
    for (const deck of study.decks) {
      for (const id of deck.videos) {
        if (!find(id, deck.courseSlug)) problems.push(`${deck.id}: ${id} not in the course`);
        if (seen.has(id)) problems.push(`${deck.id}: ${id} is in another deck`);
        seen.add(id);
      }
      if (new Set(deck.cards.map((card) => card.question)).size !== deck.cards.length)
        problems.push(`${deck.id}: repeated question`);
    }
    expect(problems).toEqual([]);
  });
});
