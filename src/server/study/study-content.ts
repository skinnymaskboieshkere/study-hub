import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { DeckSchema, LessonDigestSchema, type Deck, type LessonDigest } from "@shared/study";
import type { z } from "zod";

export interface StudyContent {
  lessons: ReadonlyMap<string, LessonDigest>;
  decks: readonly Deck[];
  deckFor(videoId: string): Deck | undefined;
}

function readAll<T>(dir: string, schema: z.ZodType<T>): { file: string; value: T }[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((file) => file.endsWith(".json"))
    .sort()
    .flatMap((file) => {
      try {
        const value = schema.parse(JSON.parse(readFileSync(path.join(dir, file), "utf8")));
        return [{ file, value }];
      } catch (error) {
        // A broken file costs its lesson, not the whole app; the seed test fails on it.
        console.warn(`seed/study: skipped ${file}: ${String(error)}`);
        return [];
      }
    });
}

/** Ready digests and decks from seed/study, read once on start. */
export function readStudyContent(seedDir: string): StudyContent {
  const lessons = new Map<string, LessonDigest>();
  for (const { file, value } of readAll(path.join(seedDir, "study/lessons"), LessonDigestSchema)) {
    if (`${value.videoId}.json` === file) lessons.set(value.videoId, value);
    else console.warn(`seed/study: skipped ${file}: it contains lesson "${value.videoId}"`);
  }
  const decks = readAll(path.join(seedDir, "study/decks"), DeckSchema).map(({ value }) => value);
  const byVideo = new Map<string, Deck>();
  for (const deck of decks) {
    for (const videoId of deck.videos) byVideo.set(videoId, deck);
  }
  return { lessons, decks, deckFor: (videoId) => byVideo.get(videoId) };
}
