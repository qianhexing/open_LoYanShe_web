import { openInNativeShell } from '@/utils/nativeShell'
import { LANG_STORAGE_KEY, normalizeAppLocale } from '@/stores/language'

/** 小工具静态容器（独立项目） */
export const MINI_TOOL_CONTAINER_BASE = 'https://lolitalibrary.com/pc/tool/'

function resolveMiniToolLang(): string {
  try {
    if (typeof useLanguageStore === 'function') {
      const locale = useLanguageStore().locale
      if (locale) return normalizeAppLocale(locale)
    }
  } catch {
    /* Pinia 未就绪 */
  }
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const stored = localStorage.getItem(LANG_STORAGE_KEY)
      if (stored) return normalizeAppLocale(stored)
    }
  } catch {
    /* private mode */
  }
  try {
    const q = new URLSearchParams(window.location.search)
    const fromQuery = q.get('lang') || q.get('locale')
    if (fromQuery) return normalizeAppLocale(fromQuery)
  } catch {
    /* ignore */
  }
  return 'zh'
}

function resolveMiniToolToken(): string {
  try {
    if (typeof useUserStore === 'function') {
      const fromStore = useUserStore().token
      if (fromStore) return String(fromStore)
    }
  } catch {
    /* Pinia 未就绪 */
  }
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      // 站内登录态 key 为 token；容器侧也会回退读 lolita_token / javaToken
      const raw =
        localStorage.getItem('token') ||
        localStorage.getItem('lolita_token') ||
        localStorage.getItem('javaToken') ||
        ''
      if (!raw) return ''
      // javaToken 可能被 JSON.stringify 成带引号字符串
      if (
        (raw.startsWith('"') && raw.endsWith('"')) ||
        (raw.startsWith("'") && raw.endsWith("'"))
      ) {
        try {
          const parsed = JSON.parse(raw)
          if (typeof parsed === 'string' && parsed.trim()) return parsed.trim()
        } catch {
          /* keep raw */
        }
      }
      return raw.trim()
    }
  } catch {
    /* private mode */
  }
  return ''
}

export function buildMiniToolUrl(toolId: number): string {
  const u = new URL(MINI_TOOL_CONTAINER_BASE)
  u.searchParams.set('id', String(toolId))
  u.searchParams.set('lang', resolveMiniToolLang())
  // 容器依赖 URL ?token= 写入 iframe；仅靠同源 localStorage 在 App 新 WebView 里经常拿不到
  const token = resolveMiniToolToken()
  if (token) u.searchParams.set('token', token)
  return u.toString()
}

type UniNavigate = {
  navigateTo?: (opts: { url: string; fail?: (err?: unknown) => void }) => void
}

/**
 * UniApp outerLink2 / 鸿蒙·iOS Outlink / 浏览器新开。
 * 明文传 url，不要 encodeURIComponent（uni-webview-js 会再 encodeURI）。
 */
export function openMiniToolUrl(
  toolId: number,
  opts: {
    uni?: UniNavigate | null
    /** @deprecated 已统一走 nativeShell MessagePort，可省略 */
    port?: { postMessage: (data: unknown) => void } | null
  } = {}
): void {
  if (!Number.isFinite(toolId) || toolId <= 0) return
  openInNativeShell(buildMiniToolUrl(toolId), { uni: opts.uni })
}
