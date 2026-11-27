/**
 * 将网络图片保存到系统相册 / 本地下载。
 * - Html5Plus（uni）：uni.downloadFile + saveImageToPhotosAlbum，或 plus.gallery
 * - iOS / Android 原生壳：LoYanSheBridge `saveImage`（仅 *.lolitalibrary.com https）
 * - 普通浏览器：fetch 下载；iOS Safari 失败时新开页长按保存
 */
import {
  canUseNativeSaveImage,
  ensureNativeSaveImageListeners,
  normalizeSaveImageUrl,
  saveImageViaNativeBridge,
} from '@/utils/nativeSaveImage'
import {
  hasAndroidNativeBridge,
  hasIosNativeBridge,
  isAndroidWebview,
  isIosWebview,
} from '@/utils/nativeShell'

export function isHtml5PlusWebView(): boolean {
  if (import.meta.server || typeof navigator === 'undefined') return false
  return navigator.userAgent.includes('Html5Plus')
}

/** Html5Plus 或已声明 saveImage 能力的 iOS / Android 壳 */
export function canSaveImageToAlbum(): boolean {
  if (isHtml5PlusWebView()) return true
  return canUseNativeSaveImage()
}

/**
 * 是否按 App 壳展示「保存到相册」等文案。
 * 含 uni Html5Plus，以及 iOS / Android 原生 WebView（即便尚未回 capability，也会尝试桥接）。
 */
export function isAlbumSaveAppShell(): boolean {
  if (isHtml5PlusWebView()) return true
  if (canUseNativeSaveImage()) return true
  return isIosWebview() || isAndroidWebview()
}

type PlusDownloaderTask = { start: () => void }
type PlusDownloadResult = { filename: string }
type PlusRuntime = {
  downloader: {
    createDownload: (
      url: string,
      options: { filename?: string },
      cb: (d: PlusDownloadResult, status: number) => void
    ) => PlusDownloaderTask
  }
  gallery: {
    save: (path: string, success: () => void, fail: (e?: unknown) => void) => void
  }
}

function getPlusRuntime(): PlusRuntime | null {
  if (import.meta.server || typeof window === 'undefined') return null
  const w = window as unknown as { plus?: PlusRuntime }
  return w.plus ?? null
}

function whenPlusReady(): Promise<PlusRuntime> {
  const existing = getPlusRuntime()
  if (existing) return Promise.resolve(existing)
  return new Promise((resolve, reject) => {
    if (import.meta.server || typeof document === 'undefined') {
      reject(new Error('no document'))
      return
    }
    const ms = 12_000
    let settled = false
    const timer = window.setTimeout(() => {
      if (settled) return
      settled = true
      document.removeEventListener('plusready', onReady)
      reject(new Error('plusready 超时'))
    }, ms)
    function onReady() {
      if (settled) return
      settled = true
      window.clearTimeout(timer)
      const p = getPlusRuntime()
      if (p) resolve(p)
      else reject(new Error('plus 不可用'))
    }
    document.addEventListener('plusready', onReady, { once: true })
    queueMicrotask(() => {
      if (settled) return
      const p = getPlusRuntime()
      if (p) {
        settled = true
        window.clearTimeout(timer)
        document.removeEventListener('plusready', onReady)
        resolve(p)
      }
    })
  })
}

function saveRemoteImageWithPlus(plusRt: PlusRuntime, url: string, docFilename: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const task = plusRt.downloader.createDownload(url, { filename: docFilename }, (d, status) => {
      if (status !== 200) {
        reject(new Error(`下载图片失败 (${status})`))
        return
      }
      plusRt.gallery.save(
        d.filename,
        () => resolve(),
        (e) => reject(e ?? new Error('写入相册失败'))
      )
    })
    task.start()
  })
}

function trySaveWithGlobalUni(url: string): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false)
  const uniGlobal = (window as unknown as {
    uni?: {
      downloadFile?: (o: {
        url: string
        success?: (r: { tempFilePath: string }) => void
        fail?: (e?: unknown) => void
      }) => void
      saveImageToPhotosAlbum?: (o: {
        filePath: string
        success?: () => void
        fail?: (e?: unknown) => void
      }) => void
    }
  }).uni
  if (!uniGlobal) return Promise.resolve(false)
  const downloadFile = uniGlobal.downloadFile
  const saveImageToPhotosAlbum = uniGlobal.saveImageToPhotosAlbum
  if (!downloadFile || !saveImageToPhotosAlbum) {
    return Promise.resolve(false)
  }
  return new Promise((resolve, reject) => {
    downloadFile({
      url,
      success: (res) => {
        saveImageToPhotosAlbum({
          filePath: res.tempFilePath,
          success: () => resolve(true),
          fail: (e) => reject(e ?? new Error('saveImageToPhotosAlbum 失败')),
        })
      },
      fail: (e) => reject(e ?? new Error('downloadFile 失败')),
    })
  })
}

export interface SaveNetworkImageToAlbumOptions {
  /** plus 下载落地文件名，默认 `_doc/share_img_${timestamp}.jpg` */
  docFilename?: string
  /** 浏览器下载时的文件名 */
  filename?: string
}

function isMobileIOSBrowser(): boolean {
  if (import.meta.server || typeof navigator === 'undefined') return false
  return /iPad|iPhone|iPod/i.test(navigator.userAgent) && !isHtml5PlusWebView()
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const objectUrl = URL.createObjectURL(blob)
  try {
    const a = document.createElement('a')
    a.href = objectUrl
    a.download = filename
    a.style.display = 'none'
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
  } finally {
    URL.revokeObjectURL(objectUrl)
  }
}

/**
 * 普通浏览器：fetch 后触发下载；iOS 浏览器失败时新开标签页供用户长按保存。
 */
export async function saveImageInBrowser(
  url: string,
  filename?: string
): Promise<'download' | 'opened'> {
  if (import.meta.server) {
    throw new Error('saveImageInBrowser 仅在客户端可用')
  }
  const u = url.trim()
  if (!u) {
    throw new Error('图片地址为空')
  }
  const name = filename ?? `image_${Date.now()}.jpg`
  try {
    const res = await fetch(u, { mode: 'cors', credentials: 'omit' })
    if (!res.ok) throw new Error(`fetch ${res.status}`)
    const blob = await res.blob()
    triggerBlobDownload(blob, name)
    return 'download'
  } catch (e) {
    if (isMobileIOSBrowser()) {
      window.open(u, '_blank', 'noopener,noreferrer')
      return 'opened'
    }
    throw e instanceof Error ? e : new Error('下载失败')
  }
}

export type SaveImageResult = 'album' | 'download' | 'opened'

function shouldTryNativeSaveBridge(): boolean {
  if (canUseNativeSaveImage()) return true
  // 壳内有桥但尚未声明能力：尝试一次，短超时后由 nativeSaveImage 标为 unsupported
  if (isHtml5PlusWebView()) return false
  if (isIosWebview() || isAndroidWebview()) return hasIosNativeBridge() || hasAndroidNativeBridge()
  return false
}

/**
 * 按环境保存图片：App WebView 写入相册，浏览器触发下载或打开新页。
 */
export async function saveImageFromUrl(
  url: string,
  options?: SaveNetworkImageToAlbumOptions
): Promise<SaveImageResult> {
  const u = url.trim()
  if (!u) throw new Error('图片地址为空')

  if (isHtml5PlusWebView()) {
    await saveNetworkImageToAlbum(u, options)
    return 'album'
  }

  if (shouldTryNativeSaveBridge()) {
    ensureNativeSaveImageListeners()
    const safeUrl = normalizeSaveImageUrl(u)
    if (!safeUrl) {
      throw new Error('仅支持保存 lolitalibrary.com 域名下的 https 图片')
    }
    try {
      await saveImageViaNativeBridge(safeUrl)
      return 'album'
    } catch (e) {
      // 旧版无 saveImage：回退浏览器策略
      const msg = e instanceof Error ? e.message : String(e)
      if (msg.includes('不支持保存到相册')) {
        console.warn('[saveImageFromUrl] 原生无 saveImage，回退浏览器', e)
      } else {
        throw e
      }
    }
  }

  const result = await saveImageInBrowser(u, options?.filename)
  return result
}

/**
 * 将可访问的图片 URL 保存到相册。成功 resolve；失败 throw Error。
 * Html5Plus 走 uni/plus；iOS/Android 走 LoYanSheBridge saveImage（域名白名单）。
 */
export async function saveNetworkImageToAlbum(
  url: string,
  options?: SaveNetworkImageToAlbumOptions
): Promise<void> {
  if (import.meta.server) {
    throw new Error('saveNetworkImageToAlbum 仅在客户端可用')
  }
  const u = url.trim()
  if (!u) {
    throw new Error('图片地址为空')
  }

  if (!isHtml5PlusWebView() && shouldTryNativeSaveBridge()) {
    const safeUrl = normalizeSaveImageUrl(u)
    if (!safeUrl) {
      throw new Error('仅支持保存 lolitalibrary.com 域名下的 https 图片')
    }
    await saveImageViaNativeBridge(safeUrl)
    return
  }

  if (!isHtml5PlusWebView()) {
    throw new Error('当前环境不支持直接写入相册')
  }

  let ok = false
  try {
    ok = await trySaveWithGlobalUni(u)
  } catch (e) {
    console.warn('[saveNetworkImageToAlbum] uni.downloadFile 路径失败，尝试 plus', e)
  }
  if (!ok) {
    const plusRt = await whenPlusReady()
    const docFilename = options?.docFilename ?? `_doc/share_img_${Date.now()}.jpg`
    await saveRemoteImageWithPlus(plusRt, u, docFilename)
  }
}

/**
 * 带 saving 状态的封装，便于按钮 loading。
 */
export function useSaveNetworkImageToAlbum() {
  const saving = ref(false)

  const saveToAlbum = async (url: string, options?: SaveNetworkImageToAlbumOptions) => {
    if (import.meta.server || saving.value) return
    saving.value = true
    try {
      await saveNetworkImageToAlbum(url, options)
    } finally {
      saving.value = false
    }
  }

  const saveImage = async (url: string, options?: SaveNetworkImageToAlbumOptions) => {
    if (import.meta.server || saving.value) return undefined
    saving.value = true
    try {
      return await saveImageFromUrl(url, options)
    } finally {
      saving.value = false
    }
  }

  return {
    saving: readonly(saving),
    saveToAlbum,
    saveImage,
  }
}
