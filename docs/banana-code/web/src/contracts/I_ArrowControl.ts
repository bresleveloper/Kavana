// kavana:unit interface:I_ArrowControl
// kavana:clause about
/** Directional control, like the arrow keys on a keyboard. */
// kavana:end
export interface I_ArrowControl {
  // kavana:clause signal:pressUp
  /** Up was pressed and released. duration is how long it was held. */
  pressUp(duration: number): void
  // kavana:end
  // kavana:clause signal:pressDown
  /** Down was pressed and released. duration is how long it was held. */
  pressDown(duration: number): void
  // kavana:end
  // kavana:clause signal:pressLeft
  /** Left was pressed and released. duration is how long it was held. */
  pressLeft(duration: number): void
  // kavana:end
  // kavana:clause signal:pressRight
  /** Right was pressed and released. duration is how long it was held. */
  pressRight(duration: number): void
  // kavana:end
}

/** The names of the signals, for code that needs them while the page runs. */
export const I_ArrowControlSignals = ['pressUp', 'pressDown', 'pressLeft', 'pressRight'] as const
