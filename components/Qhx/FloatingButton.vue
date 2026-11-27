<!-- 悬浮可拖拽按钮，支持插槽，松开自动吸附边界 -->
<template>
  <div
    ref="rootRef"
    class="fixed z-[100] cursor-grab active:cursor-grabbing touch-none select-none"
    :class="{ 'transition-all duration-300 ease-out': !isDragging }"
    :style="buttonStyle"
    @mousedown="onDragStart"
    @touchstart="onDragStart"
    @click.capture="onCaptureClick"
  >
    <slot />
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, nextTick, watch } from 'vue'

type Edge = 'left' | 'right' | 'top' | 'bottom'

type InitialPosition = 'bottom-left' | 'bottom-right' | 'top-left' | 'top-right' | 'right'

interface Props {
  /** 初始 x 位置，默认贴右 */
  initialX?: number
  /** 初始 y 位置 */
  initialY?: number
  /** 初始位置预设：bottom-left 左下角, right 右侧居中 */
  initialPosition?: InitialPosition
  /** 距边缘的安全距离 */
  margin?: number
  /** 额外距底部的偏移（如 Tab 栏高度），叠加 margin；是否再叠安全区见 includeSafeArea */
  bottomOffset?: number
  /** 额外距顶部的偏移（如状态栏），叠加 margin */
  topOffset?: number
  /**
   * 是否叠加 env(safe-area-inset-bottom)。
   * Tab 内嵌传入的 bottomOffset 通常已含安全区，应设为 false，避免双倍抬高。
   */
  includeSafeArea?: boolean
  /** 允许吸附的边；搭配 FAB 建议仅 left/right，避免吸到顶底被导航挡住 */
  snapEdges?: Edge[]
  /** 吸附动画时长 ms */
  snapDuration?: number
}

const props = withDefaults(defineProps<Props>(), {
  initialX: undefined,
  initialY: undefined,
  initialPosition: 'right',
  margin: 12,
  bottomOffset: 0,
  topOffset: 0,
  includeSafeArea: true,
  snapEdges: () => ['left', 'right', 'top', 'bottom'],
  snapDuration: 300,
})

const emit = defineEmits<{
  dragEnd: [position: { x: number; y: number; edge: Edge }]
}>()

const rootRef = ref<HTMLElement | null>(null)
const isDragging = ref(false)
const pos = ref({ x: 0, y: 0 })
const startMouse = ref({ x: 0, y: 0 })
const startPos = ref({ x: 0, y: 0 })
const hasDragged = ref(false)
const DRAG_THRESHOLD = 5
const size = ref({ w: 0, h: 0 })
const rafId = ref<number | null>(null)
const safeAreaBottom = ref(0)
/** 是否已用真实尺寸完成过一次定位（v-show 隐藏时宽高为 0，不能算） */
const hasInitialized = ref(false)

const readSafeAreaBottom = (): number => {
  if (typeof document === 'undefined') return 0
  const probe = document.createElement('div')
  probe.style.cssText =
    'position:fixed;bottom:0;visibility:hidden;padding-bottom:env(safe-area-inset-bottom,0px)'
  document.documentElement.appendChild(probe)
  const pb = Number.parseFloat(getComputedStyle(probe).paddingBottom) || 0
  document.documentElement.removeChild(probe)
  return pb
}

const syncSafeArea = () => {
  safeAreaBottom.value = props.includeSafeArea ? readSafeAreaBottom() : 0
}

const effectiveTopInset = computed(() => props.margin + props.topOffset)
const effectiveBottomInset = computed(
  () =>
    props.margin +
    props.bottomOffset +
    (props.includeSafeArea ? safeAreaBottom.value : 0),
)

const allowedEdges = computed(() => {
  const set = new Set(props.snapEdges?.length ? props.snapEdges : ['left', 'right', 'top', 'bottom'])
  return set
})

const updatePosition = (x: number, y: number) => {
  if (rafId.value !== null) cancelAnimationFrame(rafId.value)
  rafId.value = requestAnimationFrame(() => {
    pos.value = { x, y }
    rafId.value = null
  })
}

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v))

const clampY = (y: number, vh: number, h: number) => {
  const maxY = Math.max(effectiveTopInset.value, vh - h - effectiveBottomInset.value)
  return clamp(y, effectiveTopInset.value, maxY)
}

const clampX = (x: number, vw: number, w: number) => {
  const m = props.margin
  const maxX = Math.max(m, vw - w - m)
  return clamp(x, m, maxX)
}

/** 仅把当前位置夹进安全区（保留用户拖过的大致位置） */
const reclampPosition = () => {
  if (typeof window === 'undefined') return
  const { w, h } = size.value
  if (w <= 0 || h <= 0) return
  const vw = window.innerWidth
  const vh = window.innerHeight
  pos.value = {
    x: clampX(pos.value.x, vw, w),
    y: clampY(pos.value.y, vh, h),
  }
}

/** 计算最近边缘并返回吸附后的位置 */
const snapToEdge = (): { x: number; y: number; edge: Edge } => {
  const m = props.margin
  const { w, h } = size.value
  const vw = typeof window !== 'undefined' ? window.innerWidth : 800
  const vh = typeof window !== 'undefined' ? window.innerHeight : 600
  const edges = allowedEdges.value

  const cx = pos.value.x + w / 2
  const cy = pos.value.y + h / 2

  const candidates: Array<{ edge: Edge; dist: number }> = []
  if (edges.has('left')) candidates.push({ edge: 'left', dist: cx })
  if (edges.has('right')) candidates.push({ edge: 'right', dist: vw - cx })
  if (edges.has('top')) candidates.push({ edge: 'top', dist: cy })
  if (edges.has('bottom')) candidates.push({ edge: 'bottom', dist: vh - cy })

  if (!candidates.length) {
    return { x: clampX(pos.value.x, vw, w), y: clampY(pos.value.y, vh, h), edge: 'left' }
  }

  candidates.sort((a, b) => a.dist - b.dist)
  const edge = candidates[0]!.edge
  const ySafe = clampY(pos.value.y, vh, h)

  if (edge === 'left') return { x: m, y: ySafe, edge }
  if (edge === 'right') return { x: vw - w - m, y: ySafe, edge }
  if (edge === 'top') {
    return {
      x: clampX(pos.value.x, vw, w),
      y: effectiveTopInset.value,
      edge,
    }
  }
  return {
    x: clampX(pos.value.x, vw, w),
    y: vh - h - effectiveBottomInset.value,
    edge,
  }
}

const onDragStart = (e: MouseEvent | TouchEvent) => {
  if (!rootRef.value) return
  hasDragged.value = false
  isDragging.value = true
  const isTouch = 'touches' in e
  const clientX = isTouch ? (e as TouchEvent).touches[0].clientX : (e as MouseEvent).clientX
  const clientY = isTouch ? (e as TouchEvent).touches[0].clientY : (e as MouseEvent).clientY
  startMouse.value = { x: clientX, y: clientY }
  startPos.value = { ...pos.value }
}

const onMove = (e: MouseEvent | TouchEvent) => {
  if (!isDragging.value || !rootRef.value) return
  const isTouch = 'touches' in e
  const clientX = isTouch ? (e as TouchEvent).touches[0].clientX : (e as MouseEvent).clientX
  const clientY = isTouch ? (e as TouchEvent).touches[0].clientY : (e as MouseEvent).clientY
  const dx = clientX - startMouse.value.x
  const dy = clientY - startMouse.value.y
  if (Math.sqrt(dx * dx + dy * dy) > DRAG_THRESHOLD) hasDragged.value = true

  const vw = window.innerWidth
  const vh = window.innerHeight
  const { w, h } = size.value

  const nx = clampX(startPos.value.x + dx, vw, w)
  const ny = clampY(startPos.value.y + dy, vh, h)

  updatePosition(nx, ny)
}

const onCaptureClick = (e: MouseEvent) => {
  if (hasDragged.value) {
    e.preventDefault()
    e.stopPropagation()
  }
}

const onDragEnd = () => {
  if (!isDragging.value || !rootRef.value) return
  isDragging.value = false
  const snapped = snapToEdge()
  pos.value = { x: snapped.x, y: snapped.y }
  emit('dragEnd', snapped)
}

const initPosition = () => {
  if (typeof window === 'undefined') return
  const { w, h } = size.value
  if (w <= 0 || h <= 0) return

  const vw = window.innerWidth
  const vh = window.innerHeight
  const m = props.margin
  const bottomInset = effectiveBottomInset.value
  const topInset = effectiveTopInset.value
  const maxY = Math.max(topInset, vh - h - bottomInset)

  if (props.initialX !== undefined && props.initialY !== undefined) {
    pos.value = {
      x: clampX(props.initialX, vw, w),
      y: clamp(props.initialY, topInset, maxY),
    }
  } else if (props.initialPosition === 'bottom-left') {
    pos.value = { x: m, y: maxY }
  } else if (props.initialPosition === 'bottom-right') {
    pos.value = { x: vw - w - m, y: maxY }
  } else if (props.initialPosition === 'top-left') {
    pos.value = { x: m, y: topInset }
  } else if (props.initialPosition === 'top-right') {
    pos.value = { x: vw - w - m, y: topInset }
  } else {
    pos.value = {
      x: vw - w - m,
      y: clamp(vh / 2 - h / 2, topInset, maxY),
    }
  }
  hasInitialized.value = true
}

/** 尺寸变化：从 0→有（如 v-show 显示）重新落位；已初始化则只夹紧 */
const applySizeFromRect = (rect: DOMRectReadOnly | DOMRect) => {
  const next = { w: rect.width, h: rect.height }
  const wasEmpty = size.value.w <= 0 || size.value.h <= 0
  size.value = next
  if (next.w <= 0 || next.h <= 0) return
  if (wasEmpty || !hasInitialized.value) {
    initPosition()
  } else {
    reclampPosition()
  }
}

const observeSize = (): (() => void) | undefined => {
  if (!rootRef.value || typeof ResizeObserver === 'undefined') return undefined
  const ro = new ResizeObserver((entries) => {
    const entry = entries[0]
    if (entry) {
      applySizeFromRect(entry.contentRect)
      return
    }
    if (rootRef.value) applySizeFromRect(rootRef.value.getBoundingClientRect())
  })
  ro.observe(rootRef.value)
  return () => ro.disconnect()
}

const onWindowResize = () => {
  if (!rootRef.value) return
  applySizeFromRect(rootRef.value.getBoundingClientRect())
}

const buttonStyle = computed(() => ({
  left: `${pos.value.x}px`,
  top: `${pos.value.y}px`,
  transform: 'none',
}))

let resizeCleanup: (() => void) | undefined

onMounted(async () => {
  syncSafeArea()
  await nextTick()
  if (rootRef.value) {
    applySizeFromRect(rootRef.value.getBoundingClientRect())
  }
  resizeCleanup = observeSize()
  window.addEventListener('mousemove', onMove)
  window.addEventListener('mouseup', onDragEnd)
  window.addEventListener('touchmove', onMove, { passive: true })
  window.addEventListener('touchend', onDragEnd)
  window.addEventListener('resize', onWindowResize)
})

watch(
  () => [props.bottomOffset, props.topOffset, props.includeSafeArea] as const,
  () => {
    syncSafeArea()
    if (!hasInitialized.value) {
      if (rootRef.value) applySizeFromRect(rootRef.value.getBoundingClientRect())
      return
    }
    // 底部高度迟到（如 tabbar query）时上推，不强制甩回角落
    reclampPosition()
  },
)

onUnmounted(() => {
  window.removeEventListener('mousemove', onMove)
  window.removeEventListener('mouseup', onDragEnd)
  window.removeEventListener('touchmove', onMove)
  window.removeEventListener('touchend', onDragEnd)
  window.removeEventListener('resize', onWindowResize)
  resizeCleanup?.()
})
</script>
