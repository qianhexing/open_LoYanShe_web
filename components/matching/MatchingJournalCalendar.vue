<template>
  <div class="matching-journal-cal font-serif">
    <div class="matching-journal-cal__shell mx-auto w-full max-w-none md:max-w-3xl lg:max-w-4xl">
      <!-- PC：纸质面板；手机保持贴边轻量 -->
      <div class="matching-journal-cal__panel md:rounded-3xl md:border md:border-[var(--mjc-border)] md:bg-[var(--mjc-sheet)] md:p-6 md:shadow-[var(--mjc-shadow)] lg:p-8">
        <header class="mb-3 hidden md:mb-5 md:block">
          <p class="text-[11px] tracking-[0.22em] text-[var(--mjc-muted)]">MATCHING JOURNAL</p>
          <h2 class="mt-1 text-xl font-semibold tracking-[0.12em] text-[var(--mjc-ink)] lg:text-2xl">
            搭配日历
          </h2>
          <p class="mt-1 text-sm text-[var(--mjc-muted)]">
            {{ year }}年{{ month }}月 · 点选日期后添加搭配手账
          </p>
        </header>

        <!-- 数据源：手账列表 / 手账本 -->
        <div class="mb-3 px-0.5 md:mb-4 md:px-0">
          <div
            class="matching-journal-cal__books flex gap-2 overflow-x-auto overscroll-x-contain pb-0.5 md:flex-wrap md:overflow-visible"
            role="group"
            aria-label="手账数据源"
          >
            <button
              v-for="opt in bookOptions"
              :key="opt.book_id"
              type="button"
              class="shrink-0 rounded-full border px-3 py-1 text-xs font-medium transition-colors active:scale-[0.98] md:px-3.5 md:py-1.5 md:text-[13px]"
              :class="
                bookId === opt.book_id
                  ? 'border-qhx-primary bg-qhx-primary text-white'
                  : 'border-gray-200 bg-white text-gray-600 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-200'
              "
              :aria-pressed="bookId === opt.book_id"
              :disabled="loading"
              @click="bookId = opt.book_id"
            >
              {{ opt.book_name }}
            </button>
          </div>
        </div>

        <!-- 年月切换 + 添加搭配手账 -->
        <div
          class="matching-journal-cal__toolbar mb-3 flex flex-wrap items-center justify-between gap-2 px-0.5 md:mb-4 md:gap-3 md:rounded-2xl md:border md:border-[var(--mjc-border)] md:bg-[var(--mjc-bg)] md:px-4 md:py-3"
        >
          <div class="flex flex-wrap items-center gap-2 md:gap-3">
            <div class="flex items-center gap-1">
              <button
                type="button"
                class="matching-journal-cal__icon-btn flex h-8 w-8 items-center justify-center rounded-xl md:h-9 md:w-9"
                aria-label="上一年"
                @click="prevYear"
              >
                <UIcon name="i-heroicons-chevron-left" class="h-4 w-4" />
              </button>
              <span class="min-w-[50px] text-center text-sm font-semibold text-[var(--mjc-ink)] md:min-w-[58px] md:text-base">
                {{ year }}年
              </span>
              <button
                type="button"
                class="matching-journal-cal__icon-btn flex h-8 w-8 items-center justify-center rounded-xl md:h-9 md:w-9"
                aria-label="下一年"
                @click="nextYear"
              >
                <UIcon name="i-heroicons-chevron-right" class="h-4 w-4" />
              </button>
            </div>
            <div class="flex items-center gap-1">
              <button
                type="button"
                class="matching-journal-cal__icon-btn flex h-8 w-8 items-center justify-center rounded-xl md:h-9 md:w-9"
                aria-label="上一月"
                @click="prevMonth"
              >
                <UIcon name="i-heroicons-chevron-left" class="h-4 w-4" />
              </button>
              <span class="min-w-[40px] text-center text-sm font-semibold text-[var(--mjc-ink)] md:min-w-[48px] md:text-base">
                {{ month }}月
              </span>
              <button
                type="button"
                class="matching-journal-cal__icon-btn flex h-8 w-8 items-center justify-center rounded-xl md:h-9 md:w-9"
                aria-label="下一月"
                @click="nextMonth"
              >
                <UIcon name="i-heroicons-chevron-right" class="h-4 w-4" />
              </button>
            </div>
          </div>
          <button
            type="button"
            class="inline-flex items-center gap-1 rounded-full bg-qhx-primary px-3 py-1.5 text-xs font-medium text-white hover:bg-qhx-primaryHover disabled:opacity-50 md:px-4 md:py-2 md:text-sm"
            :disabled="adding || loading"
            @click="openAddMatchingJournal($event)"
          >
            <UIcon
              :name="adding ? 'i-heroicons-arrow-path' : 'i-heroicons-plus'"
              class="h-3.5 w-3.5 md:h-4 md:w-4"
              :class="{ 'animate-spin': adding }"
            />
            添加搭配
          </button>
        </div>
        <p class="mb-2 px-0.5 text-[11px] text-[var(--mjc-muted)] md:mb-4 md:px-0 md:text-xs">
          将写入
          <span class="font-medium text-[var(--mjc-ink)]">{{ targetDateLabel }}</span>
          <span v-if="selectedDay == null">（未选日期，默认今天）</span>
        </p>

        <div
          v-if="loading && !hasCache"
          class="matching-journal-cal__well rounded-3xl py-8 text-center text-sm md:py-14"
        >
          加载中…
        </div>
        <div v-else class="relative space-y-2">
          <div
            v-if="loading"
            class="pointer-events-none absolute inset-0 z-[1] rounded-3xl bg-[var(--mjc-bg)]/40"
            aria-hidden="true"
          />
          <div class="grid grid-cols-7 gap-2 md:gap-3 lg:gap-3.5">
            <button
              v-for="d in dayCells"
              :key="d.day"
              type="button"
              class="matching-journal-cal__tile relative aspect-[1/1] min-h-[48px] min-w-0 cursor-pointer overflow-hidden rounded-xl text-center transition-all active:scale-[0.98] md:min-h-[72px] md:rounded-2xl lg:min-h-[88px]"
              :class="{
                'matching-journal-cal__tile--active': selectedDay === d.day,
                'matching-journal-cal__tile--today': d.isToday,
              }"
              @click="selectedDay = selectedDay === d.day ? null : d.day"
            >
              <img
                v-if="d.firstImage"
                :src="`${BASE_IMG}${d.firstImage}${imageParams}`"
                alt=""
                class="absolute inset-0 h-full w-full object-cover"
                loading="lazy"
              />
              <span
                class="absolute inset-0 flex flex-col items-center justify-center gap-0.5 text-xs md:gap-1 md:text-sm lg:text-base"
                :class="[
                  d.firstImage
                    ? 'text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]'
                    : d.isToday
                      ? 'text-[var(--mjc-seal)]'
                      : 'text-gray-500 dark:text-gray-400',
                  d.isToday ? 'font-bold' : 'font-medium',
                ]"
              >
                <span>{{ d.day }}日</span>
                <span
                  v-if="d.isToday"
                  class="matching-journal-cal__today-mark"
                  :class="d.firstImage ? 'matching-journal-cal__today-mark--on-image' : ''"
                >
                  今
                </span>
              </span>
              <span
                v-if="d.count > 0"
                class="matching-journal-cal__badge absolute right-[-2px] top-[-2px] z-[1] flex h-[18px] min-w-[18px] items-center justify-center rounded-full px-1 text-[10px] font-semibold leading-none text-white md:right-1 md:top-1 md:h-5 md:min-w-5 md:text-[11px]"
              >
                {{ d.count > 99 ? '99+' : d.count }}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>

    <MatchingChooseAsync
      v-if="mountMatchingChoose"
      ref="matchingChooseRef"
      :multiple="true"
      :filter_list="matchingChooseFilterList"
      @choose="onMatchingChoose"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, defineAsyncComponent, ref, watch, onMounted } from 'vue'
import dayjs from 'dayjs'
import type { Journal, JournalBook } from '@/types/api'
import type { MatchingListItem } from '@/api/matching_list'
import { journalInsert, journalListByDate, journalCompListByDate } from '@/api/journal'
import { useJournalBooks } from '@/composables/useJournalBooks'
import { waitForMountedRef } from '@/composables/useWaitMountedRef'
import { useConfigStore } from '@/stores/config'
import { BASE_IMG } from '@/utils/ipConfig'
import { showToast } from '@/utils/qhxToast'
import type MatchingChoose from '@/components/matching/MatchingChoose.vue'

/** 手账搭配类型 */
const PK_TYPE_MATCHING = 3

const props = defineProps<{
  userId: number
}>()

const configStore = useConfigStore()
const imageParams = computed(() => configStore.config?.image_params || '')

const { books, reload: reloadBooks, linkJournalToBook } = useJournalBooks(() => props.userId)

const loadMatchingChoose = () => import('@/components/matching/MatchingChoose.vue')
const MatchingChooseAsync = defineAsyncComponent(loadMatchingChoose)
const mountMatchingChoose = ref(false)
const matchingChooseRef = ref<InstanceType<typeof MatchingChoose> | null>(null)

const matchingChooseFilterList = computed(() => {
  if (!props.userId) return []
  return [{ field: 'user_id', op: 'eq', value: props.userId }]
})

const now = dayjs()
const year = ref(now.year())
const month = ref(now.month() + 1)
const bookId = ref(0)
const selectedDay = ref<number | null>(null)
const loading = ref(false)
const adding = ref(false)

type DayMeta = { count: number; firstImage: string | null }
/** key = `${bookId}:${year}-${month}`；version 用于触发 computed 重算 */
const monthCache = new Map<string, Record<number, DayMeta>>()
const cacheVersion = ref(0)

const bookOptions = computed(() => {
  const list = books.value.length ? books.value : ([{ book_id: 0, book_name: '手账列表', book_cover: '', is_default: true }] as JournalBook[])
  return list
})

const cacheKey = computed(
  () => `${bookId.value}:${year.value}-${month.value}`,
)

const hasCache = computed(() => {
  void cacheVersion.value
  return monthCache.has(cacheKey.value)
})

function matchingCover(j: Journal): string | null {
  const c = j.matching_list?.cover?.trim()
  return c || null
}

function buildDayMeta(list: Journal[]): Record<number, DayMeta> {
  const map: Record<number, DayMeta> = {}
  for (const j of list) {
    const t = j.journal_time
    if (!t) continue
    const day = Number(String(t).slice(8, 10))
    if (!Number.isFinite(day) || day < 1) continue
    const cur = map[day] ?? { count: 0, firstImage: null }
    cur.count += 1
    if (!cur.firstImage) cur.firstImage = matchingCover(j)
    map[day] = cur
  }
  return map
}

function setMonthCache(key: string, meta: Record<number, DayMeta>) {
  monthCache.set(key, meta)
  cacheVersion.value += 1
}

function clearMonthCache() {
  monthCache.clear()
  cacheVersion.value += 1
}

function deleteMonthCache(key: string) {
  monthCache.delete(key)
  cacheVersion.value += 1
}

const dayCells = computed(() => {
  void cacheVersion.value
  const daysInMonth = new Date(year.value, month.value, 0).getDate()
  const meta = monthCache.get(cacheKey.value) ?? {}
  const today = dayjs()
  const isCurrentMonth = year.value === today.year() && month.value === today.month() + 1
  const todayDay = today.date()
  return Array.from({ length: daysInMonth }, (_, i) => {
    const day = i + 1
    const m = meta[day]
    return {
      day,
      count: m?.count ?? 0,
      firstImage: m?.firstImage ?? null,
      isToday: isCurrentMonth && day === todayDay,
    }
  })
})

/** 写入日期：有选中日用选中，否则今天 */
const targetJournalDate = computed(() => {
  if (selectedDay.value != null) {
    return `${year.value}-${String(month.value).padStart(2, '0')}-${String(selectedDay.value).padStart(2, '0')}`
  }
  return dayjs().format('YYYY-MM-DD')
})

const targetDateLabel = computed(() => targetJournalDate.value)

async function openAddMatchingJournal(event?: MouseEvent) {
  if (adding.value) return
  try {
    const choose = await waitForMountedRef({
      mounted: mountMatchingChoose,
      getRef: () => matchingChooseRef.value,
      preload: loadMatchingChoose,
    })
    choose.showModel(event)
  } catch (e) {
    console.error('[MatchingJournalCalendar] MatchingChoose mount failed', e)
    showToast({ title: '选择器加载失败，请重试', color: 'red' })
  }
}

async function onMatchingChoose(payload: MatchingListItem | MatchingListItem[]) {
  const items = Array.isArray(payload) ? payload : [payload]
  const ids = items
    .map((i) => i.matching_id)
    .filter((id): id is number => typeof id === 'number' && id > 0)
  if (!ids.length || adding.value) return

  adding.value = true
  const journalTime = targetJournalDate.value
  const [yStr, mStr] = journalTime.split('-')
  const y = Number(yStr)
  const m = Number(mStr)
  let ok = 0
  try {
    for (const matchingId of ids) {
      const created = await journalInsert({
        journal_time: journalTime,
        pk_type: PK_TYPE_MATCHING,
        pk_id: matchingId,
      })
      if (created?.journal_id && bookId.value > 0) {
        try {
          await linkJournalToBook(bookId.value, created.journal_id)
        } catch (e) {
          console.warn('[MatchingJournalCalendar] link book failed', e)
        }
      }
      ok += 1
    }
    deleteMonthCache(`${bookId.value}:${y}-${m}`)
    if (year.value === y && month.value === m) {
      await fetchMonth()
    }
    if (selectedDay.value == null && y === year.value && m === month.value) {
      selectedDay.value = Number(journalTime.slice(8, 10))
    }
    showToast({
      title: ok > 1 ? `已添加 ${ok} 条搭配手账` : '已添加搭配手账',
      color: 'green',
    })
  } catch (e) {
    console.error('[MatchingJournalCalendar] add matching journal', e)
    showToast({
      title: ok > 0 ? `已添加 ${ok} 条，其余失败` : '添加失败',
      color: ok > 0 ? 'orange' : 'red',
    })
  } finally {
    adding.value = false
  }
}

async function fetchMonth() {
  const uid = props.userId
  if (!uid) return
  const key = cacheKey.value
  if (monthCache.has(key)) return
  loading.value = true
  try {
    const y = String(year.value)
    const m = String(month.value)
    const list =
      bookId.value > 0
        ? await journalCompListByDate({
            comp_id: bookId.value,
            year: y,
            month: m,
            user_id: uid,
            pk_types: [PK_TYPE_MATCHING],
          })
        : await journalListByDate({
            year: y,
            month: m,
            user_id: uid,
            pk_types: [PK_TYPE_MATCHING],
          })
    setMonthCache(key, buildDayMeta(list ?? []))
  } catch (e) {
    console.error('[MatchingJournalCalendar] fetchMonth', e)
    setMonthCache(key, {})
  } finally {
    loading.value = false
  }
}

function invalidateAndFetch() {
  selectedDay.value = null
  void fetchMonth()
}

function prevYear() {
  year.value -= 1
  invalidateAndFetch()
}
function nextYear() {
  year.value += 1
  invalidateAndFetch()
}
function prevMonth() {
  if (month.value <= 1) {
    month.value = 12
    year.value -= 1
  } else {
    month.value -= 1
  }
  invalidateAndFetch()
}
function nextMonth() {
  if (month.value >= 12) {
    month.value = 1
    year.value += 1
  } else {
    month.value += 1
  }
  invalidateAndFetch()
}

watch(bookId, () => {
  selectedDay.value = null
  void fetchMonth()
})

watch(
  () => props.userId,
  (uid) => {
    clearMonthCache()
    if (uid) {
      void reloadBooks()
      void fetchMonth()
    }
  },
)

onMounted(() => {
  if (props.userId) {
    void reloadBooks()
    void fetchMonth()
  }
})
</script>

<style scoped>
.matching-journal-cal {
  --mjc-bg: #fff0f3;
  --mjc-sheet: #ffffff;
  --mjc-ink: #333333;
  --mjc-muted: #999999;
  --mjc-seal: #faa2ae;
  --mjc-border: rgba(250, 162, 174, 0.28);
  --mjc-shadow: 0 2px 8px rgba(250, 162, 174, 0.12);
}

:global(.dark) .matching-journal-cal {
  --mjc-bg: #2a1f22;
  --mjc-sheet: #2c2c2e;
  --mjc-ink: rgba(255, 255, 255, 0.96);
  --mjc-muted: #c7c7cc;
  --mjc-border: rgba(250, 162, 174, 0.22);
  --mjc-shadow: 0 2px 8px rgba(0, 0, 0, 0.35);
}

.matching-journal-cal__books {
  -ms-overflow-style: none;
  scrollbar-width: none;
}
.matching-journal-cal__books::-webkit-scrollbar {
  display: none;
  width: 0;
  height: 0;
}

.matching-journal-cal__icon-btn {
  color: var(--mjc-muted);
  background: var(--mjc-sheet);
  border: 1px solid var(--mjc-border);
}
.matching-journal-cal__icon-btn:hover {
  color: var(--mjc-ink);
  border-color: rgba(250, 162, 174, 0.55);
}
.matching-journal-cal__icon-btn:active {
  opacity: 0.85;
}

@media (min-width: 768px) {
  .matching-journal-cal__toolbar .matching-journal-cal__icon-btn {
    background: var(--mjc-sheet);
  }
  .matching-journal-cal__tile {
    box-shadow: 0 3px 12px rgba(250, 162, 174, 0.14);
  }
  .matching-journal-cal__tile:hover {
    transform: translateY(-1px);
    border-color: rgba(250, 162, 174, 0.62);
  }
}

:global(.dark) .matching-journal-cal__panel {
  background: var(--mjc-sheet);
}

.matching-journal-cal__well {
  background: #f5f5f5;
  border: 1px dashed var(--mjc-border);
  color: var(--mjc-muted);
}
:global(.dark) .matching-journal-cal__well {
  background: #1c1c1e;
}

.matching-journal-cal__tile {
  background: var(--mjc-sheet);
  border: 1px solid var(--mjc-border);
  box-shadow: var(--mjc-shadow);
}
.matching-journal-cal__tile:hover {
  border-color: rgba(250, 162, 174, 0.5);
}
.matching-journal-cal__tile--active {
  border: 2px solid var(--mjc-seal);
  outline: 2px solid rgba(250, 162, 174, 0.45);
  outline-offset: 1px;
  z-index: 2;
}
.matching-journal-cal__tile--today {
  border: 2px solid var(--mjc-seal);
  box-shadow:
    0 0 0 2px rgba(250, 162, 174, 0.28),
    var(--mjc-shadow);
  z-index: 1;
  background: #fff5f7;
}
:global(.dark) .matching-journal-cal__tile--today {
  background: rgba(250, 162, 174, 0.12);
}

.matching-journal-cal__badge {
  background: var(--mjc-seal);
}

.matching-journal-cal__today-mark {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 1rem;
  height: 0.875rem;
  padding: 0 0.2rem;
  border-radius: 9999px;
  font-size: 0.5625rem;
  font-weight: 700;
  line-height: 1;
  letter-spacing: 0.04em;
  color: #fff;
  background: var(--mjc-seal);
}
.matching-journal-cal__today-mark--on-image {
  box-shadow:
    0 1px 2px rgba(0, 0, 0, 0.45),
    0 0 0 1px rgba(255, 255, 255, 0.35);
}
</style>
