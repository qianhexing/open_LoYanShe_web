<script setup lang="ts">
import { getTemplateOne } from '@/api/temeplate'
import type { TemplateInterface } from '@/types/api'
import { BASE_IMG } from '@/utils/ipConfig'
import {
  communityBackgroundImageCss,
  parseCommunityCustomStyle,
  type CommunityCustomStyle,
} from '@/utils/communityCustomStyle'
import { showToast } from '@/utils/qhxToast'

definePageMeta({
  ssr: false,
})

const { t } = useI18n()
const route = useRoute()
const router = useRouter()

const id = computed(() => Number.parseInt(String(route.params.id || ''), 10) || 0)
const loading = ref(true)
const errorMsg = ref('')
const detail = ref<TemplateInterface | null>(null)

function hexToRgba(color: string, opacity: number): string | null {
  const hex = color.trim()
  if (!/^#[0-9a-fA-F]{6}$/.test(hex)) return null
  const r = Number.parseInt(hex.slice(1, 3), 16)
  const g = Number.parseInt(hex.slice(3, 5), 16)
  const b = Number.parseInt(hex.slice(5, 7), 16)
  return `rgba(${r}, ${g}, ${b}, ${opacity})`
}

const stylePreview = computed((): CommunityCustomStyle =>
  parseCommunityCustomStyle(
    detail.value?.json_data as unknown as Record<string, unknown> | null | undefined,
  ),
)

const previewBgPath = computed(() => {
  const fromStyle = stylePreview.value.background?.trim()
  if (fromStyle) return fromStyle
  const cover = detail.value?.cover?.trim()
  return cover || null
})

const previewShellStyle = computed(() => {
  const s = stylePreview.value
  const back = s.backColor || '#f8fafc'
  const opacity = Number.isFinite(s.back_opacity) ? s.back_opacity : 1
  const colorLayer = hexToRgba(back, opacity) || back
  const bgPath = previewBgPath.value
  if (bgPath) {
    return {
      background: `linear-gradient(${colorLayer}, ${colorLayer}), url(${BASE_IMG}${bgPath}) ${communityBackgroundImageCss(s.back_mode)}`,
      backgroundPosition: 'center',
    }
  }
  return { background: colorLayer }
})

const previewTitleStyle = computed(() => ({
  color: stylePreview.value.fontColor || '#334155',
}))

const previewBtnStyle = computed(() => {
  const s = stylePreview.value
  return {
    backgroundColor: s.btnColor || 'var(--primary-color, #FF9EB5)',
    color: s.btnFontColor || '#ffffff',
  }
})

const isPrivate = computed(() => Number(detail.value?.is_private) === 1)

const pageTitle = computed(() =>
  detail.value?.title
    ? t('template.detail.page_title_named', { name: detail.value.title })
    : t('template.detail.page_title'),
)

async function loadDetail() {
  loading.value = true
  errorMsg.value = ''
  detail.value = null
  if (!id.value) {
    errorMsg.value = t('template.detail.invalid_id')
    loading.value = false
    return
  }
  try {
    detail.value = await getTemplateOne({ template_id: id.value })
  } catch (e: any) {
    errorMsg.value = e?.message || t('template.detail.load_failed')
  }
  loading.value = false
}

function goBack() {
  if (import.meta.client && window.history.length > 1) {
    router.back()
    return
  }
  router.push('/')
}

async function copyLink() {
  try {
    const { copyCurrentUrl } = useCopyCurrentUrl()
    await copyCurrentUrl()
    showToast({ title: t('template.detail.copy_success'), color: 'green' })
  } catch {
    showToast({ title: t('template.detail.copy_failed'), color: 'red' })
  }
}

onMounted(() => {
  void loadDetail()
})

watch(id, () => {
  void loadDetail()
})

useHead({
  title: pageTitle,
})
</script>

<template>
  <div class="min-h-[100dvh] bg-gray-50 dark:bg-gray-950">
    <div class="mx-auto max-w-lg px-4 pb-16 pt-4">
      <div class="mb-4 flex items-center justify-between gap-3">
        <button
          type="button"
          class="flex h-10 w-10 items-center justify-center rounded-full border border-gray-200 bg-white text-gray-700 shadow-sm transition hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200 dark:hover:bg-gray-700"
          :aria-label="t('template.detail.back')"
          @click="goBack"
        >
          <UIcon name="i-heroicons-arrow-left" class="h-5 w-5" />
        </button>
        <button
          type="button"
          class="inline-flex items-center gap-1.5 rounded-full border border-gray-200 bg-white px-3 py-2 text-xs font-medium text-gray-700 shadow-sm transition hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200 dark:hover:bg-gray-700"
          @click="copyLink"
        >
          <UIcon name="i-heroicons-link" class="h-4 w-4" />
          {{ t('template.detail.copy_link') }}
        </button>
      </div>

      <div v-if="loading" class="flex flex-col items-center justify-center py-24">
        <div class="h-10 w-10 animate-spin rounded-full border-4 border-pink-200 border-t-pink-500" />
        <p class="mt-3 text-sm text-gray-500 dark:text-gray-400">
          {{ t('template.detail.loading') }}
        </p>
      </div>

      <div
        v-else-if="errorMsg"
        class="rounded-2xl border border-red-200 bg-white px-4 py-10 text-center dark:border-red-900/40 dark:bg-gray-900"
      >
        <p class="text-sm text-red-500">{{ errorMsg }}</p>
        <button
          type="button"
          class="mt-4 rounded-full bg-pink-500 px-4 py-2 text-xs font-medium text-white"
          @click="loadDetail"
        >
          {{ t('template.detail.retry') }}
        </button>
      </div>

      <div v-else-if="detail" class="space-y-4">
        <div class="rounded-2xl border border-gray-200/80 bg-white p-4 shadow-sm dark:border-gray-700 dark:bg-gray-900">
          <div class="mb-3 flex flex-wrap items-center gap-2">
            <span
              class="inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-medium"
              :class="
                isPrivate
                  ? 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300'
                  : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
              "
            >
              {{ isPrivate ? t('template.detail.private') : t('template.detail.public') }}
            </span>
            <span class="text-[11px] text-gray-400 dark:text-gray-500">
              ID {{ detail.template_id }}
            </span>
          </div>
          <h1 class="text-xl font-semibold text-gray-900 dark:text-gray-50">
            {{ detail.title || t('template.detail.untitled') }}
          </h1>
          <p v-if="detail.user_id" class="mt-1 text-xs text-gray-500 dark:text-gray-400">
            {{ t('template.detail.author', { id: detail.user_id }) }}
          </p>
        </div>

        <div class="overflow-hidden rounded-2xl border border-gray-200/80 bg-white shadow-sm dark:border-gray-700 dark:bg-gray-900">
          <div class="border-b border-gray-100 px-4 py-2.5 dark:border-gray-800">
            <p class="text-xs font-medium text-gray-500 dark:text-gray-400">
              {{ t('template.detail.preview') }}
            </p>
          </div>
          <div class="relative aspect-[4/3] w-full" :style="previewShellStyle">
            <div class="relative z-[1] flex h-full flex-col justify-between p-4">
              <div>
                <p
                  class="text-base font-semibold leading-tight drop-shadow-sm"
                  :style="previewTitleStyle"
                >
                  {{ detail.title || t('community.style.preview_fallback') }}
                </p>
                <p
                  class="mt-1 line-clamp-3 text-sm leading-snug opacity-80"
                  :style="previewTitleStyle"
                >
                  {{ t('community.style.preview_body') }}
                </p>
              </div>
              <div class="flex items-center gap-2">
                <span
                  class="inline-flex items-center rounded-full px-3 py-1.5 text-xs font-medium shadow-sm"
                  :style="previewBtnStyle"
                >
                  {{ t('community.style.preview_btn') }}
                </span>
                <span
                  class="inline-flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold shadow-sm"
                  :style="previewBtnStyle"
                  aria-hidden="true"
                >
                  +
                </span>
              </div>
            </div>
          </div>
        </div>

        <div
          v-if="detail.cover"
          class="overflow-hidden rounded-2xl border border-gray-200/80 bg-white shadow-sm dark:border-gray-700 dark:bg-gray-900"
        >
          <div class="border-b border-gray-100 px-4 py-2.5 dark:border-gray-800">
            <p class="text-xs font-medium text-gray-500 dark:text-gray-400">
              {{ t('template.detail.cover') }}
            </p>
          </div>
          <img
            :src="`${BASE_IMG}${detail.cover}`"
            :alt="detail.title || t('template.detail.cover')"
            class="max-h-64 w-full object-contain bg-gray-50 dark:bg-gray-950"
            loading="lazy"
          >
        </div>
      </div>
    </div>
  </div>
</template>
