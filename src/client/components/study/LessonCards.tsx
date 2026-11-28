import { GalleryVerticalEnd } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { useStudyMaterial } from "@/app/study-queries";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Flashcards } from "./Flashcards";
import { startRound, type Round } from "@/lib/flashcards";

interface LessonCardsProps {
  videoId: string;
  /** The lesson or its planned part is done: offer the cards once. */
  finished: boolean;
  onOpen?: () => void;
}

/** "Карточки" next to the player, only when the topic of the video has a deck. */
export function LessonCards({ videoId, finished, onOpen }: LessonCardsProps) {
  const deck = useStudyMaterial(videoId).data?.deck;
  const [open, setOpen] = useState(false);
  // Kept here: closing the window by mistake does not lose the round.
  const [round, setRound] = useState<Round | null>(null);
  const wasFinished = useRef(finished);
  // A deck of several videos is offered after the last of them, not after every short one.
  const offer = deck?.videos.at(-1) === videoId;

  useEffect(() => {
    // Wait for the deck: the lesson may be finished before it has loaded.
    if (!deck || finished === wasFinished.current) return;
    wasFinished.current = finished;
    if (!finished || !offer) return;
    const id = toast("Урок пройден — проверь себя", {
      duration: 15_000,
      action: { label: "Карточки", onClick: () => setOpen(true) },
    });
    // Its button belongs to this lesson: it goes away together with the screen.
    return () => {
      toast.dismiss(id);
    };
  }, [deck, finished, offer]);

  useEffect(() => {
    if (open) onOpen?.();
    // Only the opening matters, not a new callback on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!deck) return null;
  return (
    <>
      <Button variant="ghost" onClick={() => setOpen(true)}>
        <GalleryVerticalEnd aria-hidden />
        Карточки
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogTitle>{deck.title}</DialogTitle>
          <DialogDescription>
            {deck.cards.length} вопросов. Ответь про себя, открой ответ и отметь, знаешь ли.
          </DialogDescription>
          <Flashcards
            deck={deck}
            round={round ?? startRound(deck.cards.length)}
            onRoundChange={setRound}
          />
        </DialogContent>
      </Dialog>
    </>
  );
}
