/**
 * Web ↔ iOS 定尾计划 App 推送（尾款通知）
 * 对齐 LoYanShe_iOS `TailNotifyBridge` / docs webview-bridge §5.8
 *
 * 能力宣告：`setCapabilities.params.tailNotify === true`
 * URL：`?nativeTailNotify=1`；注入：`window.__loTailNotify`
 * 落库：`message_config.push_notice`
 *
 * | H5 → 原生 | 下行 |
 * | getTailNotifyStatus | tailNotifyStatusResult |
 * | setTailNotify | setTailNotifyResult |
 * | openNotificationSettings | openNotificationSettingsResult |
 */
import {
  postIosBridge,
  postNativeBridge,
  isIosWebview,
  hasIosNativeBridge,
} from '@/utils/nativeShell'

const STORAGE_SUPPORTED = 'native_tail_notify'
const STORAGE_UNSUPPORTED = 'native_tail_notify_unsupported'

/** 旧版有桥但无 tailNotify：等结果的最长毫秒 */
const NATIVE_TAIL_NOTIFY_ACK_MS = 2000
/** 正常开关（含授权 / 等 token）超时 */
const NATIVE_TAIL_NOTIFY_TIMEOUT_MS = 20_000

export type TailNotifyCode =
  | 'ok'
  | 'not_logged_in'
  | 'system_denied'
  | 'invalid_params'
  | 'network_error'
  | string

export type TailNotifySystemAuthorization =
  | 'not_determined'
  | 'authorized'
  | 'denied'
  | 'provisional'
  | 'ephemeral'
  | 'unknown'
  | string

export type TailNotifyStatus = {
  requestId: string
  ok?: boolean
  code?: TailNotifyCode
  loggedIn?: boolean
  enabled?: boolean
  systemAuthorization?: TailNotifySystemAuthorization
  systemAuthorized?: boolean
  effective?: boolean
  canOpenSettings?: boolean
  registered?: boolean
  apnsEnv?: string
  error?: string
}

type TailNotifyMessage = {
  type: string
  params?: TailNotifyStatus & Record<string, unknown>
}

const pendingByRequest = new Map<string, (result: TailNotifyStatus) => void>()

let listenersInstalled = false
let capabilityTick = 0
const capabilityListeners = new Set<() => void>()

function newRequestId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

function parseNativeMsg(raw: unknown): TailNotifyMessage | null {
  if (raw == null) return null
  if (typeof raw === 'object') return raw as TailNotifyMessage
  if (typeof raw !== 'string') return null
  try {
    return JSON.parse(raw) as TailNotifyMessage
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

function bumpCapability() {
  capabilityTick += 1
  capabilityListeners.forEach((fn) => {
    try {
      fn()
    } catch {
      /* ignore */
    }
  })
}

export function markNativeTailNotifySupported(): void {
  writeStorageFlag(STORAGE_SUPPORTED, true)
  writeStorageFlag(STORAGE_UNSUPPORTED, false)
  if (typeof window !== 'undefined') {
    ;(window as Window & { __loTailNotify?: boolean }).__loTailNotify = true
  }
  bumpCapability()
}

export function markNativeTailNotifyUnsupported(): void {
  writeStorageFlag(STORAGE_UNSUPPORTED, true)
  bumpCapability()
}

function isNativeTailNotifyMarkedUnsupported(): boolean {
  return readStorageFlag(STORAGE_UNSUPPORTED)
}

function hasNativeTailNotifyCapability(): boolean {
  if (typeof window !== 'undefined') {
    const w = window as Window & {
      __loTailNotify?: boolean
      __LOYANSHE_CAPABILITIES__?: { tailNotify?: boolean }
    }
    if (w.__loTailNotify === true) return true
    if (w.__LOYANSHE_CAPABILITIES__?.tailNotify === true) return true
  }
  if (readStorageFlag(STORAGE_SUPPORTED)) return true
  if (!import.meta.client || typeof window === 'undefined') return false
  try {
    const q = new URLSearchParams(window.location.search)
    const v = q.get('nativeTailNotify') ?? q.get('native_tail_notify')
    if (v === '1' || v === 'true') return true
  } catch {
    /* ignore */
  }
  return false
}

function hasTailNotifyBridge(): boolean {
  return hasIosNativeBridge()
}

/**
 * 是否支持「App 推送」通道（支持的 iOS + 能力宣告）。
 * 声明方式（任一即可）：
 * - 下行 `{ type: 'setCapabilities', params: { tailNotify: true } }`
 * - `window.__loTailNotify` / `__LOYANSHE_CAPABILITIES__.tailNotify`
 * - sessionStorage / URL `?nativeTailNotify=1`
 */
export function canUseNativeTailNotify(): boolean {
  if (!import.meta.client) return false
  if (isNativeTailNotifyMarkedUnsupported()) return false
  if (!hasNativeTailNotifyCapability()) return false
  if (hasTailNotifyBridge()) return true
  return isIosWebview()
}

/** 订阅能力变化（用于 UI 在 setCapabilities 到达后刷新文案） */
export function subscribeNativeTailNotifyCapability(
  listener: () => void,
): () => void {
  capabilityListeners.add(listener)
  return () => {
    capabilityListeners.delete(listener)
  }
}

/** 仅供依赖收集：每次能力变更递增 */
export function getNativeTailNotifyCapabilityTick(): number {
  return capabilityTick
}

export function onNativeTailNotifyCapabilityMessage(
  msg: TailNotifyMessage | null,
): boolean {
  if (!msg) return false
  if (msg.type !== 'setCapabilities') return false
  const p = msg.params || {}
  const flag =
    p.tailNotify === true ||
    p.tail_notify === true ||
    p.nativeTailNotify === true
  if (flag) {
    markNativeTailNotifySupported()
    return true
  }
  return false
}

function settlePending(result: TailNotifyStatus): boolean {
  const id = result.requestId
  if (!id) return false
  const cb = pendingByRequest.get(id)
  if (!cb) return false
  pendingByRequest.delete(id)
  markNativeTailNotifySupported()
  cb(result)
  return true
}

export function onNativeTailNotifyResult(msg: TailNotifyMessage | null): boolean {
  if (!msg) return false
  if (
    msg.type !== 'tailNotifyStatusResult' &&
    msg.type !== 'setTailNotifyResult' &&
    msg.type !== 'openNotificationSettingsResult'
  ) {
    return false
  }
  const p = msg.params
  if (!p?.requestId || typeof p.requestId !== 'string') return false
  return settlePending(p)
}

export function handleNativeTailNotifyInbound(raw: unknown): boolean {
  const msg = parseNativeMsg(raw)
  if (!msg) return false
  if (onNativeTailNotifyCapabilityMessage(msg)) return true
  if (onNativeTailNotifyResult(msg)) return true
  return false
}

function applyNativeTailNotifyQueryFlag(): void {
  if (typeof window === 'undefined') return
  try {
    const q = new URLSearchParams(window.location.search)
    const v = q.get('nativeTailNotify') ?? q.get('native_tail_notify')
    if (v === '1' || v === 'true') markNativeTailNotifySupported()
  } catch {
    /* ignore */
  }
  if (typeof window !== 'undefined') {
    const w = window as Window & {
      __loTailNotify?: boolean
      __LOYANSHE_CAPABILITIES__?: { tailNotify?: boolean }
    }
    if (w.__loTailNotify === true || w.__LOYANSHE_CAPABILITIES__?.tailNotify === true) {
      markNativeTailNotifySupported()
    }
  }
}

/** 挂下行监听；多次调用幂等 */
export function ensureNativeTailNotifyListeners(): void {
  if (!import.meta.client || typeof window === 'undefined') return
  applyNativeTailNotifyQueryFlag()
  if (listenersInstalled) return
  listenersInstalled = true

  window.addEventListener('loyanshe-native', ((e: CustomEvent<unknown>) => {
    handleNativeTailNotifyInbound(e.detail)
  }) as EventListener)
}

function postTailNotify(type: string, params: Record<string, unknown>): boolean {
  ensureNativeTailNotifyListeners()
  const payload = { type, params }
  return postIosBridge(payload) || postNativeBridge(payload)
}

function waitForResult(
  requestId: string,
  timeoutMs: number,
): Promise<TailNotifyStatus> {
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => {
      pendingByRequest.delete(requestId)
      reject(new Error('tailNotify timeout'))
    }, timeoutMs)
    pendingByRequest.set(requestId, (result) => {
      window.clearTimeout(timer)
      resolve(result)
    })
  })
}

export async function getTailNotifyStatus(
  options?: { timeoutMs?: number },
): Promise<TailNotifyStatus> {
  if (!canUseNativeTailNotify()) {
    throw new Error('native tailNotify unsupported')
  }
  const requestId = newRequestId('tail-status')
  const posted = postTailNotify('getTailNotifyStatus', { requestId })
  if (!posted) throw new Error('no native bridge')
  try {
    return await waitForResult(
      requestId,
      options?.timeoutMs ?? NATIVE_TAIL_NOTIFY_TIMEOUT_MS,
    )
  } catch (err) {
    if (err instanceof Error && err.message === 'tailNotify timeout') {
      markNativeTailNotifyUnsupported()
    }
    throw err
  }
}

export async function setTailNotify(
  enabled: boolean,
  options?: { openSettingsIfDenied?: boolean; timeoutMs?: number },
): Promise<TailNotifyStatus> {
  if (!canUseNativeTailNotify()) {
    throw new Error('native tailNotify unsupported')
  }
  const requestId = newRequestId('tail-set')
  const posted = postTailNotify('setTailNotify', {
    requestId,
    enabled,
    openSettingsIfDenied: options?.openSettingsIfDenied === true,
  })
  if (!posted) throw new Error('no native bridge')
  try {
    return await waitForResult(
      requestId,
      options?.timeoutMs ?? NATIVE_TAIL_NOTIFY_TIMEOUT_MS,
    )
  } catch (err) {
    if (err instanceof Error && err.message === 'tailNotify timeout') {
      // 首次探测超时：不一定是不支持，可能是旧包；标记 unsupported 避免空等
      if (!readStorageFlag(STORAGE_SUPPORTED)) {
        markNativeTailNotifyUnsupported()
      }
    }
    throw err
  }
}

export async function openNotificationSettings(
  options?: { timeoutMs?: number },
): Promise<{ requestId: string; ok?: boolean }> {
  if (!canUseNativeTailNotify()) {
    throw new Error('native tailNotify unsupported')
  }
  const requestId = newRequestId('tail-settings')
  const posted = postTailNotify('openNotificationSettings', { requestId })
  if (!posted) throw new Error('no native bridge')
  try {
    return await waitForResult(
      requestId,
      options?.timeoutMs ?? NATIVE_TAIL_NOTIFY_ACK_MS,
    )
  } catch {
    // 打开设置无严格回包要求
    return { requestId, ok: true }
  }
}
