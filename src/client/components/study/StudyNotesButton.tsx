import { GraduationCap } from "lucide-react";
import { toast } from "sonner";
import { useCreateStudyNotes } from "@/app/study-queries";
import { Button } from "@/components/ui/button";

const LABEL = "Создать конспекты по готовым урокам";
const QUESTION =
  "Создать в хранилище заметок конспекты по всем готовым урокам (папка Courses)? " +
  "Заметки, которые уже есть, не изменятся.";

/** Puts every ready digest into the vault; notes that already exist are not touched. */
export function StudyNotesButton() {
  const create = useCreateStudyNotes();
  return (
    <Button
      size="icon-sm"
      variant="ghost"
      aria-label={LABEL}
      title={LABEL}
      disabled={create.isPending}
      onClick={() => {
        if (!window.confirm(QUESTION)) return;
        create.mutate(undefined, {
          onSuccess: ({ created, existing, skipped }) =>
            toast.success(
              `Создано конспектов: ${created}, уже было: ${existing}` +
                (skipped ? `, пропущено: ${skipped}` : ""),
            ),
          onError: (error) => toast.error(error.message),
        });
      }}
    >
      <GraduationCap />
    </Button>
  );
}
