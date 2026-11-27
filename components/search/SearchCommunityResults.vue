<script setup lang="ts">
import type { Community } from '@/types/api'
import {
  openCommunityDetailTab,
  openUserSpaceTab,
} from '@/composables/useLibraryDetailNavigation'
import { BASE_IMG } from '@/utils/ipConfig'
import { formatRich } from '@/utils/public'
import {
  normalizeRawImgPath,
  parseCommunityImgList,
  withOssImageProcess,
} from '@/utils/communityLiveMedia'

const props = defineProps<{
  items: Community[]
  keywords: string[]
}>()

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

/** 先剥标签再转义，再插入 mark，避免标题/摘要里的 HTML 探针经 v-html 执行 */
function highlightText(raw: string): string {
  if (!raw) return ''
  let html = escapeHtml(raw.replace(/<[^>]*>/g, ''))
  for (const kw of props.keywords) {
    if (!kw.trim()) continue
    const re = new RegExp(escapeRegExp(kw), 'gi')
    html = html.replace(re, (match) => `<mark class="search-highlight">${match}</mark>`)
  }
  return html
}

function coverOf(item: Community): { src: string; isLive: boolean } | null {
  const fromImgList = parseCommunityImgList(item.img_list)
  if (fromImgList.length) {
    const first = fromImgList[0]
    return {
      src: withOssImageProcess(first.displayPath, 'image/quality,q_80/resize,w_480'),
      isLive: first.kind === 'live',
    }
  }
  if (item.content) {
    const images = formatRich(item.content).image
    if (images[0]) {
      return {
        src: withOssImageProcess(normalizeRawImgPath(images[0]), 'image/quality,q_80/resize,w_480'),
        isLive: false,
      }
    }
  }
  return null
}

function titleOf(item: Community): string {
  if (item.title?.trim()) return item.title.trim()
  if (!item.content) return '无标题笔记'
  return formatRich(item.content).text.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim() || '无标题笔记'
}

function openDetail(id: number) {
  openCommunityDetailTab(id)
}

function openUser(userId?: number) {
  openUserSpaceTab(userId)
}

const cards = computed(() =>
  props.items.map((item) => ({
    item,
    cover: coverOf(item),
    titleHtml: highlightText(titleOf(item)),
  })),
)
</script>

<template>
  <div v-if="cards.length" class="xhs-waterfall">
    <article
      v-for="card in cards"
      :key="card.item.community_id"
      class="xhs-card group"
      @click="openDetail(card.item.community_id)"
    >
      <div class="xhs-cover relative overflow-hidden bg-gray-100 dark:bg-gray-800">
        <template v-if="card.cover">
          <img
            :src="`${BASE_IMG}${card.cover.src}`"
            alt=""
            class="block w-full object-cover transition duration-300 group-active:scale-[1.02]"
            loading="lazy"
          />
          <span
            v-if="card.cover.isLive"
            class="pointer-events-none absolute left-1.5 top-1.5 rounded px-1 py-0.5 text-[9px] font-bold uppercase tracking-wide text-white"
            style="background: rgba(0, 0, 0, 0.55)"
          >
            LIVE
          </span>
        </template>
        <div
          v-else
          class="flex aspect-[3/4] w-full items-center justify-center px-3 text-center text-xs text-gray-400"
        >
          暂无封面
        </div>
        <span
          v-if="card.item.boutique && card.item.boutique !== 0"
          class="absolute right-1.5 top-1.5 rounded bg-rose-500/90 px-1.5 py-0.5 text-[10px] font-semibold text-white"
        >
          精选
        </span>
      </div>

      <div class="px-2 pb-2.5 pt-2">
        <h3
          class="line-clamp-2 text-[13px] font-medium leading-snug text-gray-900 dark:text-gray-100"
          v-html="card.titleHtml"
        />

        <div class="mt-2 flex items-center gap-1.5">
          <button
            type="button"
            class="flex min-w-0 flex-1 items-center gap-1.5"
            @click.stop="openUser(card.item.user?.user_id)"
          >
            <img
              v-if="card.item.user?.user_face"
              :src="`${BASE_IMG}${card.item.user.user_face}?x-oss-process=image/quality,q_80/resize,w_64,h_64`"
              :alt="card.item.user.user_name"
              class="h-5 w-5 shrink-0 rounded-full object-cover"
              loading="lazy"
            />
            <span
              v-else
              class="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-gray-200 text-[10px] text-gray-500 dark:bg-gray-700"
            >
              {{ (card.item.user?.user_name || '?').slice(0, 1) }}
            </span>
            <span class="truncate text-[11px] text-gray-500 dark:text-gray-400">
              {{ card.item.user?.user_name || '匿名用户' }}
            </span>
          </button>
          <span
            v-if="card.item.good_count != null || card.item.times_count != null"
            class="inline-flex shrink-0 items-center gap-0.5 text-[11px] text-gray-400"
          >
            <UIcon name="i-heroicons-heart" class="h-3.5 w-3.5" />
            {{ card.item.good_count ?? card.item.times_count ?? 0 }}
          </span>
        </div>
      </div>
    </article>
  </div>
</template>

<style scoped>
.xhs-waterfall {
  column-count: 2;
  column-gap: 0.625rem;
}

@media (min-width: 768px) {
  .xhs-waterfall {
    column-count: 3;
    column-gap: 0.75rem;
  }
}

.xhs-card {
  break-inside: avoid;
  margin-bottom: 0.625rem;
  overflow: hidden;
  border-radius: 0.5rem;
  background: #fff;
  cursor: pointer;
}

.dark .xhs-card {
  background: rgb(17 24 39 / 0.92);
}

:deep(.search-highlight) {
  background: color-mix(in srgb, var(--qhx-primary, #c76b98) 18%, transparent);
  color: var(--qhx-primary, #c76b98);
  border-radius: 0.2rem;
  padding: 0 0.15rem;
}
</style>
