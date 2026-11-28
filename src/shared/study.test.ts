import { describe, expect, it } from "vitest";
import { defaultLectureNote, timecodeInsertion } from "./note-templates";
import {
  DeckSchema,
  digestBlock,
  digestParts,
  LessonDigestSchema,
  type LessonDigest,
} from "./study";

const lesson: LessonDigest = {
  videoId: "QVKj3LADCnA",
  courseSlug: "mit-18-06",
  source: { label: "MIT OCW", url: "https://ocw.mit.edu/x/", license: "CC BY-NC-SA 4.0" },
  summary: "Метод исключения.",
  concepts: [{ name: "Опорный элемент", explanation: "Число, которым обнуляют столбец." }],
  timeline: [
    { t: 754, title: "Опорный элемент" },
    { t: 60, title: "Вступление" },
  ],
};

const values = {
  title: "Лекция 2",
  course: "mit-18-06",
  courseTitle: "Linear Algebra",
  video: "QVKj3LADCnA",
  url: "https://www.youtube.com/watch?v=QVKj3LADCnA",
  date: "2026-11-29",
  subject: "math",
};

describe("lesson digest", () => {
  it("sorts the timeline and links each moment to the video", () => {
    expect(digestParts(lesson).timeline).toEqual([
      "- [▶ 1:00](https://www.youtube.com/watch?v=QVKj3LADCnA&t=60s) — Вступление",
      "- [▶ 12:34](https://www.youtube.com/watch?v=QVKj3LADCnA&t=754s) — Опорный элемент",
    ]);
  });

  it("links to the source video and says so when timecodes come from the original", () => {
    const dubbed = { ...lesson, source: { ...lesson.source, videoId: "SlqjA04_dpk" } };
    const parts = digestParts(dubbed);
    expect(parts.timeline[0]).toContain("v=SlqjA04_dpk&t=60s");
    expect(parts.attribution).toContain("английский оригинал");
    expect(digestParts(lesson).attribution).not.toContain("английский оригинал");
  });

  it("fills the sections of the built-in lecture note", () => {
    const note = defaultLectureNote(values, digestParts(lesson));
    expect(note).toContain("## Главные идеи\n\nМетод исключения.");
    expect(note).toContain("## Основные понятия\n\n- **Опорный элемент** — Число");
    expect(note).toContain("## Таймкоды\n\n- [▶ 1:00]");
    expect(note).toContain("CC BY-NC-SA 4.0");
  });

  it("keeps the timecode hotkey adding after the prepared timeline", () => {
    const note = defaultLectureNote(values, digestParts(lesson));
    const { from } = timecodeInsertion(note, 0, false, "LINK");
    expect(note.slice(0, from).endsWith("— Опорный элемент")).toBe(true);
  });

  it("leaves the note without a digest as before", () => {
    expect(defaultLectureNote(values)).toContain(
      "## Главные идеи\n\n- \n\n## Таймкоды\n\n## Формулы",
    );
  });

  it("makes one block to add to a template or an existing note", () => {
    const block = digestBlock(lesson);
    expect(block).toContain("## Кратко\n\nМетод исключения.");
    expect(block).toContain("## Таймлайн");
  });

  it("rejects a deck without exactly 20 cards and a broken video id", () => {
    const card = { question: "Q?", answer: "A" };
    const deck = { id: "d", courseSlug: "c", title: "T", videos: ["QVKj3LADCnA"] };
    expect(DeckSchema.safeParse({ ...deck, cards: Array(19).fill(card) }).success).toBe(false);
    expect(DeckSchema.safeParse({ ...deck, cards: Array(20).fill(card) }).success).toBe(true);
    expect(LessonDigestSchema.safeParse({ ...lesson, videoId: "../x" }).success).toBe(false);
  });
});
