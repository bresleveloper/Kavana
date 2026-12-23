// kavana:unit interface:I_GameEnd
// kavana:clause about
/** What a game says when it is over. */
// kavana:end
export interface I_GameEnd {
  // kavana:clause signal:gameOver
  /** A game ended and its score was saved. points is its score, name is who played. */
  gameOver(points: number, name: string): void
  // kavana:end
}

/** The names of the signals, for code that needs them while the page runs. */
export const I_GameEndSignals = ['gameOver'] as const
