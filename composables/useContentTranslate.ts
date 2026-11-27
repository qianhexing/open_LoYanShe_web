import type { ContentI18nFields } from '@/types/api'
import {
  ContentI18nPkType,
  translateContent,
  type ContentI18nPkTypeValue,
  type ContentI18nTranslateResult,
} from '@/api/content_i18n'

export type ContentI18nPayload = Record<string, string>

/** 与后端 normalizePopularLang 大致对齐：en-US → en */
export function normalizeContentLang(raw: string | null | undefined, fallback = 'zh'): string {
  const s = String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/_/g, '-')
  if (!s) return fallback
  const base = s.split('-')[0] || s
  if (base === 'zh' || s.startsWith('zh')) return 'zh'
  if (base === 'en') return 'en'
  if (base === 'ja' || base === 'jp') return 'ja'
  return base
}

/**
 * 帖子/评论统一：只看 display_lang 与当前 UI 语种是否一致。
 * display_lang 由后端写入（有译文=目标语，无译文=原文语种）。
 */
export function contentNeedsTranslate(
  meta: ContentI18nFields | null | undefined,
  uiLang: string
): boolean {
  if (!meta) return false
  const displayLang = normalizeContentLang(meta.display_lang)
  const requestLang = normalizeContentLang(uiLang)
  return displayLang !== requestLang
}

/**
 * 当前展示的是译文（相对原文语种），应显示「原文」。
 * 与 needsTranslate 互斥：译文时 display_lang≈UI 语；原文异语时才需要「翻译」。
 */
export function contentShowingTranslation(
  meta: ContentI18nFields | null | undefined
): boolean {
  if (!meta) return false
  if (meta.has_i18n) return true
  const contentLangRaw = meta.content_lang || meta.lang
  if (contentLangRaw == null || String(contentLangRaw).trim() === '') {
    return false
  }
  const contentLang = normalizeContentLang(contentLangRaw)
  const displayLang = normalizeContentLang(meta.display_lang, contentLang)
  return displayLang !== contentLang
}

/** 点译成功后统一回写 i18n 标记（帖子/评论共用） */
export function applyTranslateMeta(
  meta: ContentI18nFields,
  lang: string
): void {
  const next = normalizeContentLang(lang)
  meta.has_i18n = true
  meta.i18n_lang = next
  meta.display_lang = next
}

/** 切回原文后回写标记 */
export function applyOriginalMeta(meta: ContentI18nFields): void {
  const origin = normalizeContentLang(meta.content_lang || meta.lang)
  meta.has_i18n = false
  meta.i18n_lang = null
  meta.display_lang = origin
}

/** 翻译请求的原文语种：帖子/评论统一取 content_lang */
export function resolveSourceLang(
  meta: ContentI18nFields | null | undefined
): string | undefined {
  if (!meta) return undefined
  const raw = meta.content_lang || meta.lang
  if (raw == null || String(raw).trim() === '') return undefined
  return normalizeContentLang(raw)
}

function snapshotPayload(
  item: Record<string, unknown>,
  fields: string[]
): ContentI18nPayload {
  const out: ContentI18nPayload = {}
  for (const key of fields) {
    const val = item[key]
    if (typeof val === 'string') out[key] = val
  }
  return out
}

function applyPayload(
  item: Record<string, unknown>,
  payload: ContentI18nPayload,
  fields: string[]
): void {
  for (const key of fields) {
    if (typeof payload[key] === 'string') {
      item[key] = payload[key]
    }
  }
}

export function useContentTranslate() {
  const languageStore = useLanguageStore()
  const translating = ref(false)

  const uiLang = computed(() => normalizeContentLang(languageStore.locale))

  function needsTranslate(meta: ContentI18nFields | null | undefined) {
    return contentNeedsTranslate(meta, uiLang.value)
  }

  function showingTranslation(meta: ContentI18nFields | null | undefined) {
    return contentShowingTranslation(meta)
  }

  async function runTranslate(options: {
    pkType: ContentI18nPkTypeValue | number
    pkId: number
    /** 目标语；默认当前 UI 语种。切回原文时传 content_lang */
    lang?: string
    force?: boolean
    sourceLang?: string
  }): Promise<ContentI18nTranslateResult | null> {
    const pkId = Number(options.pkId)
    if (!Number.isFinite(pkId) || pkId <= 0) return null
    if (translating.value) return null
    translating.value = true
    try {
      return await translateContent({
        pk_type: options.pkType,
        pk_id: pkId,
        lang: normalizeContentLang(options.lang ?? uiLang.value),
        force: options.force,
        source_lang: options.sourceLang,
      })
    } finally {
      translating.value = false
    }
  }

  return {
    uiLang,
    translating,
    needsTranslate,
    showingTranslation,
    runTranslate,
    applyTranslateMeta,
    applyOriginalMeta,
    resolveSourceLang,
    ContentI18nPkType,
  }
}

/**
 * 帖子/评论：翻译 ↔ 原文切换（带本地缓存，避免反复请求）。
 * fields 为要替换的正文键，如帖子 ['title','content']、评论 ['comment_content']。
 */
export function useContentI18nActions(options: {
  getItem: () => (ContentI18nFields & Record<string, unknown>) | null | undefined
  pkType: ContentI18nPkTypeValue | number
  getPkId: () => number
  fields: string[]
}) {
  const {
    needsTranslate,
    showingTranslation,
    runTranslate,
    translating,
    applyTranslateMeta,
    applyOriginalMeta,
    resolveSourceLang,
    uiLang,
  } = useContentTranslate()

  const originPayload = ref<ContentI18nPayload | null>(null)
  const translatedPayload = ref<ContentI18nPayload | null>(null)

  const showTranslateBtn = computed(() => needsTranslate(options.getItem()))
  const showOriginalBtn = computed(() => showingTranslation(options.getItem()))

  async function onTranslate(e?: Event) {
    e?.stopPropagation?.()
    const item = options.getItem()
    if (!item) return
    const pkId = options.getPkId()
    if (!pkId) return

    if (translatedPayload.value) {
      applyPayload(item, translatedPayload.value, options.fields)
      applyTranslateMeta(item, uiLang.value)
      return
    }

    if (!showingTranslation(item) && !originPayload.value) {
      originPayload.value = snapshotPayload(item, options.fields)
    }

    try {
      const result = await runTranslate({
        pkType: options.pkType,
        pkId,
        sourceLang: resolveSourceLang(item),
      })
      if (!result?.payload) return
      applyPayload(item, result.payload, options.fields)
      translatedPayload.value = snapshotPayload(item, options.fields)
      applyTranslateMeta(item, result.lang)
    } catch (err) {
      console.error(err)
    }
  }

  async function onShowOriginal(e?: Event) {
    e?.stopPropagation?.()
    const item = options.getItem()
    if (!item) return
    const pkId = options.getPkId()
    if (!pkId) return

    if (showingTranslation(item) && !translatedPayload.value) {
      translatedPayload.value = snapshotPayload(item, options.fields)
    }

    if (originPayload.value) {
      applyPayload(item, originPayload.value, options.fields)
      applyOriginalMeta(item)
      return
    }

    const sourceLang = resolveSourceLang(item)
    if (!sourceLang) return

    try {
      const result = await runTranslate({
        pkType: options.pkType,
        pkId,
        lang: sourceLang,
        sourceLang,
      })
      if (!result?.payload) return
      applyPayload(item, result.payload, options.fields)
      originPayload.value = snapshotPayload(item, options.fields)
      applyOriginalMeta(item)
    } catch (err) {
      console.error(err)
    }
  }

  return {
    translating,
    showTranslateBtn,
    showOriginalBtn,
    onTranslate,
    onShowOriginal,
  }
}
