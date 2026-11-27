<script setup lang="ts">
import {
  getAlbumDiscover,
  subscribeAlbum,
  unsubscribeAlbum,
} from '@/api/album'
import {
  getAlbumItemProgress,
  isAlbumItemCompleted,
} from '@/composables/useAlbumIndexPage'
import { openAlbumDetail } from '@/composables/useLibraryDetailNavigation'
import { BASE_IMG } from '@/utils/ipConfig'
import type { Album } from '@/types/api'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    triggerPosition?: { x: number; y: number }
  }>(),
  {},
)

const emit = defineEmits<{
  (e: 'update:modelValue', v: boolean): void
  (e: 'subscribed'): void
  (e: 'unsubscribed'): void
}>()

const userStore = useUserStore()
const toast = useToast()

const PAGE_SIZE = 10
const list = ref<Album[]>([])
const total = ref(0)
const page = ref(1)
const loading = ref(false)
const loadingMore = ref(false)
const subscribingId = ref<number | null>(null)
const unsubscribingId = ref<number | null>(null)
const showSubscribeConfirm = ref(false)
const pendingSubscribeItem = ref<Album | null>(null)
const subscribeConfirmPosition = ref({ x: 0, y: 0 })
const showUnsubscribeConfirm = ref(false)
const pendingUnsubscribeItem = ref<Album | null>(null)
const unsubscribeConfirmPosition = ref({ x: 0, y: 0 })

const hasMore = computed(() => list.value.length < total.value)

const canSubscribe = (item: Album) => {
  if (item.is_subscribed) return false
  if (item.source_type === 'subscribed') return false
  if (item.source_type === 'owned') return false
  if (item.source_type === 'system') return false
  return true
}

const isSubscribed = (item: Album) =>
  item.is_subscribed === true || item.source_type === 'subscribed'

const fetchList = async (isLoadMore = false) => {
  if (isLoadMore) {
    if (loadingMore.value || !hasMore.value) return
    loadingMore.value = true
  } else {
    loading.value = true
    page.value = 1
    list.value = []
  }

  try {
    const res = await getAlbumDiscover({
      page: page.value,
      pageSize: PAGE_SIZE,
    })
    total.value = res.count ?? 0
    const rows = res.rows ?? []
    if (isLoadMore) {
      list.value.push(...rows)
    } else {
      list.value = rows
    }
  } catch (error) {
    console.error('获取成就市场失败:', error)
    if (!isLoadMore) {
      list.value = []
      total.value = 0
    }
  } finally {
    loading.value = false
    loadingMore.value = false
  }
}

const loadMore = async () => {
  if (!hasMore.value || loading.value || loadingMore.value) return
  page.value += 1
  await fetchList(true)
}

const close = () => {
  cancelSubscribeConfirm()
  cancelUnsubscribeConfirm()
  emit('update:modelValue', false)
}

const previewAlbum = (item: Album) => {
  openAlbumDetail({
    albumId: item.album_id,
    userId: item.user_id,
  })
}

const handleSubscribe = (item: Album, event: MouseEvent) => {
  event.stopPropagation()
  if (!userStore.token) {
    toast.add({
      title: '请先登录',
      icon: 'i-heroicons-exclamation-circle',
      color: 'orange',
    })
    return
  }
  if (!canSubscribe(item)) return

  pendingSubscribeItem.value = item
  subscribeConfirmPosition.value = { x: event.clientX, y: event.clientY }
  showSubscribeConfirm.value = true
}

const cancelSubscribeConfirm = () => {
  showSubscribeConfirm.value = false
  pendingSubscribeItem.value = null
}

const confirmSubscribe = async () => {
  const item = pendingSubscribeItem.value
  if (!item || !canSubscribe(item)) {
    cancelSubscribeConfirm()
    return
  }

  subscribingId.value = item.album_id
  try {
    await subscribeAlbum({ album_id: item.album_id, sort: 0 })
    item.is_subscribed = true
    item.source_type = 'subscribed'
    toast.add({
      title: '已添加到我的目标',
      icon: 'i-heroicons-check-circle',
      color: 'green',
    })
    emit('subscribed')
    cancelSubscribeConfirm()
  } catch {
    // 错误提示由 http 拦截器统一处理
  } finally {
    subscribingId.value = null
  }
}

const handleUnsubscribe = (item: Album, event: MouseEvent) => {
  event.stopPropagation()
  if (!userStore.token) {
    toast.add({
      title: '请先登录',
      icon: 'i-heroicons-exclamation-circle',
      color: 'orange',
    })
    return
  }
  if (!isSubscribed(item)) return

  pendingUnsubscribeItem.value = item
  unsubscribeConfirmPosition.value = { x: event.clientX, y: event.clientY }
  showUnsubscribeConfirm.value = true
}

const cancelUnsubscribeConfirm = () => {
  showUnsubscribeConfirm.value = false
  pendingUnsubscribeItem.value = null
}

const confirmUnsubscribe = async () => {
  const item = pendingUnsubscribeItem.value
  if (!item || !isSubscribed(item)) {
    cancelUnsubscribeConfirm()
    return
  }

  unsubscribingId.value = item.album_id
  try {
    await unsubscribeAlbum({ album_id: item.album_id })
    item.is_subscribed = false
    item.source_type = 'public'
    toast.add({
      title: '已取消订阅',
      icon: 'i-heroicons-check-circle',
      color: 'green',
    })
    emit('unsubscribed')
    cancelUnsubscribeConfirm()
  } catch {
    // 错误提示由 http 拦截器统一处理
  } finally {
    unsubscribingId.value = null
  }
}

watch(
  () => props.modelValue,
  (open) => {
    if (open) fetchList(false)
  },
)
</script>

<template>
  <QhxModal
    :model-value="modelValue"
    :trigger-position="triggerPosition"
    @update:model-value="emit('update:modelValue', $event)"
    @close="close"
  >
    <div
      class="market-modal flex max-h-[85vh] w-[95vw] max-w-3xl flex-col overflow-hidden rounded-2xl border border-gray-200/60 bg-white shadow-2xl backdrop-blur-xl dark:border-gray-600/60 dark:bg-gray-800"
    >
      <div
        class="flex shrink-0 items-center justify-between border-b border-gray-200/60 px-5 py-4 dark:border-gray-600/60"
      >
        <h2 class="flex items-center gap-2 text-lg font-bold text-gray-800 dark:text-gray-100">
          <UIcon name="i-heroicons-building-storefront" class="h-5 w-5 text-qhx-primary" />
          成就市场
        </h2>
        <button
          type="button"
          class="flex h-9 w-9 items-center justify-center rounded-full text-gray-500 transition-colors hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-gray-700"
          aria-label="关闭"
          @click="close"
        >
          <UIcon name="i-heroicons-x-mark" class="h-5 w-5" />
        </button>
      </div>

      <div class="min-h-0 flex-1 overflow-y-auto p-4">
        <p class="mb-4 text-sm text-gray-500 dark:text-gray-400">
          浏览其他用户公开的成就簿，添加后可加入你的打卡目标
        </p>

        <div v-if="loading" class="flex justify-center py-16">
          <UIcon name="i-heroicons-arrow-path" class="h-8 w-8 animate-spin text-qhx-primary" />
        </div>

        <div
          v-else-if="list.length > 0"
          class="grid grid-cols-2 gap-2"
        >
          <article
            v-for="item in list"
            :key="item.album_id"
            class="relative w-full cursor-pointer overflow-hidden rounded-xl border border-gray-200/90 bg-white shadow-sm transition-all duration-200 hover:border-pink-300/80 hover:shadow-md active:scale-[0.98] dark:border-gray-700 dark:bg-gray-800"
            @click="previewAlbum(item)"
          >
            <div class="relative aspect-[4/3] w-full overflow-hidden bg-gray-100 dark:bg-gray-700">
              <img
                :src="`${BASE_IMG}${item.album_cover || 'static/plan_cover/default.jpg'}`"
                :alt="item.album_title"
                class="h-full w-full object-cover"
                loading="lazy"
              />

              <div class="absolute inset-x-0 top-0 z-[1] flex items-start justify-between gap-1 p-1.5">
                <div class="flex min-w-0 flex-wrap items-center gap-1">
                  <span
                    v-if="isSubscribed(item)"
                    class="inline-flex items-center gap-0.5 rounded-full bg-black/45 px-1.5 py-0.5 text-[9px] font-medium text-white"
                  >
                    <UIcon name="i-heroicons-bookmark" class="h-2.5 w-2.5" />
                    已订阅
                  </span>
                  <span
                    v-if="isAlbumItemCompleted(item)"
                    class="inline-flex items-center gap-0.5 rounded-full bg-black/45 px-1.5 py-0.5 text-[9px] font-medium text-white"
                  >
                    <UIcon name="i-heroicons-check-circle" class="h-2.5 w-2.5" />
                    已完成
                  </span>
                </div>
                <button
                  v-if="isSubscribed(item)"
                  type="button"
                  class="relative z-[2] flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-black/50 text-white transition hover:bg-amber-500"
                  title="取消订阅"
                  aria-label="取消订阅"
                  :disabled="unsubscribingId === item.album_id"
                  @click="handleUnsubscribe(item, $event)"
                >
                  <UIcon
                    :name="unsubscribingId === item.album_id ? 'i-heroicons-arrow-path' : 'i-heroicons-bookmark-slash'"
                    class="h-3.5 w-3.5"
                    :class="{ 'animate-spin': unsubscribingId === item.album_id }"
                  />
                </button>
              </div>

              <div
                v-if="item.count"
                class="absolute inset-x-0 bottom-0 z-[1] flex items-end justify-between gap-1 p-1.5"
              >
                <span class="rounded-full bg-black/45 px-1.5 py-0.5 text-[9px] font-medium tabular-nums text-white">
                  {{ item.count_achieve ?? 0 }}/{{ item.count }}
                </span>
                <span class="rounded-full bg-black/45 px-1.5 py-0.5 text-[9px] font-medium tabular-nums text-white">
                  {{ getAlbumItemProgress(item) }}%
                </span>
              </div>
            </div>

            <div class="px-2 py-1.5" @click.stop>
              <h3 class="truncate text-center text-[11px] font-medium text-gray-800 dark:text-gray-100">
                {{ item.album_title }}
              </h3>
              <div class="mt-1.5">
                <button
                  v-if="isSubscribed(item)"
                  type="button"
                  disabled
                  class="inline-flex w-full items-center justify-center rounded-full border border-gray-200 bg-gray-50 px-2 py-1 text-[10px] font-medium text-gray-400 dark:border-gray-600 dark:bg-gray-700/40 dark:text-gray-500"
                >
                  已添加
                </button>
                <button
                  v-else-if="canSubscribe(item)"
                  type="button"
                  class="inline-flex w-full items-center justify-center gap-0.5 rounded-full bg-qhx-primary px-2 py-1 text-[10px] font-medium text-white hover:bg-qhx-primaryHover disabled:opacity-50"
                  :disabled="subscribingId === item.album_id"
                  @click="handleSubscribe(item, $event)"
                >
                  <UIcon
                    :name="subscribingId === item.album_id ? 'i-heroicons-arrow-path' : 'i-heroicons-plus'"
                    class="h-3 w-3"
                    :class="{ 'animate-spin': subscribingId === item.album_id }"
                  />
                  添加
                </button>
                <button
                  v-else
                  type="button"
                  class="inline-flex w-full items-center justify-center rounded-full border border-gray-200 bg-white px-2 py-1 text-[10px] font-medium text-gray-600 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-200"
                  @click="previewAlbum(item)"
                >
                  查看
                </button>
              </div>
            </div>
          </article>
        </div>

        <div
          v-else
          class="flex flex-col items-center justify-center py-16 text-center text-gray-500 dark:text-gray-400"
        >
          <UIcon name="i-heroicons-building-storefront" class="mb-4 h-16 w-16 opacity-40" />
          <p>暂无公开成就簿</p>
          <p class="mt-1 text-sm opacity-80">创建成就簿并设为公开后即可出现在市场</p>
        </div>

        <QhxLoading
          v-if="!loading"
          :loading="loadingMore"
          :page="page"
          :total="total"
          :page-size="PAGE_SIZE"
          @load-more="loadMore"
        />
      </div>
    </div>
  </QhxModal>

  <QhxModal
    v-model="showSubscribeConfirm"
    :trigger-position="subscribeConfirmPosition"
    :close-on-backdrop="false"
    @close="cancelSubscribeConfirm"
  >
    <div class="w-[90vw] max-w-md overflow-hidden rounded-2xl border border-gray-200/50 bg-white shadow-2xl dark:border-gray-700/50 dark:bg-gray-800">
      <div class="border-b border-gray-200 px-6 py-4 dark:border-gray-700">
        <h3 class="text-lg font-semibold text-gray-900 dark:text-gray-100">确认添加</h3>
      </div>
      <div class="px-6 py-4">
        <p class="text-sm leading-relaxed text-gray-600 dark:text-gray-400">
          确定将
          <span class="font-medium text-gray-900 dark:text-gray-100">
            「{{ pendingSubscribeItem?.album_title }}」
          </span>
          添加进我的打卡目标吗？
        </p>
        <p class="mt-2 text-xs text-gray-500 dark:text-gray-400">
          添加后可在「成就相册」中查看并打卡，原作者删除或设为私有后将无法继续访问。
        </p>
      </div>
      <div class="flex justify-end gap-2 border-t border-gray-200 px-6 py-4 dark:border-gray-700">
        <button
          type="button"
          class="inline-flex items-center justify-center rounded-full border border-gray-200 bg-white px-4 py-1.5 text-xs font-medium text-gray-600 disabled:opacity-50 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-200"
          @click="cancelSubscribeConfirm"
        >
          取消
        </button>
        <button
          type="button"
          class="inline-flex items-center justify-center rounded-full bg-qhx-primary px-4 py-1.5 text-xs font-medium text-white hover:bg-qhx-primaryHover disabled:opacity-50"
          :disabled="subscribingId === pendingSubscribeItem?.album_id"
          @click="confirmSubscribe"
        >
          {{ subscribingId === pendingSubscribeItem?.album_id ? '添加中…' : '确认添加' }}
        </button>
      </div>
    </div>
  </QhxModal>

  <QhxModal
    v-model="showUnsubscribeConfirm"
    :trigger-position="unsubscribeConfirmPosition"
    :close-on-backdrop="false"
    @close="cancelUnsubscribeConfirm"
  >
    <div class="w-[90vw] max-w-md overflow-hidden rounded-2xl border border-gray-200/50 bg-white shadow-2xl dark:border-gray-700/50 dark:bg-gray-800">
      <div class="border-b border-gray-200 px-6 py-4 dark:border-gray-700">
        <h3 class="flex items-center gap-2 text-lg font-semibold text-gray-900 dark:text-gray-100">
          <UIcon name="i-heroicons-bookmark-slash" class="h-5 w-5 text-amber-500" />
          取消订阅
        </h3>
      </div>
      <div class="space-y-4 px-6 py-4">
        <div class="rounded-xl border border-amber-200/80 bg-amber-50 px-4 py-3 dark:border-amber-500/30 dark:bg-amber-950/30">
          <p class="text-sm font-medium text-amber-800 dark:text-amber-200">
            此操作不是删除成就簿
          </p>
          <p class="mt-1 text-xs leading-relaxed text-amber-700 dark:text-amber-300/90">
            仅从「我的打卡目标」中移除订阅关系，原作者的成就簿仍会保留，之后可在成就市场重新添加。
          </p>
        </div>
        <p class="text-sm leading-relaxed text-gray-600 dark:text-gray-400">
          确定取消订阅
          <span class="font-medium text-gray-900 dark:text-gray-100">
            「{{ pendingUnsubscribeItem?.album_title }}」
          </span>
          吗？
        </p>
      </div>
      <div class="flex justify-end gap-2 border-t border-gray-200 px-6 py-4 dark:border-gray-700">
        <button
          type="button"
          class="inline-flex items-center justify-center rounded-full border border-gray-200 bg-white px-4 py-1.5 text-xs font-medium text-gray-600 disabled:opacity-50 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-200"
          @click="cancelUnsubscribeConfirm"
        >
          暂不取消
        </button>
        <button
          type="button"
          class="inline-flex items-center justify-center gap-1 rounded-full bg-amber-500 px-4 py-1.5 text-xs font-medium text-white hover:bg-amber-600 disabled:opacity-50"
          :disabled="unsubscribingId === pendingUnsubscribeItem?.album_id"
          @click="confirmUnsubscribe"
        >
          <UIcon name="i-heroicons-bookmark-slash" class="h-3.5 w-3.5" />
          {{ unsubscribingId === pendingUnsubscribeItem?.album_id ? '处理中…' : '确认取消订阅' }}
        </button>
      </div>
    </div>
  </QhxModal>
</template>

<style scoped>
.market-modal {
  -webkit-overflow-scrolling: touch;
}
</style>
