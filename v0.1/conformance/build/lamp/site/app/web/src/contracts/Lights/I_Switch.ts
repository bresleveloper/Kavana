// kavana:unit interface:Lights.I_Switch
// kavana:clause about
/** Turns something on and off. */
// kavana:end
export interface I_Switch {
  // kavana:clause signal:turnOn
  turnOn(): void
  // kavana:end
  // kavana:clause signal:turnOff
  turnOff(): void
  // kavana:end
  // kavana:clause signal:dim
  /** level is from 0 to 100. */
  dim(level: number): void
  // kavana:end
}

/** The names of the signals, for code that needs them while the page runs. */
export const I_SwitchSignals = ['turnOn', 'turnOff', 'dim'] as const
