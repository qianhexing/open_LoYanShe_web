<script setup lang="ts">
import type { Library, LibrarySimilarItem } from '@/types/api'
import { openLibraryDetailTab } from '@/composables/useLibraryDetailNavigation'
import { BASE_IMG } from '@/utils/ipConfig'
import { formatSimilarityScore } from '@/utils/aiChatFormat'

const props = defineProps<{
  items: Library[]
  keywords: string[]
  /** 识图 / 相似推荐模式：展示 similarity_score 徽章 */
  showSimilarityScore?: boolean
}>()

function similarityScore(item: Library): number | null {
  const score = (item as LibrarySimilarItem).similarity_score
  if (score == null || Number.isNaN(Number(score))) return null
  return Number(score)
}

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

function highlightText(raw: string): string {
  if (!raw) return ''
  let html = escapeHtml(raw)
  for (const kw of props.keywords) {
    if (!kw.trim()) continue
    const re = new RegExp(escapeRegExp(kw), 'gi')
    html = html.replace(re, (match) => `<mark class="search-highlight">${match}</mark>`)
  }
  return html
}

function coverUrl(item: Library): string {
  const path = item.cover || item.square_cover
  return `${BASE_IMG}${path}?x-oss-process=image/quality,q_80/resize,w_480`
}

function openDetail(id: number) {
  openLibraryDetailTab(id)
}
</script>

<template>
  <div v-if="items.length" class="xhs-waterfall">
    <article
      v-for="item in items"
      :key="item.library_id"
      class="xhs-card group"
      @click="openDetail(item.library_id)"
    >
      <div class="relative overflow-hidden bg-gray-100 dark:bg-gray-800">
        <img
          :src="coverUrl(item)"
          :alt="item.name"
          class="block w-full object-cover transition duration-300 group-active:scale-[1.02]"
          loading="lazy"
        />
        <span
          v-if="showSimilarityScore && similarityScore(item) != null"
          class="absolute left-1.5 top-1.5 rounded bg-black/55 px-1.5 py-0.5 text-[10px] font-semibold text-white backdrop-blur-sm"
        >
          相似 {{ formatSimilarityScore(similarityScore(item)!) }}
        </span>
        <span
          v-if="item.library_price"
          class="absolute bottom-1.5 left-1.5 rounded bg-black/45 px-1.5 py-0.5 text-[10px] font-medium text-white"
        >
          ¥{{ item.library_price }}
        </span>
      </div>

      <div class="px-2 pb-2.5 pt-2">
        <h3
          class="line-clamp-2 text-[13px] font-medium leading-snug text-gray-900 dark:text-gray-100"
          v-html="highlightText(item.name || '')"
        />

        <div class="mt-2 flex items-center gap-1.5">
          <img
            v-if="item.shop?.shop_logo"
            :src="`${BASE_IMG}${item.shop.shop_logo}?x-oss-process=image/quality,q_80/resize,w_48,h_48`"
            :alt="item.shop.shop_name"
            class="h-5 w-5 shrink-0 rounded-full object-cover"
            loading="lazy"
          />
          <span
            v-else
            class="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-qhx-primary/15 text-[10px] font-semibold text-qhx-primary"
          >
            {{ (item.shop?.shop_name || item.library_type || '图').slice(0, 1) }}
          </span>
          <span class="min-w-0 flex-1 truncate text-[11px] text-gray-500 dark:text-gray-400">
            {{ item.shop?.shop_name || item.library_type || '图鉴' }}
          </span>
          <span
            v-if="item.good_count != null"
            class="inline-flex shrink-0 items-center gap-0.5 text-[11px] text-gray-400"
          >
            <UIcon name="i-heroicons-heart" class="h-3.5 w-3.5" />
            {{ item.good_count }}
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
