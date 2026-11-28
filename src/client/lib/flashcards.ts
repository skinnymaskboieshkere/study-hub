/** One pass over a deck: a card answered "не знаю" comes back until it is known. */
export interface Round {
  /** Card indexes still to answer; the first one is shown. */
  queue: number[];
  known: number;
  /** Cards that were not known at least once. */
  missed: number[];
}

export const startRound = (total: number): Round => ({
  queue: Array.from({ length: total }, (_, index) => index),
  known: 0,
  missed: [],
});

export function answerCard(round: Round, knew: boolean): Round {
  const [card, ...rest] = round.queue;
  if (card === undefined) return round;
  if (knew) return { ...round, queue: rest, known: round.known + 1 };
  const missed = round.missed.includes(card) ? round.missed : [...round.missed, card];
  return { ...round, queue: [...rest, card], missed };
}
