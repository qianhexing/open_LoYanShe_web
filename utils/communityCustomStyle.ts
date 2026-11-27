/** 背景图显示：平铺 / 拉伸填充 / 居中完整显示 */
export type CommunityBackgroundMode = 'tile' | 'cover' | 'contain'

/** 社区帖子自定义主题（存于 Community.custom_style JSON 对象） */
export interface CommunityCustomStyle {
  btnColor: string | null
  btnFontColor: string | null
  fontColor: string | null
  backColor: string | null
  back_mode: CommunityBackgroundMode
  back_opacity: number
  /** 背景图路径（相对 BASE_IMG） */
  background: string | null
}

/** 兼容历史 boolean：false=平铺，true=拉伸 */
export function normalizeCommunityBackgroundMode(raw: unknown): CommunityBackgroundMode {
  if (raw === true || raw === 'cover' || raw === 1) return 'cover'
  if (raw === 'contain' || raw === 2) return 'contain'
  return 'tile'
}

/** 背景图 layer 的 background 简写（position/size/repeat） */
export function communityBackgroundImageCss(mode: CommunityBackgroundMode): string {
  switch (mode) {
    case 'cover':
      return 'center/cover no-repeat'
    case 'contain':
      return 'center/contain no-repeat'
    default:
      return 'repeat'
  }
}

export function createDefaultCommunityCustomStyle(): CommunityCustomStyle {
  return {
    btnColor: null,
    btnFontColor: null,
    fontColor: null,
    backColor: null,
    back_mode: 'tile',
    back_opacity: 1,
    background: null
  }
}

/** 从 API 返回的 custom_style（对象或 JSON 字符串）解析为表单结构 */
export function parseCommunityCustomStyle(
  raw: Record<string, unknown> | string | null | undefined
): CommunityCustomStyle {
  const defaults = createDefaultCommunityCustomStyle()
  if (raw == null) return defaults

  let obj: Record<string, unknown>
  if (typeof raw === 'string') {
    try {
      obj = JSON.parse(raw) as Record<string, unknown>
    } catch {
      return defaults
    }
  } else {
    obj = raw
  }

  return {
    btnColor: typeof obj.btnColor === 'string' ? obj.btnColor : null,
    btnFontColor: typeof obj.btnFontColor === 'string' ? obj.btnFontColor : null,
    fontColor: typeof obj.fontColor === 'string' ? obj.fontColor : null,
    backColor: typeof obj.backColor === 'string' ? obj.backColor : null,
    back_mode: normalizeCommunityBackgroundMode(obj.back_mode),
    back_opacity: (() => {
      const n = typeof obj.back_opacity === 'number'
        ? obj.back_opacity
        : typeof obj.back_opacity === 'string'
          ? Number.parseFloat(obj.back_opacity)
          : NaN
      return Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : defaults.back_opacity
    })(),
    background: typeof obj.background === 'string' ? obj.background : null
  }
}

/** 提交前格式化为 JSON 对象（与衣柜 custom_style 字段结构一致） */
export function serializeCommunityCustomStyle(
  style: CommunityCustomStyle
): Record<string, unknown> {
  return {
    btnColor: style.btnColor,
    btnFontColor: style.btnFontColor,
    fontColor: style.fontColor,
    backColor: style.backColor,
    back_mode: style.back_mode,
    back_opacity: style.back_opacity,
    background: style.background
  }
}

/** 从模版 json_data 解析社区自定义主题；缺少或无效时抛出 */
export function parseCommunityCustomStyleFromTemplateJsonData(
  jsonData: unknown
): CommunityCustomStyle {
  if (jsonData == null) {
    throw new Error('模版缺少 json_data')
  }
  if (typeof jsonData !== 'object' || Array.isArray(jsonData)) {
    throw new Error('模版 json_data 格式无效')
  }
  return parseCommunityCustomStyle(jsonData as Record<string, unknown>)
}

/** 从实体解析自定义主题（兼容衣柜顶层 background 字段） */
export type CustomThemeEntity = {
  custom_style?: Record<string, unknown> | string | null
  background?: string | null
}

export function parseEntityCustomStyle(
  entity: CustomThemeEntity | null | undefined
): CommunityCustomStyle {
  const parsed = parseCommunityCustomStyle(entity?.custom_style)
  if (!parsed.background && typeof entity?.background === 'string' && entity.background) {
    parsed.background = entity.background
  }
  return parsed
}

/** 是否配置了任意自定义主题项 */
export function hasCommunityCustomStyle(style: CommunityCustomStyle): boolean {
  return !!(
    style.btnColor ||
    style.btnFontColor ||
    style.fontColor ||
    style.backColor ||
    style.background ||
    style.back_opacity !== 1 ||
    style.back_mode !== 'tile'
  )
}

/**
 * 从用户 message_config.custom_style 解析全局主题；无有效配置时返回 null。
 * 用于手账本列表（书架）及默认「手账列表」。
 */
export function resolveUserGlobalCustomStyle(
  messageConfig: Record<string, unknown> | string | null | undefined,
): Record<string, unknown> | null {
  let mc: Record<string, unknown> = {}
  if (typeof messageConfig === 'string') {
    try {
      mc = JSON.parse(messageConfig) as Record<string, unknown>
    } catch {
      return null
    }
  } else if (messageConfig && typeof messageConfig === 'object' && !Array.isArray(messageConfig)) {
    mc = messageConfig
  } else {
    return null
  }
  const parsed = parseCommunityCustomStyle(
    mc.custom_style as Record<string, unknown> | string | null | undefined,
  )
  if (!hasCommunityCustomStyle(parsed)) return null
  return serializeCommunityCustomStyle(parsed)
}
