import { createContext, useContext } from 'react'

export interface DialogOperationState {
  busy: boolean
  setBusy: (busy: boolean) => void
}

export const DialogOperationContext = createContext<DialogOperationState | null>(null)

export function useDialogOperation() {
  return useContext(DialogOperationContext)
}
