/**
 * 选图结果汇总与提示。
 *
 * 选图过程中各环节（预检、格式闸门、压缩、实况视频、张数上限、拖拽拉取）把问题和
 * 动作写入 {@link PickReport}，选完后由 {@link flushPickReport} 统一弹出提示：
 * 同类问题合并为一条，带上文件名与具体原因。
 */
import { showToast, type ToastColor } from '@/utils/qhxToast'

export type PickIssueKey =
  | 'empty'
  | 'unreadable'
  | 'unsupported'
  | 'heic_failed'
  | 'decode_failed'
  | 'canvas_unsupported'
  | 'convert_failed'
  | 'unknown'
  | 'live_not_allowed'
  | 'live_too_long'
  | 'live_format'
  | 'live_decode'
  | 'over_limit'
  | 'drop_fetch_failed'
  | 'drop_not_image'

export interface PickIssue {
  key: PickIssueKey
  /** 文件名；缺省时用通用占位 */
  name?: string
  /** 计数（over_limit 表示超出的张数），默认 1 */
  count?: number
  /** 技术细节（unknown） */
  detail?: string
  /** 视频时长上限（秒） */
  sec?: number
  /** 视频实际时长（秒） */
  duration?: number
  /** 张数上限 */
  max?: number
}

export interface PickReport {
  issues: PickIssue[]
  /** HEIC / 其它非 JPG 格式已转为 JPG 的文件名 */
  converted: string[]
  /** 后缀与实际格式不一致、已自动修正的文件名 */
  renamed: string[]
  /** 已压缩的张数与节省的字节数 */
  compressed: { count: number; saved: number }
  /** 压缩失败、仍使用原图的文件名 */
  compressFailed: string[]
}

export type PickTranslate = (key: string, named?: Record<string, string | number>) => string

/** 同一类问题若各自带有不同细节，则逐条提示而不合并 */
const PER_ITEM_KEYS = new Set<PickIssueKey>(['live_too_long', 'unknown'])

const ISSUE_TONE: Record<PickIssueKey, ToastColor> = {
  empty: 'red',
  unreadable: 'red',
  unsupported: 'red',
  heic_failed: 'red',
  decode_failed: 'red',
  canvas_unsupported: 'red',
  convert_failed: 'red',
  unknown: 'red',
  live_not_allowed: 'orange',
  live_too_long: 'orange',
  live_format: 'red',
  live_decode: 'red',
  over_limit: 'orange',
  drop_fetch_failed: 'red',
  drop_not_image: 'orange',
}

export function createPickReport(): PickReport {
  return {
    issues: [],
    converted: [],
    renamed: [],
    compressed: { count: 0, saved: 0 },
    compressFailed: [],
  }
}

export function formatPickSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

/**
 * 弹出汇总提示。
 * @param added 实际加入预览的张数
 * @param total 本次参与选择的文件数（用于计算未添加的张数）
 */
export function flushPickReport(
  report: PickReport,
  opts: { t: PickTranslate; added: number; total: number },
): void {
  const { t, added, total } = opts
  const fallbackName = t('qhx.imagePicker.image')
  const sep = t('qhx.imagePicker.names_sep')

  const joinNames = (names: string[]): string => {
    const list = [...new Set(names.map((n) => n || fallbackName))]
    if (list.length <= 3) return list.join(sep)
    const more = t('qhx.imagePicker.names_more', { count: list.length - 3 })
    return `${list.slice(0, 3).join(sep)} ${more}`
  }

  // 1. 失败 / 未添加的问题
  const groups = new Map<PickIssueKey, PickIssue[]>()
  for (const issue of report.issues) {
    const list = groups.get(issue.key) ?? []
    list.push(issue)
    groups.set(issue.key, list)
  }
  for (const [key, items] of groups) {
    const chunks = PER_ITEM_KEYS.has(key) ? items.map((i) => [i]) : [items]
    for (const chunk of chunks) {
      const first = chunk[0]
      const vars: Record<string, string | number> = {
        names: joinNames(chunk.map((i) => i.name ?? '')),
        count: chunk.reduce((n, i) => n + (i.count ?? 1), 0),
      }
      if (first.detail) vars.detail = first.detail
      if (first.sec != null) vars.sec = first.sec
      if (first.duration != null) vars.duration = first.duration.toFixed(1)
      if (first.max != null) vars.max = first.max
      showToast({
        title: t(`qhx.imagePicker.issue.${key}.title`, vars),
        description: t(`qhx.imagePicker.issue.${key}.desc`, vars),
        color: ISSUE_TONE[key],
      })
    }
  }

  // 2. 自动处理的结果（不影响添加，仅告知）
  if (report.converted.length) {
    showToast({
      title: t('qhx.imagePicker.notice.converted.title'),
      description: t('qhx.imagePicker.notice.converted.desc', {
        names: joinNames(report.converted),
        count: report.converted.length,
      }),
      color: 'blue',
    })
  }
  if (report.renamed.length) {
    showToast({
      title: t('qhx.imagePicker.notice.renamed.title'),
      description: t('qhx.imagePicker.notice.renamed.desc', {
        names: joinNames(report.renamed),
      }),
      color: 'blue',
    })
  }
  if (report.compressed.count) {
    showToast({
      title: t('qhx.imagePicker.notice.compressed.title'),
      description: t('qhx.imagePicker.notice.compressed.desc', {
        count: report.compressed.count,
        saved: formatPickSize(report.compressed.saved),
      }),
      color: 'blue',
    })
  }
  if (report.compressFailed.length) {
    showToast({
      title: t('qhx.imagePicker.notice.compress_failed.title'),
      description: t('qhx.imagePicker.notice.compress_failed.desc', {
        names: joinNames(report.compressFailed),
      }),
      color: 'amber',
    })
  }

  // 3. 多选时部分成功：给出总览
  const failed = total - added
  if (added > 0 && failed > 0 && report.issues.length > 0) {
    showToast({
      title: t('qhx.imagePicker.partial.title'),
      description: t('qhx.imagePicker.partial.desc', { added, failed }),
      color: 'orange',
    })
  }
}
