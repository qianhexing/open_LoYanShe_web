<template>
  <div
    :class="
      embedded
        ? ''
        : 'min-h-screen bg-gray-50 dark:bg-gray-900 py-8 px-4'
    "
  >
    <div :class="embedded ? '' : 'max-w-2xl mx-auto'">
      <!-- 表单 -->
      <div
        :class="
          embedded
            ? ''
            : 'bg-white dark:bg-gray-800 rounded-2xl p-2 shadow-lg border border-gray-200 dark:border-gray-700'
        "
      >
        <form @submit.prevent="handleSubmit" class="space-y-4">
          <!-- 标题输入 -->
          <div>
            <label class="mb-1.5 block text-xs font-medium text-gray-700 dark:text-gray-300">
              {{ $t('community.field_title') }} <span class="text-red-500">*</span>
            </label>
            <input
              v-model="formData.title"
              type="text"
              :placeholder="$t('community.title_placeholder')"
              required
              maxlength="100"
              class="w-full rounded-full border border-gray-200 bg-gray-50 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-pink-500 placeholder-gray-400 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-200"
            />
          </div>

          <!-- 富文本编辑器 -->
          <div>
            <label class="mb-1.5 block text-xs font-medium text-gray-700 dark:text-gray-300">
              {{ $t('community.field_content') }} <span class="text-red-500">*</span>
            </label>
            <QhxRichTextEditor
              v-model="formData.content"
              :placeholder="$t('community.content_placeholder')"
              :min-height="embedded ? editorMinHeightEmbedded : editorMinHeight"
              :max-height="embedded ? editorMaxHeightEmbedded : editorMaxHeight"
              :enable-image-upload="true"
              :enable-topic="false"
              :hash-insert-kinds="['library']"
              :enable-emoji="true"
              :enable-mention="true"
              :enable-internal-link="true"
              ref="richTextEditorRef"
            />
          </div>

          <!-- 图片选择 -->
          <div>
            <label class="mb-1.5 block text-xs font-medium text-gray-700 dark:text-gray-300">
              {{ $t('community.field_images') }}
              <span class="ml-1 text-[11px] font-normal text-gray-500">{{ $t('community.images_hint') }}</span>
            </label>
            <QhxImagePicker
              allow-live
              :multiple="true"
              :max="20"
              :initial-image-paths="initialImagePaths"
              @update:files="onUpdateFiles"
              ref="imagePickerRef"
            />
          </div>

          <!-- 帖子类型：放图片下方，紧凑单行 -->
          <div>
            <label class="mb-1 block text-xs font-medium text-gray-700 dark:text-gray-300">
              {{ $t('community.type_label') }}
            </label>
            <button
              type="button"
              class="group flex w-full items-center gap-2 rounded-full border border-gray-200 bg-gray-50/90 px-3 py-1.5 text-left outline-none transition hover:border-pink-300/95 hover:bg-white focus-visible:ring-2 focus-visible:ring-pink-400/55 dark:border-gray-600 dark:bg-gray-700/40 dark:hover:border-pink-500/35 dark:hover:bg-gray-700/90"
              :aria-label="$t('community.type_label') + '：' + currentTypeLabel"
              @click="openTypePicker($event)"
            >
              <div
                class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-qhx-primary/10 ring-1 ring-inset ring-qhx-primary/20"
              >
                <UIcon name="i-heroicons-tag" class="h-3.5 w-3.5 text-qhx-primary" />
              </div>
              <p class="min-w-0 flex-1 truncate text-xs font-medium text-gray-900 dark:text-gray-100">
                {{ currentTypeLabel }}
              </p>
              <UIcon
                name="i-heroicons-chevron-down"
                class="h-3.5 w-3.5 shrink-0 text-gray-400 group-hover:text-pink-500"
              />
            </button>
            <p
              v-if="showTradeTypeHint"
              class="mt-1.5 flex items-start gap-1 text-[11px] leading-relaxed text-amber-700 dark:text-amber-300/90"
            >
              <UIcon
                name="i-heroicons-exclamation-triangle"
                class="mt-0.5 h-3 w-3 shrink-0"
                aria-hidden="true"
              />
              <span>{{ $t('community.trade_type_hint') }}</span>
            </p>
          </div>

          <QhxSelect
            ref="typeSelectRef"
            :options="typeOptions"
            :default-value="defaultTypeForSelect"
            @select="onTypeSelect"
          />

          <!-- 谁能看到：紧凑单行 -->
          <div>
            <label class="mb-1 block text-xs font-medium text-gray-700 dark:text-gray-300">
              {{ $t('community.who_can_see') }}
            </label>
            <button
              type="button"
              class="group flex w-full items-center gap-2 rounded-full border border-gray-200 bg-gray-50/90 px-3 py-1.5 text-left outline-none transition hover:border-pink-300/95 hover:bg-white focus-visible:ring-2 focus-visible:ring-pink-400/55 dark:border-gray-600 dark:bg-gray-700/40 dark:hover:border-pink-500/35 dark:hover:bg-gray-700/90"
              :aria-label="$t('community.who_can_see_aria', { label: currentIsOpenDisplay.label, desc: currentIsOpenDisplay.desc })"
              @click="openIsOpenPicker($event)"
            >
              <div
                class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full"
                :class="isOpenUi.iconWrap"
              >
                <UIcon :name="isOpenUi.icon" class="h-3.5 w-3.5" :class="isOpenUi.iconClass" />
              </div>
              <p class="min-w-0 flex-1 truncate text-xs font-medium text-gray-900 dark:text-gray-100">
                {{ currentIsOpenDisplay.label }}
                <span class="ml-1 font-normal text-gray-500 dark:text-gray-400">{{ currentIsOpenDisplay.desc }}</span>
              </p>
              <UIcon
                name="i-heroicons-chevron-down"
                class="h-3.5 w-3.5 shrink-0 text-gray-400 group-hover:text-pink-500"
              />
            </button>
          </div>

          <QhxSelect
            ref="isOpenSelectRef"
            :options="isOpenSelectOptions"
            :default-value="defaultIsOpenForSelect"
            @select="onIsOpenSelect"
          />

          <!-- 自定义主题 -->
          <CommunityCustomStyleForm
            ref="customStyleFormRef"
            v-model="customStyle"
          />

          <!-- 按钮组 -->
          <div class="flex gap-3 pt-2">
            <button
              type="button"
              @click="handleCancel"
              class="flex-1 rounded-full bg-gray-100 px-4 py-2.5 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-200 dark:bg-gray-700 dark:text-gray-200 dark:hover:bg-gray-600"
            >
              {{ $t('common.cancel') }}
            </button>
            <button
              type="submit"
              :disabled="submitting || !formData.title.trim()"
              class="flex flex-1 items-center justify-center gap-2 rounded-full bg-qhx-primary px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-qhx-primaryHover disabled:cursor-not-allowed disabled:opacity-50"
            >
              <span v-if="submitting" class="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent"></span>
              <span>{{
                submitting
                  ? (isEditMode ? $t('community.saving') : $t('community.publishing'))
                  : (isEditMode ? $t('common.save') : $t('community.publish'))
              }}</span>
            </button>
          </div>
        </form>
      </div>
    </div>

    <!-- # 插图鉴功能提示：按版本号缓存，升版本后再弹 -->
    <QhxModal v-model="showHashTip" :z-index="220" :close-on-backdrop="true">
      <div
        class="w-[min(100vw-2rem,22rem)] rounded-2xl border border-pink-100 bg-white p-5 shadow-xl dark:border-pink-900/40 dark:bg-gray-800"
        role="dialog"
        :aria-label="$t('community.hash_tip_title')"
      >
        <div class="mb-3 flex items-start gap-3">
          <div
            class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-qhx-primary/10 ring-1 ring-inset ring-qhx-primary/20"
            aria-hidden="true"
          >
            <UIcon name="material-symbols:tag-rounded" class="h-5 w-5 text-qhx-primary" />
          </div>
          <div class="min-w-0 pt-0.5">
            <h3 class="text-sm font-semibold text-gray-900 dark:text-gray-100">
              {{ $t('community.hash_tip_title') }}
            </h3>
            <p class="mt-1.5 text-sm leading-relaxed text-gray-600 dark:text-gray-300">
              {{ $t('community.hash_tip_body') }}
            </p>
          </div>
        </div>
        <div class="flex justify-end">
          <button
            type="button"
            class="inline-flex items-center justify-center rounded-full bg-qhx-primary px-4 py-1.5 text-xs font-medium text-white hover:bg-qhx-primaryHover"
            @click="dismissHashTip"
          >
            {{ $t('community.hash_tip_got_it') }}
          </button>
        </div>
      </div>
    </QhxModal>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted, onUnmounted, defineAsyncComponent } from 'vue'
import QhxModal from '@/components/Qhx/Modal.vue'
import type QhxRichTextEditorType from '@/components/Qhx/RichTextEditor.vue'

/** 发帖壳与 tiptap 拆开，挂载 PostEditor 后再拉 RichTextEditor */
const QhxRichTextEditor = defineAsyncComponent(
  () => import('@/components/Qhx/RichTextEditor.vue'),
)

import {
  insertCommunity,
  insertCommunityForeign,
  updateCommunity,
  type CommunityInterface,
  type UpdateCommunityParams
} from '@/api/community'
import { useUserStore } from '@/stores/user'
import { useConfigStore } from '@/stores/config'
import type { Community } from '@/types/api'
import type QhxImagePicker from '@/components/Qhx/ImagePicker.vue'
import type { default as QhxSelect, optionsInterface } from '@/components/Qhx/Select.vue'
// biome-ignore lint/style/useImportType: Vue SFC 组件供模板与 InstanceType 使用
import CommunityCustomStyleForm from '@/components/community/CommunityCustomStyleForm.vue'
import { uploadImageOSS, uploadPairedLiveToOSS } from '@/utils/ossUpload'
import { normalizeRawImgPath } from '@/utils/communityLiveMedia'
import {
  parseCommunityCustomStyle,
  serializeCommunityCustomStyle,
  hasCommunityCustomStyle
} from '@/utils/communityCustomStyle'
import type { CommunityCustomStyle } from '@/utils/communityCustomStyle'
import {
  parseCommunityPostIsOpenValue,
  readCachedCommunityPostIsOpen,
  writeCachedCommunityPostIsOpen,
  shouldShowCommunityPostHashTip,
  markCommunityPostHashTipSeen
} from '@/utils/communityPost'

interface Props {
  userId?: number
  skipSummaryLink?: boolean
  /** 有值时为编辑已有帖子 */
  communityId?: number
  initialTitle?: string
  initialContent?: string
  initialImgList?: string | null
  /** 原帖 type，更新时回传 */
  initialType?: string
  /** 发帖成功后写入 community foreign；pk_type：0店铺 1实体店 2衣柜服饰 3搭配场景 4搭配清单 5合集考据 6茶会返图 7图鉴返图（详见 types/api CommunityForeign） */
  foreignPk?: { pk_id: number; pk_type: number } | null
  /** 社区内可见：0 正式居民可见，1 开放（默认），2 仅自己可见 */
  initialIsOpen?: number
  /**
   * 新增发帖时把「谁能看到」写入该 localStorage key，下次打开优先用缓存。
   * 编辑已有帖子不读写缓存。
   */
  persistIsOpenKey?: string
  /**
   * 嵌入模式（弹窗等）：去掉整页背景与外层卡片；取消不发 router.back；成功不发 router.push。
   */
  embedded?: boolean
  /** 嵌入模式下富文本最小高度 */
  editorMinHeightEmbedded?: number
  /** 嵌入模式下富文本最大高度 */
  editorMaxHeightEmbedded?: number
  /** 整页模式下富文本最小高度 */
  editorMinHeight?: number
  /** 整页模式下富文本最大高度 */
  editorMaxHeight?: number
  /** 编辑时初始 custom_style */
  initialCustomStyle?: Record<string, unknown> | string | null
}

const props = withDefaults(defineProps<Props>(), {
  userId: undefined,
  skipSummaryLink: false,
  communityId: undefined,
  initialTitle: '',
  initialContent: '',
  initialImgList: null,
  initialType: '日常交流',
  foreignPk: undefined,
  initialIsOpen: 1,
  persistIsOpenKey: undefined,
  embedded: false,
  editorMinHeightEmbedded: 220,
  editorMaxHeightEmbedded: 320,
  editorMinHeight: 300,
  editorMaxHeight: 400,
  initialCustomStyle: null
})

const DEFAULT_COMMUNITY_TYPE = '日常交流'
/** 非正式居民唯一可选类型 */
const NEWBIE_COMMUNITY_TYPE = '萌新报道'
/** 发帖页不展示的类型（含配置里的 IOS，不对 iOS 端单独开放） */
const HIDDEN_COMMUNITY_TYPES = new Set(['上新图透', '种草推广', 'IOS', 'ios', 'iOS'])
const FALLBACK_TYPE_OPTIONS: optionsInterface[] = [
  { label: '日常交流', value: DEFAULT_COMMUNITY_TYPE }
]

const configStore = useConfigStore()
const userStore = useUserStore()
const { t } = useI18n()

/** 与 userSpace / AI 一致：access_level >= 1 为正式居民 */
const isFormalResident = computed(() => (userStore.user?.access_level ?? 0) >= 1)

function isNewbieCommunityType(opt: { label?: string; value?: string | number }): boolean {
  return String(opt.value) === NEWBIE_COMMUNITY_TYPE || opt.label === NEWBIE_COMMUNITY_TYPE
}

function isHiddenCommunityType(opt: { label?: string; value?: string | number }): boolean {
  return HIDDEN_COMMUNITY_TYPES.has(String(opt.value)) || (opt.label != null && HIDDEN_COMMUNITY_TYPES.has(opt.label))
}

function isSelectableCommunityType(opt: { label?: string; value?: string | number }): boolean {
  if (isHiddenCommunityType(opt)) return false
  if (isFormalResident.value && isNewbieCommunityType(opt)) return false
  return true
}

function normalizeType(raw: string | undefined | null): string {
  if (!isFormalResident.value) return NEWBIE_COMMUNITY_TYPE
  const t = typeof raw === 'string' ? raw.trim() : ''
  if (t && isSelectableCommunityType({ value: t, label: t })) return t
  const fromConfig = configStore.config?.community_type?.find((item) =>
    isSelectableCommunityType(item)
  )?.value
  if (fromConfig) return fromConfig
  return DEFAULT_COMMUNITY_TYPE
}

const isOpenDisplayOptions = computed(() => [
  {
    value: 0 as const,
    label: t('community.is_open.resident'),
    desc: t('community.is_open.resident_desc'),
  },
  {
    value: 1 as const,
    label: t('community.is_open.open'),
    desc: t('community.is_open.open_desc'),
  },
  {
    value: 2 as const,
    label: t('community.is_open.private'),
    desc: t('community.is_open.private_desc'),
  },
])

const IS_OPEN_UI: Record<
  0 | 1 | 2,
  { icon: string; iconWrap: string; iconClass: string }
> = {
  0: {
    icon: 'i-heroicons-user-group',
    iconWrap:
      'bg-violet-500/[0.11] ring-1 ring-inset ring-violet-500/15 dark:bg-violet-400/10 dark:ring-violet-400/20',
    iconClass: 'text-violet-600 dark:text-violet-300'
  },
  1: {
    icon: 'i-heroicons-globe-alt',
    iconWrap:
      'bg-emerald-500/[0.11] ring-1 ring-inset ring-emerald-500/15 dark:bg-emerald-400/10 dark:ring-emerald-400/20',
    iconClass: 'text-emerald-600 dark:text-emerald-300'
  },
  2: {
    icon: 'i-heroicons-lock-closed',
    iconWrap:
      'bg-slate-500/[0.09] ring-1 ring-inset ring-slate-400/20 dark:bg-slate-400/10 dark:ring-slate-500/25',
    iconClass: 'text-slate-600 dark:text-slate-300'
  }
}

const isOpenSelectOptions = computed((): optionsInterface[] =>
  isOpenDisplayOptions.value.map((o) => ({
    label: o.label,
    value: o.value,
  })),
)

const isEditMode = computed(() => props.communityId != null && props.communityId > 0)

function normalizeInitialIsOpen(v: number | undefined): number {
  return parseCommunityPostIsOpenValue(v) ?? 1
}

function persistCreateIsOpen(value: number) {
  const key = props.persistIsOpenKey
  if (!key || isEditMode.value) return
  writeCachedCommunityPostIsOpen(key, value)
}

function resolveCreateIsOpen(): number {
  const key = props.persistIsOpenKey
  if (key && !isEditMode.value) {
    const cached = readCachedCommunityPostIsOpen(key)
    if (cached !== undefined) return cached
  }
  return normalizeInitialIsOpen(props.initialIsOpen)
}

const initialImagePaths = computed(() => {
  if (!props.initialImgList?.trim()) return undefined
  return props.initialImgList.split(',').map((s) => s.trim()).filter(Boolean)
})

const emit = defineEmits<{
  success: [value: Community]
  cancel: []
}>()

const toast = useToast()
const router = useRouter()

const submitting = ref(false)
const imagePickerRef = ref<InstanceType<typeof QhxImagePicker> | null>(null)
const richTextEditorRef = ref<InstanceType<typeof QhxRichTextEditorType> | null>(null)
const isOpenSelectRef = ref<InstanceType<typeof QhxSelect> | null>(null)
const typeSelectRef = ref<InstanceType<typeof QhxSelect> | null>(null)
const customStyleFormRef = ref<InstanceType<typeof CommunityCustomStyleForm> | null>(null)

const customStyle = ref<CommunityCustomStyle>(
  parseCommunityCustomStyle(props.initialCustomStyle)
)

const formData = ref({
  title: props.initialTitle,
  content: props.initialContent,
  is_open: resolveCreateIsOpen(),
  type: normalizeType(props.initialType)
})

function isTradeCommunityType(opt: { label?: string; value?: string | number }): boolean {
  return String(opt.value) === '出物收物' || opt.label === '出物收物'
}

/** 正式居民列表：「出物收物」固定第二 */
function orderFormalTypeOptions(opts: optionsInterface[]): optionsInterface[] {
  const trade = opts.find((o) => isTradeCommunityType(o))
  if (!trade) return opts
  const rest = opts.filter((o) => !isTradeCommunityType(o))
  if (rest.length === 0) return [trade]
  return [rest[0], trade, ...rest.slice(1)]
}

const typeOptions = computed((): optionsInterface[] => {
  const list = configStore.config?.community_type
  const base: optionsInterface[] = list?.length
    ? list.map((item) => ({
        label: item.label || item.value,
        value: item.value
      }))
    : FALLBACK_TYPE_OPTIONS

  // 非正式居民：仅萌新报道
  if (!isFormalResident.value) {
    const hit = base.find((o) => isNewbieCommunityType(o))
    return hit
      ? [hit]
      : [{ label: NEWBIE_COMMUNITY_TYPE, value: NEWBIE_COMMUNITY_TYPE }]
  }

  // 正式居民：去掉萌新报道、上新图透、种草推广；出物收物排第二
  let filtered = orderFormalTypeOptions(base.filter((o) => isSelectableCommunityType(o)))
  const current = formData.value.type
  if (
    current &&
    isSelectableCommunityType({ value: current, label: current }) &&
    !filtered.some((o) => String(o.value) === current)
  ) {
    filtered = orderFormalTypeOptions([{ label: current, value: current }, ...filtered])
  }
  return filtered.length ? filtered : FALLBACK_TYPE_OPTIONS
})

const showTradeTypeHint = computed(() =>
  typeOptions.value.some((o) => isTradeCommunityType(o))
)

const currentTypeLabel = computed(() => {
  const hit = typeOptions.value.find((o) => String(o.value) === formData.value.type)
  return hit?.label || formData.value.type || DEFAULT_COMMUNITY_TYPE
})

const defaultTypeForSelect = computed((): optionsInterface => {
  const hit = typeOptions.value.find((o) => String(o.value) === formData.value.type)
  return hit ?? typeOptions.value[0] ?? FALLBACK_TYPE_OPTIONS[0]
})

function openTypePicker(e: MouseEvent) {
  typeSelectRef.value?.showPicker(e)
}

function onTypeSelect(sel: optionsInterface | { label: string; value: string | number }) {
  formData.value.type = String(sel.value)
}

watch(
  typeOptions,
  (opts) => {
    const values = opts.map((o) => String(o.value))
    if (!values.includes(formData.value.type)) {
      formData.value.type = values[0] ?? normalizeType(null)
    }
  },
  { immediate: true }
)

const showHashTip = ref(false)
let hashTipTimer: ReturnType<typeof setTimeout> | null = null

function dismissHashTip() {
  markCommunityPostHashTipSeen()
  showHashTip.value = false
}

function scheduleHashTip() {
  if (!import.meta.client) return
  if (!shouldShowCommunityPostHashTip()) return
  if (hashTipTimer) clearTimeout(hashTipTimer)
  // 等发帖壳（弹窗/整页）先落稳再弹，避免叠层动画打架
  hashTipTimer = setTimeout(() => {
    hashTipTimer = null
    if (!shouldShowCommunityPostHashTip()) return
    showHashTip.value = true
  }, 480)
}

watch(showHashTip, (open, prev) => {
  // 点遮罩关闭时也写入版本缓存
  if (prev === true && open === false) {
    markCommunityPostHashTipSeen()
  }
})

onMounted(() => {
  void configStore.getConfig()
  scheduleHashTip()
})

onUnmounted(() => {
  if (hashTipTimer) {
    clearTimeout(hashTipTimer)
    hashTipTimer = null
  }
})

const defaultIsOpenForSelect = computed(
  (): optionsInterface =>
    isOpenSelectOptions.value.find((o) => Number(o.value) === formData.value.is_open)
    ?? isOpenSelectOptions.value[1]
)

const currentIsOpenDisplay = computed(() => {
  const v = formData.value.is_open
  const hit = isOpenDisplayOptions.value.find((o) => o.value === v)
  return hit ?? isOpenDisplayOptions.value[1]
})

const isOpenUi = computed(() => {
  const v = formData.value.is_open
  if (v === 0 || v === 1 || v === 2) return IS_OPEN_UI[v]
  return IS_OPEN_UI[1]
})

function openIsOpenPicker(e: MouseEvent) {
  isOpenSelectRef.value?.showPicker(e)
}

function onIsOpenSelect(sel: optionsInterface | { label: string; value: string }) {
  const v = sel.value
  const num = typeof v === 'number' ? v : Number(v)
  if (num === 0 || num === 1 || num === 2) {
    formData.value.is_open = num
    persistCreateIsOpen(num)
  }
}

watch(
  () =>
    [
      props.communityId,
      props.initialTitle,
      props.initialContent,
      props.initialIsOpen,
      props.initialType,
      props.initialCustomStyle
    ] as const,
  () => {
    if (!isEditMode.value) return
    formData.value.title = props.initialTitle
    formData.value.content = props.initialContent
    formData.value.is_open = normalizeInitialIsOpen(props.initialIsOpen)
    formData.value.type = normalizeType(props.initialType)
    customStyle.value = parseCommunityCustomStyle(props.initialCustomStyle)
  },
  { immediate: true }
)

watch(
  () => props.initialIsOpen,
  (v) => {
    if (isEditMode.value) return
    if (props.persistIsOpenKey) return
    formData.value.is_open = normalizeInitialIsOpen(v)
  }
)

watch(
  () => props.initialType,
  (v) => {
    if (isEditMode.value) return
    formData.value.type = normalizeType(v)
  }
)

type PickerUploadItem = {
  file?: File
  url?: string
  videoFile?: File
  videoUrl?: string
  kind?: 'image' | 'live'
}

// Upload & Submit Logic (Similar to before)
const fetchUpload = async (item: PickerUploadItem): Promise<string> => {
  try {
    if (item.kind === 'live' && item.videoFile && item.file) {
      return await uploadPairedLiveToOSS(item.videoFile, item.file)
    }
    if (item.kind === 'live' && item.videoUrl && !item.videoFile) {
      return normalizeRawImgPath(item.videoUrl)
    }
    return await uploadImageOSS({ file: item.file, url: item.url || '' })
  } catch (error) {
    console.error('图片上传失败:', error)
    throw error
  }
}

const onUpdateFiles = (files: File[]) => {
  if (imagePickerRef.value && imagePickerRef.value.previewImages.length > 9) {
    toast.add({
      title: t('community.max_images'),
      icon: 'i-heroicons-exclamation-circle',
      color: 'orange'
    })
    imagePickerRef.value.previewImages = imagePickerRef.value.previewImages.slice(0, 9)
  }
}

const handleCancel = () => {
  if (props.embedded) {
    emit('cancel')
    return
  }
  router.back()
}

const handleSubmit = async () => {
  if (!formData.value.title.trim()) {
    toast.add({
      title: t('community.enter_title'),
      icon: 'i-heroicons-exclamation-circle',
      color: 'orange'
    })
    return
  }

  if (!richTextEditorRef.value || richTextEditorRef.value.isEmpty) {
    toast.add({
      title: t('community.enter_content'),
      icon: 'i-heroicons-exclamation-circle',
      color: 'orange'
    })
    return
  }

  submitting.value = true

  try {
    const currentUserId = props.userId || userStore.user?.user_id
    if (!currentUserId) {
      toast.add({
        title: t('common.please_login'),
        icon: 'i-heroicons-exclamation-circle',
        color: 'red'
      })
      submitting.value = false
      return
    }

    let finalContent = richTextEditorRef.value.getContent()
    if (!props.skipSummaryLink) {
      const summaryLink = `<a href="lolitalibrary.com/yearlySummary?user_id=${currentUserId}">#2025年终总结</a>`
      finalContent = `${summaryLink}<br><br>${finalContent}`
    }

    let imgList: string[] = []
    if (imagePickerRef.value && imagePickerRef.value.previewImages.length > 0) {
      try {
        const uploadPromises = imagePickerRef.value.previewImages
          .filter((img): img is PickerUploadItem & { url: string } =>
            typeof img === 'object' && typeof img.url === 'string' && img.url.length > 0
          )
          .map(img => fetchUpload(img))
        imgList = await Promise.all(uploadPromises)
      } catch (error) {
        toast.add({
          title: t('community.upload_failed'),
          description: t('community.upload_retry'),
          icon: 'i-heroicons-x-circle',
          color: 'red'
        })
        submitting.value = false
        return
      }
    }

    // 自定义主题：上传背景图并格式化为 JSON 对象
    const stylePayload = { ...customStyle.value }
    const bgPicker = customStyleFormRef.value?.getBackgroundPicker()
    if (bgPicker?.previewImages.length) {
      const bgImg = bgPicker.previewImages[0]
      if (bgImg && typeof bgImg === 'object' && 'url' in bgImg) {
        try {
          stylePayload.background = await fetchUpload(bgImg as { file?: File; url: string })
        } catch {
          toast.add({
            title: t('community.bg_upload_failed'),
            description: t('community.upload_retry'),
            icon: 'i-heroicons-x-circle',
            color: 'red'
          })
          submitting.value = false
          return
        }
      }
    } else {
      stylePayload.background = null
    }

    const params: CommunityInterface = {
      title: formData.value.title,
      content: finalContent,
      type: isFormalResident.value
        ? (
            isSelectableCommunityType({ value: formData.value.type, label: formData.value.type })
              ? (formData.value.type || DEFAULT_COMMUNITY_TYPE)
              : normalizeType(null)
          )
        : NEWBIE_COMMUNITY_TYPE,
      img_list: imgList.length > 0 ? imgList.join() : null,
      is_open: formData.value.is_open,
      custom_style: hasCommunityCustomStyle(stylePayload)
        ? serializeCommunityCustomStyle(stylePayload)
        : undefined
    }

    let community: Community
    if (isEditMode.value && props.communityId) {
      const updateParams: UpdateCommunityParams = {
        ...params,
        community_id: props.communityId
      }
      community = await updateCommunity(updateParams)
      toast.add({
        title: t('community.save_success'),
        icon: 'i-heroicons-check-circle',
        color: 'green'
      })
      emit('success', community)
      if (!props.embedded) {
        router.push(`/community/detail/${props.communityId}`)
      }
    } else {
      community = await insertCommunity(params)
      persistCreateIsOpen(formData.value.is_open)
      const fk = props.foreignPk
      if (fk && Number.isFinite(fk.pk_id) && Number.isFinite(fk.pk_type)) {
        try {
          await insertCommunityForeign({
            pk_type: fk.pk_type,
            community_id: community.community_id,
            pk_id: fk.pk_id
          })
        } catch (foreignErr: unknown) {
          console.error('关联外键失败:', foreignErr)
          const msg = foreignErr instanceof Error ? foreignErr.message : t('community.foreign_link_manual')
          toast.add({
            title: t('community.foreign_link_failed'),
            description: msg,
            icon: 'i-heroicons-exclamation-triangle',
            color: 'orange'
          })
        }
      }
      toast.add({
        title: t('community.publish_success'),
        icon: 'i-heroicons-check-circle',
        color: 'green'
      })
      emit('success', community)
      if (!props.embedded) {
        router.push('/community')
      }
    }
  } catch (error: unknown) {
    console.error(isEditMode.value ? '保存失败:' : '发布失败:', error)
    const errorMessage = error instanceof Error ? error.message : t('common.retry')
    toast.add({
      title: isEditMode.value ? t('community.save_failed') : t('community.publish_failed'),
      description: errorMessage,
      icon: 'i-heroicons-x-circle',
      color: 'red'
    })
  } finally {
    submitting.value = false
  }
}
</script>
