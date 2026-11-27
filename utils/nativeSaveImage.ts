/**
 * Web ↔ iOS / Android 保存网络图到相册
 * 上行 saveImage → 下行 saveImageResult，通道 LoYanSheBridge（与选图 / reloadHome 同桥）。
 *
 * 安全：H5 仅向原生提交 *.lolitalibrary.com 的 https URL；原生侧也必须再校验域名白名单。
 */
import {
  postIosBridge,
  postNativeBridge,
  isIosWebview,
  isAndroidWebview,
  hasIosNativeBridge,
  hasAndroidNativeBridge,
  SITE_ORIGIN,
} from '@/utils/nativeShell'
import { BASE_IMG } from '@/utils/ipConfig'

export const SAVE_IMAGE_ALLOWED_ROOT_DOMAIN = 'lolitalibrary.com'

const STORAGE_SUPPORTED = 'native_save_image'
const STORAGE_UNSUPPORTED = 'native_save_image_unsupported'

/** 旧版有桥但无 saveImage：等 result 的最长毫秒 */
const NATIVE_SAVE_ACK_MS = 1500
/** 正常保存（含原生下载）超时 */
const NATIVE_SAVE_TIMEOUT_MS = 45_000

type SaveImageResultParams = {
  requestId: string
  ok?: boolean
  success?: boolean
  error?: string
  message?: string
}

type SaveImageMessage = {
  type: string
  params?: SaveImageResultParams & Record<string, unknown>
}

const pendingSaves = new Map<
  string,
  (result: SaveImageResultParams) => void
>()
const pendingAcks = new Map<string, () => void>()

let listenersInstalled = false

function newRequestId(): string {
  return `saveimg-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

function parseNativeMsg(raw: unknown): SaveImageMessage | null {
  if (raw == null) return null
  if (typeof raw === 'object') return raw as SaveImageMessage
  if (typeof raw !== 'string') return null
  try {
    return JSON.parse(raw) as SaveImageMessage
  } catch {
    return null
  }
}

function readStorageFlag(key: string): boolean {
  if (!import.meta.client || typeof sessionStorage === 'undefined') return false
  try {
    return sessionStorage.getItem(key) === '1'
  } catch {
    return false
  }
}

function writeStorageFlag(key: string, on: boolean) {
  if (!import.meta.client || typeof sessionStorage === 'undefined') return
  try {
    if (on) sessionStorage.setItem(key, '1')
    else sessionStorage.removeItem(key)
  } catch {
    /* ignore */
  }
}

export function markNativeSaveImageSupported(): void {
  writeStorageFlag(STORAGE_SUPPORTED, true)
  writeStorageFlag(STORAGE_UNSUPPORTED, false)
  if (typeof window !== 'undefined') {
    ;(window as Window & { __loNativeSaveImage?: boolean }).__loNativeSaveImage = true
  }
}

export function markNativeSaveImageUnsupported(): void {
  writeStorageFlag(STORAGE_UNSUPPORTED, true)
}

function isNativeSaveImageMarkedUnsupported(): boolean {
  return readStorageFlag(STORAGE_UNSUPPORTED)
}

function hasNativeSaveImageCapability(): boolean {
  if (typeof window !== 'undefined') {
    const w = window as Window & { __loNativeSaveImage?: boolean }
    if (w.__loNativeSaveImage === true) return true
  }
  if (readStorageFlag(STORAGE_SUPPORTED)) return true
  if (!import.meta.client || typeof window === 'undefined') return false
  try {
    const q = new URLSearchParams(window.location.search)
    const v = q.get('nativeSaveImage') ?? q.get('native_save_image')
    if (v === '1' || v === 'true') return true
  } catch {
    /* ignore */
  }
  return false
}

function hasSaveBridge(): boolean {
  return hasIosNativeBridge() || hasAndroidNativeBridge()
}

/**
 * 是否走原生保存相册。
 * 需「桥 + 能力声明」；旧版有 LoYanSheBridge 但无 saveImage 时勿空等。
 *
 * 声明方式（任一即可）：
 * - 下行 `{ type: 'setCapabilities', params: { saveImage: true } }`
 * - 下行 `{ type: 'saveImageReady' }`
 * - sessionStorage.native_save_image = '1' / window.__loNativeSaveImage = true
 * - URL `?nativeSaveImage=1`
 */
export function canUseNativeSaveImage(): boolean {
  if (!import.meta.client) return false
  if (isNativeSaveImageMarkedUnsupported()) return false
  if (!hasNativeSaveImageCapability()) return false
  if (hasSaveBridge()) return true
  return isIosWebview() || isAndroidWebview()
}

/**
 * 仅允许本站图片域名：lolitalibrary.com 及其子域，且必须 https。
 * 原生侧必须用同一规则再校验一次，防止被篡改的 H5 滥用保存能力。
 */
export function isAllowedSaveImageHost(hostname: string): boolean {
  const host = hostname.trim().toLowerCase().replace(/\.$/, '')
  if (!host) return false
  return (
    host === SAVE_IMAGE_ALLOWED_ROOT_DOMAIN ||
    host.endsWith(`.${SAVE_IMAGE_ALLOWED_ROOT_DOMAIN}`)
  )
}

export function isAllowedSaveImageUrl(url: string): boolean {
  const absolute = normalizeSaveImageUrl(url)
  return absolute != null
}

/**
 * 解析为可交给原生的绝对 https URL；非白名单返回 null。
 */
export function normalizeSaveImageUrl(url: string): string | null {
  const raw = url?.trim()
  if (!raw) return null
  if (raw.startsWith('data:') || raw.startsWith('blob:')) return null

  let absolute = raw
  if (!/^https?:\/\//i.test(raw)) {
    if (raw.startsWith('//')) {
      absolute = `https:${raw}`
    } else {
      const path = raw.replace(/^\//, '')
      const base = (BASE_IMG || SITE_ORIGIN).replace(/\/?$/, '/')
      absolute = `${base}${path}`
    }
  }

  let parsed: URL
  try {
    parsed = new URL(absolute)
  } catch {
    return null
  }

  if (parsed.protocol !== 'https:') return null
  if (!isAllowedSaveImageHost(parsed.hostname)) return null

  // 去掉 hash，避免原生下载异常；保留 query（OSS 处理参数等）
  parsed.hash = ''
  return parsed.toString()
}

export function onNativeSaveImageOpened(msg: SaveImageMessage | null): boolean {
  if (!msg || msg.type !== 'saveImageOpened') return false
  const id = msg.params?.requestId
  if (!id || typeof id !== 'string') return false
  const ack = pendingAcks.get(id)
  if (!ack) return false
  pendingAcks.delete(id)
  markNativeSaveImageSupported()
  ack()
  return true
}

export function onNativeSaveImageResult(msg: SaveImageMessage | null): boolean {
  if (!msg || msg.type !== 'saveImageResult') return false
  const p = msg.params
  if (!p?.requestId) return false
  const ack = pendingAcks.get(p.requestId)
  if (ack) {
    pendingAcks.delete(p.requestId)
    ack()
  }
  const cb = pendingSaves.get(p.requestId)
  if (!cb) return false
  pendingSaves.delete(p.requestId)
  markNativeSaveImageSupported()
  cb(p)
  return true
}

export function onNativeSaveImageCapabilityMessage(
  msg: SaveImageMessage | null,
): boolean {
  if (!msg) return false
  if (msg.type === 'saveImageReady') {
    markNativeSaveImageSupported()
    return true
  }
  if (msg.type !== 'setCapabilities') return false
  const p = msg.params || {}
  const flag =
    p.saveImage === true ||
    p.save_image === true ||
    p.nativeSaveImage === true
  if (flag) {
    markNativeSaveImageSupported()
    return true
  }
  return false
}

export function handleNativeSaveImageInbound(raw: unknown): boolean {
  const msg = parseNativeMsg(raw)
  if (!msg) return false
  if (onNativeSaveImageCapabilityMessage(msg)) return true
  if (onNativeSaveImageOpened(msg)) return true
  if (onNativeSaveImageResult(msg)) return true
  return false
}

function applyNativeSaveImageQueryFlag(): void {
  if (typeof window === 'undefined') return
  try {
    const q = new URLSearchParams(window.location.search)
    const v = q.get('nativeSaveImage') ?? q.get('native_save_image')
    if (v === '1' || v === 'true') markNativeSaveImageSupported()
  } catch {
    /* ignore */
  }
}

/** 挂下行监听；多次调用幂等 */
export function ensureNativeSaveImageListeners(): void {
  if (!import.meta.client || typeof window === 'undefined') return
  applyNativeSaveImageQueryFlag()
  if (listenersInstalled) return
  listenersInstalled = true

  window.addEventListener('loyanshe-native', ((e: CustomEvent<unknown>) => {
    handleNativeSaveImageInbound(e.detail)
  }) as EventListener)
}

export type OpenNativeSaveImageResult = {
  requestId: string
  posted: boolean
  url: string
}

/**
 * 上行 saveImage。调用前必须已通过 normalizeSaveImageUrl。
 */
export function postNativeSaveImage(
  absoluteHttpsUrl: string,
  requestId = newRequestId(),
): OpenNativeSaveImageResult {
  ensureNativeSaveImageListeners()
  const payload = {
    type: 'saveImage',
    params: {
      requestId,
      url: absoluteHttpsUrl,
    },
  }
  // iOS / Android 优先同名桥；鸿蒙走 MessagePort
  const posted =
    postIosBridge(payload) ||
    postNativeBridge(payload)
  if (!posted) {
    console.warn('[nativeSaveImage] 无原生桥，无法 saveImage')
  }
  return { requestId, posted, url: absoluteHttpsUrl }
}

function isResultOk(p: SaveImageResultParams): boolean {
  if (p.ok === true || p.success === true) return true
  if (p.ok === false || p.success === false) return false
  // 兼容只回 requestId 且无 error
  return !p.error && !p.message
}

/**
 * 通过原生桥保存白名单 https 图到相册。
 * @throws 域名非法 / 无桥 / 原生失败 / 超时
 */
export async function saveImageViaNativeBridge(
  url: string,
  options?: { timeoutMs?: number },
): Promise<void> {
  const absolute = normalizeSaveImageUrl(url)
  if (!absolute) {
    throw new Error('仅支持保存 lolitalibrary.com 域名下的 https 图片')
  }

  ensureNativeSaveImageListeners()
  const { requestId, posted } = postNativeSaveImage(absolute)
  if (!posted) {
    throw new Error('原生保存桥不可用')
  }

  const timeoutMs = options?.timeoutMs ?? NATIVE_SAVE_TIMEOUT_MS

  await new Promise<void>((resolve, reject) => {
    let settled = false
    let ackTimer = 0
    const finish = (fn: () => void) => {
      if (settled) return
      settled = true
      pendingAcks.delete(requestId)
      pendingSaves.delete(requestId)
      if (ackTimer) window.clearTimeout(ackTimer)
      window.clearTimeout(resultTimer)
      fn()
    }

    const resultTimer = window.setTimeout(() => {
      finish(() => reject(new Error('保存超时，请检查相册权限或网络')))
    }, timeoutMs)

    // 未声明能力时：短时无 opened/result 视为旧版不支持，避免一直挂起
    if (!hasNativeSaveImageCapability()) {
      ackTimer = window.setTimeout(() => {
        if (settled) return
        if (!pendingSaves.has(requestId)) return
        if (pendingAcks.has(requestId)) {
          finish(() => {
            markNativeSaveImageUnsupported()
            reject(new Error('当前 App 版本不支持保存到相册'))
          })
        }
      }, NATIVE_SAVE_ACK_MS)
    }

    pendingAcks.set(requestId, () => {
      if (ackTimer) window.clearTimeout(ackTimer)
    })

    pendingSaves.set(requestId, (result) => {
      finish(() => {
        if (isResultOk(result)) resolve()
        else {
          reject(
            new Error(
              result.error || result.message || '保存到相册失败',
            ),
          )
        }
      })
    })
  })
}
