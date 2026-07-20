import { create } from 'zustand'
import type { Toast } from '../types'

const TOAST_DURATION = 4200

let nextId = 0

interface ToastState {
  toasts: Toast[]
  push: (toast: Omit<Toast, 'id'>) => void
  dismiss: (id: number) => void
}

export const useToastStore = create<ToastState>((set, get) => ({
  toasts: [],
  push: (toast) => {
    const id = ++nextId
    set((s) => ({ toasts: [...s.toasts, { ...toast, id }] }))
    setTimeout(() => get().dismiss(id), TOAST_DURATION)
  },
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}))

/** Toast from anywhere — mutation callbacks, stores, lib code. */
export function pushToast(toast: Omit<Toast, 'id'>): void {
  useToastStore.getState().push(toast)
}
