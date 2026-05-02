import { create } from 'zustand'
import { Command } from '@/types/command'
import { MAX_HISTORY_STEPS } from '@/types/table'

interface HistoryState {
  historyStacks: Record<string, Command[]>
  redoStacks: Record<string, Command[]>
  activeSheetId: string

  pushCommand: (command: Command) => void
  undo: () => void
  redo: () => void
  canUndo: () => boolean
  canRedo: () => boolean
  switchHistoryContext: (sheetId: string) => void
  getUndoStack: () => Command[]
  getRedoStack: () => Command[]
}

export const useHistoryStore = create<HistoryState>((set, get) => ({
  historyStacks: {},
  redoStacks: {},
  activeSheetId: '',

  pushCommand: (command) => {
    const { activeSheetId, historyStacks, redoStacks } = get()
    const stack = [...(historyStacks[activeSheetId] || []), command]
    if (stack.length > MAX_HISTORY_STEPS) {
      stack.shift()
    }
    set({
      historyStacks: { ...historyStacks, [activeSheetId]: stack },
      redoStacks: { ...redoStacks, [activeSheetId]: [] },
    })
  },

  undo: () => {
    const { activeSheetId, historyStacks, redoStacks } = get()
    const stack = historyStacks[activeSheetId] || []
    if (stack.length === 0) return
    const command = stack[stack.length - 1]
    command.undo()
    set({
      historyStacks: { ...historyStacks, [activeSheetId]: stack.slice(0, -1) },
      redoStacks: { ...redoStacks, [activeSheetId]: [...(redoStacks[activeSheetId] || []), command] },
    })
  },

  redo: () => {
    const { activeSheetId, historyStacks, redoStacks } = get()
    const stack = redoStacks[activeSheetId] || []
    if (stack.length === 0) return
    const command = stack[stack.length - 1]
    command.execute()
    set({
      redoStacks: { ...redoStacks, [activeSheetId]: stack.slice(0, -1) },
      historyStacks: { ...historyStacks, [activeSheetId]: [...(historyStacks[activeSheetId] || []), command] },
    })
  },

  canUndo: () => {
    const { activeSheetId, historyStacks } = get()
    return (historyStacks[activeSheetId] || []).length > 0
  },

  canRedo: () => {
    const { activeSheetId, redoStacks } = get()
    return (redoStacks[activeSheetId] || []).length > 0
  },

  switchHistoryContext: (sheetId) => {
    set({ activeSheetId: sheetId })
  },

  getUndoStack: () => {
    const { activeSheetId, historyStacks } = get()
    return historyStacks[activeSheetId] || []
  },

  getRedoStack: () => {
    const { activeSheetId, redoStacks } = get()
    return redoStacks[activeSheetId] || []
  },
}))
