import type { SaveSpec } from '../engine/types'

export interface Save {
  bestScore: number
  rounds: number
}

const isCount = (value: unknown) => Number.isInteger(value) && (value as number) >= 0

export const saveSpec: SaveSpec<Save> = {
  version: 2,
  initial: () => ({ bestScore: 0, rounds: 0 }),
  migrations: [
    // 1 -> 2: { best } became { bestScore, rounds }
    data => ({ bestScore: (data as { best?: unknown } | null)?.best, rounds: 0 }),
  ],
  isValid: (data): data is Save => {
    const save = data as Partial<Save> | null
    return isCount(save?.bestScore) && isCount(save?.rounds)
  },
}
