import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export interface StoredRelay {
  /** full tx hash */
  hash: string
  sequence: string
  route: string
  amount: string
  gasFee: string
  timeMs: number
  durationMs: number
  link: string
}

const MAX_ENTRIES = 50

interface HistoryState {
  entries: StoredRelay[]
  add: (entry: StoredRelay) => void
}

export const useHistoryStore = create<HistoryState>()(
  persist(
    (set) => ({
      entries: [],
      add: (entry) => set((s) => ({ entries: [entry, ...s.entries].slice(0, MAX_ENTRIES) })),
    }),
    { name: 'relayr-history' },
  ),
)
