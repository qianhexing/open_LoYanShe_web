<script setup lang="ts">
/**
 * 衣柜「逛逛」：随机翻看公开衣柜。
 * 参考旧 APP wardrobeSquare，UI 对齐新项目；仅挂载相邻卡片，GSAP 翻页。
 */
import gsap from 'gsap'
import dayjs from 'dayjs'
import { useEventListener } from '@vueuse/core'
import {
  getWardrobeRandom,
  type WardrobeRandomItem,
} from '@/api/wardrobe'
import { BASE_IMG } from '@/utils/ipConfig'
import {
  openUserSpaceTab,
  openWardrobeDetail,
} from '@/composables/useLibraryDetailNavigation'
import {
  resolveCommunityDetailBtnStyle,
  resolveCommunityDetailTheme,
  type CommunityDetailThemeStyle,
} from '@/composables/useCommunityDetailTheme'
import { wardrobeStatusLabel } from '@/utils/wardrobeDisplayI18n'

const { t } = useI18n()
const toast = useToast()
const configStore = useConfigStore()
const router = useRouter()

const list = shallowRef<WardrobeRandomItem[]>([])
const current = shallowRef(0)
const totalCount = shallowRef(0)
const loading = shallowRef(false)
const animating = shallowRef(false)
const initialLoading = shallowRef(false)

const stageRef = shallowRef<HTMLElement | null>(null)
const cardEls = new Map<number, HTMLElement>()

const SWIPE_THRESHOLD = 72
const FLIP_DURATION = 0.52
const PREFETCH_REMAINING = 3

let pointerStartX = 0
let pointerStartY = 0
let pointerActive = false
let swipeLocked = false
let gsapCtx: gsap.Context | null = null

const squareImgParams = computed(
  () => configStore.config?.image_params_square || '?x-oss-process=image/resize,m_fill,w_300,h_300',
)

const canGoPrev = computed(() => current.value > 0)
const canGoNext = computed(
  () => current.value < list.value.length - 1 || loading.value || list.value.length < totalCount.value,
)
const progressText = computed(() => {
  if (!list.value.length) return ''
  const shown = current.value + 1
  const total = totalCount.value > 0 ? totalCount.value : list.value.length
  return `${shown} / ${total}`
})

/** 仅挂载相邻卡片，避免列表增长时 DOM 膨胀 */
const mountedCards = computed(() => {
  const c = current.value
  const rows = list.value
  const out: { index: number; item: WardrobeRandomItem; theme: CommunityDetailThemeStyle | null }[] = []
  for (const index of [c - 1, c, c + 1]) {
    const item = rows[index]
    if (item) out.push({ index, item, theme: resolveCommunityDetailTheme(item) })
  }
  return out
})

function setCardEl(index: number, el: Element | null) {
  if (el instanceof HTMLElement) cardEls.set(index, el)
  else cardEls.delete(index)
}

function cardZIndex(index: number) {
  if (index === current.value) return 3
  if (index === current.value + 1) return 2
  if (index === current.value - 1) return 1
  return 0
}

function coverUrl(path: string | null | undefined) {
  const p = path?.trim() ? path.trim() : 'static/plan_cover/default.jpg'
  if (/^https?:\/\//i.test(p)) return p
  return `${BASE_IMG}${p.replace(/^\//, '')}`
}

function faceUrl(path: string | null | undefined) {
  return coverUrl(path || 'static/plan_cover/default.jpg')
}

function clothesImgUrl(path: string | null | undefined) {
  if (!path) return ''
  if (/^https?:\/\//i.test(path)) return path
  return `${BASE_IMG}${path.replace(/^\//, '')}${squareImgParams.value}`
}

function formatCreateDate(date: Date | string | null | undefined) {
  if (!date) return ''
  const d = dayjs(date)
  return d.isValid() ? d.format('YYYY-MM-DD') : ''
}

function statusBadgeClass(status: string | null | undefined) {
  if (status === '已拥有') return 'ws-status--emerald'
  if (status === '待补款') return 'ws-status--amber'
  return 'ws-status--violet'
}

function clothesCount(item: WardrobeRandomItem) {
  return item.wardrobe_clothes?.count ?? item.count_clothes ?? item.total_count ?? 0
}

function clothesRows(item: WardrobeRandomItem) {
  return item.wardrobe_clothes?.rows ?? []
}

function resetState() {
  gsapCtx?.revert()
  gsapCtx = null
  cardEls.clear()
  list.value = []
  current.value = 0
  totalCount.value = 0
  loading.value = false
  animating.value = false
  initialLoading.value = false
  pointerActive = false
  swipeLocked = false
}

async function ensureConfig() {
  if (!configStore.config) {
    try {
      await configStore.getConfig()
    } catch {
      /* 图片参数走默认 */
    }
  }
}

async function fetchMore() {
  if (loading.value) return
  if (totalCount.value > 0 && list.value.length >= totalCount.value) return

  loading.value = true
  try {
    const exclude = list.value
      .map((w) => w.wardrobe_id)
      .filter((id): id is number => typeof id === 'number' && id > 0)

    const res = await getWardrobeRandom({ exclude })
    if (exclude.length === 0) {
      totalCount.value = res.count
    }
    if (res.rows.length) {
      list.value = [...list.value, ...res.rows]
    } else if (exclude.length === 0) {
      totalCount.value = 0
    }
  } catch (e) {
    console.error(e)
    toast.add({ title: t('wardrobe.square.load_failed'), color: 'red' })
  } finally {
    loading.value = false
  }
}

function maybePrefetch() {
  if (loading.value) return
  if (list.value.length - current.value < PREFETCH_REMAINING) {
    void fetchMore()
  }
}

async function bootBrowse() {
  resetState()
  initialLoading.value = true
  await ensureConfig()
  await nextTick()
  if (stageRef.value) {
    gsapCtx = gsap.context(() => {}, stageRef.value)
  }
  await fetchMore()
  initialLoading.value = false
  if (!list.value.length) {
    toast.add({ title: t('wardrobe.square.empty'), color: 'amber' })
  }
}

function closeBrowse() {
  if (import.meta.client && window.history.length > 1) {
    router.back()
  } else {
    void navigateTo('/')
  }
}

onMounted(() => {
  void bootBrowse()
})

onUnmounted(() => {
  gsapCtx?.revert()
  gsapCtx = null
})

function getCard(index: number) {
  return cardEls.get(index) ?? null
}

async function flipNext() {
  if (animating.value) return
  if (current.value >= list.value.length - 1) {
    if (loading.value) {
      toast.add({ title: t('wardrobe.square.loading_toast'), color: 'amber' })
    } else if (totalCount.value > 0 && list.value.length >= totalCount.value) {
      toast.add({ title: t('wardrobe.square.no_more'), color: 'amber' })
    } else {
      await fetchMore()
      if (current.value < list.value.length - 1) {
        await flipNext()
      } else {
        toast.add({ title: t('wardrobe.square.no_more'), color: 'amber' })
      }
    }
    return
  }

  const fromEl = getCard(current.value)
  animating.value = true

  if (fromEl && !prefersReducedMotion()) {
    gsap.set(fromEl, { willChange: 'transform, opacity' })
    await gsap.to(fromEl, {
      rotateY: -92,
      opacity: 0,
      duration: FLIP_DURATION,
      ease: 'power2.inOut',
      transformOrigin: 'left center',
      force3D: true,
    })
  }

  current.value += 1
  await nextTick()

  const prevEl = getCard(current.value - 1)
  if (prevEl) gsap.set(prevEl, { clearProps: 'transform,opacity,willChange' })

  const curEl = getCard(current.value)
  if (curEl) gsap.set(curEl, { rotateY: 0, opacity: 1, clearProps: 'transform,opacity,willChange' })

  animating.value = false
  maybePrefetch()
}

async function flipPrev() {
  if (animating.value || current.value <= 0) return

  const target = current.value - 1
  animating.value = true
  await nextTick()

  const incoming = getCard(target)
  if (incoming && !prefersReducedMotion()) {
    gsap.set(incoming, {
      rotateY: -92,
      opacity: 0,
      transformOrigin: 'left center',
      force3D: true,
      zIndex: 4,
      willChange: 'transform, opacity',
    })
    current.value = target
    await nextTick()
    await gsap.to(incoming, {
      rotateY: 0,
      opacity: 1,
      duration: FLIP_DURATION,
      ease: 'power2.inOut',
      transformOrigin: 'left center',
      force3D: true,
    })
    gsap.set(incoming, { clearProps: 'transform,opacity,zIndex,willChange' })
  } else {
    current.value = target
  }

  animating.value = false
}

function prefersReducedMotion() {
  if (!import.meta.client) return false
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function onPointerDown(e: PointerEvent) {
  if (animating.value || e.button !== 0) return
  const target = e.target as HTMLElement | null
  if (target?.closest('button, a, input, textarea, select')) return
  // 纵向滚动区域优先
  if (target?.closest('.ws-clothes-scroll')) {
    pointerActive = true
    pointerStartX = e.clientX
    pointerStartY = e.clientY
    swipeLocked = false
    return
  }
  pointerActive = true
  pointerStartX = e.clientX
  pointerStartY = e.clientY
  swipeLocked = false
}

function onPointerMove(e: PointerEvent) {
  if (!pointerActive || swipeLocked) return
  const dx = e.clientX - pointerStartX
  const dy = e.clientY - pointerStartY
  if (Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > 12) {
    pointerActive = false
    return
  }
  if (Math.abs(dx) > SWIPE_THRESHOLD) {
    swipeLocked = true
    pointerActive = false
    if (dx < 0) void flipNext()
    else void flipPrev()
  }
}

function onPointerUp() {
  pointerActive = false
}

function onKeydown(e: KeyboardEvent) {
  if (animating.value) return
  if (e.key === 'Escape') {
    closeBrowse()
    return
  }
  if (e.key === 'ArrowLeft') {
    e.preventDefault()
    void flipPrev()
  } else if (e.key === 'ArrowRight') {
    e.preventDefault()
    void flipNext()
  }
}

if (import.meta.client) {
  useEventListener(window, 'keydown', onKeydown)
}

function enterWardrobe(item: WardrobeRandomItem) {
  if (!item.wardrobe_id || !item.user_id) {
    toast.add({ title: t('wardrobe.square.cannot_open'), color: 'amber' })
    return
  }
  openWardrobeDetail({
    userId: item.user_id,
    wardrobeId: item.wardrobe_id,
  })
}

function openOwner(item: WardrobeRandomItem) {
  const uid = item.user?.user_id ?? item.user_id
  if (uid == null) return
  openUserSpaceTab(uid)
}

function cardSurfaceStyle(theme: CommunityDetailThemeStyle | null) {
  if (!theme) return {}
  return {
    background: theme.background,
    backgroundPosition: 'center',
    ...(theme.fontColor ? { color: theme.fontColor } : {}),
  }
}

function cardBtnStyle(theme: CommunityDetailThemeStyle | null) {
  return resolveCommunityDetailBtnStyle(theme)
}

function cardMutedClass(theme: CommunityDetailThemeStyle | null) {
  return theme?.fontColor ? 'opacity-70' : 'text-gray-500 dark:text-gray-400'
}

function cardTitleClass(theme: CommunityDetailThemeStyle | null) {
  return theme?.fontColor ? '' : 'text-gray-900 dark:text-white'
}

function cardMetaClass(theme: CommunityDetailThemeStyle | null) {
  return theme?.fontColor ? 'opacity-85' : 'text-gray-700 dark:text-gray-200'
}

function cardOwnerChipClass(theme: CommunityDetailThemeStyle | null) {
  return theme
    ? 'bg-black/25 hover:bg-black/35 text-inherit'
    : 'bg-white/70 dark:bg-black/35 hover:bg-white/90 dark:hover:bg-black/50 text-gray-800 dark:text-gray-100'
}

function cardClothesNoteClass(theme: CommunityDetailThemeStyle | null) {
  return theme?.fontColor ? 'opacity-80' : 'text-gray-600 dark:text-gray-300'
}

const currentTheme = computed(() => {
  const item = list.value[current.value]
  return item ? resolveCommunityDetailTheme(item) : null
})

const currentBackdropStyle = computed(() => {
  const theme = currentTheme.value
  if (!theme?.background) return undefined
  return {
    background: theme.background,
    backgroundPosition: 'center',
  }
})
</script>

<template>
  <div
    class="ws-root relative flex h-[100dvh] min-h-0 flex-col overflow-hidden"
    role="main"
    :aria-label="t('wardrobe.square.aria')"
    @pointerdown="onPointerDown"
    @pointermove="onPointerMove"
    @pointerup="onPointerUp"
    @pointercancel="onPointerUp"
  >
    <div
      class="ws-backdrop absolute inset-0"
      :class="{ 'ws-backdrop--custom': currentTheme }"
      :style="currentBackdropStyle"
    />

    <header class="ws-header relative z-10 flex items-center gap-3 px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-2">
      <button
        type="button"
        class="ws-icon-btn"
        :aria-label="t('common.back')"
        @click="closeBrowse"
      >
        <UIcon name="i-heroicons-arrow-left" class="text-xl" />
      </button>
      <div class="min-w-0 flex-1">
        <h2 class="text-base font-bold text-gray-900 dark:text-gray-100 truncate">{{ t('wardrobe.square.title') }}</h2>
        <p class="text-[11px] text-gray-500 dark:text-gray-400 truncate">
          {{ t('wardrobe.square.hint', { progress: progressText || t('wardrobe.square.random_public') }) }}
        </p>
      </div>
      <div class="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          class="ws-icon-btn"
          :disabled="!canGoPrev || animating"
          :aria-label="t('wardrobe.square.prev')"
          @click="flipPrev"
        >
          <UIcon name="i-heroicons-chevron-left" class="text-lg" />
        </button>
        <button
          type="button"
          class="ws-icon-btn"
          :disabled="!canGoNext || animating"
          :aria-label="t('wardrobe.square.next')"
          @click="flipNext"
        >
          <UIcon name="i-heroicons-chevron-right" class="text-lg" />
        </button>
      </div>
    </header>

    <div class="relative z-10 flex-1 min-h-0 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-5">
      <div
        ref="stageRef"
        class="ws-stage relative mx-auto h-full w-full max-w-[560px] [perspective:1400px]"
      >
        <div
          v-if="initialLoading"
          class="absolute inset-0 flex flex-col items-center justify-center gap-3 rounded-[14px] bg-white/80 dark:bg-gray-900/80"
        >
          <div class="ws-spinner" aria-hidden="true" />
          <p class="text-sm text-gray-500 dark:text-gray-400">{{ t('wardrobe.square.finding') }}</p>
        </div>

        <div
          v-else-if="!list.length"
          class="absolute inset-0 flex flex-col items-center justify-center gap-3 rounded-[14px] bg-white dark:bg-gray-900 shadow-lg"
        >
          <UIcon name="material-symbols:travel-explore" class="text-4xl text-gray-300 dark:text-gray-600" />
          <p class="text-sm text-gray-500 dark:text-gray-400">{{ t('wardrobe.square.empty') }}</p>
          <UButton color="primary" size="sm" @click="fetchMore">{{ t('wardrobe.square.try_again') }}</UButton>
        </div>

        <template v-else>
          <article
            v-for="{ index, item, theme } in mountedCards"
            :key="item.wardrobe_id ?? index"
            :ref="(el) => setCardEl(index, el as Element | null)"
            class="ws-card absolute inset-0 flex flex-col overflow-hidden rounded-[14px] shadow-xl"
            :class="theme ? 'bg-transparent' : 'bg-white dark:bg-gray-900'"
            :style="{ zIndex: cardZIndex(index), ...cardSurfaceStyle(theme) }"
            :aria-hidden="index !== current"
          >
            <div class="ws-clothes-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain">
              <div
                class="ws-hero relative w-full aspect-[2/1] bg-cover bg-center"
                :style="{ backgroundImage: `url(${coverUrl(item.wardrobe_cover)})` }"
              >
                <div
                  class="ws-hero-mask absolute inset-0"
                  :class="{ 'ws-hero-mask--themed': !!theme }"
                />
                <div class="relative z-[1] flex h-full flex-col justify-between p-4">
                  <div class="min-w-0">
                    <h3
                      class="text-lg font-bold truncate drop-shadow-sm"
                      :class="cardTitleClass(theme)"
                    >
                      {{ item.wardrobe_name || t('wardrobe.unnamed') }}
                    </h3>
                    <div
                      class="mt-1 flex items-center gap-3 text-xs"
                      :class="cardMetaClass(theme)"
                    >
                      <span>{{ t('wardrobe.square.collected', { count: clothesCount(item) }) }}</span>
                      <span v-if="formatCreateDate(item.create_date)" class="opacity-80">
                        {{ formatCreateDate(item.create_date) }}
                      </span>
                    </div>
                  </div>

                  <div class="flex items-end justify-between gap-3">
                    <button
                      v-if="item.user || item.user_id"
                      type="button"
                      class="flex items-center gap-2 min-w-0 rounded-full backdrop-blur-md px-2 py-1 pr-3 transition-colors"
                      :class="cardOwnerChipClass(theme)"
                      @click.stop="openOwner(item)"
                    >
                      <img
                        :src="faceUrl(item.user?.user_face)"
                        alt=""
                        class="h-7 w-7 rounded-full object-cover shrink-0"
                        loading="lazy"
                        decoding="async"
                      >
                      <span class="text-xs font-medium truncate max-w-[120px]">
                        {{ item.user?.user_name || t('wardrobe.square.user') }}
                      </span>
                    </button>
                    <button
                      type="button"
                      class="shrink-0 rounded-md px-2.5 py-1 text-xs font-semibold shadow-sm transition-opacity"
                      :class="[
                        theme?.btnColor ? 'hover:opacity-90' : 'bg-qhx-primary hover:bg-qhx-primaryHover',
                        !theme?.btnFontColor && 'text-qhx-inverted',
                      ]"
                      :style="cardBtnStyle(theme)"
                      @click.stop="enterWardrobe(item)"
                    >
                      {{ t('wardrobe.square.enter') }}
                    </button>
                  </div>
                </div>
              </div>

              <p
                v-if="item.wardrobe_desc"
                class="px-4 pt-3 text-xs leading-relaxed line-clamp-2"
                :class="cardMutedClass(theme)"
              >
                {{ item.wardrobe_desc }}
              </p>

              <div class="px-2.5 py-3 sm:px-3">
                <div
                  v-if="clothesRows(item).length"
                  class="grid grid-cols-3 gap-2 sm:gap-2.5"
                >
                  <div
                    v-for="clothes in clothesRows(item)"
                    :key="clothes.clothes_id"
                    class="ws-clothes-cell"
                  >
                    <div
                      class="relative mx-auto w-full overflow-hidden rounded-[10px] shadow-sm ws-clothes-cover"
                      :class="theme ? 'bg-black/10' : 'bg-gray-100 dark:bg-gray-800'"
                    >
                      <img
                        v-if="clothes.clothes_img"
                        :src="clothesImgUrl(clothes.clothes_img)"
                        :alt="clothes.clothes_note || ''"
                        class="absolute inset-0 h-full w-full object-cover pointer-events-none select-none"
                        loading="lazy"
                        decoding="async"
                        draggable="false"
                      >
                      <span
                        v-if="clothes.wardrobe_status"
                        class="ws-status absolute left-1 top-1 z-[1] max-w-[calc(100%-0.5rem)] truncate"
                        :class="statusBadgeClass(clothes.wardrobe_status)"
                      >
                        {{ wardrobeStatusLabel(t, clothes.wardrobe_status) }}
                      </span>
                    </div>
                    <p
                      class="mt-1 px-0.5 text-center text-[11px] leading-tight line-clamp-1 min-h-[1rem]"
                      :class="cardClothesNoteClass(theme)"
                    >
                      {{ clothes.clothes_note || ' ' }}
                    </p>
                    <p
                      v-if="clothes.price"
                      class="text-center text-[11px] font-medium"
                      :class="theme?.btnColor ? '' : 'text-rose-500'"
                      :style="theme?.btnColor ? { color: theme.btnColor } : undefined"
                    >
                      ¥{{ clothes.price }}
                    </p>
                  </div>
                </div>
                <div
                  v-else
                  class="flex min-h-[120px] items-center justify-center text-sm"
                  :class="cardMutedClass(theme)"
                >
                  {{ t('wardrobe.square.no_preview') }}
                </div>
              </div>
            </div>
          </article>
        </template>

        <div
          v-if="list.length && !initialLoading"
          class="pointer-events-none absolute bottom-3 left-0 right-0 z-20 flex justify-center"
        >
          <div
            class="rounded-full bg-black/45 px-3 py-1 text-[11px] text-white/90 backdrop-blur-sm dark:bg-white/15"
          >
            <span v-if="loading && current >= list.length - 2">{{ t('common.loading') }}</span>
            <span v-else>{{ t('wardrobe.square.swipe_hint') }}</span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.ws-root {
  touch-action: pan-y;
  -webkit-user-select: none;
  user-select: none;
  -webkit-touch-callout: none;
}

.ws-backdrop {
  background:
    radial-gradient(120% 80% at 50% -10%, color-mix(in srgb, var(--color-qhx-primary, #f472b6) 28%, transparent), transparent 55%),
    linear-gradient(165deg, #fff0f5 0%, #f7f8fc 48%, #eef2ff 100%);
  transition: background 0.35s ease;
}

.ws-backdrop--custom {
  filter: none;
  opacity: 1;
}

.ws-backdrop--custom::after {
  content: '';
  position: absolute;
  inset: 0;
  background: rgba(255, 255, 255, 0.18);
  pointer-events: none;
}

.dark .ws-backdrop {
  background:
    radial-gradient(120% 80% at 50% -10%, color-mix(in srgb, var(--color-qhx-primary, #f472b6) 22%, transparent), transparent 55%),
    linear-gradient(165deg, #1a1520 0%, #12141c 50%, #151820 100%);
}

.dark .ws-backdrop--custom::after {
  background: rgba(0, 0, 0, 0.28);
}

.ws-header {
  color: inherit;
}

.ws-icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 2.25rem;
  height: 2.25rem;
  border-radius: 9999px;
  background: rgba(255, 255, 255, 0.72);
  color: rgb(55 65 81);
  box-shadow:
    2px 2px 8px rgba(0, 0, 0, 0.06),
    -1px -1px 6px rgba(255, 255, 255, 0.7);
  transition: transform 0.18s ease, background 0.18s ease, opacity 0.18s ease;
}

.ws-icon-btn:hover:not(:disabled) {
  transform: scale(1.06);
  background: rgba(255, 255, 255, 0.92);
}

.ws-icon-btn:active:not(:disabled) {
  transform: scale(0.95);
}

.ws-icon-btn:disabled {
  opacity: 0.35;
  cursor: not-allowed;
}

.ws-spinner {
  width: 1.75rem;
  height: 1.75rem;
  border-radius: 9999px;
  border: 2px solid rgba(244, 114, 182, 0.25);
  border-top-color: color-mix(in srgb, var(--color-qhx-primary, #f472b6) 90%, #fff);
  animation: ws-spin 0.7s linear infinite;
}

@keyframes ws-spin {
  to { transform: rotate(360deg); }
}

.dark .ws-icon-btn {
  background: rgba(40, 42, 52, 0.78);
  color: rgb(229 231 235);
  box-shadow:
    2px 2px 10px rgba(0, 0, 0, 0.35),
    -1px -1px 4px rgba(255, 255, 255, 0.04);
}

.ws-card {
  transform-style: preserve-3d;
  backface-visibility: hidden;
  border: 1px solid rgba(255, 255, 255, 0.55);
}

.dark .ws-card {
  border-color: rgba(255, 255, 255, 0.06);
}

.ws-hero-mask {
  background: linear-gradient(
    180deg,
    rgba(255, 255, 255, 0.78) 0%,
    rgba(255, 255, 255, 0.55) 45%,
    rgba(255, 255, 255, 0.7) 100%
  );
}

.ws-hero-mask--themed {
  background: linear-gradient(
    180deg,
    rgba(0, 0, 0, 0.28) 0%,
    rgba(0, 0, 0, 0.12) 45%,
    rgba(0, 0, 0, 0.32) 100%
  );
}

.dark .ws-hero-mask {
  background: linear-gradient(
    180deg,
    rgba(17, 18, 24, 0.55) 0%,
    rgba(17, 18, 24, 0.42) 45%,
    rgba(17, 18, 24, 0.62) 100%
  );
}

.dark .ws-hero-mask--themed {
  background: linear-gradient(
    180deg,
    rgba(0, 0, 0, 0.42) 0%,
    rgba(0, 0, 0, 0.22) 45%,
    rgba(0, 0, 0, 0.48) 100%
  );
}

.ws-clothes-cell {
  content-visibility: auto;
  contain-intrinsic-size: auto 140px;
}

.ws-clothes-cover {
  aspect-ratio: 1 / 1;
}

.ws-status {
  font-size: 0.625rem;
  font-weight: 600;
  line-height: 1.2;
  padding: 0.14rem 0.4rem;
  border-radius: 9999px;
  border: 1px solid transparent;
  backdrop-filter: blur(8px) saturate(1.08);
  -webkit-backdrop-filter: blur(8px) saturate(1.08);
  box-shadow:
    2px 2px 6px rgba(0, 0, 0, 0.1),
    inset 0 1px 0 rgba(255, 255, 255, 0.45);
}

.ws-status--emerald {
  color: rgb(6 95 70);
  background: color-mix(in srgb, #10b981 14%, rgba(255, 255, 255, 0.78));
  border-color: color-mix(in srgb, #10b981 26%, transparent);
}

.ws-status--amber {
  color: rgb(146 64 14);
  background: color-mix(in srgb, #f59e0b 16%, rgba(255, 255, 255, 0.78));
  border-color: color-mix(in srgb, #f59e0b 30%, transparent);
}

.ws-status--violet {
  color: rgb(91 33 182);
  background: color-mix(in srgb, #8b5cf6 14%, rgba(255, 255, 255, 0.78));
  border-color: color-mix(in srgb, #8b5cf6 24%, transparent);
}

.dark .ws-status--emerald {
  color: rgb(167 243 208);
  background: color-mix(in srgb, #059669 28%, rgba(44, 46, 54, 0.82));
}

.dark .ws-status--amber {
  color: rgb(253 230 138);
  background: color-mix(in srgb, #d97706 28%, rgba(44, 46, 54, 0.82));
}

.dark .ws-status--violet {
  color: rgb(216 180 254);
  background: color-mix(in srgb, #6d28d9 30%, rgba(44, 46, 54, 0.82));
}
</style>
