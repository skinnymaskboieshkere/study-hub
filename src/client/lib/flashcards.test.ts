import { describe, expect, it } from "vitest";
import { answerCard, startRound } from "./flashcards";

describe("flashcard round", () => {
  it("brings a card back at the end until it is known", () => {
    let round = startRound(3);
    expect(round.queue).toEqual([0, 1, 2]);
    round = answerCard(round, false);
    expect(round.queue).toEqual([1, 2, 0]);
    round = answerCard(round, true);
    round = answerCard(round, true);
    round = answerCard(round, true);
    expect(round.queue).toEqual([]);
    expect(round.known).toBe(3);
  });

  it("remembers each missed card once", () => {
    let round = startRound(2);
    round = answerCard(round, false);
    round = answerCard(round, false);
    round = answerCard(round, false);
    expect(round.missed).toEqual([0, 1]);
  });

  it("does nothing when the round is over", () => {
    const over = startRound(0);
    expect(answerCard(over, true)).toBe(over);
  });
});
