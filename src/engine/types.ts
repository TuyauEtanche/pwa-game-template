/** The contract between the engine and a game. A new game implements GameModule in src/game/. */
export type Phase = 'ready' | 'playing' | 'over'

export interface SaveSpec<S> {
  version: number
  initial(): S
  /** migrations[n - 1] turns schema version n into n + 1, so there are version - 1 of them */
  migrations: ReadonlyArray<(data: unknown) => unknown>
  isValid(data: unknown): data is S
}

export interface Host<S> {
  readSave(): S
  writeSave(next: S): void
  beep(frequency: number, seconds: number): void
}

export interface Game {
  readonly phase: Phase
  resize(width: number, height: number): void
  update(seconds: number): void
  pointerDown(x: number, y: number): void
  render(ctx: CanvasRenderingContext2D): void
}

export interface GameModule<S> {
  saveSpec: SaveSpec<S>
  create(host: Host<S>): Game
  /** One line about the save, shown in the menu */
  summary(save: S): string
}
