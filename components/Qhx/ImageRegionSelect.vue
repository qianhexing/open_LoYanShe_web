<script setup lang="ts">
import { computed, nextTick, onUnmounted, ref, watch } from 'vue'
import QhxModal from '@/components/Qhx/Modal.vue'
import {
  clamp01,
  cropImageByRegion,
  fullRegion,
  isFullRegion,
  loadHtmlImage,
  normalizeRegion,
  regionToPixel,
  type ImageRegionCropResult,
  type ImageRegionNorm,
} from '@/utils/imageRegion'

type HandleId = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w'
type DragMode = 'create' | 'move' | 'resize' | null

type ImageLayout = {
  offsetX: number
  offsetY: number
  drawW: number
  drawH: number
  naturalW: number
  naturalH: number
  scale: number
  cssW: number
  cssH: number
}

const HANDLE_IDS: HandleId[] = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w']

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    /** 图片地址（blob: / data: / 同源或带 CORS 的 URL） */
    imageSrc: string
    title?: string
    hint?: string
    confirmText?: string
    cancelText?: string
    resetText?: string
    triggerPosition?: { x: number; y: number }
    closeOnBackdrop?: boolean
    zIndex?: number
    /** 初始选区，默认接近全图 */
    initialRegion?: ImageRegionNorm | null
    /** 归一化最小边长 */
    minNorm?: number
    outputType?: string
    outputQuality?: number
    fileName?: string
  }>(),
  {
    title: '选择识图区域',
    hint: '拖动框选实际识图范围，可移动或拉伸选区后确认。',
    confirmText: '确认识图区域',
    cancelText: '取消',
    resetText: '全图',
    closeOnBackdrop: false,
    zIndex: 220,
    initialRegion: null,
    minNorm: 0.04,
    outputType: 'image/jpeg',
    outputQuality: 0.92,
    fileName: 'recognize-region.jpg',
  },
)

const emit = defineEmits<{
  'update:modelValue': [open: boolean]
  close: []
  cancel: []
  confirm: [result: ImageRegionCropResult]
}>()

const wrapperRef = ref<HTMLElement | null>(null)
const stageRef = ref<HTMLElement | null>(null)

const clickPosition = ref({ x: 0, y: 0 })
const loading = ref(false)
const confirming = ref(false)
const loadError = ref<string | null>(null)
const layout = ref<ImageLayout | null>(null)
const region = ref<ImageRegionNorm>(fullRegion())

const dragMode = ref<DragMode>(null)
const activeHandle = ref<HandleId | null>(null)
const dragStartClient = ref({ x: 0, y: 0 })
const dragStartRegion = ref<ImageRegionNorm>(fullRegion())
const createOrigin = ref({ x: 0, y: 0 })

let resizeObserver: ResizeObserver | null = null
let activeImage: HTMLImageElement | null = null

const panelClass = computed(
  () =>
    'bg-white dark:bg-gray-900 rounded-[10px] border border-gray-100 dark:border-gray-800 shadow-xl w-full min-w-0 max-w-[min(92vw,44rem)] flex flex-col max-h-[min(96vh,920px)]',
)

const selectionStyle = computed(() => {
  const lay = layout.value
  const r = region.value
  if (!lay) return { display: 'none' }
  return {
    left: `${lay.offsetX + r.x * lay.drawW}px`,
    top: `${lay.offsetY + r.y * lay.drawH}px`,
    width: `${Math.max(1, r.w * lay.drawW)}px`,
    height: `${Math.max(1, r.h * lay.drawH)}px`,
  }
})

const regionMeta = computed(() => {
  const lay = layout.value
  if (!lay) return ''
  const px = regionToPixel(region.value, lay.naturalW, lay.naturalH)
  const full = isFullRegion(region.value)
  return full
    ? `全图 ${lay.naturalW}×${lay.naturalH}`
    : `${px.w}×${px.h} · 原图 ${lay.naturalW}×${lay.naturalH}`
})

function releaseImage() {
  if (activeImage) {
    activeImage.onload = null
    activeImage.onerror = null
    activeImage.src = ''
    activeImage = null
  }
}

function measureLayout(img: HTMLImageElement): ImageLayout | null {
  const wrap = wrapperRef.value
  if (!wrap || !img.naturalWidth) return null
  const nw = img.naturalWidth
  const nh = img.naturalHeight
  const aw = Math.max(1, Math.floor(wrap.clientWidth))
  const ah = Math.max(1, Math.floor(wrap.clientHeight))
  const scale = Math.min(aw / nw, ah / nh)
  const dw = Math.floor(nw * scale)
  const dh = Math.floor(nh * scale)
  const ox = Math.floor((aw - dw) / 2)
  const oy = Math.floor((ah - dh) / 2)
  return {
    offsetX: ox,
    offsetY: oy,
    drawW: dw,
    drawH: dh,
    naturalW: nw,
    naturalH: nh,
    scale,
    cssW: aw,
    cssH: ah,
  }
}

function applyInitialRegion() {
  const init = props.initialRegion
  region.value = normalizeRegion(init ?? fullRegion(), props.minNorm)
}

function redraw() {
  if (!activeImage?.complete || !activeImage.naturalWidth) return
  layout.value = measureLayout(activeImage)
}

async function loadImage(src: string) {
  releaseImage()
  loadError.value = null
  loading.value = true
  layout.value = null
  if (!src?.trim()) {
    loadError.value = '未提供图片'
    loading.value = false
    return
  }
  try {
    const img = await loadHtmlImage(src)
    activeImage = img
    await nextTick()
    applyInitialRegion()
    redraw()
  } catch {
    loadError.value = '图片加载失败（可检查跨域或地址是否有效）'
    activeImage = null
  } finally {
    loading.value = false
  }
}

function teardownObserver() {
  resizeObserver?.disconnect()
  resizeObserver = null
}

function setupObserver() {
  teardownObserver()
  const wrap = wrapperRef.value
  if (!wrap || typeof ResizeObserver === 'undefined') return
  resizeObserver = new ResizeObserver(() => redraw())
  resizeObserver.observe(wrap)
}

function clientToNorm(clientX: number, clientY: number): { x: number; y: number } | null {
  const lay = layout.value
  const stage = stageRef.value
  if (!lay || !stage || lay.drawW <= 0 || lay.drawH <= 0) return null
  const rect = stage.getBoundingClientRect()
  const lx = clientX - rect.left - lay.offsetX
  const ly = clientY - rect.top - lay.offsetY
  return {
    x: clamp01(lx / lay.drawW),
    y: clamp01(ly / lay.drawH),
  }
}

function pointInRegion(nx: number, ny: number, r: ImageRegionNorm): boolean {
  return nx >= r.x && nx <= r.x + r.w && ny >= r.y && ny <= r.y + r.h
}

function onPointerDown(e: PointerEvent) {
  if (loading.value || loadError.value || confirming.value) return
  const pt = clientToNorm(e.clientX, e.clientY)
  if (!pt) return
  const target = e.target as HTMLElement | null
  const handle = (target?.dataset?.handle as HandleId | undefined) ?? null

  ;(e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId)
  dragStartClient.value = { x: e.clientX, y: e.clientY }
  dragStartRegion.value = { ...region.value }

  if (handle) {
    dragMode.value = 'resize'
    activeHandle.value = handle
    return
  }
  if (pointInRegion(pt.x, pt.y, region.value)) {
    dragMode.value = 'move'
    activeHandle.value = null
    return
  }
  dragMode.value = 'create'
  activeHandle.value = null
  createOrigin.value = pt
  region.value = normalizeRegion({ x: pt.x, y: pt.y, w: props.minNorm, h: props.minNorm }, props.minNorm)
}

function resizeByHandle(start: ImageRegionNorm, handle: HandleId, dx: number, dy: number): ImageRegionNorm {
  let left = start.x
  let top = start.y
  let right = start.x + start.w
  let bottom = start.y + start.h

  if (handle.includes('w')) left = clamp01(start.x + dx)
  if (handle.includes('e')) right = clamp01(start.x + start.w + dx)
  if (handle.includes('n')) top = clamp01(start.y + dy)
  if (handle.includes('s')) bottom = clamp01(start.y + start.h + dy)

  if (right < left) [left, right] = [right, left]
  if (bottom < top) [top, bottom] = [bottom, top]

  return normalizeRegion({ x: left, y: top, w: right - left, h: bottom - top }, props.minNorm)
}

function onPointerMove(e: PointerEvent) {
  if (!dragMode.value) return
  const lay = layout.value
  if (!lay || lay.drawW <= 0 || lay.drawH <= 0) return

  if (dragMode.value === 'create') {
    const pt = clientToNorm(e.clientX, e.clientY)
    if (!pt) return
    const ox = createOrigin.value.x
    const oy = createOrigin.value.y
    const x = Math.min(ox, pt.x)
    const y = Math.min(oy, pt.y)
    const w = Math.abs(pt.x - ox)
    const h = Math.abs(pt.y - oy)
    region.value = normalizeRegion({ x, y, w, h }, props.minNorm)
    return
  }

  const dx = (e.clientX - dragStartClient.value.x) / lay.drawW
  const dy = (e.clientY - dragStartClient.value.y) / lay.drawH
  const start = dragStartRegion.value

  if (dragMode.value === 'move') {
    let x = start.x + dx
    let y = start.y + dy
    x = Math.min(Math.max(0, x), 1 - start.w)
    y = Math.min(Math.max(0, y), 1 - start.h)
    region.value = { x, y, w: start.w, h: start.h }
    return
  }

  if (dragMode.value === 'resize' && activeHandle.value) {
    region.value = resizeByHandle(start, activeHandle.value, dx, dy)
  }
}

function onPointerUp() {
  dragMode.value = null
  activeHandle.value = null
}

function resetFull() {
  region.value = fullRegion()
}

function closeModal() {
  emit('update:modelValue', false)
  emit('close')
}

function onCancel() {
  emit('cancel')
  closeModal()
}

async function onConfirm() {
  if (confirming.value || loading.value || loadError.value || !props.imageSrc) return
  confirming.value = true
  try {
    const result = await cropImageByRegion(props.imageSrc, region.value, {
      type: props.outputType,
      quality: props.outputQuality,
      fileName: props.fileName,
    })
    emit('confirm', result)
    closeModal()
  } catch (error) {
    loadError.value = error instanceof Error ? error.message : '裁剪失败'
  } finally {
    confirming.value = false
  }
}

/** 与 ColorPicker / ImageCanvasColorPicker 类似：可传入指针坐标作为弹窗动画锚点 */
function openAt(e?: MouseEvent | PointerEvent) {
  if (e) {
    clickPosition.value = { x: e.clientX, y: e.clientY }
  } else if (typeof window !== 'undefined') {
    clickPosition.value = { x: window.innerWidth / 2, y: window.innerHeight / 2 }
  }
  emit('update:modelValue', true)
}

defineExpose({ openAt, region })

watch(
  () => props.modelValue,
  async (open) => {
    if (!open) {
      dragMode.value = null
      activeHandle.value = null
      confirming.value = false
      teardownObserver()
      releaseImage()
      loadError.value = null
      loading.value = false
      layout.value = null
      return
    }
    await nextTick()
    setupObserver()
    await loadImage(props.imageSrc)
    await nextTick()
    redraw()
  },
)

watch(
  () => props.imageSrc,
  async (src) => {
    if (!props.modelValue) return
    await loadImage(src)
    await nextTick()
    redraw()
  },
)

onUnmounted(() => {
  teardownObserver()
  releaseImage()
})
</script>

<template>
  <QhxModal
    :model-value="modelValue"
    :trigger-position="triggerPosition ?? clickPosition"
    :close-on-backdrop="closeOnBackdrop"
    :z-index="zIndex"
    @update:model-value="emit('update:modelValue', $event)"
    @close="emit('close')"
  >
    <div :class="panelClass">
      <div
        class="shrink-0 px-4 pt-4 pb-2 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between gap-2"
      >
        <h3 class="text-base font-semibold text-gray-900 dark:text-gray-100 truncate">
          {{ title }}
        </h3>
        <button
          type="button"
          class="shrink-0 rounded-lg p-1.5 text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-gray-800 dark:hover:text-gray-200"
          aria-label="关闭"
          @click="onCancel"
        >
          <UIcon name="i-heroicons-x-mark-20-solid" class="size-5" />
        </button>
      </div>

      <div class="px-4 py-3 flex-1 min-h-0 flex flex-col gap-3 overflow-hidden">
        <p class="text-xs sm:text-sm text-gray-500 dark:text-gray-400 leading-snug">
          {{ hint }}
        </p>

        <div
          ref="wrapperRef"
          class="relative w-full rounded-lg overflow-hidden bg-gray-100 dark:bg-gray-800 flex-1 min-h-[min(58vh,300px)] max-h-[68vh]"
        >
          <div
            v-if="loading"
            class="absolute inset-0 flex items-center justify-center text-sm text-gray-500 dark:text-gray-400 z-10 bg-gray-100/80 dark:bg-gray-800/80"
          >
            加载中…
          </div>
          <div
            v-else-if="loadError"
            class="absolute inset-0 flex items-center justify-center text-sm text-amber-700 dark:text-amber-300 px-3 text-center z-10"
          >
            {{ loadError }}
          </div>

          <div
            v-show="!loading && !loadError"
            ref="stageRef"
            class="absolute inset-0 touch-none select-none cursor-crosshair"
            style="touch-action: none"
            @pointerdown="onPointerDown"
            @pointermove="onPointerMove"
            @pointerup="onPointerUp"
            @pointercancel="onPointerUp"
            @lostpointercapture="onPointerUp"
          >
            <img
              v-if="imageSrc"
              :src="imageSrc"
              alt=""
              class="pointer-events-none absolute max-w-none"
              draggable="false"
              :style="
                layout
                  ? {
                      left: `${layout.offsetX}px`,
                      top: `${layout.offsetY}px`,
                      width: `${layout.drawW}px`,
                      height: `${layout.drawH}px`,
                    }
                  : { display: 'none' }
              "
            />

            <div
              class="absolute box-border border-2 border-qhx-primary shadow-[0_0_0_1px_rgba(255,255,255,0.65),0_0_0_9999px_rgba(0,0,0,0.45)]"
              :style="selectionStyle"
            >
              <div
                class="pointer-events-none absolute inset-0 opacity-40"
                style="
                  background-image:
                    linear-gradient(to right, rgba(255,255,255,0.55) 1px, transparent 1px),
                    linear-gradient(to bottom, rgba(255,255,255,0.55) 1px, transparent 1px);
                  background-size: 33.333% 33.333%;
                "
              />
              <button
                v-for="id in HANDLE_IDS"
                :key="id"
                type="button"
                :data-handle="id"
                class="absolute z-10 size-3 rounded-full bg-white border-2 border-qhx-primary shadow-sm -translate-x-1/2 -translate-y-1/2"
                :class="{
                  'left-0 top-0 cursor-nwse-resize': id === 'nw',
                  'left-1/2 top-0 cursor-ns-resize': id === 'n',
                  'left-full top-0 cursor-nesw-resize': id === 'ne',
                  'left-full top-1/2 cursor-ew-resize': id === 'e',
                  'left-full top-full cursor-nwse-resize': id === 'se',
                  'left-1/2 top-full cursor-ns-resize': id === 's',
                  'left-0 top-full cursor-nesw-resize': id === 'sw',
                  'left-0 top-1/2 cursor-ew-resize': id === 'w',
                }"
                tabindex="-1"
                aria-hidden="true"
              />
            </div>
          </div>
        </div>

        <div class="shrink-0 flex flex-wrap items-center gap-2 sm:gap-3">
          <p class="text-xs font-mono text-gray-500 dark:text-gray-400 min-w-0 flex-1">
            {{ regionMeta }}
          </p>
          <UButton
            variant="outline"
            size="sm"
            class="shrink-0"
            :disabled="!!loadError || loading || confirming"
            @click="resetFull"
          >
            {{ resetText }}
          </UButton>
          <UButton variant="outline" class="flex-1 sm:flex-none" :disabled="confirming" @click="onCancel">
            {{ cancelText }}
          </UButton>
          <UButton
            type="button"
            class="flex-1 sm:flex-none bg-qhx-primary text-qhx-inverted hover:bg-qhx-primaryHover"
            :loading="confirming"
            :disabled="!!loadError || loading"
            @click="onConfirm"
          >
            {{ confirmText }}
          </UButton>
        </div>
      </div>
    </div>
  </QhxModal>
</template>
