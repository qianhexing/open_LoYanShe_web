<template>
  <QhxModal
    v-model="open"
    :trigger-position="triggerPosition"
    :bottom-inset="tabBarInsetPx"
    :close-on-backdrop="false"
    @close="handleClose"
  >
    <div
      class="journal-book-page journal-neu-modal w-[95vw] max-w-md max-h-[90vh] rounded-2xl overflow-hidden flex flex-col font-serif"
      :style="modalPanelStyle"
    >
      <div class="journal-neu-modal-head flex items-center justify-between px-6 py-4 flex-shrink-0">
        <h3 class="text-lg font-semibold text-[var(--ink-primary,#333333)]">
          {{ isEdit ? '编辑手账本' : '新建手账本' }}
        </h3>
        <button
          type="button"
          class="journal-neu-icon-btn w-8 h-8 flex items-center justify-center rounded-full"
          aria-label="关闭"
          :disabled="loading"
          @click="handleClose"
        >
          <UIcon name="i-heroicons-x-mark" class="text-lg text-[var(--ink-muted,#999999)]" />
        </button>
      </div>

      <div class="journal-neu-modal-body flex-1 overflow-y-auto p-6 space-y-5">
        <div>
          <label class="block text-sm font-medium mb-1.5 text-[var(--ink-secondary,#5c5c5c)]">
            手账本名称
          </label>
          <input
            v-model="form.book_name"
            type="text"
            maxlength="32"
            placeholder="例如：秋日私语、茶会手记…"
            class="journal-book-input w-full rounded-full px-4 py-2 text-sm outline-none"
          />
        </div>

        <div>
          <label class="block text-sm font-medium mb-1.5 text-[var(--ink-secondary,#5c5c5c)]">
            描述
            <span class="ml-1 font-normal text-[var(--ink-muted,#999999)]">可选</span>
          </label>
          <textarea
            v-model="form.book_desc"
            maxlength="80"
            rows="2"
            placeholder="写一句副标题，显示在封面卡片上…"
            class="journal-book-input journal-book-textarea w-full rounded-2xl px-4 py-2.5 text-sm outline-none resize-none"
          />
        </div>

        <div>
          <label class="block text-sm font-medium mb-1.5 text-[var(--ink-secondary,#5c5c5c)]">
            封面
          </label>
          <p class="mb-2 text-xs text-[var(--ink-muted,#999999)]">
            可选；不选则使用纸质纹理封面
          </p>
          <QhxImagePicker ref="coverPickerRef" :multiple="false" />
        </div>

        <!-- 自定义主题：应用于手账本轮播 -->
        <CommunityCustomStyleForm
          ref="customStyleFormRef"
          v-model="customStyle"
          :background-hint="'轮播页背景'"
        />
      </div>

      <div
        class="journal-neu-modal-foot flex-shrink-0 px-6 pt-4 flex gap-2 justify-end"
        :style="{
          paddingBottom:
            tabBarInsetPx > 0
              ? '1rem'
              : 'max(1rem, env(safe-area-inset-bottom, 0px))',
        }"
      >
        <button
          type="button"
          class="inline-flex items-center justify-center rounded-full border border-gray-200 bg-white px-4 py-1.5 text-xs font-medium text-gray-600 disabled:opacity-50 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-200"
          :disabled="loading"
          @click="handleClose"
        >
          取消
        </button>
        <button
          type="button"
          class="inline-flex items-center justify-center gap-1.5 rounded-full bg-qhx-primary px-4 py-1.5 text-xs font-medium text-white hover:bg-qhx-primaryHover disabled:opacity-50"
          :disabled="loading || !form.book_name.trim()"
          @click="submit"
        >
          <span
            v-if="loading"
            class="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent"
            aria-hidden="true"
          />
          {{ isEdit ? '保存' : '创建' }}
        </button>
      </div>
    </div>
  </QhxModal>
</template>

<script setup lang="ts">
import { computed, defineAsyncComponent, nextTick, ref, watch } from 'vue'
import QhxModal from '@/components/Qhx/Modal.vue'
import CommunityCustomStyleForm from '@/components/community/CommunityCustomStyleForm.vue'
import { useConfigStore } from '@/stores/config'
import { useQhxToast } from '@/composables/useQhxToast'
import { uploadFileToOSS } from '@/utils/ossUpload'
import { BASE_IMG } from '@/utils/ipConfig'
import type { JournalBook } from '@/types/api'
import type QhxImagePickerType from '@/components/Qhx/ImagePicker.vue'
import {
  createDefaultCommunityCustomStyle,
  hasCommunityCustomStyle,
  parseEntityCustomStyle,
  serializeCommunityCustomStyle,
  type CommunityCustomStyle,
} from '@/utils/communityCustomStyle'

const QhxImagePicker = defineAsyncComponent(() => import('@/components/Qhx/ImagePicker.vue'))

const props = defineProps<{
  modelValue: boolean
  triggerPosition?: { x: number; y: number }
  /** 传入则为编辑模式 */
  book?: JournalBook | null
}>()

type BookPayload = {
  book_name: string
  book_cover: string
  book_desc: string
  custom_style?: Record<string, unknown> | null
}

const emit = defineEmits<{
  'update:modelValue': [value: boolean]
  created: [book: BookPayload]
  updated: [book: BookPayload & { book_id: number }]
}>()

const configStore = useConfigStore()
const toast = useQhxToast()

const isEdit = computed(() => Boolean(props.book && props.book.book_id > 0))

const tabBarInsetPx = computed(() => {
  const n = Number(configStore.tabBarHeight || 0)
  return Number.isFinite(n) && n > 0 ? n : 0
})
const modalPanelStyle = computed(() =>
  tabBarInsetPx.value > 0
    ? { maxHeight: `calc(90dvh - ${tabBarInsetPx.value}px)` }
    : undefined,
)

const open = computed({
  get: () => props.modelValue,
  set: (v: boolean) => emit('update:modelValue', v),
})

const loading = ref(false)
const form = ref({ book_name: '', book_cover: '', book_desc: '' })
const customStyle = ref<CommunityCustomStyle>(createDefaultCommunityCustomStyle())
/** 编辑时原封面；提交时若未换新图则沿用 */
const initialCover = ref('')
const coverPickerRef = ref<InstanceType<typeof QhxImagePickerType> | null>(null)
const customStyleFormRef = ref<InstanceType<typeof CommunityCustomStyleForm> | null>(null)

function reset() {
  form.value = { book_name: '', book_cover: '', book_desc: '' }
  customStyle.value = createDefaultCommunityCustomStyle()
  initialCover.value = ''
  coverPickerRef.value?.clear?.()
  customStyleFormRef.value?.reset()
}

async function hydrateFromBook(book: JournalBook) {
  form.value = {
    book_name: book.book_name || '',
    book_cover: book.book_cover || '',
    book_desc: book.book_desc || '',
  }
  initialCover.value = (book.book_cover || '').trim()
  coverPickerRef.value?.clear?.()
  customStyleFormRef.value?.reset()
  await nextTick()
  customStyle.value = parseEntityCustomStyle({ custom_style: book.custom_style })
  if (initialCover.value) {
    coverPickerRef.value?.seedFromPaths?.([initialCover.value])
  }
}

async function uploadCoverIfAny(): Promise<string> {
  const preview = coverPickerRef.value?.previewImages?.[0]
  if (!preview) return isEdit.value ? initialCover.value : ''
  if (preview.file) {
    const res = await uploadFileToOSS(preview.file)
    return res.file_url || ''
  }
  const url = String(preview.url || '')
  if (!url) return isEdit.value ? initialCover.value : ''
  // 仍是初始封面的绝对/相对地址
  if (initialCover.value && (url.includes(initialCover.value) || url.endsWith(initialCover.value))) {
    return initialCover.value
  }
  return url.replace(BASE_IMG, '')
}

function handleClose() {
  if (loading.value) return
  open.value = false
  reset()
}

watch(
  () => props.modelValue,
  async (v) => {
    if (!v) {
      reset()
      return
    }
    if (props.book && props.book.book_id > 0) {
      await hydrateFromBook(props.book)
    } else {
      reset()
    }
  },
)

async function resolveCustomStyleForSave(): Promise<Record<string, unknown> | null> {
  const stylePayload = { ...customStyle.value }
  const bgPicker = customStyleFormRef.value?.getBackgroundPicker?.()
  const preview = bgPicker?.previewImages?.[0]
  if (preview && typeof preview === 'object' && 'url' in preview) {
    const img = preview as { file?: File; url: string }
    if (img.file) {
      const res = await uploadFileToOSS(img.file)
      stylePayload.background = res.file_url || null
    } else {
      const url = String(img.url || '')
      if (BASE_IMG && url.startsWith(BASE_IMG)) {
        stylePayload.background = url.slice(BASE_IMG.length)
      } else if (url && !/^https?:\/\//i.test(url) && !url.startsWith('blob:') && !url.startsWith('data:')) {
        stylePayload.background = url
      } else {
        stylePayload.background = customStyle.value.background
      }
    }
  } else {
    stylePayload.background = null
  }
  return hasCommunityCustomStyle(stylePayload)
    ? serializeCommunityCustomStyle(stylePayload)
    : null
}

async function submit() {
  const name = form.value.book_name.trim()
  if (!name) {
    toast.add({ title: '请填写手账本名称', color: 'amber', icon: 'i-heroicons-exclamation-triangle' })
    return
  }
  loading.value = true
  try {
    const cover = await uploadCoverIfAny()
    const desc = form.value.book_desc.trim().slice(0, 80)
    const style = await resolveCustomStyleForSave()
    if (isEdit.value && props.book) {
      emit('updated', {
        book_id: props.book.book_id,
        book_name: name,
        book_cover: cover,
        book_desc: desc,
        custom_style: style,
      })
    } else {
      emit('created', {
        book_name: name,
        book_cover: cover,
        book_desc: desc,
        custom_style: style,
      })
    }
    open.value = false
    reset()
  } catch (e) {
    console.error(e)
    toast.add({
      title: isEdit.value ? '保存失败' : '创建失败',
      description: e instanceof Error ? e.message : '请稍后重试',
      color: 'red',
      icon: 'i-heroicons-exclamation-circle',
    })
  } finally {
    loading.value = false
  }
}
</script>

<style scoped>
/* 对齐 iOS ThemeConfig.default，供弹窗内 CSS 变量使用 */
.journal-book-page {
  --paper-bg: #fff0f3;
  --paper-sheet: #ffffff;
  --paper-dent: #f5f5f5;
  --ink-primary: #333333;
  --ink-secondary: #5c5c5c;
  --ink-muted: #999999;
  --border-paper: rgba(250, 162, 174, 0.28);
  --border-light: rgba(250, 162, 174, 0.14);
  --seal-red: #faa2ae;
  color: var(--ink-primary);
}

:global(.dark) .journal-book-page {
  --paper-bg: #2a1f22;
  --paper-sheet: #2c2c2e;
  --paper-dent: #1c1c1e;
  --ink-primary: rgba(255, 255, 255, 0.96);
  --ink-secondary: rgba(255, 255, 255, 0.82);
  --ink-muted: #c7c7cc;
  --border-paper: rgba(250, 162, 174, 0.22);
  --border-light: rgba(250, 162, 174, 0.12);
}

.journal-neu-modal {
  background-color: var(--paper-sheet);
  border: 1px solid var(--border-paper);
}

.journal-neu-modal-head {
  background: var(--paper-dent);
  border-bottom: 1px solid var(--border-light);
}

.journal-neu-modal-foot {
  background: var(--paper-dent);
  border-top: 1px solid var(--border-light);
}

.journal-book-input {
  color: var(--ink-primary);
  background: #f7f7f7;
  border: 1px solid rgba(0, 0, 0, 0.06);
}

.journal-book-input:focus {
  border-color: var(--primary-color, #faa2ae);
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--primary-color, #faa2ae) 35%, transparent);
}

.journal-book-textarea {
  border-radius: 1rem;
  line-height: 1.45;
}

:global(.dark) .journal-book-input {
  background: #3a3a3c;
  border-color: rgba(255, 255, 255, 0.14);
  color: rgba(255, 255, 255, 0.96);
}
</style>
