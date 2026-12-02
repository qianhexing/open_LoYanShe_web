<template>
  <div class="container mx-auto min-h-screen" v-if="user">
    <div class="m-2 space-y-2 rounded-lg bg-white p-3 shadow-sm dark:bg-gray-800">
      <label class="flex cursor-pointer items-center gap-2 text-sm text-gray-700 dark:text-gray-200">
        <input
          v-model="hideChild"
          type="checkbox"
          class="h-4 w-4 accent-qhx-primary"
          @change="onFilterChange"
        >
        不显示子图鉴
      </label>
      <div class="text-xs text-gray-500 dark:text-gray-400">
        在这里可以看见你上传的图鉴,非常感谢你为Lo研社做出的贡献!让我们一起去创造一个属于我们的世界吧!
      </div>
      <div class="text-xs text-gray-500 dark:text-gray-400">
        你一共上传了
        <span class="font-medium text-qhx-primary">{{ total }}</span>
        个图鉴(不显示子图鉴时不会计算子图鉴)
      </div>
      <div v-if="canAddLibrary" class="flex">
        <button
          type="button"
          class="inline-flex items-center justify-center gap-1 rounded-full bg-qhx-primary px-4 py-1.5 text-xs font-medium text-white hover:bg-qhx-primaryHover"
          @click="jumpToAddLibrary"
        >
          <UIcon name="i-heroicons-plus" class="h-4 w-4" />
          补充图鉴
        </button>
      </div>
    </div>

    <div v-if="chartOption" class="m-2 rounded-lg bg-white p-2 shadow-sm dark:bg-gray-800">
      <ClientOnly>
        <WardrobeStatsEchart :option="chartOption" height="300px" />
      </ClientOnly>
    </div>

    <QhxWaterList
      ref="waterList"
      :fetch-data="fetchMyLibraryList"
      :columns="3"
      :itemKey="0"
      :columns_768="1"
      :enableWaterfall="true"
      :enableLoadMore="true"
    >
      <template #default="{ item, debouncedApplyLayout }">
        <div class="custom-item m-2" :key="item.library_id">
          <div class="p-2 polaroid-card">
            <div class="mb-2 flex items-center justify-between">
              <span class="text-xs text-gray-500">审核状态:</span>
              <span
                class="rounded px-2 py-0.5 text-xs font-medium"
                :class="examinStateClass(item.examin)"
              >
                {{ formateExaminState(item.examin) }}
              </span>
            </div>
            <div
              v-if="item.examin_reason && (item.examin === 2 || item.examin === 3)"
              class="mb-2 text-xs text-red-500"
            >
              {{ item.examin_reason }}
            </div>
            <LibraryItem :size="'mini-list'" :item="item" @image-load="debouncedApplyLayout" />
          </div>
        </div>
      </template>
    </QhxWaterList>
  </div>
  <div v-else class="flex h-screen items-center justify-center">
    请先登录
  </div>
</template>

<script setup lang="ts">
import { computed, defineAsyncComponent, ref, watch } from 'vue'
import type { EChartsOption } from 'echarts'
import { getLibraryList, getUserLibraryStatistics } from '@/api/library'
import { openLibraryWebPath } from '@/composables/useLibraryDetailNavigation'
import type QhxWaterList from '@/components/Qhx/WaterList.vue'

const WardrobeStatsEchart = defineAsyncComponent(
  () => import('@/components/Wardrobe/WardrobeStatsEchart.vue')
)

const userStore = storeToRefs(useUserStore())
const { user } = userStore

const waterList = ref<InstanceType<typeof QhxWaterList> | null>(null)
const total = ref(0)
/** 与 uniapp 一致:默认勾选「不显示子图鉴」 */
const hideChild = ref(true)
const chartOption = ref<EChartsOption | null>(null)

/** 与 uniapp 一致:access_level > 0 才能补充图鉴 */
const canAddLibrary = computed(() => (user.value?.access_level ?? 0) > 0)

const fetchMyLibraryList = async (page: number, pageSize: number) => {
  if (!user.value?.user_id) {
    return { rows: [], count: 0 }
  }
  const response = await getLibraryList({
    page,
    pageSize,
    filter_list: [
      { field: 'user_id', op: 'and', value: user.value.user_id as number },
      ...(hideChild.value ? [{ field: 'parent_id', op: 'and', value: 0 }] : [])
    ],
    examin: [0, 1, 2, 3],
    sort: 4
  })
  total.value = response.count
  return { rows: response.rows, count: response.count }
}

const onFilterChange = () => {
  waterList.value?.refresh()
}

const jumpToAddLibrary = () => {
  openLibraryWebPath('/addLibrary')
}

const loadStatistics = async () => {
  try {
    const data = await getUserLibraryStatistics()
    const list = data?.count_library_insert ?? []
    chartOption.value = {
      title: { text: '7日图鉴上传统计', left: 'center', textStyle: { fontSize: 12 } },
      grid: { left: 36, right: 16, top: 40, bottom: 28 },
      xAxis: {
        type: 'category',
        data: list.map((i) => i.create_time.substring(5)),
        axisLabel: { fontSize: 10 }
      },
      yAxis: { type: 'value', minInterval: 1 },
      series: [
        {
          type: 'bar',
          barWidth: 30,
          data: list.map((i) => i.total),
          itemStyle: { color: '#ffaa7f', borderRadius: [10, 10, 0, 0] },
          label: { show: true, position: 'inside', formatter: '{c}', color: '#000' }
        }
      ]
    }
  } catch (error) {
    if (import.meta.client) {
      console.error('获取图鉴上传统计失败:', error)
    }
  }
}

watch(
  () => user.value?.user_id,
  (id) => {
    if (id) loadStatistics()
  },
  { immediate: true }
)

// 审核 0 通过 1待审核 2拒绝 3永久拒绝
const formateExaminState = (state: number | undefined) => {
  switch (state) {
    case 0:
      return '通过'
    case 1:
      return '待审核'
    case 2:
      return '拒绝'
    case 3:
      return '永久拒绝'
    default:
      return '未知'
  }
}

const examinStateClass = (state: number | undefined) => {
  switch (state) {
    case 0:
      return 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400'
    case 1:
      return 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400'
    case 2:
    case 3:
      return 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400'
    default:
      return 'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300'
  }
}
</script>

<style scoped>
.polaroid-card {
  @apply bg-white dark:bg-gray-800 rounded-lg shadow-sm;
}
</style>
