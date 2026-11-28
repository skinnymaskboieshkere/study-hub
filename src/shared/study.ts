/**
 * Ready study material for lessons: a short digest with key concepts and a timeline, and a deck of
 * 20 flashcards. The files live in seed/study and are written from official subtitles only.
 */
import { z } from "zod";
import { timecodeMarkdown } from "./note-templates";

const VideoId = z.string().regex(/^[\w-]{11}$/);
const Text = z.string().trim().min(1);

export const CARDS_PER_DECK = 20;

export const LessonDigestSchema = z.object({
  videoId: VideoId,
  courseSlug: Text,
  source: z.object({
    label: Text,
    url: z.url(),
    license: Text,
    /** The video the timecodes belong to, when it is not the lesson's own (a dubbed lecture). */
    videoId: VideoId.optional(),
    durationSec: z.number().int().positive().optional(),
  }),
  summary: Text,
  concepts: z.array(z.object({ name: Text, explanation: Text })).min(1),
  timeline: z.array(z.object({ t: z.number().int().min(0), title: Text })).min(1),
});
export type LessonDigest = z.infer<typeof LessonDigestSchema>;

export const DeckSchema = z.object({
  id: Text,
  courseSlug: Text,
  title: Text,
  /** One deck can cover a lecture with its recitation, or a topic of several short videos. */
  videos: z.array(VideoId).min(1),
  cards: z.array(z.object({ question: Text, answer: Text })).length(CARDS_PER_DECK),
});
export type Deck = z.infer<typeof DeckSchema>;

export type DigestParts = ReturnType<typeof digestParts>;

export function digestParts(lesson: LessonDigest) {
  const videoId = lesson.source.videoId ?? lesson.videoId;
  const dubbed = videoId !== lesson.videoId;
  return {
    summary: lesson.summary,
    concepts: lesson.concepts.map(({ name, explanation }) => `- **${name}** — ${explanation}`),
    timeline: [...lesson.timeline]
      .sort((a, b) => a.t - b.t)
      .map(({ t, title }) => `- ${timecodeMarkdown(videoId, t)} — ${title}`),
    attribution:
      `_Конспект составлен по официальным субтитрам: [${lesson.source.label}](${lesson.source.url}), ` +
      `${lesson.source.license}._` +
      (dubbed
        ? "\n_Таймкоды ведут на английский оригинал лекции: русская озвучка не совпадает по времени._"
        : ""),
  };
}

/** The digest as separate sections: appended to a template or to a note that already exists. */
export function digestBlock(lesson: LessonDigest): string {
  const parts = digestParts(lesson);
  return [
    "## Кратко",
    "",
    parts.summary,
    "",
    "## Основные понятия",
    "",
    ...parts.concepts,
    "",
    "## Таймлайн",
    "",
    ...parts.timeline,
    "",
    parts.attribution,
    "",
  ].join("\n");
}
