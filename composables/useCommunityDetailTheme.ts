import { computed, ref, watch, type Ref } from 'vue'
import { BASE_IMG } from '@/utils/ipConfig'
import {
  communityBackgroundImageCss,
  hasCommunityCustomStyle,
  parseEntityCustomStyle,
  type CommunityBackgroundMode,
  type CustomThemeEntity,
} from '@/utils/communityCustomStyle'

/** 详情页展示用主题（与衣柜 detail 的 customStyle 结构对齐） */
export type CommunityDetailThemeStyle = {
  background: string
  btnColor?: string
  backColor?: string
  back_mode?: CommunityBackgroundMode
  fontColor?: string
  back_opacity?: number
  btnFontColor?: string
  /** 背景图相对路径；无图则为空 */
  backgroundPath?: string | null
}

function parseHexRgb(color: string): { r: number; g: number; b: number } | null {
  if (!color || typeof color !== 'string') return null
  let hex = color.trim()
  if (hex.startsWith('#')) hex = hex.slice(1)
  if (/^[A-Fa-f0-9]{3}$/.test(hex)) {
    hex = hex.split('').map((c) => c + c).join('')
  }
  if (!/^[A-Fa-f0-9]{6}$/.test(hex)) return null
  return {
    r: Number.parseInt(hex.slice(0, 2), 16),
    g: Number.parseInt(hex.slice(2, 4), 16),
    b: Number.parseInt(hex.slice(4, 6), 16),
  }
}

function hexToRgba(color: string, opacity: number) {
  const alpha = Math.min(1, Math.max(0, opacity))
  const rgb = parseHexRgb(color)
  if (!rgb) return `rgba(255, 255, 255, ${alpha})`
  return `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${alpha})`
}

/** 半透明叠色（对齐 iOS ThemeConfig.composite） */
function compositeRgba(
  top: { r: number; g: number; b: number; a: number },
  bottom: { r: number; g: number; b: number; a: number },
): string {
  const outA = top.a + bottom.a * (1 - top.a)
  if (outA < 0.0001) return 'transparent'
  const r = Math.round((top.r * top.a + bottom.r * bottom.a * (1 - top.a)) / outA)
  const g = Math.round((top.g * top.a + bottom.g * bottom.a * (1 - top.a)) / outA)
  const b = Math.round((top.b * top.a + bottom.b * bottom.a * (1 - top.a)) / outA)
  const a = Math.round(outA * 1000) / 1000
  return `rgba(${r}, ${g}, ${b}, ${a})`
}

/**
 * 对齐 uniapp `buildListBoxSurfaceColor`：内容卡片底色 = backColor @ back_opacity。
 * 无 backColor 时用白底 + 透明度。
 * 注意：与页底同色时 item 会「融进」背景，列表卡请优先用 `buildElevatedListSurfaceColor`。
 */
export function buildJournalCardSurfaceColor(
  theme: CommunityDetailThemeStyle | null | undefined,
): string | null {
  if (!theme) return null
  if (!theme.backColor && !theme.backgroundPath) return null
  const opacity = Math.min(1, Math.max(0, theme.back_opacity ?? 1))
  if (theme.backColor) return hexToRgba(theme.backColor, opacity)
  return `rgba(255, 255, 255, ${Math.min(1, Math.max(0, opacity * 0.88))})`
}

/**
 * 对齐 iOS `ThemeConfig.listSurfaceColor` / `elevatedSurface`：
 * 在 backColor 上叠半透明白抬升，使列表 item 与页底（backColor@opacity）区分开。
 * - boost 0.10 → 主页帖子卡 / 定尾计划 item
 * - boost 0.16 → 顶栏 / Feed 条
 */
export function buildElevatedListSurfaceColor(
  theme: CommunityDetailThemeStyle | null | undefined,
  options?: { boost?: number; dark?: boolean },
): string | null {
  if (!theme) return null
  if (!theme.backColor && !theme.backgroundPath) return null
  const boost = options?.boost ?? 0.1
  const dark = options?.dark === true
  const backOpacity = Math.min(1, Math.max(0, theme.back_opacity ?? 1))
  const baseAlpha = Math.min(1, Math.max(0.28, backOpacity * 0.85))
  const liftAlpha = dark
    ? Math.min(0.28, 0.14 + boost)
    : Math.min(0.82, 0.52 + boost)
  const rgb = parseHexRgb(theme.backColor || '#ffffff') || { r: 255, g: 255, b: 255 }
  return compositeRgba(
    { r: 255, g: 255, b: 255, a: liftAlpha },
    { r: rgb.r, g: rgb.g, b: rgb.b, a: baseAlpha },
  )
}

function preloadImage(url: string): Promise<boolean> {
  if (!import.meta.client) return Promise.resolve(true)
  return new Promise((resolve) => {
    const img = new Image()
    let settled = false
    const done = (ok: boolean) => {
      if (settled) return
      settled = true
      resolve(ok)
    }
    img.onload = () => done(true)
    img.onerror = () => done(false)
    img.src = url
    // 已在缓存中时部分环境不会再触发 onload
    if (img.complete && img.naturalWidth > 0) done(true)
  })
}

/** 纯函数：从实体解析详情级主题（多卡片场景可按条调用，不必绑单一 Ref） */
export function resolveCommunityDetailTheme(
  entity: CustomThemeEntity | null | undefined,
): CommunityDetailThemeStyle | null {
  const parsed = parseEntityCustomStyle(entity)
  if (!hasCommunityCustomStyle(parsed)) return null

  const back = parsed.backColor || '#ffffff'
  const opacity = parsed.back_opacity ?? 1
  const colorLayer = hexToRgba(back, opacity)
  const bgPath = parsed.background?.trim() || null
  const background = bgPath
    ? `linear-gradient(${colorLayer}, ${colorLayer}), url(${BASE_IMG + bgPath}) ${communityBackgroundImageCss(parsed.back_mode)}`
    : colorLayer

  return {
    background,
    btnColor: parsed.btnColor || undefined,
    backColor: parsed.backColor || undefined,
    back_mode: parsed.back_mode,
    fontColor: parsed.fontColor || undefined,
    back_opacity: parsed.back_opacity,
    btnFontColor: parsed.btnFontColor || undefined,
    backgroundPath: bgPath,
  }
}

export function resolveCommunityDetailBtnStyle(
  theme: CommunityDetailThemeStyle | null | undefined,
): Record<string, string> {
  if (!theme) return {}
  const s: Record<string, string> = {}
  if (theme.btnColor) s.backgroundColor = theme.btnColor
  if (theme.btnFontColor) s.color = theme.btnFontColor
  return s
}

type PageBgStyle = {
  background?: string
  backgroundPosition: string
}

/** 详情页：从 custom_style（及衣柜顶层 background）解析页面背景、文字色与按钮色 */
export function useCommunityDetailTheme(detail: Ref<CustomThemeEntity | null | undefined>) {
  const customStyle = computed((): CommunityDetailThemeStyle | null =>
    resolveCommunityDetailTheme(detail.value),
  )

  const customBtnStyle = computed(() => resolveCommunityDetailBtnStyle(customStyle.value))

  const hasCustomBtnBg = computed(() => Boolean(customStyle.value?.btnColor))
  const hasCustomBtnFont = computed(() => Boolean(customStyle.value?.btnFontColor))
  const hasAnyCustomBtnTheme = computed(
    () => hasCustomBtnBg.value || hasCustomBtnFont.value
  )

  /**
   * 已就绪的背景样式：有背景图时先预加载，完成后再替换，
   * 避免切换衣柜时闪一下空白/半加载图。
   */
  const displayedBgStyle = ref<PageBgStyle | null>(null)
  const displayedBgKey = ref('')
  let bgLoadGen = 0

  watch(
    () => detail.value,
    async (entity) => {
      const gen = ++bgLoadGen
      const theme = resolveCommunityDetailTheme(entity)

      if (!theme) {
        if (gen !== bgLoadGen) return
        displayedBgStyle.value = null
        displayedBgKey.value = ''
        return
      }

      const bgPath = theme.backgroundPath?.trim() || ''
      if (!bgPath) {
        if (gen !== bgLoadGen) return
        displayedBgStyle.value = {
          background: theme.background,
          backgroundPosition: 'center',
        }
        displayedBgKey.value = ''
        return
      }

      const url = BASE_IMG + bgPath
      const nextStyle: PageBgStyle = {
        background: theme.background,
        backgroundPosition: 'center',
      }

      // 同一张图：只刷新色层，不重载
      if (displayedBgKey.value === url) {
        if (gen !== bgLoadGen) return
        displayedBgStyle.value = nextStyle
        return
      }

      await preloadImage(url)
      if (gen !== bgLoadGen) return
      displayedBgStyle.value = nextStyle
      displayedBgKey.value = url
    },
    { immediate: true, deep: true },
  )

  const pageBackgroundStyle = computed(() => displayedBgStyle.value ?? {})

  // 仅在配置了 fontColor 时写入；勿用 inherit 内联覆盖 text-qhx-text，
  // 否则 iOS 暗色下会继承 UA 默认浅色字，把衣柜字色一起改掉
  const pageContentStyle = computed(() => {
    const fontColor = customStyle.value?.fontColor
    return fontColor ? { color: fontColor } : {}
  })

  return {
    customStyle,
    customBtnStyle,
    hasCustomBtnBg,
    hasCustomBtnFont,
    hasAnyCustomBtnTheme,
    pageBackgroundStyle,
    pageContentStyle,
  }
}

/**
 * 手账本轮播 / 书架 / 列表：文字/按钮 token + 内容卡表面 CSS 变量。
 * --paper-sheet 对齐 uniapp 内容卡片（backColor @ back_opacity）。
 */
export function buildJournalThemeTokenStyle(
  theme: CommunityDetailThemeStyle | null | undefined,
): Record<string, string> | undefined {
  if (!theme) return undefined
  const style: Record<string, string> = {}
  if (theme.fontColor) {
    style.color = theme.fontColor
    style['--ink-primary'] = theme.fontColor
    style['--ink-secondary'] = theme.fontColor
    style['--ink-muted'] = theme.fontColor
    style['--ink-faint'] = theme.fontColor
  }
  if (theme.btnColor) {
    style['--seal-red'] = theme.btnColor
    style['--accent-warm'] = theme.btnColor
    style['--accent-soft'] = theme.btnColor
  }
  const surface = buildJournalCardSurfaceColor(theme)
  if (surface) {
    const back = theme.backColor || '#ffffff'
    const opacity = Math.min(1, Math.max(0, theme.back_opacity ?? 1))
    style['--paper-bg'] = hexToRgba(back, opacity)
    style['--paper-sheet'] = surface
    style['--paper-raised'] = surface
    style['--paper-dent'] = hexToRgba(back, Math.min(1, Math.max(0.12, opacity * 0.72)))
  }
  return Object.keys(style).length ? style : undefined
}
