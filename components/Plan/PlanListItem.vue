<template>
  <!-- compact：按月/按日列表紧凑项 -->
  <div
    v-if="variant === 'compact'"
    class="plan-item-card relative px-2 py-1.5 rounded-xl border border-qhx-primary/20 text-xs space-y-1"
    :class="{ 'opacity-80': item.is_complete === 1 }"
  >
    <img
      v-if="item.is_complete === 1"
      :src="`${BASE_IMG}/static/plan/complete.png`"
      :alt="$t('plan.list.completed_alt')"
      class="absolute right-[24px] top-[24px] w-10 h-10 z-10 opacity-90 pointer-events-none"
    />
    <div class="flex items-center gap-2">
      <div
        class="relative w-6 h-6 rounded overflow-hidden border border-gray-200 dark:border-gray-700 flex-shrink-0 cursor-pointer"
        @click="$emit('cover', getPlanCoverSrcList())"
      >
        <img :src="getPlanCoverSrc()" class="w-full h-full object-cover" loading="lazy" alt="" />
        <span
          v-if="planCoverCount > 1"
          class="absolute bottom-0 right-0 min-w-[12px] h-3 px-0.5 text-[8px] leading-3 text-white bg-black/55 text-center"
        >{{ planCoverCount }}</span>
      </div>
      <div class="flex-1 min-w-0">
        <div class="flex items-center justify-between gap-1">
          <span class="font-medium truncate">
            {{ item.plan_note || $t('plan.list.no_note') }}
            <span v-if="item.parent_plan?.plan_name" class="text-gray-400 font-normal"> · {{ item.parent_plan.plan_name }}</span>
          </span>
          <div class="flex items-center gap-1.5 flex-shrink-0">
            <span v-if="item.end_time && item.is_complete !== 1" class="text-orange-600 dark:text-orange-400 font-semibold">{{ $t('plan.list.balance_suffix') }}{{ formatEndTime(item.end_time) }}</span>
            <span class="text-gray-600 dark:text-gray-400">￥{{ formatMoney(item.have_money || 0) }}/{{ formatMoney(item.need_money || 0) }}</span>
          </div>
        </div>
        <div class="flex items-center gap-2 mt-0.5">
          <template v-if="!isChildPlan">
            <span class="text-gray-500">{{ Math.ceil(getProgress()) }}%</span>
            <div class="flex-1 bg-qhx-primary/15 rounded-full h-1 max-w-12">
              <div class="bg-qhx-primary h-1 rounded-full" :style="{ width: `${getProgress()}%` }"></div>
            </div>
          </template>
          <div class="flex gap-1 flex-shrink-0 items-center flex-1" :class="{ 'ml-auto': isChildPlan }">
            <div class="flex gap-1 flex-1">
              <button v-if="item.is_complete !== 1 && (isChildPlan || (item.have_money ?? 0) >= (item.need_money ?? 0))" class="px-1.5 py-0.5 text-[10px] bg-qhx-primary text-qhx-inverted rounded-full" @click.stop="$emit('complete', item.list_id)">{{ $t('plan.list.complete_btn') }}</button>
              <button v-if="item.is_complete !== 1 && !isChildPlan && (!item.plan_list || item.plan_list.length === 0)" class="flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] bg-qhx-primary text-qhx-inverted rounded-full" @click.stop="openAddModal($event)">
                <UIcon name="i-heroicons-plus" class="w-2.5 h-2.5" />{{ $t('common.add') }}
              </button>
              <button
                v-if="item.is_complete !== 1 && !isChildPlan"
                class="flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] border border-qhx-primary text-qhx-primary rounded-full hover:bg-qhx-primary/5"
                @click.stop="$emit('link-clothes')"
              >
                <UIcon name="i-heroicons-link" class="w-2.5 h-2.5" />{{ $t('plan.list.link_btn') }}
              </button>
            </div>
            <button v-if="!isChildPlan" class="p-0.5 text-red-500 ml-auto" :title="$t('common.delete')" @click.stop="$emit('delete', item.list_id)"><UIcon name="i-heroicons-trash" class="w-3 h-3" /></button>
          </div>
        </div>
      </div>
    </div>
    <!-- 母计划详情：进度条 + 总金额，删除按钮（删除母计划） -->
    <div v-if="item.parent_plan" class="pl-8 space-y-1">
      <div class="flex items-center gap-1.5">
        <span class="text-[10px] text-gray-400 flex-shrink-0">{{ Math.ceil(getParentProgress()) }}%</span>
        <div class="flex-1 bg-qhx-primary/15 rounded-full h-1 min-w-0">
          <div class="bg-qhx-primary h-1 rounded-full transition-all" :style="{ width: `${getParentProgress()}%` }"></div>
        </div>
      </div>
      <div class="flex items-center justify-between gap-1.5 text-[10px] text-gray-400">
        <span>
          <span v-if="item.parent_plan?.end_time" class="text-orange-600 dark:text-orange-400 font-semibold mr-1">{{ $t('plan.list.balance_suffix') }}{{ formatEndTime(item.parent_plan.end_time) }}</span>
          {{ $t('plan.list.parent_plan') }} ￥{{ formatMoney(item.parent_plan.have_money ?? 0) }}/￥{{ formatMoney(item.parent_plan.need_money ?? 0) }}
        </span>
        <button class="p-0.5 text-red-500 flex-shrink-0" :title="$t('plan.list.delete_parent_title')" @click.stop="$emit('delete', item.parent_plan?.list_id)"><UIcon name="i-heroicons-trash" class="w-3 h-3" /></button>
      </div>
    </div>
    <!-- 关联服饰（多件；仅右侧按钮进入） -->
    <div v-if="hasLinkedClothes" class="pl-8 space-y-0.5">
      <div
        v-for="clothes in linkedClothesList"
        :key="clothes.clothes_id"
        class="flex items-center gap-1.5 -mx-1 px-1 py-0.5 rounded"
      >
        <div class="w-4 h-4 rounded overflow-hidden flex-shrink-0 border border-gray-200 dark:border-gray-600">
          <img :src="getClothesImgSrc(clothes)" class="w-full h-full object-cover" loading="lazy" alt="" />
        </div>
        <span class="text-[10px] text-gray-500 truncate flex-1 min-w-0">{{ clothes.clothes_note || $t('plan.list.linked_clothes') }}</span>
        <button
          type="button"
          class="flex-shrink-0 px-1.5 py-0.5 text-[10px] border border-qhx-primary text-qhx-primary rounded-full hover:bg-qhx-primary/5"
          @click.stop="$emit('jump-clothes', clothes)"
        >
          {{ $t('plan.list.view_clothes') }}
        </button>
      </div>
    </div>
  </div>

  <!-- full：全部视图完整卡片 -->
  <div
    v-else
    class="plan-item-card rounded-2xl border border-qhx-primary/25 overflow-hidden transition-shadow relative shadow-[0_6px_16px_color-mix(in_srgb,var(--primary-color)_10%,transparent)] hover:shadow-[0_8px_20px_color-mix(in_srgb,var(--primary-color)_14%,transparent)]"
    :class="{ 'opacity-85': item.is_complete === 1 }"
  >
    <img
      v-if="item.is_complete === 1"
      :src="`${BASE_IMG}/static/plan/complete.png`"
      :alt="$t('plan.list.completed_alt')"
      class="absolute right-2 top-[30px] w-10 h-10 z-5 opacity-90"
    />
    <div class="px-3 py-2" :class="isMultiCover ? 'space-y-1.5' : 'flex gap-2'">
      <!-- 多封面：单独一行列出全部缩略图 -->
      <div
        v-if="isMultiCover"
        class="flex flex-wrap gap-1 cursor-pointer"
        @click="$emit('cover', getPlanCoverSrcList())"
      >
        <div
          v-for="(src, i) in planCoverThumbSrcs"
          :key="`${src}-${i}`"
          class="w-9 h-9 rounded-md overflow-hidden border border-gray-200 dark:border-gray-700 flex-shrink-0"
        >
          <img :src="src" :alt="item.plan_name || $t('plan.list.cover_alt')" class="w-full h-full object-cover" loading="lazy" />
        </div>
      </div>
      <!-- 单封面：与标题同一行左侧 -->
      <div
        v-else
        class="flex flex-shrink-0 cursor-pointer"
        @click="$emit('cover', getPlanCoverSrcList())"
      >
        <div class="w-9 h-9 rounded-md overflow-hidden border border-gray-200 dark:border-gray-700">
          <img :src="planCoverThumbSrcs[0]" :alt="item.plan_name || $t('plan.list.cover_alt')" class="w-full h-full object-cover" loading="lazy" />
        </div>
      </div>
      <div class="flex-1 min-w-0">
        <div class="flex items-center justify-between gap-1 mb-0.5">
          <div class="flex items-center gap-1 flex-1 min-w-0">
            <button
              v-if="hasChildren"
              @click.stop="$emit('toggle-expand', item.list_id)"
              class="w-5 h-5 flex items-center justify-center rounded hover:bg-gray-100 dark:hover:bg-gray-700"
            >
              <UIcon :name="isExpanded ? 'i-heroicons-chevron-down' : 'i-heroicons-chevron-right'" class="text-gray-500 w-3.5 h-3.5" />
            </button>
            <h3 class="text-xs font-medium text-gray-800 dark:text-gray-100 truncate cursor-pointer" @click="$emit('click', item)">
              {{ item.plan_name || $t('plan.list.unnamed') }}
            </h3>
          </div>
          <div class="flex items-center gap-1 flex-shrink-0 relative z-6">
            <button v-if="item.is_complete !== 1" @click.stop="$emit('edit', item)" class="w-6 h-6 rounded-full bg-qhx-primary hover:bg-qhx-primaryHover flex items-center justify-center text-qhx-inverted" :title="$t('common.edit')">
              <UIcon name="i-heroicons-pencil" class="w-3 h-3" />
            </button>
            <button @click.stop="$emit('delete', item.list_id)" class="w-6 h-6 rounded-full bg-red-500 hover:bg-red-600 flex items-center justify-center text-white" :title="$t('common.delete')">
              <UIcon name="i-heroicons-trash" class="w-3 h-3" />
            </button>
          </div>
        </div>
        <div class="flex items-center gap-2 text-xs">
          <span class="text-gray-500">{{ Math.ceil(getProgress()) }}%</span>
          <div class="flex-1 bg-qhx-primary/15 rounded-full h-1.5 max-w-16">
            <div class="bg-qhx-primary h-1.5 rounded-full transition-all" :style="{ width: `${getProgress()}%` }"></div>
          </div>
          <span class="text-gray-700 dark:text-gray-300 font-medium">￥{{ formatMoney(item.have_money || 0) }}/{{ formatMoney(item.need_money || 0) }}</span>
        </div>
        <div class="flex items-center gap-2 my-1">
          <button v-if="item.is_complete !== 1 && (!item.plan_list || item.plan_list.length === 0)" @click="openAddModal($event)" class="flex items-center gap-0.5 px-2 py-0.5 bg-qhx-primary hover:bg-qhx-primaryHover text-qhx-inverted text-xs rounded-full">
            <UIcon name="i-heroicons-plus" class="w-3 h-3" />{{ $t('common.add') }}
          </button>
          <button v-if="item.is_complete !== 1" @click="$emit('complete', item.list_id)" class="px-2 py-0.5 text-xs bg-qhx-primary hover:bg-qhx-primaryHover text-qhx-inverted rounded-full">{{ $t('plan.list.complete_btn') }}</button>
          <button
            v-if="item.is_complete !== 1"
            @click.stop="$emit('link-clothes')"
            class="flex items-center gap-0.5 px-2 py-0.5 text-xs border border-qhx-primary text-qhx-primary hover:bg-qhx-primary/5 rounded-full"
          >
            <UIcon name="i-heroicons-link" class="w-3 h-3" />{{ $t('plan.list.link_clothes_btn') }}
          </button>
        </div>

        <div v-if="item.plan_note" class="text-xs text-gray-500 truncate mt-0.5">{{ item.plan_note }}</div>
        <div class="flex items-center gap-2 text-[10px] text-gray-400 mt-0.5">
          <span v-if="item.end_time && item.is_complete !== 1" class="text-orange-600 dark:text-orange-400 font-semibold">{{ $t('plan.list.balance_suffix') }}{{ formatEndTime(item.end_time) }} {{ getTimeDifferenceText(item.end_time) }}</span>
          <span> {{ formatDate(item.create_time) }}</span>
        </div>
      </div>
    </div>

    <div v-if="hasLinkedClothes" class="mt-1 py-1 px-2 plan-item-sub rounded space-y-1">
      <div
        v-for="clothes in linkedClothesList"
        :key="clothes.clothes_id"
        class="flex items-center gap-2"
      >
        <div class="flex-1 flex items-center gap-2 min-w-0">
          <div class="w-6 h-6 rounded-full overflow-hidden flex-shrink-0">
            <img :src="getClothesImgSrc(clothes)" class="w-full h-full object-cover" loading="lazy" />
          </div>
          <span class="text-xs text-gray-600 dark:text-gray-400 truncate">{{ clothes.clothes_note || $t('plan.list.linked_clothes') }}</span>
        </div>
        <button
          type="button"
          class="flex-shrink-0 px-2 py-0.5 text-[10px] border border-qhx-primary text-qhx-primary rounded-full hover:bg-qhx-primary/5"
          @click.stop="$emit('jump-clothes', clothes)"
        >
          {{ $t('plan.list.view_clothes') }}
        </button>
        <button
          v-if="item.is_complete !== 1"
          type="button"
          class="w-6 h-6 flex items-center justify-center rounded-full text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 flex-shrink-0"
          :title="$t('plan.list.unlink_title')"
          @click.stop="$emit('unlink-clothes', clothes)"
        >
          <UIcon name="i-heroicons-trash" class="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
    <div v-if="hasChildren && isExpanded" class="ml-4 pb-2 pr-2 border-l-2 border-qhx-primary/25 pl-3 space-y-1">
      <div
        v-for="child in item.plan_list"
        :key="child.list_id"
        class="flex items-center justify-between py-1.5 px-2 plan-item-sub rounded-lg text-xs"
      >
        <div class="flex items-center gap-2 flex-1 min-w-0">
          <div class="w-0.5 h-4 bg-qhx-primary/70 rounded flex-shrink-0"></div>
          <span class="font-medium">￥{{ formatMoney(child.need_money || 0) }}</span>
          <span v-if="child.plan_note" class="text-gray-500 truncate">{{ child.plan_note }}</span>
          <span v-if="child.end_time && child.is_complete !== 1" class="text-orange-600 dark:text-orange-400 font-semibold">{{ $t('plan.list.balance_suffix') }}{{ formatEndTime(child.end_time) }}</span>
          <span v-else-if="child.end_time" class="text-gray-400">{{ $t('plan.list.balance_suffix') }}{{ formatEndTime(child.end_time) }}</span>
        </div>
        <button v-if="child.is_complete !== 1" @click="$emit('complete', child.list_id)" class="px-2 py-0.5 text-xs bg-qhx-primary text-qhx-inverted rounded-full flex-shrink-0">{{ $t('plan.list.complete_btn') }}</button>
        <span v-else class="text-gray-400 text-xs flex-shrink-0 w-10 h-10">{{ $t('plan.list.completed_label') }}</span>
      </div>
    </div>
  </div>

  <!-- 金额加减弹窗：正数加、负数减（compact 和 full 共用） -->
  <QhxModal
    v-model="showAddModal"
    :trigger-position="addModalClickPosition"
    :bottom-inset="tabBarInsetPx"
    @close="addMoneyInput = ''"
  >
    <div class="p-6 w-[320px] max-md:w-[90vw] bg-white dark:bg-gray-800 rounded-2xl shadow-xl border border-gray-200/50 dark:border-gray-700/50">
      <h3 class="text-sm font-semibold text-gray-800 dark:text-gray-100 mb-3">{{ $t('plan.list.money_adjust_title') }}</h3>
      <p class="text-xs text-gray-500 dark:text-gray-400 mb-2">{{ $t('plan.list.money_adjust_hint') }}</p>
      <input
        v-model="addMoneyInput"
        type="number"
        :placeholder="$t('plan.list.money_input_placeholder')"
        class="mb-4 w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-sm outline-none focus:border-qhx-primary focus:ring-2 focus:ring-qhx-primary/30 dark:border-gray-600 dark:bg-gray-900/40 dark:text-gray-100"
      >
      <div class="flex gap-2">
        <button
          type="button"
          class="inline-flex flex-1 items-center justify-center rounded-full border border-gray-200 bg-white px-4 py-1.5 text-xs font-medium text-gray-600 disabled:opacity-50 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-200"
          @click="showAddModal = false"
        >
          {{ $t('common.cancel') }}
        </button>
        <button
          type="button"
          class="inline-flex flex-1 items-center justify-center rounded-full bg-qhx-primary px-4 py-1.5 text-xs font-medium text-qhx-inverted hover:bg-qhx-primaryHover disabled:opacity-50"
          :disabled="addLoading || !addMoneyNum"
          @click="handleAddMoney"
        >
          {{ addLoading ? $t('common.loading') : $t('common.confirm') }}
        </button>
      </div>
    </div>
  </QhxModal>
</template>

<script setup lang="ts">
import type { PlanList, WardrobeClothes } from '@/types/api'
import { BASE_IMG } from '@/utils/ipConfig'
import dayjs from 'dayjs'
import { useConfigStore } from '@/stores/config'
import QhxModal from '@/components/Qhx/Modal.vue'
import {
  PLAN_COVER_DEFAULT,
  firstPlanCoverPath,
  parsePlanCoverPaths,
} from '@/utils/planCover'

const { t } = useI18n()

const props = withDefaults(
  defineProps<{
    item: PlanList
    variant?: 'full' | 'compact'
    addLoading?: boolean
    hasChildren?: boolean
    isExpanded?: boolean
    /** @deprecated 优先用 wardrobeClothesList */
    wardrobeClothes?: WardrobeClothes
    wardrobeClothesList?: WardrobeClothes[]
    imageParams?: string
  }>(),
  { variant: 'compact', addLoading: false, hasChildren: false, isExpanded: false, imageParams: '' }
)

const emit = defineEmits<{
  cover: [urls: string[]]
  edit: [item: PlanList]
  delete: [listId: number | undefined]
  complete: [listId: number | undefined]
  'toggle-expand': [listId: number | undefined]
  click: [item: PlanList]
  'add-money': [money: number]
  'link-clothes': []
  'unlink-clothes': [clothes: WardrobeClothes]
  'jump-clothes': [clothes: WardrobeClothes]
}>()

const configStore = useConfigStore()
/** iOS Tab 内嵌：底部留白（query.tabbar → configStore） */
const tabBarInsetPx = computed(() => {
  const n = Number(configStore.tabBarHeight || 0)
  return Number.isFinite(n) && n > 0 ? n : 0
})

const showAddModal = ref(false)
const addMoneyInput = ref('')
const addModalClickPosition = ref({ x: 0, y: 0 })

const openAddModal = (e: MouseEvent) => {
  addModalClickPosition.value = { x: e.clientX, y: e.clientY }
  showAddModal.value = true
  addMoneyInput.value = ''
}

const addMoneyNum = computed(() => {
  const n = Number(addMoneyInput.value)
  return !Number.isNaN(n) && n !== 0 ? n : null
})

const handleAddMoney = () => {
  const amount = addMoneyNum.value
  if (amount === null) return
  emit('add-money', amount)
  showAddModal.value = false
  addMoneyInput.value = ''
}

const isChildPlan = computed(() => {
  const item = props.item
  return !!(item.parent_plan || (item.parent_id && item.parent_id > 0))
})

/** 归一化关联服饰列表（后端 list + 兼容单件字段） */
const linkedClothesList = computed((): WardrobeClothes[] => {
  const fromProp = props.wardrobeClothesList
  if (Array.isArray(fromProp) && fromProp.length) {
    return fromProp.filter((c) => !!c?.clothes_id)
  }
  const fromItem = props.item.wardrobe_clothes_list
  if (Array.isArray(fromItem) && fromItem.length) {
    return fromItem.filter((c) => !!c?.clothes_id)
  }
  const single = props.wardrobeClothes || props.item.wardrobe_clothes
  if (Array.isArray(single)) return single.filter((c) => !!c?.clothes_id)
  if (single?.clothes_id) return [single]
  return []
})

const primaryClothes = computed(() => linkedClothesList.value[0])

const hasLinkedClothes = computed(() => linkedClothesList.value.length > 0)

const formatMoney = (money: number | undefined): string => {
  if (money === undefined || money === null) return '0'
  return Number(money).toLocaleString('zh-CN', { minimumFractionDigits: 0, maximumFractionDigits: 2 })
}

const formatDate = (date: Date | string | undefined): string => {
  if (!date) return ''
  try {
    return dayjs(date).format('YYYY-MM-DD')
  } catch {
    return String(date)
  }
}

/** 尾款时间格式 YY-MM-DD 如 26-02-26 */
const formatEndTime = (date: Date | string | undefined): string => {
  if (!date) return ''
  try {
    return dayjs(date).format('YY-MM-DD')
  } catch {
    return String(date)
  }
}

const getProgress = (): number => {
  const needMoney = props.item.need_money || 0
  const haveMoney = props.item.have_money || 0
  if (needMoney === 0) return 0
  const progress = (haveMoney / needMoney) * 100
  return Math.min(Math.max(Math.round(progress), 0), 100)
}

const getParentProgress = (): number => {
  const parent = props.item.parent_plan
  if (!parent) return 0
  const needMoney = parent.need_money || 0
  const haveMoney = parent.have_money || 0
  if (needMoney === 0) return 0
  const progress = (haveMoney / needMoney) * 100
  return Math.min(Math.max(Math.round(progress), 0), 100)
}

const resolveImgUrl = (url: string | undefined, appendParams = true): string => {
  if (!url) return ''
  const params = appendParams ? (props.imageParams || configStore.config?.image_params || '') : ''
  if (url.startsWith('http://') || url.startsWith('https://')) return url + params
  return `${BASE_IMG}${url}${params}`
}

const rawPlanCover = computed(
  () => props.item.plan_cover || props.item.parent_plan?.plan_cover || ''
)

const planCoverPaths = computed(() => parsePlanCoverPaths(rawPlanCover.value))

const planCoverCount = computed(() => {
  if (planCoverPaths.value.length) return planCoverPaths.value.length
  if (primaryClothes.value?.clothes_img) return 1
  return 1
})

/** full 卡片封面缩略图：多封面时列出全部 */
const planCoverThumbSrcs = computed(() => {
  const paths = planCoverPaths.value
  if (paths.length) {
    return paths.map((p) => resolveImgUrl(p))
  }
  const clothes = primaryClothes.value
  if (clothes?.clothes_img) return [resolveImgUrl(clothes.clothes_img)]
  return [`${BASE_IMG}${PLAN_COVER_DEFAULT}`]
})

const isMultiCover = computed(() => planCoverPaths.value.length > 1)

const getPlanCoverSrc = (): string => {
  const first = firstPlanCoverPath(rawPlanCover.value)
  if (first) return resolveImgUrl(first)
  const clothes = primaryClothes.value
  if (clothes?.clothes_img) return resolveImgUrl(clothes.clothes_img)
  return `${BASE_IMG}${PLAN_COVER_DEFAULT}`
}

/** 灯箱预览用完整 URL 列表（含关联服饰 / 默认图回退） */
const getPlanCoverSrcList = (): string[] => {
  const paths = planCoverPaths.value
  if (paths.length) return paths.map((p) => resolveImgUrl(p, false))
  const clothes = primaryClothes.value
  if (clothes?.clothes_img) return [resolveImgUrl(clothes.clothes_img, false)]
  return [`${BASE_IMG}${PLAN_COVER_DEFAULT}`]
}

const getClothesImgSrc = (clothes?: WardrobeClothes): string => {
  const target = clothes || primaryClothes.value
  if (!target?.clothes_img) return ''
  return resolveImgUrl(target.clothes_img)
}

const getTimeDifferenceText = (endTime: Date | string | undefined): string => {
  if (!endTime) return ''
  try {
    const end = dayjs(endTime)
    const now = dayjs()
    const diffDays = end.diff(now, 'day', true)
    if (diffDays > 0) return t('plan.days_remaining', { n: diffDays.toFixed(1) })
    return t('plan.already_started')
  } catch {
    return ''
  }
}
</script>

<style scoped>
/* 自定义主题：--plan-item-bg = iOS listSurface（抬升后与页底区分）；否则主色浅底 */
.plan-item-card {
  background: var(
    --plan-item-bg,
    color-mix(in srgb, var(--plan-surface, #fffbfc) 88%, var(--primary-color, #ff9eb5) 12%)
  );
  border-color: color-mix(in srgb, var(--primary-color, #ff9eb5) 22%, transparent);
}

/* 子层：贴合卡片底色做轻微压深，避免再叠主色显得突兀 */
.plan-item-sub {
  background: color-mix(
    in srgb,
    var(
      --plan-item-bg,
      color-mix(in srgb, var(--plan-surface, #fffbfc) 88%, var(--primary-color, #ff9eb5) 12%)
    )
      90%,
    #000000 6%
  );
  border: 1px solid color-mix(in srgb, var(--primary-color, #ff9eb5) 14%, transparent);
}

:global(html.dark) .plan-item-sub,
:global(.dark) .plan-item-sub {
  background: color-mix(
    in srgb,
    var(
      --plan-item-bg,
      color-mix(in srgb, var(--plan-surface, #1f2937) 88%, var(--primary-color, #ff9eb5) 12%)
    )
      86%,
    #ffffff 8%
  );
}
</style>
