import type { Deck } from "@shared/study";
import { Check, RotateCcw, X } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { answerCard, startRound, type Round } from "@/lib/flashcards";

/** Flashcards of one topic: question, flip, "knew it or not", unknown ones come back. */
export function Flashcards(props: {
  deck: Deck;
  round: Round;
  onRoundChange: (round: Round) => void;
}) {
  const { deck, round, onRoundChange } = props;
  const total = deck.cards.length;
  const [flipped, setFlipped] = useState(false);
  const index = round.queue[0];
  const card = index === undefined ? undefined : deck.cards[index];

  function answer(knew: boolean) {
    onRoundChange(answerCard(round, knew));
    setFlipped(false);
  }

  if (!card) {
    return (
      <div className="flex flex-col items-center gap-3 py-8 text-center">
        <p className="text-lg font-semibold text-ink">Все {total} карточек пройдены</p>
        <p className="text-sm text-ink-muted">
          С первого раза: {total - round.missed.length} из {total}.
        </p>
        <Button onClick={() => onRoundChange(startRound(total))}>
          <RotateCcw aria-hidden />
          Пройти ещё раз
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="font-mono text-xs text-ink-muted" role="status">
        Знаю: {round.known} из {total}
      </p>
      <div
        aria-live="polite"
        className="flex min-h-48 flex-col justify-center gap-4 rounded-2xl border border-line bg-surface-2 p-6 text-center"
      >
        <p className="text-lg text-ink">{card.question}</p>
        {flipped && <p className="border-t border-line pt-4 text-ink-muted">{card.answer}</p>}
      </div>
      {flipped ? (
        <div className="grid grid-cols-2 gap-3">
          <Button variant="secondary" onClick={() => answer(false)}>
            <X aria-hidden />
            Не знаю
          </Button>
          <Button onClick={() => answer(true)}>
            <Check aria-hidden />
            Знаю
          </Button>
        </div>
      ) : (
        <Button onClick={() => setFlipped(true)}>Показать ответ</Button>
      )}
    </div>
  );
}
