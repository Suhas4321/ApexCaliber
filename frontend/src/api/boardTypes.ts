import type { SystemFigure } from './learningTypes'

/** One Excalidraw element as it is saved. Only these fields matter to us. */
export type SceneElement = { id: string; type: string; version?: number; isDeleted?: boolean } & Record<string, unknown>
export type Scene = SceneElement[]

export type BoardSummary = { id: string; title: string; question: string; lesson: string; started: boolean; answered: boolean }
export type BoardSaved = { scene: Scene | null; first_scene: Scene | null; points: number[]; opened_at: string | null; updated_at: string }
/** Fields left out stay as they are. `first_scene` counts only the first time. */
export type BoardSaveBody = { scene?: Scene; points?: number[]; answered?: boolean; first_scene?: Scene }
export type DesignBoard = {
  id: string; title: string; lesson: string; question: string
  replies: string[]; answer: SystemFigure; points: string[]; say: string
  saved: BoardSaved | null
}
