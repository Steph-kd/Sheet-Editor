import type { CellData, CharFormats, ParagraphFormats, RichTextSegment } from './table'

export interface Command {
  execute(): void
  undo(): void
  description: string
}

export interface DialogState {
  title: string
  message: string
  onConfirm: () => void
  onCancel?: () => void
}
