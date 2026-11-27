<template>
  <div
    class="journal-book-shelf relative box-border flex h-[100dvh] max-h-[100dvh] w-full flex-col overflow-hidden font-serif"
    :style="[rootPadStyle, themeRootStyle]"
  >
    <div
      class="journal-book-shelf__bg pointer-events-none absolute inset-0"
      aria-hidden="true"
      :style="pageBackgroundStyle.background ? pageBackgroundStyle : undefined"
    />
    <div
      v-if="(statusBarHeight || 0) > 0"
      class="relative z-[1] shrink-0"
      :style="{ height: `${statusBarHeight}px` }"
      aria-hidden="true"
    />

    <div class="relative z-[1] flex min-h-0 flex-1 flex-col items-center justify-center overflow-hidden px-0 pb-3 pt-2">
      <!-- 全宽舞台；slide 比例按容器宽计算：窄屏 peek，宽屏贴合卡片避免大片留白 -->
      <div ref="stageRef" class="journal-book-shelf__stage w-full max-w-none">
        <QhxCarousel
          v-model="activeIndex"
          :items="carouselItems"
          :autoplay="0"
          :loop="false"
          :arrows="false"
          :slide-percent="shelfSlidePercent"
          indicators
          virtual-window
          root-class="journal-book-shelf__carousel !bg-transparent !shadow-none !rounded-none overflow-visible"
        >
          <template #item="{ index, active }">
            <!-- 新建卡：点卡切换；激活后仅加号新建 -->
            <div
              v-if="slides[index]?.kind === 'create'"
              class="journal-book-card journal-book-card--create relative mx-auto w-[calc(100%-0.5rem)] max-w-[240px] overflow-hidden rounded-2xl transition duration-300"
              :class="[
                active ? 'journal-book-card--active' : 'cursor-pointer opacity-80 scale-[0.94]',
              ]"
              @click="onCardClick(index)"
            >
              <div class="journal-book-card__frame relative aspect-[3/4] w-full">
                <div class="absolute inset-0 flex flex-col items-center justify-center gap-3 px-6 text-center pointer-events-none">
                  <button
                    type="button"
                    class="pointer-events-auto flex h-14 w-14 items-center justify-center rounded-full border border-dashed border-qhx-primary/55 bg-white text-qhx-primary shadow-sm transition active:scale-95 disabled:opacity-45 dark:bg-white/5"
                    :disabled="!active"
                    aria-label="新建手账本"
                    @click.stop="emit('create', $event)"
                  >
                    <UIcon name="i-heroicons-plus" class="h-7 w-7" />
                  </button>
                  <span class="text-sm tracking-[0.18em] text-[var(--ink-secondary)]">
                    新建手账本
                  </span>
                  <span class="max-w-[12rem] text-[11px] leading-relaxed tracking-wide text-[var(--ink-faint)]">
                    取一个名字，选一张封面
                  </span>
                </div>
              </div>
            </div>

            <!-- 手账本卡：点卡/滑动切换；点「查看」才进入 -->
            <div
              v-else-if="slides[index]?.book"
              class="journal-book-card relative mx-auto w-[calc(100%-0.5rem)] max-w-[240px] overflow-hidden rounded-2xl transition duration-300"
              :class="[
                active ? 'journal-book-card--active' : 'cursor-pointer opacity-85 scale-[0.94]',
              ]"
              @click="onCardClick(index)"
            >
              <div class="journal-book-card__frame relative aspect-[3/4] w-full overflow-hidden">
                <img
                  v-if="coverSrc(slides[index]!.book!)"
                  :src="coverSrc(slides[index]!.book!)!"
                  :alt="slides[index]!.book!.book_name"
                  class="absolute inset-0 h-full w-full object-cover pointer-events-none"
                  loading="lazy"
                  draggable="false"
                />
                <div
                  v-else
                  class="journal-book-card__paper absolute inset-0"
                  aria-hidden="true"
                />
                <div class="journal-book-card__veil absolute inset-0" aria-hidden="true" />
                <!-- 自定义本：右上角操作（系统「手账列表」无） -->
                <button
                  v-if="canCreate && !slides[index]!.book!.is_default"
                  type="button"
                  class="journal-book-card__more absolute right-2.5 top-2.5 z-[2] flex h-8 w-8 items-center justify-center rounded-full"
                  :disabled="!active"
                  :aria-label="`${slides[index]!.book!.book_name} 更多操作`"
                  @click.stop="openMoreMenu(slides[index]!.book!, $event)"
                >
                  <UIcon name="i-heroicons-ellipsis-vertical" class="h-4 w-4" />
                </button>
                <div class="absolute inset-0 z-[1] flex flex-col items-center justify-center px-5 pb-16 text-center pointer-events-none">
                  <p
                    class="journal-book-card__title max-w-full text-base font-medium leading-snug tracking-[0.22em] text-[var(--ink-primary)] drop-shadow-sm"
                  >
                    {{ slides[index]!.book!.book_name }}
                  </p>
                  <p
                    v-if="slides[index]!.book!.is_default || (slides[index]!.book!.book_desc || '').trim()"
                    class="journal-book-card__subtitle mt-3 max-w-full line-clamp-2 px-1 text-[10px] leading-relaxed tracking-[0.12em] text-[var(--ink-muted)]"
                  >
                    {{
                      slides[index]!.book!.is_default
                        ? '显示全部手账'
                        : (slides[index]!.book!.book_desc || '').trim()
                    }}
                  </p>
                </div>
                <div class="absolute inset-x-0 bottom-0 z-[1] flex justify-center px-5 pb-5 pt-2">
                  <button
                    type="button"
                    class="inline-flex items-center justify-center rounded-full bg-qhx-primary px-3 py-1 text-xs font-medium text-white hover:bg-qhx-primaryHover disabled:opacity-45"
                    :disabled="!active"
                    :aria-label="`查看 ${slides[index]!.book!.book_name}`"
                    @click.stop="onViewClick(slides[index]!.book!, $event)"
                  >
                    查看
                  </button>
                </div>
              </div>
            </div>
          </template>
        </QhxCarousel>
      </div>

    </div>

    <!-- 手账本操作：编辑 / 删除 -->
    <QhxModal
      v-model="moreModalShow"
      :trigger-position="moreModalPosition"
      :bottom-inset="tabBarInsetPx"
      @close="closeMoreMenu"
    >
      <div class="journal-book-more-pop w-[200px] rounded-2xl p-4">
        <h3 class="mb-3 text-sm font-bold text-[var(--ink-primary)]">更多选项</h3>
        <button
          type="button"
          class="journal-book-more-row group flex w-full items-center gap-3 rounded-xl p-3 text-left transition-transform active:scale-[0.99]"
          @click="onMoreEdit"
        >
          <div
            class="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500 text-white transition-transform group-hover:scale-110"
          >
            <UIcon name="i-heroicons-pencil-square" class="text-base" />
          </div>
          <div class="min-w-0 flex-1">
            <div class="text-sm font-medium text-[var(--ink-primary)]">编辑</div>
            <div class="text-xs text-[var(--ink-muted)]">修改名称与封面</div>
          </div>
        </button>
        <button
          type="button"
          class="journal-book-more-row group mt-2 flex w-full items-center gap-3 rounded-xl p-3 text-left transition-transform active:scale-[0.99]"
          @click="onMoreDelete"
        >
          <div
            class="flex h-8 w-8 items-center justify-center rounded-lg bg-red-500 text-white transition-transform group-hover:scale-110"
          >
            <UIcon name="i-heroicons-trash" class="text-base" />
          </div>
          <div class="min-w-0 flex-1">
            <div class="text-sm font-medium text-[var(--ink-primary)]">删除</div>
            <div class="text-xs text-[var(--ink-muted)]">移除此手账本</div>
          </div>
        </button>
      </div>
    </QhxModal>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import QhxCarousel from '@/components/Qhx/Carousel.vue'
import QhxModal from '@/components/Qhx/Modal.vue'
import type { QhxCarouselItem } from '@/components/Qhx/Carousel.vue'
import type { JournalBook } from '@/types/api'
import {
  buildJournalThemeTokenStyle,
  useCommunityDetailTheme,
} from '@/composables/useCommunityDetailTheme'
import { BASE_IMG } from '@/utils/ipConfig'
import { useConfigStore } from '@/stores/config'

const props = withDefaults(
  defineProps<{
    books: readonly JournalBook[]
    /** 是否展示末尾「新建」卡（仅自己的手账） */
    canCreate?: boolean
    statusBarHeight?: number
    modelValue?: number
    /** 全局自定义主题（message_config.custom_style） */
    customStyle?: Record<string, unknown> | null
  }>(),
  {
    canCreate: false,
    statusBarHeight: 0,
    modelValue: 0,
    customStyle: null,
  },
)

const themeEntity = computed(() =>
  props.customStyle ? { custom_style: props.customStyle } : null,
)
const {
  customStyle: resolvedTheme,
  pageBackgroundStyle: pageBackgroundStyleRaw,
} = useCommunityDetailTheme(themeEntity)
const themeRootStyle = computed(() => buildJournalThemeTokenStyle(resolvedTheme.value))
/** 仅有字色/按钮色时不盖白底，避免冲掉默认纸色 */
const pageBackgroundStyle = computed(() => {
  const t = resolvedTheme.value
  if (!t?.backColor && !t?.backgroundPath) return {}
  return pageBackgroundStyleRaw.value
})

const emit = defineEmits<{
  'update:modelValue': [index: number]
  open: [book: JournalBook, event: MouseEvent]
  create: [event: MouseEvent]
  edit: [book: JournalBook, event: MouseEvent]
  delete: [book: JournalBook]
}>()

const configStore = useConfigStore()

/** 与卡片 max-w-[240px] 对齐，slide 略宽一点便于露出邻本 */
const SHELF_CARD_MAX_PX = 240
const SHELF_SLIDE_PAD_PX = 20
/** 窄屏上限：约 68%，保证左右 peek */
const SHELF_SLIDE_PERCENT_CAP = 68

const stageRef = ref<HTMLElement | null>(null)
const stageWidth = ref(375)

function refreshStageWidth() {
  const el = stageRef.value
  if (!el) return
  const w = el.offsetWidth
  if (w > 0) stageWidth.value = w
}

/**
 * 窄屏：cap 在 68%，左右能瞥见邻本。
 * 宽屏：按卡片目标宽算百分比，避免 68% 视口造成大片空余。
 */
const shelfSlidePercent = computed(() => {
  const w = Math.max(stageWidth.value, 1)
  const targetPx = SHELF_CARD_MAX_PX + SHELF_SLIDE_PAD_PX
  const byTarget = (targetPx / w) * 100
  return Math.min(SHELF_SLIDE_PERCENT_CAP, Math.max(12, Math.round(byTarget * 10) / 10))
})

const moreModalShow = ref(false)
const moreModalPosition = ref({ x: 0, y: 0 })
const pendingMoreBook = ref<JournalBook | null>(null)

const tabBarInsetPx = computed(() => {
  const n = Number(configStore.tabBarHeight || 0)
  return Number.isFinite(n) && n > 0 ? n : 0
})

const rootPadStyle = computed(() =>
  tabBarInsetPx.value > 0 ? { paddingBottom: `${tabBarInsetPx.value}px` } : undefined,
)

type ShelfSlide =
  | { kind: 'book'; book: JournalBook }
  | { kind: 'create'; book?: undefined }

const slides = computed<ShelfSlide[]>(() => {
  const rows: ShelfSlide[] = props.books.map((book) => ({ kind: 'book' as const, book }))
  if (props.canCreate) rows.push({ kind: 'create' })
  return rows
})

/** 封面由 #item 槽渲染，这里只占位维持轮播长度 */
const carouselItems = computed<QhxCarouselItem[]>(() =>
  slides.value.map((s) => ({
    src: '',
    alt: s.kind === 'book' ? s.book.book_name : '新建手账本',
  })),
)

const activeIndex = computed({
  get: () => {
    const n = slides.value.length
    if (n <= 0) return 0
    return Math.min(Math.max(0, props.modelValue ?? 0), n - 1)
  },
  set: (v: number) => emit('update:modelValue', v),
})

function coverSrc(book: JournalBook): string | null {
  const c = book.book_cover?.trim()
  if (!c) return null
  if (/^https?:\/\//i.test(c) || c.startsWith('data:')) return c
  return `${BASE_IMG}${c}`
}

/** 点非当前卡 → 切到该卡（邻卡预览可直接点，不必连滑） */
function onCardClick(index: number) {
  if (index === activeIndex.value) return
  activeIndex.value = index
}

function onViewClick(book: JournalBook, event: MouseEvent) {
  // 仅当前激活卡可进，避免滑动余势误触邻卡按钮
  if (!book) return
  emit('open', book, event)
}

function openMoreMenu(book: JournalBook, event: MouseEvent) {
  pendingMoreBook.value = book
  moreModalPosition.value = { x: event.clientX, y: event.clientY }
  moreModalShow.value = true
}

function closeMoreMenu() {
  moreModalShow.value = false
  pendingMoreBook.value = null
}

function onMoreEdit(event: MouseEvent) {
  const book = pendingMoreBook.value
  closeMoreMenu()
  if (!book) return
  emit('edit', book, event)
}

function onMoreDelete() {
  const book = pendingMoreBook.value
  closeMoreMenu()
  if (!book) return
  emit('delete', book)
}

watch(
  () => slides.value.length,
  (len) => {
    if (activeIndex.value >= len && len > 0) activeIndex.value = len - 1
  },
)

let stageRo: ResizeObserver | null = null

onMounted(() => {
  refreshStageWidth()
  if (!import.meta.client) return
  const el = stageRef.value
  if (el && typeof ResizeObserver !== 'undefined') {
    stageRo = new ResizeObserver(() => refreshStageWidth())
    stageRo.observe(el)
  } else {
    window.addEventListener('resize', refreshStageWidth)
  }
})

onUnmounted(() => {
  if (!import.meta.client) return
  if (stageRo) {
    stageRo.disconnect()
    stageRo = null
  } else {
    window.removeEventListener('resize', refreshStageWidth)
  }
})
</script>

<style scoped>
/* 对齐 iOS AppTheme.pageBackground / ThemeConfig.default（纯色，无渐变） */
.journal-book-shelf {
  --paper-bg: #fff0f3;
  --paper-sheet: #ffffff;
  --ink-primary: #333333;
  --ink-secondary: #5c5c5c;
  --ink-muted: #999999;
  --ink-faint: #a0a0a0;
  --seal-red: #faa2ae;
  --border-paper: rgba(250, 162, 174, 0.28);
  background: var(--paper-bg);
}

:global(.dark) .journal-book-shelf {
  --paper-bg: #2a1f22;
  --paper-sheet: #2c2c2e;
  --ink-primary: rgba(255, 255, 255, 0.96);
  --ink-secondary: rgba(255, 255, 255, 0.82);
  --ink-muted: #c7c7cc;
  --ink-faint: rgba(255, 255, 255, 0.62);
  --seal-red: #faa2ae;
  --border-paper: rgba(250, 162, 174, 0.22);
  background: var(--paper-bg);
}

.journal-book-shelf__bg {
  background: var(--paper-bg);
}

.journal-book-card__frame {
  box-shadow:
    0 18px 40px rgba(250, 162, 174, 0.22),
    0 2px 0 rgba(255, 255, 255, 0.45) inset;
  border: 1px solid rgba(250, 162, 174, 0.32);
  background: var(--paper-sheet);
}

:global(.dark) .journal-book-card__frame {
  box-shadow:
    0 18px 40px rgba(0, 0, 0, 0.35),
    0 1px 0 rgba(255, 255, 255, 0.06) inset;
  border-color: rgba(250, 162, 174, 0.22);
  background: var(--paper-sheet);
}

.journal-book-card--active .journal-book-card__frame {
  box-shadow:
    0 22px 48px rgba(250, 162, 174, 0.3),
    0 2px 0 rgba(255, 255, 255, 0.5) inset;
}

.journal-book-card--create .journal-book-card__frame {
  border-style: dashed;
  border-color: rgba(250, 162, 174, 0.55);
  background: var(--paper-sheet);
}

.journal-book-card__paper {
  background: var(--paper-bg);
}

.journal-book-card__veil {
  background: rgba(255, 255, 255, 0.46);
  pointer-events: none;
}

:global(.dark) .journal-book-card__veil {
  background: rgba(255, 255, 255, 0.18);
}

.journal-book-card__title {
  text-shadow: 0 1px 0 rgba(255, 255, 255, 0.55);
}

.journal-book-card__subtitle {
  text-shadow: 0 1px 0 rgba(255, 255, 255, 0.4);
}

:global(.dark) .journal-book-card__title,
:global(.dark) .journal-book-card__subtitle {
  text-shadow: 0 1px 8px rgba(0, 0, 0, 0.45);
}

.journal-book-card__more {
  border: 1px solid rgba(250, 162, 174, 0.35);
  background: rgba(255, 255, 255, 0.92);
  color: #5c5c5c;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
}

.journal-book-card__more:disabled {
  opacity: 0.45;
  pointer-events: none;
}

:global(.dark) .journal-book-card__more {
  background: rgba(44, 44, 46, 0.92);
  color: rgba(255, 255, 255, 0.82);
  border-color: rgba(250, 162, 174, 0.25);
}

.journal-book-more-pop {
  --ink-primary: #333333;
  --ink-muted: #999999;
  background: #ffffff;
  border: 1px solid rgba(250, 162, 174, 0.28);
  box-shadow: 0 8px 28px rgba(250, 162, 174, 0.16);
}

:global(.dark) .journal-book-more-pop {
  --ink-primary: rgba(255, 255, 255, 0.96);
  --ink-muted: #c7c7cc;
  background: #2c2c2e;
  border-color: rgba(250, 162, 174, 0.22);
}

.journal-book-more-row {
  background: #f5f5f5;
  border: 1px solid rgba(250, 162, 174, 0.14);
}

:global(.dark) .journal-book-more-row {
  background: #1c1c1e;
  border-color: rgba(250, 162, 174, 0.12);
}

.journal-book-more-row:hover {
  background: #ffffff;
  border-color: rgba(250, 162, 174, 0.28);
}

:global(.dark) .journal-book-more-row:hover {
  background: #2c2c2e;
}


.journal-book-shelf__carousel :deep(.qhx-carousel-track) {
  align-items: center;
}

.journal-book-shelf__carousel :deep(.qhx-carousel-slide) {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0.5rem 0 1rem;
  box-sizing: border-box;
}

.journal-book-shelf__carousel :deep(.qhx-carousel-indicators) {
  margin-top: 0.15rem;
}
</style>
