import type { AlbumScoreLabel } from '@/types/api'
import { clampUserLibraryScore, getScoreCaption } from '@/utils/libraryScore'

/** 解析成就簿 json_data.score_labels；无效则返回空数组 */
export function parseAlbumScoreLabels(
  jsonData: unknown,
): AlbumScoreLabel[] {
  if (!jsonData || typeof jsonData !== 'object') return []
  const raw = (jsonData as Record<string, unknown>).score_labels
  if (!Array.isArray(raw)) return []
  return raw
    .map((item) => {
      if (!item || typeof item !== 'object') return null
      const row = item as Record<string, unknown>
      const min = Number(row.min)
      const max = Number(row.max)
      const name = String(row.name ?? '').trim()
      if (!Number.isFinite(min) || !Number.isFinite(max) || !name) return null
      return { min, max, name }
    })
    .filter((x): x is AlbumScoreLabel => !!x)
}

/**
 * 按分值取档名称。
 * 优先匹配 album json_data.score_labels（min <= score < max，最后一档含 max）；
 * 无配置时回退图鉴默认评语。
 */
export function getAlbumScoreCaption(
  score: number,
  labels?: AlbumScoreLabel[] | null,
): string {
  const n = Number(score)
  if (!Number.isFinite(n) || n < 1) return ''
  const list = labels || []
  if (list.length) {
    const sorted = [...list].sort((a, b) => a.min - b.min)
    for (let i = 0; i < sorted.length; i++) {
      const item = sorted[i]
      const isLast = i === sorted.length - 1
      if (n >= item.min && (isLast ? n <= item.max : n < item.max)) {
        return item.name
      }
    }
    // 落在区间外：取最近档
    if (n < sorted[0].min) return sorted[0].name
    return sorted[sorted.length - 1].name
  }
  return getScoreCaption(clampUserLibraryScore(n))
}
