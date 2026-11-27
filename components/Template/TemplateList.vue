<script setup lang="ts">
import { ref, watch, onMounted, computed } from 'vue'
import type { TemplateInterface } from '@/types/api'
import { getTemplateList, deleteTemplate } from '@/api/temeplate'
import TemplateItem from '@/components/Template/TemplateItem.vue'
import QhxLoading from '@/components/Qhx/Loading.vue'
import QhxModal from '@/components/Qhx/Modal.vue'
import { useUserStore } from '@/stores/user'
import { useConfigStore } from '@/stores/config'
import { showToast } from '@/utils/qhxToast'

const { t } = useI18n()
const userStore = useUserStore()
const configStore = useConfigStore()

interface Props {
  compact?: boolean
  /** 模版类型筛选，如社区主题 pk_type=1 */
  pkType?: number
  /** 只看我的 */
  mineOnly?: boolean
  /** 是否在列表内展示「只看我的」切换（选择模版弹窗可关掉，由外层控制） */
  showMineToggle?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  compact: false,
  pkType: undefined,
  mineOnly: false,
  showMineToggle: false,
})

const emit = defineEmits<{
  choose: [item: TemplateInterface]
  'update:mineOnly': [value: boolean]
}>()

const pageSize = 20
const list = ref<TemplateInterface[]>([])
const page = ref(1)
const total = ref(0)
const isLoading = ref(true)
const deleting = ref(false)

const mineOnlyLocal = computed({
  get: () => props.mineOnly,
  set: (v: boolean) => emit('update:mineOnly', v),
})

const myUserId = computed(() => Number(userStore.user?.user_id || 0))

const tabBarInsetPx = computed(() => {
  const n = Number(configStore.tabBarHeight || 0)
  return Number.isFinite(n) && n > 0 ? n : 0
})

const deleteModal = ref(false)
const deleteModalPosition = ref({ x: 0, y: 0 })
const pendingDelete = ref<TemplateInterface | null>(null)

async function getList() {
  isLoading.value = true
  try {
    const response = await getTemplateList({
      page: page.value,
      pageSize,
      ...(props.pkType != null ? { pk_type: props.pkType } : {}),
      ...(props.mineOnly ? { mine_only: 1 } : {}),
    })
    if (page.value === 1) {
      list.value = response.rows ?? []
    } else {
      list.value = [...list.value, ...(response.rows ?? [])]
    }
    total.value = response.count
  } catch (error) {
    if (import.meta.client) {
      console.error('获取模版失败:', error)
    }
  }
  isLoading.value = false
}

function loadMore() {
  if (isLoading.value) return
  void handlePageChange(page.value + 1)
}

async function handlePageChange(current: number) {
  page.value = current
  try {
    await getList()
  } catch {
    page.value -= 1
  }
}

function reloadFromStart() {
  page.value = 1
  list.value = []
  void getList()
}

function choose(item: TemplateInterface) {
  emit('choose', item)
}

function canDelete(item: TemplateInterface) {
  const uid = myUserId.value
  return uid > 0 && Number(item.user_id) === uid
}

function openDeleteConfirm(item: TemplateInterface, event: MouseEvent) {
  pendingDelete.value = item
  deleteModalPosition.value = { x: event.clientX, y: event.clientY }
  deleteModal.value = true
}

function closeDeleteConfirm() {
  if (deleting.value) return
  deleteModal.value = false
  pendingDelete.value = null
}

async function confirmDelete() {
  const item = pendingDelete.value
  if (!item || deleting.value) return
  deleting.value = true
  try {
    await deleteTemplate({ template_id: item.template_id })
    list.value = list.value.filter((row) => row.template_id !== item.template_id)
    total.value = Math.max(0, total.value - 1)
    showToast({ title: t('template.delete_success'), color: 'green' })
    deleteModal.value = false
    pendingDelete.value = null
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : t('template.delete_failed')
    showToast({ title: t('template.delete_failed'), description: msg, color: 'red' })
  } finally {
    deleting.value = false
  }
}

watch(
  () => [props.mineOnly, props.pkType] as const,
  () => reloadFromStart(),
)

onMounted(() => {
  void getList()
})

defineExpose({ reload: reloadFromStart })
</script>

<template>
  <div :class="compact ? 'flex min-h-0 flex-1 flex-col' : 'container mx-auto p-4 pb-20'">
    <div
      v-if="showMineToggle"
      class="mb-2 flex shrink-0 items-center justify-end px-1"
    >
      <button
        type="button"
        class="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition"
        :class="
          mineOnlyLocal
            ? 'border-pink-400 bg-pink-50 text-pink-700 dark:border-pink-500/50 dark:bg-pink-950/40 dark:text-pink-200'
            : 'border-gray-200 bg-white text-gray-600 dark:border-gray-600 dark:bg-gray-700/50 dark:text-gray-300'
        "
        @click="mineOnlyLocal = !mineOnlyLocal"
      >
        <UIcon
          :name="mineOnlyLocal ? 'i-heroicons-user-solid' : 'i-heroicons-user'"
          class="h-3.5 w-3.5"
        />
        {{ t('template.mine_only') }}
      </button>
    </div>

    <div :class="compact ? 'min-h-0 flex-1 overflow-y-auto p-1 pb-4' : ''">
      <div
        v-if="total > 0"
        :class="compact ? 'grid grid-cols-2 gap-2' : 'grid grid-cols-3'"
      >
        <div v-for="row in list" :key="row.template_id">
          <TemplateItem
            :item="row"
            :compact="compact"
            :can-delete="canDelete(row)"
            @choose="choose"
            @delete="openDeleteConfirm"
          />
        </div>
      </div>
      <div v-else class="py-4 text-center text-xs text-gray-500">
        {{ t('template.empty') }}
      </div>
      <QhxLoading
        :loading="isLoading"
        :page="page"
        :total="total"
        :page-size="pageSize"
        @load-more="loadMore"
      />
    </div>

    <QhxModal
      v-model="deleteModal"
      :trigger-position="deleteModalPosition"
      :bottom-inset="tabBarInsetPx"
      :close-on-backdrop="!deleting"
      @close="closeDeleteConfirm"
    >
      <div
        class="w-[320px] max-w-[90vw] rounded-[10px] border border-gray-200/50 bg-white p-6 shadow-lg dark:border-gray-700/50 dark:bg-gray-800"
      >
        <h3 class="mb-2 text-base font-bold text-gray-800 dark:text-gray-100">
          {{ t('template.delete_title') }}
        </h3>
        <p class="text-sm text-gray-600 dark:text-gray-300">
          {{ t('template.delete_confirm', { name: pendingDelete?.title || '' }) }}
        </p>
        <div class="mt-6 flex justify-end gap-2">
          <button
            type="button"
            class="inline-flex items-center justify-center rounded-full border border-gray-200 bg-white px-4 py-1.5 text-xs font-medium text-gray-600 disabled:opacity-50 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-200"
            :disabled="deleting"
            @click="closeDeleteConfirm"
          >
            {{ t('common.cancel') }}
          </button>
          <button
            type="button"
            class="inline-flex items-center justify-center rounded-full bg-red-500 px-4 py-1.5 text-xs font-medium text-white hover:bg-red-600 disabled:opacity-50"
            :disabled="deleting"
            @click="confirmDelete"
          >
            {{ deleting ? t('template.deleting') : t('template.delete_confirm_btn') }}
          </button>
        </div>
      </div>
    </QhxModal>
  </div>
</template>
