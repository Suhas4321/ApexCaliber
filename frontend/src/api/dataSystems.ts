import { request } from './client'
import type { DsChapter, DsPace, DsPaceSummary, DsPattern, DsPatternSummary } from './dataSystemsTypes'

/** Read-only data-systems views. Progress comes from the server only (one source). */
export const dataSystemsApi = {
  paces: () => request<DsPaceSummary[]>('/api/data-systems/paces'),
  pace: (id: string) => request<DsPace>(`/api/data-systems/paces/${id}`),
  patterns: () => request<DsPatternSummary[]>('/api/data-systems/patterns'),
  pattern: (id: string) => request<DsPattern>(`/api/data-systems/patterns/${id}`),
  chapters: () => request<DsChapter[]>('/api/data-systems/chapters'),
}
