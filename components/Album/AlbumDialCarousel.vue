<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'

export interface AlbumDialSlide {
  id: string | number
  title: string
  /** 展示用图（实况为海报 jpg） */
  image: string
  /** 实况视频相对路径（mp4）；有则详情大图可播放 */
  video?: string
  locked?: boolean
  isCover?: boolean
}

const props = withDefaults(
  defineProps<{
    slides: AlbumDialSlide[]
    modelValue?: number
    showPreview?: boolean
    angleStep?: number
    arcSpan?: number
  }>(),
  {
    modelValue: 0,
    showPreview: false,
    angleStep: 12,
    arcSpan: 132
  }
)

const emit = defineEmits<{
  'update:modelValue': [index: number]
  change: [index: number]
  select: [index: number, slide: AlbumDialSlide]
}>()

const rootRef = ref<HTMLElement | null>(null)
const dialSize = ref(340)
const isDragging = ref(false)
const dragFraction = ref(0)

/** 仅过滤误触微移；过半弧距即吸附邻居，不再用高阈值回弹 */
const DRAG_DEADZONE = 0.06
/** 超过此比例直接认定跨项（略低于 0.5，减少「停在中间却弹回」） */
const SNAP_COMMIT = 0.32
/** 甩动速度（步/秒）超过则按方向切项 */
const FLING_VELOCITY = 1.15
const RUBBER_BAND = 0.28

/** 圆半径 — 大圆只露出顶部弧段 */
const CIRCLE_R_RATIO = 0.54
/** 选中卡上方留给指针的空隙（含三角指示） */
const POINTER_CLEAR = 22
/** 底部页码与弧线下沿留白 */
const BOTTOM_PAD = 14

/** 卡片 宽3:高4 */
const CARD_W = 54
const CARD_H = 72

const slideCount = computed(() => props.slides.length)

function cardHalfHeight(): number {
  const h = dialSize.value >= 768 ? 83 : CARD_H
  return (h * 1.12) / 2
}

function clampIndex(i: number): number {
  const n = slideCount.value
  if (n <= 0) return 0
  return Math.min(Math.max(0, i), n - 1)
}

const currentIndex = computed(() => clampIndex(props.modelValue ?? 0))

/** 拖动中按虚拟位置取最近项，用于实时浅高亮与页码 */
const previewIndex = computed(() => {
  if (!isDragging.value) return currentIndex.value
  return clampIndex(Math.round(currentIndex.value + dragFraction.value))
})

const activeSlide = computed(() => props.slides[currentIndex.value] ?? null)

/**
 * 舞台高度贴合可见弧段：上沿卡顶+指针，下沿顾及两侧卡与页码，
 * 避免矩形占位远高于半圆视觉。
 */
const stageLayout = computed(() => {
  const r = dialSize.value * CIRCLE_R_RATIO
  const half = cardHalfHeight()
  const aboveArc = half + POINTER_CLEAR
  const sideAngle = Math.max(props.angleStep * 2, 18)
  const sideDrop = r * (1 - Math.sin(((90 - sideAngle) * Math.PI) / 180))
  const belowArc = half * 0.92 + sideDrop + BOTTOM_PAD
  const height = Math.ceil(aboveArc + belowArc)
  return {
    r,
    cx: dialSize.value / 2,
    /** 弧顶落在选中卡中心，紧贴舞台上沿 */
    cy: aboveArc + r,
    height
  }
})

function circleMetrics() {
  const { r, cx, cy } = stageLayout.value
  return { r, cx, cy }
}

const stageHeight = computed(() => stageLayout.value.height)

function pointOnCircle(angleDeg: number) {
  const { r, cx, cy } = circleMetrics()
  const rad = (angleDeg * Math.PI) / 180
  return {
    x: cx + r * Math.cos(rad),
    y: cy - r * Math.sin(rad)
  }
}

function setIndex(index: number) {
  const next = clampIndex(index)
  emit('update:modelValue', next)
  emit('change', next)
}

function applyRubberBand(rawDelta: number): number {
  const atStart = currentIndex.value <= 0 && rawDelta > 0
  const atEnd = currentIndex.value >= slideCount.value - 1 && rawDelta < 0
  if (atStart || atEnd) return rawDelta * RUBBER_BAND
  return rawDelta
}

let dragStartX = 0
let lastMoveX = 0
let lastMoveTime = 0
let velocitySteps = 0
let didDrag = false
let resizeObserver: ResizeObserver | null = null

function refreshSize() {
  if (!rootRef.value) return
  const w = rootRef.value.clientWidth
  if (w > 0) {
    dialSize.value = Math.min(Math.max(w, 280), 520)
  }
}

function getPxPerStep(): number {
  const { r } = circleMetrics()
  const stepRad = (props.angleStep * Math.PI) / 180
  /** 弦长比 sin(step) 更贴近手指拖过一格的真实弧距 */
  return Math.max(r * 2 * Math.sin(stepRad / 2), 1)
}

function resolveSnapIndex(): number {
  const base = currentIndex.value
  const frac = dragFraction.value
  const absFrac = Math.abs(frac)

  if (absFrac < DRAG_DEADZONE && Math.abs(velocitySteps) < FLING_VELOCITY) {
    return base
  }

  /** 甩动：即使位移未过半也跟手势方向切一格 */
  if (Math.abs(velocitySteps) >= FLING_VELOCITY) {
    const dir = velocitySteps > 0 ? 1 : -1
    if (absFrac < SNAP_COMMIT) {
      return clampIndex(base + dir)
    }
  }

  if (absFrac >= SNAP_COMMIT) {
    return clampIndex(base + Math.sign(frac) * Math.max(1, Math.round(absFrac)))
  }

  return clampIndex(Math.round(base + frac))
}

function onDragStart(clientX: number) {
  if (slideCount.value <= 1) return
  dragStartX = clientX
  lastMoveX = clientX
  lastMoveTime = performance.now()
  velocitySteps = 0
  didDrag = false
  isDragging.value = true
  dragFraction.value = 0
  refreshSize()
}

function onDragMove(clientX: number) {
  if (!isDragging.value || slideCount.value <= 1) return
  const now = performance.now()
  const dt = Math.max(now - lastMoveTime, 1)
  const pxPerStep = getPxPerStep()
  const instantVel = -(clientX - lastMoveX) / pxPerStep / (dt / 1000)
  velocitySteps = velocitySteps * 0.65 + instantVel * 0.35
  lastMoveX = clientX
  lastMoveTime = now

  const rawDelta = clientX - dragStartX
  if (Math.abs(rawDelta) > 4) didDrag = true
  const adjusted = applyRubberBand(rawDelta)
  dragFraction.value = -adjusted / pxPerStep
}

function onDragEnd() {
  if (!isDragging.value) return
  const next = resolveSnapIndex()
  isDragging.value = false
  dragFraction.value = 0
  velocitySteps = 0
  if (next !== currentIndex.value) {
    setIndex(next)
  }
  /** 避免 touchend 后合成 click 误切；下一帧再清会太早 */
  if (didDrag) {
    window.setTimeout(() => {
      didDrag = false
    }, 80)
  }
}

function handleTouchStart(e: TouchEvent) {
  onDragStart(e.touches[0].clientX)
}

function handleTouchMove(e: TouchEvent) {
  if (!isDragging.value) return
  e.preventDefault()
  onDragMove(e.touches[0].clientX)
}

function handleTouchEnd() {
  onDragEnd()
}

function handleMouseDown(e: MouseEvent) {
  if (e.button !== 0) return
  e.preventDefault()
  onDragStart(e.clientX)
  const onMove = (ev: MouseEvent) => onDragMove(ev.clientX)
  const onUp = () => {
    document.removeEventListener('mousemove', onMove)
    document.removeEventListener('mouseup', onUp)
    onDragEnd()
  }
  document.addEventListener('mousemove', onMove)
  document.addEventListener('mouseup', onUp)
}

function getItemStyle(index: number) {
  const offset = index - currentIndex.value - dragFraction.value
  const maxVisible = props.arcSpan / props.angleStep / 2 + 1.2
  if (Math.abs(offset) > maxVisible) {
    return { display: 'none' }
  }

  const angleDeg = 90 - offset * props.angleStep
  const { x, y } = pointOnCircle(angleDeg)
  const dist = Math.abs(offset)
  const isPreview = isDragging.value && index === previewIndex.value
  const scale = Math.max(0.76, 1.1 - dist * 0.13) * (isPreview ? 1.04 : 1)
  const opacity = Math.max(0.5, 1 - dist * 0.15)
  /** 沿圆弧径向旋转，使卡片贴合轨道 */
  const rotate = 90 - angleDeg

  return {
    left: `${x}px`,
    top: `${y}px`,
    transform: `translate(-50%, -50%) rotate(${rotate}deg) scale(${scale})`,
    opacity: String(opacity),
    zIndex: String(Math.round((isPreview ? 140 : 120) - dist * 12)),
    transition: isDragging.value
      ? 'none'
      : 'left 0.32s cubic-bezier(0.34,1.2,0.64,1), top 0.32s cubic-bezier(0.34,1.2,0.64,1), transform 0.32s cubic-bezier(0.34,1.2,0.64,1), opacity 0.28s ease, box-shadow 0.2s ease'
  }
}

function handleItemClick(index: number) {
  if (isDragging.value || didDrag) return
  if (index !== currentIndex.value) {
    setIndex(index)
  }
}

function itemToneClass(index: number) {
  if (index === currentIndex.value && !isDragging.value) {
    return 'album-dial-item--active'
  }
  if (isDragging.value && index === previewIndex.value) {
    return index === currentIndex.value
      ? 'album-dial-item--active album-dial-item--preview'
      : 'album-dial-item--preview'
  }
  if (isDragging.value && index === currentIndex.value && index !== previewIndex.value) {
    return 'album-dial-item--dim'
  }
  return 'album-dial-item--idle'
}

const pointerStyle = computed(() => {
  const top = pointOnCircle(90)
  return { left: `${top.x}px`, top: `${top.y}px` }
})

function buildArcPath(rScale: number) {
  const { r, cx, cy } = circleMetrics()
  const radius = r * rScale
  const startAngle = 90 + props.arcSpan / 2
  const endAngle = 90 - props.arcSpan / 2
  const toPt = (deg: number) => {
    const rad = (deg * Math.PI) / 180
    return { x: cx + radius * Math.cos(rad), y: cy - radius * Math.sin(rad) }
  }
  const s = toPt(startAngle)
  const e = toPt(endAngle)
  return `M ${s.x} ${s.y} A ${radius} ${radius} 0 0 1 ${e.x} ${e.y}`
}

const arcPath = computed(() => buildArcPath(1))
const arcPathInner = computed(() => buildArcPath(0.94))

watch(
  () => props.slides.length,
  () => nextTick(refreshSize)
)

onMounted(async () => {
  await nextTick()
  refreshSize()
  if (import.meta.client && rootRef.value) {
    resizeObserver = new ResizeObserver(refreshSize)
    resizeObserver.observe(rootRef.value)
  }
})

onUnmounted(() => {
  resizeObserver?.disconnect()
})
</script>

<template>
  <div ref="rootRef" class="album-dial-carousel w-full select-none">
    <div
      v-if="showPreview && activeSlide"
      class="album-dial-preview relative mx-auto mb-2 overflow-hidden rounded-xl shadow-lg ring-1 ring-gray-200/80"
      :style="{ width: `${Math.min(dialSize * 0.42, 200)}px`, aspectRatio: '3/4' }"
    >
      <img :src="activeSlide.image" :alt="activeSlide.title" class="h-full w-full object-cover" draggable="false" />
      <div class="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent" />
      <div class="absolute inset-x-0 bottom-0 px-3 pb-2 pt-6">
        <p class="text-sm font-bold text-white drop-shadow">{{ activeSlide.title }}</p>
      </div>
    </div>

    <div
      class="album-dial-stage relative mx-auto touch-none overflow-hidden"
      :style="{ width: `${dialSize}px`, height: `${stageHeight}px` }"
      @touchstart="handleTouchStart"
      @touchmove="handleTouchMove"
      @touchend="handleTouchEnd"
      @mousedown="handleMouseDown"
    >
      <svg
        class="pointer-events-none absolute inset-0"
        :width="dialSize"
        :height="stageHeight"
        :viewBox="`0 0 ${dialSize} ${stageHeight}`"
      >
        <defs>
          <linearGradient id="album-dial-arc-grad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stop-color="#7130ae" stop-opacity="0.1" />
            <stop offset="50%" stop-color="#7130ae" stop-opacity="0.4" />
            <stop offset="100%" stop-color="#7130ae" stop-opacity="0.1" />
          </linearGradient>
        </defs>
        <path
          :d="arcPath"
          fill="none"
          stroke="url(#album-dial-arc-grad)"
          stroke-width="5"
          stroke-linecap="round"
          opacity="0.3"
        />
        <path
          :d="arcPath"
          fill="none"
          stroke="url(#album-dial-arc-grad)"
          stroke-width="2"
          stroke-linecap="round"
        />
        <path
          :d="arcPathInner"
          fill="none"
          stroke="currentColor"
          stroke-width="1"
          stroke-linecap="round"
          class="text-qhx-primary/12"
        />
      </svg>

      <div
        class="album-dial-pointer pointer-events-none absolute z-[130]"
        :style="{ left: pointerStyle.left, top: pointerStyle.top, transform: 'translate(-50%, calc(-100% - 3px))' }"
      >
        <div class="flex flex-col items-center">
          <div class="h-0 w-0 border-x-[5px] border-x-transparent border-t-[7px] border-t-qhx-primary drop-shadow-sm" />
        </div>
      </div>

      <div
        class="pointer-events-none absolute z-[90] -translate-x-1/2 -translate-y-1/2 rounded-full bg-qhx-primary/8 blur-lg"
        :style="{
          left: pointerStyle.left,
          top: pointerStyle.top,
          width: `${CARD_W + 20}px`,
          height: `${CARD_H + 12}px`
        }"
      />

      <button
        v-for="(slide, index) in slides"
        :key="slide.id"
        type="button"
        class="album-dial-item absolute overflow-hidden"
        :class="itemToneClass(index)"
        :style="getItemStyle(index)"
        @click="handleItemClick(index)"
      >
        <img :src="slide.image" :alt="slide.title" class="h-full w-full object-cover" draggable="false" />
        <div class="album-dial-item-shine pointer-events-none absolute inset-0" />
        <div v-if="slide.locked" class="absolute inset-0 flex items-center justify-center bg-black/40 backdrop-blur-[1px]">
          <div class="flex h-6 w-6 items-center justify-center rounded-full bg-black/35 ring-1 ring-white/20">
            <UIcon name="i-heroicons-lock-closed" class="h-3 w-3 text-white" />
          </div>
        </div>
        <div
          v-if="slide.isCover"
          class="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent px-0.5 pb-0.5 pt-3 text-center text-[8px] font-semibold tracking-wide text-white"
        >
          封面
        </div>
      </button>

      <p class="pointer-events-none absolute inset-x-0 bottom-0 text-center text-[10px] tracking-wide text-gray-400/90">
        {{ previewIndex + 1 }} / {{ slideCount }}
      </p>
    </div>
  </div>
</template>

<style scoped>
.album-dial-item {
  width: 54px;
  height: 72px;
  aspect-ratio: 3 / 4;
  cursor: grab;
  border-radius: 8px;
  background: #fff;
  transition: box-shadow 0.28s ease;
  transform-origin: center center;
  will-change: transform, left, top;
}

.album-dial-item--idle {
  box-shadow:
    0 2px 6px rgba(0, 0, 0, 0.1),
    0 0 0 1.5px rgba(255, 255, 255, 0.95);
}

.album-dial-item--dim {
  box-shadow:
    0 2px 6px rgba(0, 0, 0, 0.08),
    0 0 0 1.5px rgba(113, 48, 174, 0.22);
  opacity: 0.88;
}

.album-dial-item--preview {
  box-shadow:
    0 3px 12px rgba(113, 48, 174, 0.18),
    0 0 0 2px rgba(113, 48, 174, 0.45);
}

.album-dial-item--active {
  box-shadow:
    0 4px 16px rgba(113, 48, 174, 0.26),
    0 2px 6px rgba(0, 0, 0, 0.1),
    0 0 0 2px #7130ae;
}

.album-dial-item--active.album-dial-item--preview {
  box-shadow:
    0 4px 16px rgba(113, 48, 174, 0.3),
    0 0 0 2px #7130ae;
}

.album-dial-item-shine {
  background: linear-gradient(135deg, rgba(255, 255, 255, 0.2) 0%, transparent 50%);
}

.album-dial-stage:active .album-dial-item {
  cursor: grabbing;
}

.album-dial-pointer {
  filter: drop-shadow(0 1px 3px rgba(0, 0, 0, 0.1));
}

@media (min-width: 768px) {
  .album-dial-item {
    width: 62px;
    height: 83px;
  }
}
</style>
