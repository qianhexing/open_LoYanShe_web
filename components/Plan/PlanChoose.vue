<!-- 选择本人定尾计划（投稿用，单选） -->
<template>
  <QhxModal
    v-model="show"
    :trigger-position="clickPosition"
    :bottom-inset="tabBarInsetPx"
    @close="handleClose"
    @after-leave="onModalAfterLeave"
  >
    <div
      class="w-[95vw] max-w-md max-h-[90vh] bg-white dark:bg-gray-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col backdrop-blur-xl border border-gray-200/50 dark:border-gray-700/50"
      :style="modalPanelStyle"
    >
      <div class="flex items-center justify-between px-4 py-3 md:px-5 md:py-4 border-b border-gray-200 dark:border-gray-700 flex-shrink-0">
        <div>
          <h3 class="text-base md:text-lg font-semibold text-gray-900 dark:text-gray-100">选择定尾计划</h3>
          <p class="mt-0.5 text-xs text-gray-500 dark:text-gray-400">投稿到当前图鉴/店铺</p>
        </div>
        <button
          type="button"
          class="w-9 h-9 flex items-center justify-center rounded-full hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors group"
          aria-label="关闭"
          @click="closeModel"
        >
          <UIcon name="i-heroicons-x-mark" class="w-5 h-5 text-gray-500 dark:text-gray-400 group-hover:text-gray-700 dark:group-hover:text-gray-200 transition-colors" />
        </button>
      </div>

      <div class="flex-shrink-0 px-4 pt-3 pb-2">
        <div class="flex items-center justify-between gap-2">
          <div
            class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium transition-colors"
            :class="selected
              ? 'bg-qhx-primary/10 text-qhx-primary'
              : 'bg-gray-100 dark:bg-gray-700/50 text-gray-400 dark:text-gray-500'"
          >
            <UIcon name="material-symbols:check-circle-rounded" class="text-sm" />
            {{ selected ? '已选 1' : '未选择' }}
          </div>
          <button
            type="button"
            class="inline-flex items-center justify-center gap-1.5 px-4 py-1.5 text-sm font-medium rounded-full bg-qhx-primary text-qhx-inverted hover:bg-qhx-primaryHover shadow-sm transition-colors disabled:opacity-50"
            :disabled="!selected"
            @click="confirmChoose"
          >
            确认选择
          </button>
        </div>
      </div>

      <div class="flex-1 overflow-y-auto px-4 pb-4 scrollbar-thin scrollbar-thumb-gray-300 dark:scrollbar-thumb-gray-600 scrollbar-track-transparent">
        <div v-if="listData.length" class="space-y-2">
          <button
            v-for="item in listData"
            :key="item.list_id"
            type="button"
            class="w-full flex items-center gap-3 rounded-xl border p-2.5 text-left transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-qhx-primary"
            :class="selected?.list_id === item.list_id
              ? 'border-qhx-primary ring-2 ring-qhx-primary/40 bg-qhx-primary/5'
              : 'border-gray-200 dark:border-gray-700 hover:border-qhx-primary/50'"
            @click="togglePlan(item)"
          >
            <div class="w-14 h-14 flex-shrink-0 rounded-lg overflow-hidden bg-gray-100 dark:bg-gray-900/40">
              <img
                :src="coverSrc(item)"
                :alt="item.plan_name || '定尾计划'"
                class="w-full h-full object-cover"
                loading="lazy"
              />
            </div>
            <div class="min-w-0 flex-1">
              <div class="text-sm font-medium text-gray-900 dark:text-gray-100 truncate">
                {{ item.plan_name || '未命名计划' }}
              </div>
              <div class="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
                需 {{ item.need_money ?? 0 }}
                <span v-if="item.end_time"> · {{ formatEnd(item.end_time) }}</span>
              </div>
            </div>
            <div
              v-if="selected?.list_id === item.list_id"
              class="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full bg-qhx-primary text-qhx-inverted"
            >
              <UIcon name="i-heroicons-check-20-solid" class="h-4 w-4" />
            </div>
          </button>
        </div>

        <div v-else-if="!loading" class="text-center py-14">
          <div class="flex flex-col items-center gap-3">
            <div class="flex h-16 w-16 items-center justify-center rounded-full bg-gray-100 dark:bg-gray-700/50">
              <UIcon name="i-heroicons-calendar-days" class="text-3xl text-gray-300 dark:text-gray-500" />
            </div>
            <p class="text-gray-400 dark:text-gray-500 text-sm">暂无定尾计划</p>
          </div>
        </div>

        <div class="py-3">
          <QhxLoading :loading="loading" :page="page" :total="total" :page-size="pageSize" @load-more="loadMore" />
        </div>
      </div>
    </div>
  </QhxModal>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { getPlanList } from '@/api/plan'
import type { PlanList } from '~/types/api'
import { useUserStore } from '@/stores/user'
import { useConfigStore } from '@/stores/config'
import { BASE_IMG } from '@/utils/ipConfig'
import { firstPlanCoverPath, PLAN_COVER_DEFAULT } from '@/utils/planCover'
import dayjs from 'dayjs'

const emit = defineEmits<{
  choose: [list: PlanList[]]
}>()

const userStore = useUserStore()
const configStore = useConfigStore()
const tabBarInsetPx = computed(() => {
  const n = Number(configStore.tabBarHeight || 0)
  return Number.isFinite(n) && n > 0 ? n : 0
})
const modalPanelStyle = computed(() =>
  tabBarInsetPx.value > 0
    ? { maxHeight: `calc(90dvh - ${tabBarInsetPx.value}px)` }
    : undefined,
)

const show = ref(false)
const page = ref(1)
const pageSize = ref(12)
const loading = ref(false)
const total = ref(0)
const listData = ref<PlanList[]>([])
const selected = ref<PlanList | null>(null)
const toast = useToast()
const clickPosition = ref({ x: 0, y: 0 })

const user_id = computed(() => userStore.user?.user_id || 0)

function coverSrc(item: PlanList) {
  const path = firstPlanCoverPath(item.plan_cover) || PLAN_COVER_DEFAULT
  return `${BASE_IMG}${path}?x-oss-process=image/quality,q_80/resize,w_200,h_200`
}

function formatEnd(time: string | Date) {
  const d = dayjs(time)
  return d.isValid() ? d.format('YY-MM-DD') : ''
}

let initAfterLeaveTimer: ReturnType<typeof setTimeout> | null = null

const closeModel = () => {
  show.value = false
  if (initAfterLeaveTimer) clearTimeout(initAfterLeaveTimer)
  initAfterLeaveTimer = setTimeout(() => {
    initAfterLeaveTimer = null
    if (!show.value) init()
  }, 280)
}

const onModalAfterLeave = () => {
  if (initAfterLeaveTimer) {
    clearTimeout(initAfterLeaveTimer)
    initAfterLeaveTimer = null
  }
  if (!show.value) init()
}

const handleClose = () => {
  closeModel()
}

const showModel = (event?: MouseEvent) => {
  if (event) {
    clickPosition.value = { x: event.clientX, y: event.clientY }
  } else {
    clickPosition.value = {
      x: window.innerWidth / 2,
      y: window.innerHeight / 2
    }
  }
  show.value = true
  if (user_id.value) {
    page.value = 1
    void fetchList(true)
  }
}

const loadMore = async () => {
  if (loading.value) return
  if (page.value < Math.ceil(total.value / pageSize.value)) {
    page.value += 1
    try {
      await fetchList(false)
    } catch {
      page.value -= 1
    }
  }
}

function togglePlan(item: PlanList) {
  if (selected.value?.list_id === item.list_id) {
    selected.value = null
    return
  }
  selected.value = item
}

function confirmChoose() {
  if (!selected.value) {
    toast.add({
      title: '请选择定尾计划',
      icon: 'i-heroicons-exclamation-circle',
      color: 'red'
    })
    return
  }
  emit('choose', [selected.value])
  closeModel()
}

function init() {
  selected.value = null
  page.value = 1
}

const fetchList = async (reset: boolean) => {
  if (loading.value) return
  loading.value = true
  try {
    const res = await getPlanList({
      page: page.value,
      pageSize: pageSize.value
    })
    const rows = res.rows ?? []
    total.value = res.count ?? 0
    if (reset || page.value === 1) listData.value = rows
    else listData.value.push(...rows)
  } finally {
    loading.value = false
  }
}

defineExpose({
  showModel
})
</script>
