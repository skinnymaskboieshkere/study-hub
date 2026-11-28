import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import type { LectureNoteDto, StudyMaterialDto } from "@shared/api";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "../app";
import { applySeed } from "../catalog/seed";
import { openDatabase } from "../db/client";
import { NotesService } from "../notes/notes-service";

const FIRST = "cs50lectur0";
const SECOND = "cs50lectur1";

const video = (youtubeId: string, title: string) => ({
  youtubeId,
  title,
  durationSec: 3600,
  kind: "lecture",
  language: "en",
  embeddable: true,
});

const seed = {
  hash: "study-test",
  tracks: {
    tracks: [{ slug: "foundation", title: "F", color: "#a78bfa", order: 1, description: "-" }],
    courses: [{ course: "cs50x", track: "foundation", order: 0, prerequisites: [] }],
  },
  courses: [
    {
      slug: "cs50x",
      title: "CS50x",
      shortTitle: "CS50x",
      university: "Harvard",
      instructors: ["David J. Malan"],
      subject: "programming",
      level: 1,
      description: "-",
      sourceUrl: "https://cs50.harvard.edu/x/",
      license: "CC BY-NC-SA 4.0",
      verifiedAt: "2026-11-18",
      status: "imported",
      youtubePlaylistIds: [],
      materials: [],
      skills: [],
      units: [{ title: "0", videos: [video(FIRST, "Scratch"), video(SECOND, "C")] }],
    },
  ],
} as unknown as Parameters<typeof applySeed>[1];

const lesson = {
  videoId: FIRST,
  courseSlug: "cs50x",
  source: { label: "CS50", url: "https://cs50.harvard.edu/x/", license: "CC BY-NC-SA 4.0" },
  summary: "Блоки и алгоритмы.",
  concepts: [{ name: "Алгоритм", explanation: "Пошаговое решение." }],
  timeline: [{ t: 30, title: "Алгоритм" }],
};

describe("study material API", () => {
  let root: string;
  let seedDir: string;
  let database: ReturnType<typeof openDatabase>;
  let app: Awaited<ReturnType<typeof buildApp>>;

  const put = (base: string, relative: string, content: string) => {
    mkdirSync(path.dirname(path.join(base, relative)), { recursive: true });
    writeFileSync(path.join(base, relative), content, "utf8");
  };
  const read = (relative: string) => readFileSync(path.join(root, relative), "utf8");
  const create = async (youtubeId: string) =>
    (
      await app.inject({ method: "POST", url: "/api/notes/lecture", payload: { youtubeId } })
    ).json<LectureNoteDto>();

  beforeEach(async () => {
    root = mkdtempSync(path.join(tmpdir(), "vault-"));
    seedDir = mkdtempSync(path.join(tmpdir(), "seed-"));
    put(seedDir, `study/lessons/${FIRST}.json`, JSON.stringify(lesson));
    put(
      seedDir,
      "study/decks/week-0.json",
      JSON.stringify({
        id: "week-0",
        courseSlug: "cs50x",
        title: "Неделя 0",
        videos: [FIRST],
        cards: Array(20).fill({ question: "Что?", answer: "То." }),
      }),
    );
    database = openDatabase({ file: ":memory:", migrationsDir: path.resolve("drizzle") });
    applySeed(database.db, seed);
    const notes = new NotesService(database.db, root);
    await notes.sync();
    app = await buildApp({ db: database.db, notes, seedDir });
  });

  afterEach(async () => {
    await app.close();
    database.close();
    rmSync(root, { recursive: true, force: true });
    rmSync(seedDir, { recursive: true, force: true });
  });

  it("returns the digest and the deck of a video, or nulls", async () => {
    const ready = (
      await app.inject({ method: "GET", url: `/api/study/${FIRST}` })
    ).json<StudyMaterialDto>();
    expect(ready.digest).toContain("## Основные понятия");
    expect(ready.deck?.cards).toHaveLength(20);
    const none = (await app.inject({ method: "GET", url: `/api/study/${SECOND}` })).json();
    expect(none).toEqual({ digest: null, deck: null });
  });

  it("writes the digest into a new lecture note", async () => {
    const note = await create(FIRST);
    expect(read(note.path!)).toContain("Блоки и алгоритмы.");
    expect(read(note.path!)).toContain(`v=${FIRST}&t=30s`);
  });

  it("adds the digest after the own lecture template of the student", async () => {
    put(root, "Templates/Лекция.md", "# {{title}}\n\nМой шаблон");
    const note = await create(FIRST);
    const text = read(note.path!);
    expect(text).toContain("Мой шаблон");
    expect(text.indexOf("## Кратко")).toBeGreaterThan(text.indexOf("Мой шаблон"));
  });

  it("skips a lesson that left the catalog and a note made by hand", async () => {
    const gone = { ...lesson, videoId: "gonevideo00" };
    put(seedDir, "study/lessons/gonevideo00.json", JSON.stringify(gone));
    put(root, "Courses/CS50x/01 - Scratch.md", "# моя заметка без свойств");
    await app.close();
    const notes = new NotesService(database.db, root);
    await notes.sync();
    app = await buildApp({ db: database.db, notes, seedDir });
    const result = await app.inject({ method: "POST", url: "/api/study/notes" });
    expect(result.json()).toEqual({ created: 0, existing: 1, skipped: 1 });
    expect(read("Courses/CS50x/01 - Scratch.md")).toBe("# моя заметка без свойств");
  });

  it("creates all ready notes once and never touches existing ones", async () => {
    const first = await app.inject({ method: "POST", url: "/api/study/notes" });
    expect(first.json()).toEqual({ created: 1, existing: 0, skipped: 0 });
    const { path: notePath } = await create(FIRST);
    writeFileSync(path.join(root, notePath!), `${read(notePath!)}\nмоё`, "utf8");
    const again = await app.inject({ method: "POST", url: "/api/study/notes" });
    expect(again.json()).toEqual({ created: 0, existing: 1, skipped: 0 });
    expect(read(notePath!)).toContain("моё");
  });
});
