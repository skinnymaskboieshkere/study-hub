import type { StudyMaterialDto, StudyNotesDto } from "@shared/api";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { noteKeys } from "./notes-queries";

/** Ready digest and flashcards of a video; the files only change with an app update. */
export const useStudyMaterial = (videoId: string) =>
  useQuery({
    queryKey: ["study", videoId],
    queryFn: () => api.get<StudyMaterialDto>(`/api/study/${encodeURIComponent(videoId)}`),
    staleTime: Infinity,
  });

export function useCreateStudyNotes() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => api.post<StudyNotesDto>("/api/study/notes", {}),
    onSettled: () => client.invalidateQueries({ queryKey: noteKeys.all }),
  });
}
