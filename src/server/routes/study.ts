import type { StudyMaterialDto, StudyNotesDto } from "@shared/api";
import { digestBlock } from "@shared/study";
import type { FastifyPluginAsync } from "fastify";
import type { NotesService } from "../notes/notes-service";
import { VaultError } from "../notes/vault";
import type { StudyContent } from "../study/study-content";

/** Ready digests and flashcards, and putting the digests into the vault. */
export const studyRoutes: FastifyPluginAsync<{ notes: NotesService; study: StudyContent }> = async (
  app,
  { notes, study },
) => {
  app.get<{ Params: { videoId: string } }>("/study/:videoId", async (request) => {
    const lesson = study.lessons.get(request.params.videoId);
    return {
      digest: lesson ? digestBlock(lesson) : null,
      deck: study.deckFor(request.params.videoId) ?? null,
    } satisfies StudyMaterialDto;
  });

  // Only on the student's click: lecture notes that exist are left exactly as they are.
  app.post("/study/notes", async (_request, reply) => {
    const result: StudyNotesDto = { created: 0, existing: 0, skipped: 0 };
    try {
      for (const lesson of study.lessons.values()) {
        if (notes.hasLectureNote(lesson.videoId, lesson.courseSlug)) {
          result.existing += 1;
          continue;
        }
        try {
          await notes.lectureNote(lesson.videoId, lesson.courseSlug, lesson);
          result.created += 1;
        } catch (error) {
          // One lesson gone from the catalog must not stop the rest.
          if (!(error instanceof VaultError && error.status === 404)) throw error;
          result.skipped += 1;
        }
      }
    } catch (error) {
      if (error instanceof VaultError)
        return reply.code(error.status).send({ error: error.message });
      throw error;
    }
    return result;
  });
};
