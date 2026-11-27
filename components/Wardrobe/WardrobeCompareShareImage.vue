<template>
  <ClientOnly>
    <div class="wardrobe-compare-share select-none rounded-2xl p-4 shadow-inner">
      <p class="mb-3 text-center text-xs font-medium text-[#6b4f5f] dark:text-pink-200/90">
        生成分享图
      </p>
      <div class="flex flex-col items-stretch gap-2 sm:flex-row sm:flex-wrap sm:justify-center sm:gap-3">
        <button
          type="button"
          class="neu-share-btn rounded-xl px-4 py-2.5 text-sm font-medium text-[#5e3a4b] outline-none transition active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-55 dark:text-pink-100"
          :disabled="!payload.sections.length || generating"
          @click="generateAndUpload"
        >
          <span v-if="generating" class="inline-flex items-center justify-center gap-2">
            <UIcon name="i-heroicons-arrow-path" class="h-4 w-4 animate-spin" />
            生成并上传中…
          </span>
          <span v-else>生成分享图并上传</span>
        </button>
        <button
          v-if="previewSrc && !generating"
          type="button"
          class="rounded-xl px-4 py-2.5 text-sm font-medium text-[#7a5f6f] outline-none ring-1 ring-pink-300/50 transition hover:bg-pink-50/80 active:scale-[0.99] dark:text-pink-200/90 dark:ring-pink-800/60 dark:hover:bg-pink-950/40"
          @click="showSharePreviewModal = true"
        >
          查看分享图
        </button>
      </div>
      <p
        v-if="previewSrc && !generating"
        class="mt-2 text-center text-[11px] text-[#8a6f7d] dark:text-pink-300/80"
      >
        <template v-if="isAppWebView">
          已上传，点「查看分享图」后可用<strong class="font-semibold text-[#9d6080] dark:text-pink-300">保存到相册</strong>按钮，或长按图片保存
        </template>
        <template v-else>
          已上传至服务器，点击「查看分享图」可在弹窗中预览或右键另存
        </template>
      </p>
      <div v-if="errorMsg" class="mt-2 text-center text-xs text-red-600 dark:text-red-400">
        {{ errorMsg }}
      </div>
    </div>

    <QhxModal v-model="showSharePreviewModal">
      <div
        class="share-preview-modal flex max-h-[88vh] w-[min(92vw,520px)] flex-col overflow-hidden rounded-2xl shadow-2xl"
      >
        <div
          class="share-preview-modal__head flex shrink-0 select-none items-center justify-between gap-2 px-4 py-3"
        >
          <span class="text-sm font-semibold text-[#4a2f3d] dark:text-pink-50">分享图预览</span>
          <button
            type="button"
            class="flex h-9 w-9 items-center justify-center rounded-xl text-[#8a6f7d] outline-none transition hover:bg-black/5 dark:text-pink-300/85 dark:hover:bg-white/10"
            aria-label="关闭"
            @click="showSharePreviewModal = false"
          >
            <UIcon name="i-heroicons-x-mark-20-solid" class="h-5 w-5" />
          </button>
        </div>
        <div class="flex min-h-0 flex-1 flex-col overflow-hidden">
          <div
            class="share-preview-modal__body min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-3 pt-1"
          >
            <p class="mb-2 text-center text-[11px] text-[#8a6f7d] dark:text-pink-300/85">
              以下为服务器返回的图片
            </p>
            <p
              v-if="isAppWebView"
              class="share-preview-app-hint mb-3 rounded-xl px-3 py-2 text-center text-xs font-medium leading-snug text-[#6b3548] dark:text-pink-200"
            >
              uni-app：可长按图片保存，或使用底部「保存到相册」
            </p>
            <div class="overflow-hidden rounded-xl">
              <img
                v-if="previewSrc"
                :src="previewSrc"
                alt="衣柜对比分享图"
                class="share-preview-modal__img mx-auto h-auto w-full max-w-full object-contain"
                loading="lazy"
                draggable="true"
              />
            </div>
          </div>
          <div
            v-if="isAppWebView && previewSrc"
            class="share-preview-modal__footer shrink-0 border-t border-[#dfc9d4] px-3 py-3 dark:border-[#3d2f38]"
          >
            <button
              type="button"
              class="share-save-album-btn mx-auto flex w-full max-w-[320px] justify-center rounded-xl px-4 py-2.5 text-sm font-medium outline-none transition active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-55"
              :disabled="savingToAlbum"
              @click="savePreviewToAlbum"
            >
              <span
                v-if="savingToAlbum"
                class="inline-flex items-center justify-center gap-2"
              >
                <UIcon name="i-heroicons-arrow-path" class="h-4 w-4 animate-spin" />
                保存中…
              </span>
              <span v-else>保存到相册</span>
            </button>
          </div>
        </div>
      </div>
    </QhxModal>
  </ClientOnly>
</template>

<script setup lang="ts">
import { uploadTempFileToOSS } from '@/utils/ossUpload'
import QhxModal from '@/components/Qhx/Modal.vue'
import { isAlbumSaveAppShell, useSaveNetworkImageToAlbum } from '@/composables/useSaveNetworkImageToAlbum'
import { BASE_IMG } from '@/utils/ipConfig'

const toast = useToast()
const { saving: savingToAlbum, saveToAlbum } = useSaveNetworkImageToAlbum()

export interface CompareShareRow {
  name: string
  pct: string
}

export interface CompareShareSection {
  title: string
  evalText?: string
  mineRows: CompareShareRow[]
  ownerRows: CompareShareRow[]
  hasData: boolean
  /** 两侧列表行数，默认 4（标签类）；条数/金额对比为 2 */
  shareRowCount?: number
  kind?: 'tags' | 'metrics' | 'overlap'
  overlapCount?: number
  mineUniqueCount?: number
  ownerUniqueCount?: number
}

export interface CompareSharePayload {
  mineName: string
  ownerName: string
  /** 本人头像路径（相对或绝对 URL） */
  mineFace?: string
  /** 对方头像路径（相对或绝对 URL） */
  ownerFace?: string
  hint?: string
  sections: CompareShareSection[]
}

const props = defineProps<{
  payload: CompareSharePayload
}>()

const generating = ref(false)
const errorMsg = ref('')
const serverRelativeUrl = ref('')
const showSharePreviewModal = ref(false)

const isAppWebView = computed(() => isAlbumSaveAppShell())

const previewSrc = computed(() => {
  const rel = serverRelativeUrl.value.trim()
  if (!rel) return ''
  if (/^https?:\/\//i.test(rel)) return rel
  return `${BASE_IMG}${rel.replace(/^\//, '')}`
})

async function savePreviewToAlbum() {
  const url = previewSrc.value.trim()
  if (!url) {
    toast.add({ title: '没有可保存的图片', color: 'amber', icon: 'i-heroicons-exclamation-triangle' })
    return
  }
  try {
    await saveToAlbum(url, { docFilename: `_doc/wardrobe_compare_${Date.now()}.jpg` })
    toast.add({ title: '已保存到相册', color: 'green', icon: 'i-heroicons-check-circle' })
  } catch (e) {
    console.error(e)
    toast.add({
      title: '保存失败，请检查网络、相册权限，或尝试长按图片',
      color: 'red',
      icon: 'i-heroicons-x-circle',
    })
  }
}

const CW = 750
const P = 36
const COL_GAP = 16
const AVATAR_R = 36
const DEFAULT_FACE = 'static/plan_cover/default.jpg'

function resolveImgUrl(path: string | null | undefined): string {
  const p = (path?.trim() || DEFAULT_FACE).trim()
  if (/^https?:\/\//i.test(p)) return p
  return `${BASE_IMG}${p.replace(/^\//, '')}`
}

function loadImageCors(src: string): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null)
  return new Promise((resolve) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => resolve(null)
    img.src = src
  })
}

function drawImageCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
) {
  const iw = img.naturalWidth
  const ih = img.naturalHeight
  if (!iw || !ih) return
  const scale = Math.max(w / iw, h / ih)
  const sw = w / scale
  const sh = h / scale
  const sx = (iw - sw) / 2
  const sy = (ih - sh) / 2
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h)
}

function drawCircleAvatar(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | null,
  cx: number,
  cy: number,
  radius: number,
) {
  const size = radius * 2
  const x = cx - radius
  const y = cy - radius

  ctx.save()
  ctx.beginPath()
  ctx.arc(cx, cy, radius + 3, 0, Math.PI * 2)
  ctx.fillStyle = '#ffffff'
  ctx.fill()
  ctx.restore()

  ctx.save()
  ctx.beginPath()
  ctx.arc(cx, cy, radius, 0, Math.PI * 2)
  ctx.clip()
  if (img?.naturalWidth && img.naturalHeight) {
    drawImageCover(ctx, img, x, y, size, size)
  } else {
    ctx.fillStyle = '#dcc8d2'
    ctx.fillRect(x, y, size, size)
  }
  ctx.restore()

  ctx.save()
  ctx.beginPath()
  ctx.arc(cx, cy, radius, 0, Math.PI * 2)
  ctx.strokeStyle = 'rgba(157, 96, 128, 0.4)'
  ctx.lineWidth = 2
  ctx.stroke()
  ctx.restore()
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  if (!text) return []
  const lines: string[] = []
  let line = ''
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    const test = line + ch
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line)
      line = ch
    } else {
      line = test
    }
  }
  if (line) lines.push(line)
  return lines
}

function drawCard(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string,
  radius: number
) {
  ctx.save()
  ctx.fillStyle = fill
  ctx.beginPath()
  const r = radius
  ctx.moveTo(x + r, y)
  ctx.lineTo(x + w - r, y)
  ctx.quadraticCurveTo(x + w, y, x + w, y + r)
  ctx.lineTo(x + w, y + h - r)
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h)
  ctx.lineTo(x + r, y + h)
  ctx.quadraticCurveTo(x, y + h, x, y + h - r)
  ctx.lineTo(x, y + r)
  ctx.quadraticCurveTo(x, y, x + r, y)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

/** 与绘制逻辑一致，用于确定画布高度（避免内容被裁切或底部大片空白） */
function measurePayloadHeight(payload: CompareSharePayload): number {
  const mc = document.createElement('canvas')
  const ctx = mc.getContext('2d')
  if (!ctx) return 1200
  let y = P + 56 + AVATAR_R * 2 + 16 + 36
  if (payload.hint) {
    ctx.font = '15px system-ui, "Microsoft YaHei", "PingFang SC", sans-serif'
    y += wrapLines(ctx, payload.hint, CW - P * 2).length * 22 + 16
  }
  for (const sec of payload.sections) {
    y += 8 + 36
    if (sec.evalText) {
      ctx.font = '15px system-ui, "Microsoft YaHei", "PingFang SC", sans-serif'
      y += wrapLines(ctx, sec.evalText, CW - P * 2).length * 20 + 8
    }
    if (sec.kind === 'overlap' && sec.hasData) {
      y += 96
    } else if (!sec.hasData) {
      y += 56
    } else {
      const rowCount = sec.shareRowCount ?? 4
      y += 30 + rowCount * 44 + 8
    }
    y += 20
  }
  return Math.max(480, y + P + 36)
}

async function drawShareCanvas(payload: CompareSharePayload): Promise<HTMLCanvasElement> {
  const [mineAvatar, ownerAvatar] = await Promise.all([
    loadImageCors(resolveImgUrl(payload.mineFace)),
    loadImageCors(resolveImgUrl(payload.ownerFace)),
  ])

  const canvas = document.createElement('canvas')
  const H = measurePayloadHeight(payload)
  canvas.width = CW
  canvas.height = H
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('canvas')

  ctx.fillStyle = '#ebe3e8'
  ctx.fillRect(0, 0, CW, H)

  let y = P
  ctx.fillStyle = '#4a2f3d'
  ctx.font = 'bold 30px system-ui, "Microsoft YaHei", "PingFang SC", sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText('衣柜对比', CW / 2, y + 28)
  y += 56

  const mid = CW / 2
  const leftCx = P + (mid - P - COL_GAP / 2) / 2
  const rightCx = mid + COL_GAP / 2 + (CW - P - mid - COL_GAP / 2) / 2
  const avatarCy = y + AVATAR_R

  drawCircleAvatar(ctx, mineAvatar, leftCx, avatarCy, AVATAR_R)
  drawCircleAvatar(ctx, ownerAvatar, rightCx, avatarCy, AVATAR_R)

  ctx.fillStyle = '#9d4080'
  ctx.font = 'bold 18px system-ui, sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText('VS', mid, avatarCy + 6)

  y += AVATAR_R * 2 + 16

  ctx.fillStyle = '#4a2f3d'
  ctx.font = '22px system-ui, "Microsoft YaHei", "PingFang SC", sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText(truncateName(payload.mineName, 10), leftCx, y + 24)
  ctx.fillText(truncateName(payload.ownerName, 10), rightCx, y + 24)
  y += 36

  if (payload.hint) {
    ctx.fillStyle = '#6b4f5f'
    ctx.font = '15px system-ui, "Microsoft YaHei", sans-serif'
    ctx.textAlign = 'center'
    const hintLines = wrapLines(ctx, payload.hint, CW - P * 2)
    for (const line of hintLines) {
      ctx.fillText(line, CW / 2, y + 18)
      y += 22
    }
    y += 16
  }

  const colW = (CW - P * 2 - COL_GAP) / 2
  const leftX = P
  const rightX = P + colW + COL_GAP

  for (const sec of payload.sections) {
    y += 8

    ctx.fillStyle = '#4a2f3d'
    ctx.font = 'bold 20px system-ui, "Microsoft YaHei", sans-serif'
    ctx.textAlign = 'left'
    ctx.fillText(sec.title, P, y + 22)
    y += 36

    if (sec.evalText) {
      ctx.fillStyle = '#6b4f5f'
      ctx.font = '15px system-ui, "Microsoft YaHei", sans-serif'
      const evalLines = wrapLines(ctx, sec.evalText, CW - P * 2)
      for (const line of evalLines) {
        ctx.fillText(line, P, y + 16)
        y += 20
      }
      y += 8
    }

    if (sec.kind === 'overlap' && sec.hasData) {
      const cardH = 88
      drawCard(ctx, P, y, CW - P * 2, cardH, '#e4d9e0', 14)
      ctx.textAlign = 'center'
      ctx.fillStyle = '#9d4080'
      ctx.font = 'bold 42px system-ui, "Microsoft YaHei", "PingFang SC", sans-serif'
      ctx.fillText(String(sec.overlapCount ?? 0), CW / 2, y + 42)
      ctx.fillStyle = '#6b4f5f'
      ctx.font = '14px system-ui, "Microsoft YaHei", sans-serif'
      ctx.fillText('重合图鉴（library_id 去重）', CW / 2, y + 62)
      ctx.fillStyle = '#8a6f7d'
      ctx.font = '13px system-ui, "Microsoft YaHei", sans-serif'
      ctx.fillText(
        `你 ${sec.mineUniqueCount ?? 0} 款 · 对方 ${sec.ownerUniqueCount ?? 0} 款`,
        CW / 2,
        y + 82,
      )
      ctx.textAlign = 'left'
      y += cardH + 8
    } else if (!sec.hasData) {
      ctx.fillStyle = '#8a6f7d'
      ctx.font = '16px system-ui, "Microsoft YaHei", sans-serif'
      ctx.textAlign = 'center'
      ctx.fillText(`暂无${sec.title}数据`, CW / 2, y + 28)
      ctx.textAlign = 'left'
      y += 56
    } else {
      ctx.fillStyle = '#6b4f5f'
      ctx.font = '14px system-ui, "Microsoft YaHei", sans-serif'
      ctx.textAlign = 'center'
      ctx.fillText(truncateName(payload.mineName, 8), leftX + colW / 2, y + 16)
      ctx.fillText(truncateName(payload.ownerName, 8), rightX + colW / 2, y + 16)
      ctx.textAlign = 'left'
      y += 30

      const rowCount = sec.shareRowCount ?? 4
      for (let i = 0; i < rowCount; i++) {
        const rowY = y + i * 44
        const mr = sec.mineRows[i] ?? { name: '', pct: '' }
        const or = sec.ownerRows[i] ?? { name: '', pct: '' }
        drawRowCell(ctx, leftX, rowY, colW, mr)
        drawRowCell(ctx, rightX, rowY, colW, or)
      }
      y += rowCount * 44 + 8
    }

    y += 20
  }

  ctx.fillStyle = '#927084'
  ctx.font = '13px system-ui, "Microsoft YaHei", sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText('Lo研社 · 衣柜统计', CW / 2, y + 22)

  return canvas
}

function truncateName(s: string, max: number): string {
  if (!s) return ''
  return s.length > max ? `${s.slice(0, max)}…` : s
}

function drawRowCell(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, row: CompareShareRow) {
  drawCard(ctx, x, y, w, 38, '#ebe3e8', 10)
  const has = row.name || row.pct
  if (!has) return
  ctx.fillStyle = '#4a2f3d'
  ctx.font = '15px system-ui, "Microsoft YaHei", sans-serif'
  ctx.textAlign = 'left'
  const name = truncateName(row.name, 12)
  ctx.fillText(name, x + 10, y + 25)
  ctx.textAlign = 'right'
  ctx.fillText(row.pct, x + w - 10, y + 25)
  ctx.textAlign = 'left'
}

async function generateAndUpload() {
  if (!import.meta.client || generating.value) return
  errorMsg.value = ''
  serverRelativeUrl.value = ''
  showSharePreviewModal.value = false
  const payload = props.payload
  if (!payload.sections.length) {
    errorMsg.value = '暂无可用于分享的数据'
    return
  }

  generating.value = true
  try {
    const canvas = await drawShareCanvas(payload)
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.92)
    )
    if (!blob) {
      errorMsg.value = '生成图片失败'
      return
    }
    const file = new File([blob], `wardrobe-compare-${Date.now()}.jpg`, { type: 'image/jpeg' })
    const res = await uploadTempFileToOSS(file)
    if (!res?.file_url) {
      errorMsg.value = '上传失败：未返回地址'
      return
    }
    serverRelativeUrl.value = res.file_url
    showSharePreviewModal.value = true
  } catch (e) {
    console.error(e)
    errorMsg.value = '生成或上传失败，请稍后重试'
  } finally {
    generating.value = false
  }
}
</script>

<style scoped>
.wardrobe-compare-share {
  background: var(--neu-dent, #e4d9e0);
}

.neu-share-btn {
  background: var(--neu-raised, #ebe3e8);
  box-shadow:
    4px 4px 10px rgba(150, 110, 130, 0.22),
    -3px -3px 10px rgba(255, 252, 254, 0.9),
    inset 0 1px 0 rgba(255, 255, 255, 0.55);
}

.dark .neu-share-btn {
  --neu-raised: #2e252c;
  box-shadow:
    4px 4px 12px rgba(0, 0, 0, 0.4),
    -2px -2px 8px rgba(130, 90, 110, 0.06),
    inset 0 1px 0 rgba(255, 210, 230, 0.05);
}

/* Teleport 到 body，自带变量与对比弹窗一致 */
.share-preview-modal {
  --neu-base: #e5dce2;
  --neu-raised: #ebe3e8;
  --neu-dent: #e4d9e0;
  --neu-shadow-d: rgba(150, 110, 130, 0.24);
  --neu-shadow-l: rgba(255, 252, 254, 0.94);
  --neu-inset-hi: rgba(255, 255, 255, 0.62);
  background-color: #ebe3e8;
  box-shadow:
    10px 10px 26px var(--neu-shadow-d),
    -8px -8px 22px var(--neu-shadow-l),
    inset 1px 1px 0 rgba(255, 255, 255, 0.55);
}

.dark .share-preview-modal {
  --neu-base: #19141a;
  --neu-raised: #241d26;
  --neu-dent: #18141a;
  --neu-shadow-d: rgba(0, 0, 0, 0.5);
  --neu-shadow-l: rgba(100, 70, 90, 0.1);
  --neu-inset-hi: rgba(255, 210, 230, 0.05);
  background-color: #241d26;
  box-shadow:
    8px 8px 22px var(--neu-shadow-d),
    -6px -6px 18px var(--neu-shadow-l),
    inset 1px 1px 0 var(--neu-inset-hi);
}

.share-preview-modal__head {
  background-color: var(--neu-raised);
  border-bottom: 1px solid #dfc9d4;
}

.dark .share-preview-modal__head {
  border-bottom-color: #3d2f38;
}

.share-preview-modal__body {
  background-color: var(--neu-raised);
}

.share-preview-modal__footer {
  background-color: var(--neu-raised);
}

.share-save-album-btn {
  color: #5e3a4b;
  background: var(--neu-raised, #ebe3e8);
  box-shadow:
    3px 3px 8px rgba(150, 110, 130, 0.2),
    -2px -2px 8px rgba(255, 252, 254, 0.85);
  border: 1px solid rgba(180, 120, 145, 0.35);
}

.dark .share-save-album-btn {
  color: #fad6e8;
  --neu-raised: #2e252c;
  border-color: rgba(200, 140, 165, 0.25);
  box-shadow:
    3px 3px 10px rgba(0, 0, 0, 0.35),
    -1px -1px 6px rgba(130, 90, 110, 0.05);
}

.share-preview-modal__img {
  -webkit-user-select: auto;
  user-select: auto;
  -webkit-touch-callout: default;
}

.share-preview-app-hint {
  background: rgba(214, 170, 190, 0.35);
  border: 1px solid rgba(180, 120, 145, 0.35);
}

.dark .share-preview-app-hint {
  background: rgba(80, 45, 60, 0.45);
  border-color: rgba(200, 140, 165, 0.25);
}
</style>
