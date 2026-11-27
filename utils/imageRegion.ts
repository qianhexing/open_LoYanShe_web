/** 相对原图像素的归一化选区（0–1） */
export type ImageRegionNorm = {
  x: number
  y: number
  w: number
  h: number
}

/** 原图像素选区 */
export type ImageRegionPixel = {
  x: number
  y: number
  w: number
  h: number
}

export type ImageRegionCropResult = {
  region: ImageRegionNorm
  pixel: ImageRegionPixel
  blob: Blob
  file: File
  dataUrl: string
  naturalWidth: number
  naturalHeight: number
}

const FULL_REGION: ImageRegionNorm = { x: 0, y: 0, w: 1, h: 1 }

export function clamp01(n: number): number {
  if (!Number.isFinite(n)) return 0
  return Math.min(1, Math.max(0, n))
}

/** 保证选区落在图内且宽高为正 */
export function normalizeRegion(region: ImageRegionNorm, minNorm = 0.02): ImageRegionNorm {
  const min = Math.min(1, Math.max(0.001, minNorm))
  let x = clamp01(region.x)
  let y = clamp01(region.y)
  let w = clamp01(region.w)
  let h = clamp01(region.h)
  if (w < min) w = min
  if (h < min) h = min
  if (x + w > 1) x = Math.max(0, 1 - w)
  if (y + h > 1) y = Math.max(0, 1 - h)
  return { x, y, w, h }
}

export function regionToPixel(
  region: ImageRegionNorm,
  naturalW: number,
  naturalH: number,
  minPx = 8,
): ImageRegionPixel {
  const r = normalizeRegion(region)
  const nw = Math.max(1, Math.floor(naturalW))
  const nh = Math.max(1, Math.floor(naturalH))
  let x = Math.round(r.x * nw)
  let y = Math.round(r.y * nh)
  let w = Math.round(r.w * nw)
  let h = Math.round(r.h * nh)
  w = Math.max(minPx, Math.min(w, nw - x))
  h = Math.max(minPx, Math.min(h, nh - y))
  if (x + w > nw) x = Math.max(0, nw - w)
  if (y + h > nh) y = Math.max(0, nh - h)
  return { x, y, w, h }
}

export function pixelToRegion(
  pixel: ImageRegionPixel,
  naturalW: number,
  naturalH: number,
): ImageRegionNorm {
  const nw = Math.max(1, naturalW)
  const nh = Math.max(1, naturalH)
  return normalizeRegion({
    x: pixel.x / nw,
    y: pixel.y / nh,
    w: pixel.w / nw,
    h: pixel.h / nh,
  })
}

export function isFullRegion(region: ImageRegionNorm, eps = 0.01): boolean {
  const r = normalizeRegion(region)
  return r.x <= eps && r.y <= eps && r.w >= 1 - eps && r.h >= 1 - eps
}

export function fullRegion(): ImageRegionNorm {
  return { ...FULL_REGION }
}

function trySetCrossOrigin(img: HTMLImageElement, src: string) {
  if (/^(blob:|data:)/i.test(src)) return
  img.crossOrigin = 'anonymous'
}

export function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    trySetCrossOrigin(img, src)
    img.decoding = 'async'
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('图片加载失败'))
    img.src = src
  })
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob)
        else reject(new Error('裁剪失败'))
      },
      type,
      quality,
    )
  })
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result || ''))
    reader.onerror = () => reject(new Error('预览生成失败'))
    reader.readAsDataURL(blob)
  })
}

export type CropImageOptions = {
  type?: string
  quality?: number
  fileName?: string
  minPx?: number
}

/** 按选区从原图裁剪，供识图上传确认实际区域 */
export async function cropImageByRegion(
  imageSrc: string,
  region: ImageRegionNorm,
  options: CropImageOptions = {},
): Promise<ImageRegionCropResult> {
  const type = options.type ?? 'image/jpeg'
  const quality = options.quality ?? 0.92
  const minPx = options.minPx ?? 8
  const img = await loadHtmlImage(imageSrc)
  const nw = img.naturalWidth
  const nh = img.naturalHeight
  if (!nw || !nh) throw new Error('无效图片尺寸')

  const pixel = regionToPixel(region, nw, nh, minPx)
  const canvas = document.createElement('canvas')
  canvas.width = pixel.w
  canvas.height = pixel.h
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('无法创建画布')
  ctx.drawImage(img, pixel.x, pixel.y, pixel.w, pixel.h, 0, 0, pixel.w, pixel.h)

  const blob = await canvasToBlob(canvas, type, quality)
  const ext = type.includes('png') ? 'png' : 'jpg'
  const fileName = options.fileName ?? `image-region.${ext}`
  const file = new File([blob], fileName, { type: blob.type || type })
  const dataUrl = await blobToDataUrl(blob)
  return {
    region: pixelToRegion(pixel, nw, nh),
    pixel,
    blob,
    file,
    dataUrl,
    naturalWidth: nw,
    naturalHeight: nh,
  }
}
