<script setup lang="ts">
/**
 * 成就簿打分广场：传入 album_id，翻看已完成全部目标的用户成果，底部打分。
 * 交互参考 WardrobeSquare。
 */
import gsap from 'gsap'
import dayjs from 'dayjs'
import { useEventListener } from '@vueuse/core'
import {
  getAlbumScoreSquare,
  type AlbumScoreSquareCheckIn,
  type AlbumScoreSquareItem,
} from '@/api/album'
import { getScoreOne, insertScore } from '@/api/score'
import { BASE_IMG } from '@/utils/ipConfig'
import { openUserSpaceTab } from '@/composables/useLibraryDetailNavigation'
import {
  clampUserLibraryScore,
  formatLibraryScoreLabel,
  starFillRatio,
} from '@/utils/libraryScore'
import {
  getAlbumScoreCaption,
  parseAlbumScoreLabels,
} from '@/utils/albumScore'
import {
  albumForeignPosterPath,
  isAlbumForeignLiveCover,
} from '@/utils/albumForeignCover'
import type { Album, AlbumScoreLabel } from '@/types/api'

const props = defineProps<{
  albumId: number
  /** 定点用户；有则不轮播、不随机 */
  userIds?: number[]
}>()

const { t } = useI18n()
const toast = useToast()
const configStore = useConfigStore()
const userStore = useUserStore()
const router = useRouter()

const list = shallowRef<AlbumScoreSquareItem[]>([])
const album = shallowRef<Album | null>(null)
const current = shallowRef(0)
const totalCount = shallowRef(0)
const loading = shallowRef(false)
const animating = shallowRef(false)
const initialLoading = shallowRef(false)
const pinned = shallowRef(false)

const isPinnedMode = computed(
  () => pinned.value || (props.userIds?.length ?? 0) > 0,
)

const scoreOpen = shallowRef(false)
const scoreSaving = shallowRef(false)
const userScore = shallowRef<number | null>(null)
const scoreHoverPreview = shallowRef<number | null>(null)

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

const scoreLabels = computed<AlbumScoreLabel[]>(() =>
  parseAlbumScoreLabels(album.value?.json_data),
)

const canGoPrev = computed(() => !isPinnedMode.value && current.value > 0)
const canGoNext = computed(
  () =>
    !isPinnedMode.value &&
    (current.value < list.value.length - 1 || loading.value || list.value.length < totalCount.value),
)
const progressText = computed(() => {
  if (!list.value.length) return ''
  const shown = current.value + 1
  const total = totalCount.value > 0 ? totalCount.value : list.value.length
  return `${shown} / ${total}`
})

const allowScore = computed(() => Number(album.value?.allow_score) === 1)
const isOwner = computed(() => {
  const ownerId = Number(album.value?.user_id) || 0
  const me = Number(userStore.user?.user_id) || 0
  return ownerId > 0 && me > 0 && ownerId === me
})

const aggregateScore = computed(() => {
  const count = Number(album.value?.score_number) || 0
  const total = Number(album.value?.score)
  if (count <= 0 || !Number.isFinite(total)) return null
  return Math.round((total / count) * 10) / 10
})

const scoreUiValue = computed(() => scoreHoverPreview.value ?? userScore.value ?? 0)
const scoreCaption = computed(() =>
  scoreUiValue.value >= 1
    ? getAlbumScoreCaption(scoreUiValue.value, scoreLabels.value)
    : '',
)

const mountedCards = computed(() => {
  const rows = list.value
  // 定点模式：全部展示，不轮播
  if (isPinnedMode.value) {
    return rows.map((item, index) => ({ index, item }))
  }
  const c = current.value
  const out: { index: number; item: AlbumScoreSquareItem }[] = []
  for (const index of [c - 1, c, c + 1]) {
    const item = rows[index]
    if (item) out.push({ index, item })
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

function checkInImgUrl(path: string | null | undefined) {
  if (!path) return ''
  if (/^https?:\/\//i.test(path)) return path
  return `${BASE_IMG}${path.replace(/^\//, '')}${squareImgParams.value}`
}

/** 打卡格子的封面：优先第一张打卡图（实况取海报），否则用成就簿封面 */
function checkInCoverPath(checkIn: AlbumScoreSquareCheckIn): string | null {
  return albumForeignPosterPath(checkIn.album_foreign?.cover) || checkIn.album_cover || null
}

function formatDate(date: string | null | undefined) {
  if (!date) return ''
  const d = dayjs(date)
  return d.isValid() ? d.format('YYYY-MM-DD') : ''
}

function resetState() {
  gsapCtx?.revert()
  gsapCtx = null
  cardEls.clear()
  list.value = []
  album.value = null
  current.value = 0
  totalCount.value = 0
  loading.value = false
  animating.value = false
  initialLoading.value = false
  pinned.value = false
  pointerActive = false
  swipeLocked = false
  userScore.value = null
  scoreOpen.value = false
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

function applyAlbumScoreState(next: Album) {
  album.value = next
  const raw = next.is_score
  if (raw && typeof raw === 'object' && 'score' in raw) {
    userScore.value = clampUserLibraryScore(Number((raw as { score: number }).score))
  } else if (raw === false || raw === 0 || raw == null) {
    userScore.value = null
  }
}

async function fetchMore() {
  if (loading.value) return
  if (isPinnedMode.value && list.value.length > 0) return
  if (totalCount.value > 0 && list.value.length >= totalCount.value) return

  loading.value = true
  try {
    const exclude = isPinnedMode.value
      ? []
      : list.value
          .map((row) => row.user_id)
          .filter((id): id is number => typeof id === 'number' && id > 0)

    const res = await getAlbumScoreSquare({
      album_id: props.albumId,
      user_id: props.userIds?.length ? props.userIds : undefined,
      exclude: exclude.length ? exclude : undefined,
      pageSize: isPinnedMode.value ? Math.max(props.userIds?.length || 10, 10) : 10,
    })
    pinned.value = !!res.pinned || !!(props.userIds?.length)
    applyAlbumScoreState(res.album)
    if (exclude.length === 0) {
      totalCount.value = res.count
    }
    if (res.rows.length) {
      list.value = isPinnedMode.value ? res.rows : [...list.value, ...res.rows]
    } else if (exclude.length === 0) {
      totalCount.value = 0
    }
  } catch (e) {
    console.error(e)
    toast.add({ title: t('album.score_square.load_failed'), color: 'red' })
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
    toast.add({ title: t('album.score_square.empty'), color: 'amber' })
  }
}

function closeBrowse() {
  if (import.meta.client && window.history.length > 1) {
    router.back()
  } else {
    void navigateTo(`/album/detail/${props.albumId}`)
  }
}

onMounted(() => {
  void bootBrowse()
})

watch(
  () => [props.albumId, (props.userIds || []).join(',')] as const,
  () => {
    void bootBrowse()
  },
)

onUnmounted(() => {
  gsapCtx?.revert()
  gsapCtx = null
})

function getCard(index: number) {
  return cardEls.get(index) ?? null
}

async function flipNext() {
  if (isPinnedMode.value || animating.value) return
  if (current.value >= list.value.length - 1) {
    if (loading.value) {
      toast.add({ title: t('album.score_square.loading_toast'), color: 'amber' })
    } else if (totalCount.value > 0 && list.value.length >= totalCount.value) {
      toast.add({ title: t('album.score_square.no_more'), color: 'amber' })
    } else {
      await fetchMore()
      if (current.value < list.value.length - 1) {
        await flipNext()
      } else {
        toast.add({ title: t('album.score_square.no_more'), color: 'amber' })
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
  if (isPinnedMode.value || animating.value || current.value <= 0) return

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
  if (isPinnedMode.value || animating.value || e.button !== 0) return
  const target = e.target as HTMLElement | null
  if (target?.closest('button, a, input, textarea, select')) return
  if (target?.closest('.ass-scroll')) {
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
    if (scoreOpen.value) {
      scoreOpen.value = false
      return
    }
    closeBrowse()
    return
  }
  if (isPinnedMode.value) return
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

function openOwner(item: AlbumScoreSquareItem) {
  const uid = item.user?.user_id ?? item.user_id
  if (uid == null) return
  openUserSpaceTab(uid)
}

function openDetail() {
  void navigateTo({
    path: `/album/detail/${props.albumId}`,
    query: list.value[current.value]?.user_id
      ? { user_id: String(list.value[current.value].user_id) }
      : undefined,
  })
}

async function openScorePanel() {
  if (!userStore.token) {
    toast.add({ title: t('album.score_square.login_required'), color: 'amber' })
    return
  }
  if (!allowScore.value) {
    toast.add({ title: t('album.score_square.not_allowed'), color: 'amber' })
    return
  }
  if (isOwner.value) {
    toast.add({ title: t('album.score_square.cannot_self'), color: 'amber' })
    return
  }
  try {
    const res = await getScoreOne({ id: props.albumId, type: 'album' })
    if (res && typeof res === 'object') {
      userScore.value = clampUserLibraryScore(Number(res.score))
    }
  } catch {
    /* 未登录或未评保持现状 */
  }
  scoreOpen.value = true
}

async function submitScore(score: number) {
  if (scoreSaving.value) return
  const next = clampUserLibraryScore(score)
  scoreSaving.value = true
  try {
    await insertScore({ id: props.albumId, type: 'album', score: next })
    userScore.value = next
    try {
      const fresh = await getAlbumScoreSquare({
        album_id: props.albumId,
        pageSize: 1,
        exclude: list.value.map((r) => r.user_id),
      })
      applyAlbumScoreState({
        ...fresh.album,
        is_score: { score_id: 0, score: next },
      })
    } catch {
      if (album.value) {
        album.value = {
          ...album.value,
          is_score: { score_id: 0, score: next },
        }
      }
    }
    toast.add({
      title: t('album.score_square.scored', {
        score: formatLibraryScoreLabel(next),
        caption: getAlbumScoreCaption(next, scoreLabels.value),
      }),
      color: 'green',
    })
    scoreOpen.value = false
  } catch (e) {
    console.error(e)
    toast.add({ title: t('album.score_square.score_failed'), color: 'red' })
  } finally {
    scoreSaving.value = false
  }
}
</script>

<template>
  <div
    class="ass-root relative flex h-[100dvh] min-h-0 flex-col overflow-hidden"
    role="main"
    :aria-label="t('album.score_square.aria')"
    @pointerdown="onPointerDown"
    @pointermove="onPointerMove"
    @pointerup="onPointerUp"
    @pointercancel="onPointerUp"
  >
    <div class="ass-backdrop absolute inset-0" />

    <header class="ass-header relative z-10 flex items-center gap-3 px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-2">
      <button
        type="button"
        class="ass-icon-btn"
        :aria-label="t('common.back')"
        @click="closeBrowse"
      >
        <UIcon name="i-heroicons-arrow-left" class="text-xl" />
      </button>
      <div class="min-w-0 flex-1">
        <h2 class="text-base font-bold text-gray-900 dark:text-gray-100 truncate">
          {{ album?.album_title || t('album.score_square.title') }}
        </h2>
        <p class="text-[11px] text-gray-500 dark:text-gray-400 truncate">
          {{
            t('album.score_square.hint', {
              progress: progressText || t('album.score_square.completed_users'),
            })
          }}
        </p>
      </div>
      <div v-if="!isPinnedMode" class="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          class="ass-icon-btn"
          :disabled="!canGoPrev || animating"
          :aria-label="t('album.score_square.prev')"
          @click="flipPrev"
        >
          <UIcon name="i-heroicons-chevron-left" class="text-lg" />
        </button>
        <button
          type="button"
          class="ass-icon-btn"
          :disabled="!canGoNext || animating"
          :aria-label="t('album.score_square.next')"
          @click="flipNext"
        >
          <UIcon name="i-heroicons-chevron-right" class="text-lg" />
        </button>
      </div>
    </header>

    <div class="relative z-10 flex-1 min-h-0 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-5">
      <div
        ref="stageRef"
        class="ass-stage relative mx-auto h-full w-full max-w-[560px]"
        :class="isPinnedMode ? 'overflow-y-auto space-y-3' : '[perspective:1400px]'"
      >
        <div
          v-if="initialLoading"
          class="absolute inset-0 flex flex-col items-center justify-center gap-3 rounded-[14px] bg-white/80 dark:bg-gray-900/80"
        >
          <div class="ass-spinner" aria-hidden="true" />
          <p class="text-sm text-gray-500 dark:text-gray-400">{{ t('album.score_square.finding') }}</p>
        </div>

        <div
          v-else-if="!list.length"
          class="absolute inset-0 flex flex-col items-center justify-center gap-3 rounded-[14px] bg-white dark:bg-gray-900 shadow-lg"
        >
          <UIcon name="material-symbols:military-tech-outline" class="text-4xl text-gray-300 dark:text-gray-600" />
          <p class="text-sm text-gray-500 dark:text-gray-400">{{ t('album.score_square.empty') }}</p>
          <UButton color="primary" size="sm" @click="fetchMore">{{ t('album.score_square.try_again') }}</UButton>
        </div>

        <template v-else>
          <article
            v-for="{ index, item } in mountedCards"
            :key="item.user_id ?? index"
            :ref="(el) => setCardEl(index, el as Element | null)"
            class="ass-card flex flex-col overflow-hidden rounded-[14px] bg-white dark:bg-gray-900 shadow-xl"
            :class="isPinnedMode ? 'relative shrink-0' : 'absolute inset-0'"
            :style="isPinnedMode ? undefined : { zIndex: cardZIndex(index) }"
            :aria-hidden="isPinnedMode ? false : index !== current"
          >
            <div
              class="ass-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain"
              :class="isPinnedMode ? 'max-h-[70vh]' : ''"
            >
              <div
                class="ass-hero relative w-full aspect-[2/1] bg-cover bg-center"
                :style="{ backgroundImage: `url(${coverUrl(album?.album_cover)})` }"
              >
                <div class="ass-hero-mask absolute inset-0" />
                <div class="relative z-[1] flex h-full flex-col justify-between p-4">
                  <div class="min-w-0">
                    <h3 class="text-lg font-bold truncate drop-shadow-sm text-gray-900 dark:text-white">
                      {{ album?.album_title || t('album.score_square.title') }}
                    </h3>
                    <div class="mt-1 flex items-center gap-3 text-xs text-gray-700 dark:text-gray-200">
                      <span>{{ t('album.score_square.done_all', { count: item.done_count }) }}</span>
                      <span v-if="formatDate(item.last_check_in)" class="opacity-80">
                        {{ formatDate(item.last_check_in) }}
                      </span>
                    </div>
                    <div
                      v-if="aggregateScore != null"
                      class="mt-1 text-[11px] text-amber-800/80 dark:text-amber-200/80"
                    >
                      {{ t('album.score_square.avg_score', {
                        score: formatLibraryScoreLabel(aggregateScore),
                        count: album?.score_number || 0,
                      }) }}
                      <span v-if="getAlbumScoreCaption(aggregateScore, scoreLabels)" class="ml-1">
                        · {{ getAlbumScoreCaption(aggregateScore, scoreLabels) }}
                      </span>
                    </div>
                  </div>

                  <div class="flex items-end justify-between gap-3">
                    <button
                      v-if="item.user || item.user_id"
                      type="button"
                      class="flex items-center gap-2 min-w-0 rounded-full bg-white/70 dark:bg-black/35 hover:bg-white/90 dark:hover:bg-black/50 backdrop-blur-md px-2 py-1 pr-3 transition-colors text-gray-800 dark:text-gray-100"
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
                        {{ item.user?.user_name || t('album.score_square.user') }}
                      </span>
                    </button>
                    <button
                      type="button"
                      class="shrink-0 rounded-md px-2.5 py-1 text-xs font-semibold shadow-sm bg-qhx-primary hover:bg-qhx-primaryHover text-qhx-inverted"
                      @click.stop="openDetail"
                    >
                      {{ t('album.score_square.view_detail') }}
                    </button>
                  </div>
                </div>
              </div>

              <div class="px-2.5 py-3 sm:px-3">
                <div
                  v-if="item.check_ins?.length"
                  class="grid grid-cols-3 gap-2 sm:gap-2.5"
                >
                  <div
                    v-for="checkIn in item.check_ins"
                    :key="checkIn.album_id"
                    class="ass-cell"
                  >
                    <div class="relative mx-auto w-full overflow-hidden rounded-[10px] shadow-sm bg-gray-100 dark:bg-gray-800 ass-cover">
                      <img
                        v-if="checkInCoverPath(checkIn)"
                        :src="checkInImgUrl(checkInCoverPath(checkIn))"
                        :alt="checkIn.album_title || ''"
                        class="absolute inset-0 h-full w-full object-cover pointer-events-none select-none"
                        loading="lazy"
                        decoding="async"
                        draggable="false"
                      >
                      <span
                        v-if="isAlbumForeignLiveCover(checkIn.album_foreign?.cover)"
                        class="pointer-events-none absolute left-1 top-1 z-[2] rounded bg-black/55 px-1 py-0.5 text-[9px] font-bold uppercase tracking-wide text-white"
                        aria-hidden="true"
                      >LIVE</span>
                    </div>
                    <p class="mt-1 px-0.5 text-center text-[11px] leading-tight line-clamp-1 min-h-[1rem] text-gray-600 dark:text-gray-300">
                      {{ checkIn.album_title || ' ' }}
                    </p>
                  </div>
                </div>
                <div
                  v-else
                  class="flex min-h-[120px] items-center justify-center text-sm text-gray-500 dark:text-gray-400"
                >
                  {{ t('album.score_square.no_preview') }}
                </div>
              </div>
            </div>

            <div class="shrink-0 border-t border-gray-100 dark:border-gray-800 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
              <UButton
                block
                color="primary"
                :disabled="!allowScore || isOwner"
                @click.stop="openScorePanel"
              >
                {{
                  userScore != null
                    ? t('album.score_square.scored_btn', { score: formatLibraryScoreLabel(userScore) })
                    : t('album.score_square.score_btn')
                }}
              </UButton>
            </div>
          </article>
        </template>

        <div
          v-if="list.length && !initialLoading && !isPinnedMode"
          class="pointer-events-none absolute bottom-20 left-0 right-0 z-20 flex justify-center"
        >
          <div class="rounded-full bg-black/45 px-3 py-1 text-[11px] text-white/90 backdrop-blur-sm dark:bg-white/15">
            <span v-if="loading && current >= list.length - 2">{{ t('common.loading') }}</span>
            <span v-else>{{ t('album.score_square.swipe_hint') }}</span>
          </div>
        </div>
      </div>
    </div>

    <UModal v-model="scoreOpen">
      <UCard>
        <template #header>
          <div class="flex items-center justify-between gap-3">
            <h3 class="font-semibold">{{ t('album.score_square.score_title') }}</h3>
            <button type="button" class="ass-icon-btn !w-8 !h-8" @click="scoreOpen = false">
              <UIcon name="i-heroicons-x-mark" />
            </button>
          </div>
        </template>
        <p class="text-sm text-gray-500 dark:text-gray-400 mb-3">
          {{ album?.album_title }}
        </p>
        <div
          class="inline-flex flex-wrap items-center gap-2 rounded-lg border border-amber-400/35 bg-amber-500/[0.06] px-2 py-1.5"
          :class="scoreSaving ? 'pointer-events-none opacity-60' : ''"
        >
          <div class="inline-flex items-center gap-0.5">
            <div
              v-for="s in 5"
              :key="s"
              class="relative inline-flex h-8 w-8 shrink-0 items-center justify-center"
              @mouseleave="scoreHoverPreview = null"
            >
              <UIcon name="i-heroicons-star" class="h-8 w-8 text-amber-200/70 dark:text-stone-500" />
              <UIcon
                v-if="starFillRatio(s, scoreUiValue) > 0"
                name="i-heroicons-star-solid"
                class="pointer-events-none absolute inset-0 h-8 w-8 text-amber-500 dark:text-amber-400"
                :style="starFillRatio(s, scoreUiValue) === 0.5 ? { clipPath: 'inset(0 50% 0 0)' } : undefined"
              />
              <button
                v-if="s > 1"
                type="button"
                class="absolute left-0 top-0 z-10 h-full w-1/2 rounded-l"
                @mouseenter="scoreHoverPreview = s - 0.5"
                @click="submitScore(s - 0.5)"
              />
              <button
                type="button"
                class="absolute top-0 z-10 h-full rounded-r"
                :class="s > 1 ? 'right-0 w-1/2' : 'inset-0 w-full'"
                @mouseenter="scoreHoverPreview = s"
                @click="submitScore(s)"
              />
            </div>
          </div>
          <span
            v-if="scoreCaption"
            class="shrink-0 px-1.5 py-0.5 text-[11px] font-serif tracking-wider rounded border border-amber-400/35 text-amber-800/90 bg-amber-400/5"
          >
            {{ scoreCaption }}
          </span>
        </div>
        <p
          v-if="scoreLabels.length"
          class="mt-3 text-[11px] text-gray-500 dark:text-gray-400 leading-relaxed"
        >
          <span
            v-for="(label, idx) in scoreLabels"
            :key="`${label.min}-${label.max}-${label.name}`"
          >
            <template v-if="idx > 0"> · </template>
            {{ label.min }}-{{ label.max }} {{ label.name }}
          </span>
        </p>
      </UCard>
    </UModal>
  </div>
</template>

<style scoped>
.ass-root {
  touch-action: pan-y;
  -webkit-user-select: none;
  user-select: none;
}
.ass-backdrop {
  background:
    radial-gradient(120% 80% at 50% -10%, color-mix(in srgb, var(--color-qhx-primary, #f472b6) 28%, transparent), transparent 55%),
    linear-gradient(165deg, #fff0f5 0%, #f7f8fc 48%, #eef2ff 100%);
}
.dark .ass-backdrop {
  background:
    radial-gradient(120% 80% at 50% -10%, color-mix(in srgb, var(--color-qhx-primary, #f472b6) 22%, transparent), transparent 55%),
    linear-gradient(165deg, #1a1520 0%, #12141c 50%, #151820 100%);
}
.ass-icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 2.25rem;
  height: 2.25rem;
  border-radius: 9999px;
  background: rgba(255, 255, 255, 0.72);
  color: rgb(55 65 81);
  box-shadow: 2px 2px 8px rgba(0, 0, 0, 0.06);
}
.dark .ass-icon-btn {
  background: rgba(40, 42, 52, 0.78);
  color: rgb(229 231 235);
}
.ass-icon-btn:disabled {
  opacity: 0.35;
}
.ass-spinner {
  width: 1.75rem;
  height: 1.75rem;
  border-radius: 9999px;
  border: 2px solid rgba(244, 114, 182, 0.25);
  border-top-color: color-mix(in srgb, var(--color-qhx-primary, #f472b6) 90%, #fff);
  animation: ass-spin 0.7s linear infinite;
}
@keyframes ass-spin {
  to { transform: rotate(360deg); }
}
.ass-card {
  transform-style: preserve-3d;
  backface-visibility: hidden;
  border: 1px solid rgba(255, 255, 255, 0.55);
}
.ass-hero-mask {
  background: linear-gradient(
    180deg,
    rgba(255, 255, 255, 0.78) 0%,
    rgba(255, 255, 255, 0.55) 45%,
    rgba(255, 255, 255, 0.7) 100%
  );
}
.dark .ass-hero-mask {
  background: linear-gradient(
    180deg,
    rgba(17, 18, 24, 0.55) 0%,
    rgba(17, 18, 24, 0.42) 45%,
    rgba(17, 18, 24, 0.62) 100%
  );
}
.ass-cover {
  aspect-ratio: 1 / 1;
}
</style>
