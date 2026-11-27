<script setup lang="ts">
/**
 * 个人空间帖子卡：对齐 iOS CommunityPostCard
 * （白底表面、20 圆角、轻阴影；标题行标签；单图左图右文 / 多图九宫格）
 */
import type { Community } from '@/types/api'
import { ContentI18nPkType } from '@/api/content_i18n'
import { openCommunityDetailTab } from '@/composables/useLibraryDetailNavigation'
import { useContentI18nActions } from '@/composables/useContentTranslate'
import {
  normalizeRawImgPath,
  parseCommunityImgList,
  withOssImageProcess,
} from '@/utils/communityLiveMedia'
import { formatRich } from '@/utils/public'
import { BASE_IMG } from '@/utils/ipConfig'

const props = withDefaults(
  defineProps<{
    item: Community
    /** 空间内本人帖子可隐藏底栏头像 */
    hideUser?: boolean
  }>(),
  {
    hideUser: true,
  },
)

const { t } = useI18n()
const item = toRef(props, 'item')

const {
  translating,
  showTranslateBtn,
  showOriginalBtn,
  onTranslate,
  onShowOriginal,
} = useContentI18nActions({
  getItem: () => props.item,
  pkType: ContentI18nPkType.Community,
  getPkId: () => Number(props.item.community_id),
  fields: ['title', 'content'],
})

const plainContent = computed(() => {
  const raw = props.item.content
  if (!raw) return ''
  return formatRich(raw).text.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim()
})

const mediaList = computed(() => {
  const alt = props.item.title || t('common.brand')
  const fromContent = (props.item.content ? formatRich(props.item.content).image : []).map((img) => ({
    src: withOssImageProcess(normalizeRawImgPath(img), 'image/quality,q_100/resize,w_400,h_400'),
    full: normalizeRawImgPath(img),
    alt,
    videoSrc: undefined as string | undefined,
  }))
  const fromImgList = parseCommunityImgList(props.item.img_list).map((m) => ({
    src: withOssImageProcess(m.displayPath, 'image/quality,q_100/resize,w_400,h_400'),
    full: m.displayPath,
    alt,
    videoSrc: m.videoPath,
  }))
  return [...fromContent, ...fromImgList]
})

const previewLightboxList = computed(() =>
  mediaList.value.map((m) => ({
    src: m.full,
    videoSrc: m.videoSrc,
    alt: m.alt,
  })),
)

const previewThumbList = computed(() =>
  mediaList.value.map((m) => ({
    src: m.src,
    alt: m.alt,
    videoSrc: m.videoSrc,
  })),
)

const isScene = computed(() => !!props.item.sence_id)
const isSingleImage = computed(() => !isScene.value && mediaList.value.length === 1)
const isMultiImage = computed(() => !isScene.value && mediaList.value.length > 1)

const tags = computed(() => {
  const list: { label: string; active: boolean }[] = []
  // 文案对齐 iOS CommunityPostCard（顶置 / 优）
  if ((props.item.sort ?? 0) > 0) list.push({ label: '顶置', active: true })
  if ((props.item.boutique ?? 0) !== 0) list.push({ label: '优', active: false })
  if (props.item.type) list.push({ label: String(props.item.type), active: true })
  return list
})

const openDetail = () => {
  openCommunityDetailTab(props.item.community_id)
}
</script>

<template>
  <article
    class="space-post-card cursor-pointer overflow-hidden rounded-[20px] border border-black/[0.06] bg-white shadow-[0_2px_8px_rgba(0,0,0,0.06)] dark:border-white/10 dark:bg-[#2c2c2e] dark:shadow-[0_2px_8px_rgba(0,0,0,0.35)]"
    @click="openDetail"
  >
    <!-- 标题行 -->
    <div class="flex items-start gap-1.5 px-3 pt-3">
      <div class="min-w-0 flex-1">
        <div class="flex flex-wrap items-start gap-1">
          <span
            v-for="(tag, i) in tags"
            :key="`${tag.label}-${i}`"
            class="mt-0.5 inline-flex shrink-0 items-center rounded px-1.5 py-0.5 text-[11px] font-medium"
            :class="
              tag.active
                ? 'bg-[#faa2ae]/12 text-[#faa2ae]'
                : 'bg-black/[0.04] text-black/45 dark:bg-white/10 dark:text-white/60'
            "
          >
            {{ tag.label }}
          </span>
          <h3
            class="min-w-0 flex-1 text-[15px] font-semibold leading-snug text-black/80 line-clamp-2 dark:text-white/95"
          >
            {{ item.title || '未命名' }}
          </h3>
        </div>
      </div>
    </div>

    <!-- 场景贴：16:9 封面 -->
    <div v-if="isScene" class="mt-2 px-3">
      <img
        :src="mediaList[0]?.src || `${BASE_IMG}static/plan_cover/default.jpg`"
        :alt="item.title || ''"
        class="aspect-video w-full rounded-[10px] object-cover"
        loading="lazy"
      />
    </div>

    <!-- 单图：左图右文 -->
    <div v-else-if="isSingleImage" class="mt-2 flex items-start gap-2.5 px-3">
      <div
        class="relative w-[32%] max-w-[120px] min-w-[72px] shrink-0 overflow-hidden rounded-[10px] border border-black/[0.06] bg-black/[0.04] dark:border-white/10 dark:bg-white/5"
        @click.stop
      >
        <QhxPreviewImage
          :list="previewThumbList"
          :preview="previewLightboxList"
          class-name="block aspect-square w-full"
        />
      </div>
      <p
        v-if="plainContent"
        class="min-w-0 flex-1 text-[13px] leading-[1.55] text-black/60 line-clamp-6 dark:text-white/80"
      >
        {{ plainContent }}
      </p>
    </div>

    <!-- 多图 / 无图：正文 + 九宫格 -->
    <template v-else>
      <p
        v-if="plainContent"
        class="mt-2 px-3 text-[13px] leading-[1.55] text-black/60 line-clamp-3 dark:text-white/80"
      >
        {{ plainContent }}
      </p>
      <div
        v-if="isMultiImage"
        class="mt-2 grid grid-cols-3 gap-1.5 border-t border-black/[0.06] px-3 pt-2 dark:border-white/10"
        @click.stop
      >
        <QhxPreviewImage
          :list="previewThumbList.slice(0, 9)"
          :preview="previewLightboxList"
          class-name="aspect-square w-full overflow-hidden rounded-md object-cover"
        />
      </div>
    </template>

    <!-- 翻译 -->
    <div
      v-if="showTranslateBtn || showOriginalBtn"
      class="mt-1 flex justify-end gap-3 px-3"
      @click.stop
    >
      <button
        v-if="showTranslateBtn"
        type="button"
        class="text-xs text-[#faa2ae] hover:underline disabled:opacity-60"
        :disabled="translating"
        @click="onTranslate($event)"
      >
        {{ translating ? t('contentI18n.translating') : t('contentI18n.translate') }}
      </button>
      <button
        v-if="showOriginalBtn"
        type="button"
        class="text-xs text-[#faa2ae] hover:underline disabled:opacity-60"
        :disabled="translating"
        @click="onShowOriginal($event)"
      >
        {{ translating ? t('contentI18n.translating') : t('contentI18n.original') }}
      </button>
    </div>

    <!-- 底栏 -->
    <div
      class="mt-2 flex items-center gap-2 border-t border-black/[0.06] bg-black/[0.02] px-3 py-2.5 dark:border-white/10 dark:bg-white/[0.04]"
    >
      <div
        v-if="!hideUser && item.user"
        class="flex min-w-0 flex-1 items-center gap-2"
        @click.stop
      >
        <UserFace :user="item.user" size="mini" />
        <span class="truncate text-[13px] text-black/45 dark:text-white/60">
          {{ item.user.user_name }}
        </span>
      </div>
      <div v-else class="flex-1" />
      <div class="flex shrink-0 items-center gap-3 text-[11px] text-black/45 dark:text-white/55">
        <span v-if="item.good_count != null" class="inline-flex items-center gap-0.5">
          <UIcon name="weui:like-filled" class="h-3.5 w-3.5" />
          {{ item.good_count }}
        </span>
        <span v-if="item.collect_count != null" class="inline-flex items-center gap-0.5">
          <UIcon name="i-heroicons-star-solid" class="h-3.5 w-3.5" />
          {{ item.collect_count }}
        </span>
      </div>
    </div>
  </article>
</template>
