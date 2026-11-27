<!--
  Qhx 通用轮播：触控/鼠标拖动、指示点、可选箭头与自动播放，样式与站点 qhx 主题一致。
-->
<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import CommunityLiveThumb from '@/components/community/CommunityLiveThumb.vue'

export interface QhxCarouselItem {
  src: string
  alt?: string
  /** 点击整页跳转（可选） */
  href?: string
  /** Live 动图 mp4（社区等场景） */
  videoSrc?: string
}

const props = withDefaults(
  defineProps<{
    /** 轮播数据；与 #item 插槽一起使用时传入 */
    items?: readonly QhxCarouselItem[]
    /** 当前页索引，不传则为非受控 */
    modelValue?: number
    /** 自动播放间隔（毫秒），0 表示关闭 */
    autoplay?: number
    /** 是否在末尾回到首张 */
    loop?: boolean
    /** 是否显示底部指示点 */
    indicators?: boolean
    /** 是否显示左右箭头（小屏可配合 CSS 隐藏） */
    arrows?: boolean
    /** 交互或悬停时暂停自动播放 */
    pauseOnInteraction?: boolean
    /**
     * 窗口渲染：仅挂载当前页与相邻页（±1）的插槽/默认内容，其余保留占位 slide 以维持轨道宽度。
     * 适合重内容卡片（如手账）；轻量图轮播保持默认 false。
     */
    virtualWindow?: boolean
    /**
     * 单页相对容器宽度的百分比（1–100，默认 100）。
     * 小于 100 时可露出左右相邻页（如书架 peek）；步进与 slide 宽度一致，两侧自动居中。
     */
    slidePercent?: number
    /** 根节点额外 class */
    rootClass?: string
  }>(),
  {
    items: () => [],
    autoplay: 0,
    loop: true,
    indicators: true,
    arrows: false,
    pauseOnInteraction: true,
    virtualWindow: false,
    slidePercent: 100,
    rootClass: ''
  }
)

const emit = defineEmits<{
  'update:modelValue': [index: number]
  change: [index: number]
  /** 非 loop 时滑过首/末页触发，便于外层接续（如切月） */
  overflow: [direction: 'prev' | 'next']
}>()

const rootRef = ref<HTMLElement | null>(null)
const localIndex = ref(0)
const isDragging = ref(false)
const swipeOffset = ref(0)
const containerWidth = ref(320)
const autoplayPaused = ref(false)

const DRAG_THRESHOLD = 56
const RUBBER_BAND_FACTOR = 0.35

const slideCount = computed(() => Math.max(0, props.items.length))

const resolvedSlidePercent = computed(() => {
  const n = Number(props.slidePercent ?? 100)
  if (!Number.isFinite(n)) return 100
  return Math.min(100, Math.max(1, n))
})

const slideSidePadPercent = computed(() =>
  resolvedSlidePercent.value < 100 ? (100 - resolvedSlidePercent.value) / 2 : 0,
)

function clampIndex(i: number): number {
  const n = slideCount.value
  if (n <= 0) return 0
  if (!props.loop) return Math.min(Math.max(0, i), n - 1)
  return ((i % n) + n) % n
}

const currentIndex = computed(() => {
  const v = props.modelValue
  if (v !== undefined) return clampIndex(v)
  return clampIndex(localIndex.value)
})

/** 是否在渲染窗口内（virtualWindow 关闭时恒为 true） */
function isInRenderWindow(i: number): boolean {
  if (!props.virtualWindow) return true
  const n = slideCount.value
  if (n <= 0) return false
  const cur = currentIndex.value
  if (i === cur) return true
  if (props.loop && n > 1) {
    const prev = (cur - 1 + n) % n
    const next = (cur + 1) % n
    return i === prev || i === next
  }
  return i === cur - 1 || i === cur + 1
}

function setIndex(index: number) {
  const next = clampIndex(index)
  if (props.modelValue !== undefined) {
    emit('update:modelValue', next)
  } else {
    localIndex.value = next
  }
  emit('change', next)
}

function goPrev() {
  const n = slideCount.value
  if (n <= 0) return
  if (!props.loop && currentIndex.value <= 0) {
    emit('overflow', 'prev')
    return
  }
  setIndex(currentIndex.value - 1)
}

function goNext() {
  const n = slideCount.value
  if (n <= 0) return
  if (!props.loop && currentIndex.value >= n - 1) {
    emit('overflow', 'next')
    return
  }
  setIndex(currentIndex.value + 1)
}

watch(
  () => props.modelValue,
  (v) => {
    if (v !== undefined) localIndex.value = clampIndex(v)
  }
)

watch(slideCount, (n) => {
  if (n === 0) return
  if (currentIndex.value >= n) setIndex(n - 1)
})

const trackTransformStyle = computed(() => {
  const step = resolvedSlidePercent.value
  const basePercent = currentIndex.value * step
  const swipePercent = (swipeOffset.value / Math.max(containerWidth.value, 1)) * 100
  // 不用 paddingLeft（会改变 slide 百分比基准导致偏心）；用侧向偏移把当前页居中
  const pad = slideSidePadPercent.value
  return {
    transform: `translate3d(${pad - basePercent + swipePercent}%, 0, 0)`,
  }
})

const slideStyle = computed(() => {
  const w = resolvedSlidePercent.value
  return w < 100 ? { width: `${w}%` } : undefined
})

function applyRubberBand(rawDelta: number): number {
  const n = slideCount.value
  if (n <= 1) return rawDelta * RUBBER_BAND_FACTOR
  if (props.loop) return rawDelta
  const atStart = currentIndex.value <= 0 && rawDelta > 0
  const atEnd = currentIndex.value >= n - 1 && rawDelta < 0
  if (atStart || atEnd) return rawDelta * RUBBER_BAND_FACTOR
  return rawDelta
}

let dragStartX = 0
let dragRawDelta = 0

function refreshWidth() {
  if (rootRef.value) {
    containerWidth.value = rootRef.value.offsetWidth
  }
}

function onDragStart(clientX: number) {
  // 允许仅 1 页时拖动，以便非 loop 场景触发 overflow（如切月）
  if (slideCount.value <= 0) return
  dragStartX = clientX
  dragRawDelta = 0
  isDragging.value = true
  swipeOffset.value = 0
  refreshWidth()
  if (props.pauseOnInteraction) autoplayPaused.value = true
}

function onDragMove(clientX: number) {
  if (!isDragging.value || slideCount.value <= 0) return
  const rawDelta = clientX - dragStartX
  dragRawDelta = rawDelta
  swipeOffset.value = applyRubberBand(rawDelta)
}

function onDragEnd() {
  if (!isDragging.value) return
  isDragging.value = false
  const delta = swipeOffset.value
  const raw = dragRawDelta
  const n = slideCount.value
  const atStart = !props.loop && currentIndex.value <= 0
  const atEnd = !props.loop && currentIndex.value >= n - 1
  // 边界橡皮筋会缩小 offset，边缘/单页用原始位移判断，便于触发 overflow
  const useRaw = n <= 1 || (atStart && raw > 0) || (atEnd && raw < 0)
  const check = useRaw ? raw : delta
  if (Math.abs(check) > DRAG_THRESHOLD) {
    if (check < 0) goNext()
    else goPrev()
  }
  swipeOffset.value = 0
  dragRawDelta = 0
}

function isLiveBadgeTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false
  return Boolean(target.closest('[data-live-badge], .community-live-thumb__badge'))
}

function handleTouchStart(e: TouchEvent) {
  if (isLiveBadgeTarget(e.target)) return
  onDragStart(e.touches[0].clientX)
}

function handleTouchMove(e: TouchEvent) {
  if (!isDragging.value) return
  onDragMove(e.touches[0].clientX)
}

function handleTouchEnd() {
  onDragEnd()
}

function handleMouseDown(e: MouseEvent) {
  if (e.button !== 0) return
  if (isLiveBadgeTarget(e.target)) return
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

let autoplayTimer: ReturnType<typeof setInterval> | null = null

function startAutoplay() {
  stopAutoplay()
  if (!import.meta.client) return
  if (!props.autoplay || props.autoplay <= 0 || slideCount.value <= 1) return
  autoplayTimer = setInterval(() => {
    if (autoplayPaused.value) return
    goNext()
  }, props.autoplay)
}

function stopAutoplay() {
  if (autoplayTimer) {
    clearInterval(autoplayTimer)
    autoplayTimer = null
  }
}

watch(
  () => [props.autoplay, slideCount.value] as const,
  () => startAutoplay(),
  { immediate: true }
)

onMounted(() => {
  refreshWidth()
  if (import.meta.client) {
    window.addEventListener('resize', refreshWidth)
  }
})

onUnmounted(() => {
  if (import.meta.client) {
    window.removeEventListener('resize', refreshWidth)
  }
  stopAutoplay()
})

function onRootEnter() {
  if (props.pauseOnInteraction) autoplayPaused.value = true
}

function onRootLeave() {
  if (props.pauseOnInteraction) autoplayPaused.value = false
}

function onIndicatorClick(i: number) {
  setIndex(i)
  if (props.pauseOnInteraction) {
    autoplayPaused.value = true
  }
}

defineExpose({
  goPrev,
  goNext,
  setIndex
})
</script>

<template>
  <div
    v-if="slideCount > 0"
    ref="rootRef"
    class="qhx-carousel relative w-full overflow-hidden rounded-[18px] bg-qhx-bg-card shadow-lg select-none"
    :class="rootClass"
    role="region"
    aria-roledescription="carousel"
    @mouseenter="onRootEnter"
    @mouseleave="onRootLeave"
  >
    <div
      class="qhx-carousel-track flex touch-pan-y"
      :class="{ 'qhx-carousel-track--dragging': isDragging }"
      :style="trackTransformStyle"
      @touchstart="handleTouchStart"
      @touchmove="handleTouchMove"
      @touchend="handleTouchEnd"
      @mousedown="handleMouseDown"
    >
      <div
        v-for="(item, i) in items"
        :key="i"
        class="qhx-carousel-slide shrink-0"
        :class="[
          resolvedSlidePercent >= 100 ? 'w-full' : '',
          { 'qhx-carousel-slide--placeholder': virtualWindow && !isInRenderWindow(i) },
        ]"
        :style="slideStyle"
        role="group"
        :aria-roledescription="`第 ${i + 1} 张，共 ${slideCount} 张`"
        :aria-hidden="i !== currentIndex"
      >
        <template v-if="isInRenderWindow(i)">
          <slot
            name="item"
            :item="item"
            :index="i"
            :active="i === currentIndex"
            :in-window="true"
          >
            <CommunityLiveThumb
              v-if="item.videoSrc"
              :poster-src="item.src"
              :video-src="item.videoSrc"
              :active="i === currentIndex"
              :alt="item.alt ?? ''"
              media-class="h-full w-full object-cover"
            />
            <component
              :is="item.href ? 'a' : 'div'"
              v-else
              v-bind="item.href ? { href: item.href } : {}"
              class="block h-full w-full outline-none"
            >
              <img
                :src="item.src"
                :alt="item.alt ?? ''"
                class="h-full w-full object-cover"
                draggable="false"
                :loading="i === currentIndex ? 'eager' : 'lazy'"
              />
            </component>
          </slot>
        </template>
      </div>
    </div>

    <div
      v-if="arrows && slideCount > 1"
      class="pointer-events-none absolute inset-y-0 left-0 right-0 flex items-center justify-between px-1"
    >
      <button
        type="button"
        class="pointer-events-auto flex h-9 w-9 items-center justify-center rounded-full bg-black/35 text-white shadow transition hover:bg-black/50 disabled:opacity-30"
        :disabled="!loop && currentIndex <= 0"
        aria-label="上一张"
        @click="goPrev"
      >
        <span class="text-lg leading-none" aria-hidden="true">‹</span>
      </button>
      <button
        type="button"
        class="pointer-events-auto flex h-9 w-9 items-center justify-center rounded-full bg-black/35 text-white shadow transition hover:bg-black/50 disabled:opacity-30"
        :disabled="!loop && currentIndex >= slideCount - 1"
        aria-label="下一张"
        @click="goNext"
      >
        <span class="text-lg leading-none" aria-hidden="true">›</span>
      </button>
    </div>

    <div
      v-if="indicators && slideCount > 1"
      class="absolute bottom-3 left-0 right-0 flex justify-center gap-2 px-2"
      aria-label="轮播分页"
    >
      <button
        v-for="i in slideCount"
        :key="i - 1"
        type="button"
        class="h-2 w-2 rounded-full transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-qhx-primary"
        :class="
          i - 1 === currentIndex
            ? 'w-5 bg-qhx-primary'
            : 'bg-gray-300/90 hover:bg-gray-400'
        "
        :aria-current="i - 1 === currentIndex ? 'true' : undefined"
        :aria-label="`第 ${i} 张`"
        @click="onIndicatorClick(i - 1)"
      />
    </div>
  </div>
</template>

<style scoped>
.qhx-carousel-track {
  transition: transform 0.38s cubic-bezier(0.32, 0.72, 0, 1);
  will-change: transform;
}

.qhx-carousel-track--dragging {
  transition: none;
  cursor: grab;
}

.qhx-carousel-track--dragging:active {
  cursor: grabbing;
}

/* 窗口外占位：保持轨道宽度，不撑内容高度依赖由父级 h-full 约束 */
.qhx-carousel-slide--placeholder {
  min-height: 1px;
  pointer-events: none;
}
</style>
