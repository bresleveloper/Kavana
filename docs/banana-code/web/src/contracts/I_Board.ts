// kavana:unit interface:I_Board
// kavana:clause about
/** Something that shows numbers of the scores and the ratings. */
// kavana:end
export interface I_Board {
  // kavana:clause signal:changed
  /** A score or a rating was saved, so the numbers on show are old. */
  changed(): void
  // kavana:end
}

/** The names of the signals, for code that needs them while the page runs. */
export const I_BoardSignals = ['changed'] as const
