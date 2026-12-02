<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import dayjs from 'dayjs'
import {
  getLibraryExaminAll,
  updateLibraryExamin,
  type LibraryReviewListItem,
} from '@/api/library'
import QhxDrawer from '@/components/Qhx/Drawer.vue'
import QhxModal from '@/components/Qhx/Modal.vue'
import { showToast } from '@/utils/qhxToast'
import { BASE_IMG } from '@/utils/ipConfig'
import authGlobal from '@/middleware/auth.global'
import {
  openLibraryDetailTab,
  openLibraryWebPath,
  openUserSpaceTab,
} from '@/composables/useLibraryDetailNavigation'
import {
  isAndroidWebview,
  isIosWebview,
  needsNativeBackSlot,
  subscribeNativeReload,
} from '@/utils/nativeShell'

definePageMeta({
  title: '图鉴审核',
  middleware: [authGlobal],
})

const router = useRouter()
const user = useUserStore()

const canManage = computed(() => user.hasPermi('library:detail:update'))

const list = ref<LibraryReviewListItem[]>([])
const loading = ref(false)
const submitting = ref(false)

const showExamin = ref(false)
const showExaminConfirm = ref(false)

const formData = ref<{
  name: string | null
  library_type: string | null
  examin: number | null
  examin_reason: string | null
  library_id: number | null
}>({
  name: null,
  library_type: null,
  examin: null,
  examin_reason: null,
  library_id: null,
})

const rejectQuickPhrases = [
  '现货款与预约款请将【尺码表、价格表、人台图/模特清晰展示图】上传完整。',
  '该图鉴已收录，请勿重复上传。',
  '多版型的系列图鉴请将全系列上传完整，不要只上传其中某条。',
]

const coverUrl = (cover?: string) => {
  if (!cover) return ''
  if (/^https?:\/\//i.test(cover)) return cover
  return `${BASE_IMG}${cover}?x-oss-process=image/quality,q_80/resize,w_200,h_200`
}

const formatItemDate = (item: LibraryReviewListItem) => {
  const raw = item.date || item.create_time
  if (!raw) return ''
  return dayjs(raw).format('YYYY-MM-DD HH:mm')
}

const fetchList = async () => {
  if (loading.value) return
  loading.value = true
  try {
    const rows = await getLibraryExaminAll()
    list.value = rows || []
  } catch (error) {
    console.error('获取图鉴审核队列失败:', error)
    showToast({ title: '获取审核列表失败', color: 'red' })
  } finally {
    loading.value = false
  }
}

// iOS / Android 原生壳：走壳内 Outlink / 原生页，返回时由壳下行 reload；其它环境保持站内跳转
const isIosOrAndroidShell = () => isIosWebview() || isAndroidWebview()

// 原生 Outlink 自带左上角返回，标题区需左侧留位（客户端判定，避免 SSR 水合不一致）
const nativeBackSlot = ref(false)

const jumpToLibraryDetail = (item: LibraryReviewListItem) => {
  if (isIosOrAndroidShell()) {
    openLibraryDetailTab(item.library_id)
    return
  }
  router.push(`/library/detail/${item.library_id}`)
}

const jumpToUploadUser = (item: LibraryReviewListItem) => {
  if (!item.user_id) {
    showToast({ title: '暂无上传用户', color: 'amber' })
    return
  }
  if (isIosOrAndroidShell()) {
    openUserSpaceTab(item.user_id)
    return
  }
  router.push(`/userSpace/${item.user_id}`)
}

const jumpToExamin = (item: LibraryReviewListItem) => {
  const historyId = item.history_id
  if (!historyId) {
    showToast({ title: '缺少审核记录', color: 'red' })
    return
  }
  // 壳内 Outlink 打开；浏览器回落为新标签
  openLibraryWebPath(
    `/addLibrary?review=${historyId}&library_id=${item.library_id}`,
  )
}

const showExaminFunction = (item: LibraryReviewListItem) => {
  formData.value = {
    name: item.name || item.library?.name || null,
    library_type: item.library?.library_type || null,
    examin: item.library?.examin ?? 0,
    examin_reason: item.library?.examin_reason || null,
    library_id: item.library_id,
  }
  showExamin.value = true
}

const applyRejectPhrase = (text: string) => {
  const cur = (formData.value.examin_reason || '').trim()
  formData.value.examin_reason = cur ? `${cur}\n${text}` : text
}

const openConfirm = () => {
  if (formData.value.examin === null || formData.value.examin === undefined) {
    showToast({ title: '请选择审核状态', color: 'amber' })
    return
  }
  if (!formData.value.library_id) {
    showToast({ title: '缺少图鉴 ID', color: 'red' })
    return
  }
  showExaminConfirm.value = true
}

const confirmExamin = async () => {
  if (submitting.value || !formData.value.library_id || formData.value.examin === null) {
    return
  }
  submitting.value = true
  try {
    await updateLibraryExamin({
      library_id: formData.value.library_id,
      examin: Number(formData.value.examin),
      examin_reason: formData.value.examin_reason,
    })
    showToast({ title: '审核成功', color: 'green' })
    showExaminConfirm.value = false
    showExamin.value = false
    await fetchList()
  } catch (error) {
    console.error('提交审核失败:', error)
    showToast({ title: '审核提交失败', color: 'red' })
  } finally {
    submitting.value = false
  }
}

const refreshList = () => {
  if (canManage.value) void fetchList()
}

const handleVisibilityChange = () => {
  if (document.visibilityState === 'visible') refreshList()
}

// bfcache 恢复（浏览器后退 / 壳内 WebView 复用）
const handlePageShow = (e: PageTransitionEvent) => {
  if (e.persisted) refreshList()
}

let stopNativeReload: (() => void) | null = null

onMounted(() => {
  nativeBackSlot.value = needsNativeBackSlot()
  refreshList()
  // 壳下行 {type:reload}：BackAndReload / PendingRefresh / navigateOutlink(notifyReload)
  stopNativeReload = subscribeNativeReload(refreshList)
  // 审核页在新标签 / 其它 WebView 完成后切回本页，重新拉队列
  document.addEventListener('visibilitychange', handleVisibilityChange)
  window.addEventListener('pageshow', handlePageShow)
})

onBeforeUnmount(() => {
  stopNativeReload?.()
  stopNativeReload = null
  document.removeEventListener('visibilitychange', handleVisibilityChange)
  window.removeEventListener('pageshow', handlePageShow)
})
</script>

<template>
  <div class="container mx-auto min-h-screen px-4 py-4">
    <div
      class="mb-4 flex items-center justify-between gap-3"
      :class="{ 'pl-11': nativeBackSlot }"
    >
      <h1 class="text-lg font-medium text-gray-800 dark:text-gray-100">
        图鉴审核
      </h1>
      <button
        type="button"
        class="inline-flex items-center justify-center rounded-full border border-gray-200 bg-white px-4 py-1.5 text-xs font-medium text-gray-600 disabled:opacity-50 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-200"
        :disabled="loading"
        @click="fetchList"
      >
        刷新
      </button>
    </div>

    <div
      v-if="!canManage"
      class="flex min-h-[40vh] items-center justify-center text-sm text-gray-500"
    >
      暂无审核权限
    </div>

    <div
      v-else-if="loading && list.length === 0"
      class="flex min-h-[40vh] items-center justify-center text-sm text-gray-500"
    >
      加载中…
    </div>

    <div
      v-else-if="list.length === 0"
      class="flex min-h-[40vh] items-center justify-center text-sm text-gray-500"
    >
      暂无待审核图鉴
    </div>

    <div
      v-else
      class="space-y-3"
    >
      <div
        v-for="item in list"
        :key="item.history_id ?? item.library_id"
        class="flex items-start gap-3 rounded-lg border border-gray-100 bg-white p-3 shadow-sm dark:border-gray-700 dark:bg-gray-800"
      >
        <img
          :src="coverUrl(item.library?.cover)"
          :alt="item.library?.name || '图鉴封面'"
          class="h-[100px] w-[100px] shrink-0 rounded-[10px] object-cover shadow-sm"
        >
        <div class="min-w-0 flex-1">
          <div class="py-1 text-sm text-gray-800 dark:text-gray-100">
            图鉴名称：{{ item.library?.name || item.name || '—' }}
          </div>
          <div class="py-1 text-sm text-gray-700 dark:text-gray-200">
            图鉴类型：{{ item.library?.library_type || '—' }}
          </div>
          <div
            v-if="item.library?.examin_reason"
            class="py-1 text-sm text-amber-700 dark:text-amber-400"
          >
            驳回原因：{{ item.library.examin_reason }}
          </div>
          <div
            v-if="formatItemDate(item)"
            class="py-1 text-xs text-gray-500"
          >
            {{ formatItemDate(item) }}
          </div>
          <div class="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              class="inline-flex items-center justify-center rounded-full border border-qhx-primary/40 bg-white px-3 py-1 text-xs font-medium text-qhx-primary hover:bg-qhx-primary/5 dark:bg-gray-800"
              @click="jumpToLibraryDetail(item)"
            >
              查看详情
            </button>
            <button
              type="button"
              class="inline-flex items-center justify-center rounded-full border border-qhx-primary/40 bg-white px-3 py-1 text-xs font-medium text-qhx-primary hover:bg-qhx-primary/5 dark:bg-gray-800"
              @click="jumpToUploadUser(item)"
            >
              查看上传用户
            </button>
          </div>
        </div>
        <div class="shrink-0">
          <button
            v-if="item.is_apply === 0 && item.type === 0"
            type="button"
            class="inline-flex items-center justify-center rounded-full bg-qhx-primary px-4 py-1.5 text-xs font-medium text-white hover:bg-qhx-primaryHover"
            @click="showExaminFunction(item)"
          >
            审核
          </button>
          <button
            v-else
            type="button"
            class="inline-flex items-center justify-center rounded-full bg-qhx-primary px-4 py-1.5 text-xs font-medium text-white hover:bg-qhx-primaryHover"
            @click="jumpToExamin(item)"
          >
            去审核
          </button>
        </div>
      </div>
      <p class="py-2 text-center text-xs text-gray-400">
        共 {{ list.length }} 条
      </p>
    </div>

    <QhxDrawer
      v-model="showExamin"
      direction="bottom"
      size="420px"
      mobile-size="70vh"
    >
      <div class="p-4">
        <h2 class="mb-3 text-base font-medium text-gray-900 dark:text-gray-100">
          审核图鉴
        </h2>
        <div
          v-if="formData.library_id"
          class="mb-4 space-y-1 text-sm text-gray-700 dark:text-gray-200"
        >
          <div>图鉴名称：{{ formData.name }}</div>
          <div>图鉴类型：{{ formData.library_type }}</div>
        </div>

        <div class="mb-4">
          <div class="mb-2 text-sm font-medium text-gray-700 dark:text-gray-200">
            审核状态
          </div>
          <div class="flex flex-wrap gap-3">
            <label class="inline-flex cursor-pointer items-center gap-1.5 text-sm text-gray-700 dark:text-gray-200">
              <input
                v-model="formData.examin"
                type="radio"
                :value="0"
                class="accent-qhx-primary"
              >
              审核通过
            </label>
            <label class="inline-flex cursor-pointer items-center gap-1.5 text-sm text-gray-700 dark:text-gray-200">
              <input
                v-model="formData.examin"
                type="radio"
                :value="2"
                class="accent-qhx-primary"
              >
              审核不通过
            </label>
            <label class="inline-flex cursor-pointer items-center gap-1.5 text-sm text-gray-700 dark:text-gray-200">
              <input
                v-model="formData.examin"
                type="radio"
                :value="3"
                class="accent-qhx-primary"
              >
              永久驳回
            </label>
          </div>
        </div>

        <div
          v-if="Number(formData.examin) === 2"
          class="mb-4"
        >
          <div class="mb-2 text-sm font-medium text-gray-700 dark:text-gray-200">
            快捷短语
          </div>
          <div class="flex flex-col gap-2">
            <button
              v-for="(text, idx) in rejectQuickPhrases"
              :key="idx"
              type="button"
              class="rounded-md border border-blue-300/60 bg-blue-50 px-2.5 py-2 text-left text-[13px] leading-snug text-blue-600 dark:border-blue-700/50 dark:bg-blue-950/40 dark:text-blue-300"
              @click="applyRejectPhrase(text)"
            >
              {{ text }}
            </button>
          </div>
        </div>

        <div class="mb-4">
          <div class="mb-2 text-sm font-medium text-gray-700 dark:text-gray-200">
            审核原因
          </div>
          <textarea
            v-model="formData.examin_reason"
            rows="4"
            placeholder="请输入审核原因"
            class="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-800 outline-none focus:border-qhx-primary dark:border-gray-600 dark:bg-gray-900 dark:text-gray-100"
          />
        </div>

        <button
          type="button"
          class="inline-flex w-full items-center justify-center rounded-full bg-qhx-primary px-4 py-2 text-sm font-medium text-white hover:bg-qhx-primaryHover disabled:opacity-50"
          :disabled="submitting"
          @click="openConfirm"
        >
          提交
        </button>
      </div>
    </QhxDrawer>

    <QhxModal
      v-model="showExaminConfirm"
      :close-on-backdrop="false"
    >
      <div class="w-[400px] max-w-[90vw] rounded-xl bg-white p-6 shadow-lg dark:bg-gray-800">
        <h3 class="mb-4 text-lg font-semibold text-gray-900 dark:text-white">
          审核
        </h3>
        <p class="mb-6 text-gray-600 dark:text-gray-300">
          确定要审核吗？
        </p>
        <div class="flex justify-end gap-3">
          <button
            type="button"
            class="inline-flex items-center justify-center rounded-full border border-gray-200 bg-white px-4 py-1.5 text-xs font-medium text-gray-600 disabled:opacity-50 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-200"
            :disabled="submitting"
            @click="showExaminConfirm = false"
          >
            取消
          </button>
          <button
            type="button"
            class="inline-flex items-center justify-center rounded-full bg-qhx-primary px-4 py-1.5 text-xs font-medium text-white hover:bg-qhx-primaryHover disabled:opacity-50"
            :disabled="submitting"
            @click="confirmExamin"
          >
            确定
          </button>
        </div>
      </div>
    </QhxModal>
  </div>
</template>
