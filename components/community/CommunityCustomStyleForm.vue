<template>
  <div>
    <label class="mb-1 block text-xs font-medium text-gray-700 dark:text-gray-300">
      {{ t('community.style.title') }}
    </label>

    <div class="flex flex-wrap items-center gap-1.5">
      <button
        type="button"
        class="group flex min-w-0 flex-1 items-center gap-2 rounded-full border border-gray-200 bg-gray-50/90 px-3 py-1.5 text-left outline-none transition hover:border-pink-300/95 hover:bg-white focus-visible:ring-2 focus-visible:ring-pink-400/55 dark:border-gray-600 dark:bg-gray-700/40 dark:hover:border-pink-500/35 dark:hover:bg-gray-700/90"
        :aria-label="t('community.style.aria', { summary: summaryText })"
        @click="onMainClick"
      >
        <div
          class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full"
          :class="themeUi.iconWrap"
        >
          <UIcon :name="themeUi.icon" class="h-3.5 w-3.5" :class="themeUi.iconClass" />
        </div>
        <p class="min-w-0 flex-1 truncate text-xs font-medium text-gray-900 dark:text-gray-100">
          {{ summaryTitle }}
          <span class="ml-1 font-normal text-gray-500 dark:text-gray-400">{{ summaryText }}</span>
        </p>
        <UIcon
          name="i-heroicons-chevron-right"
          class="h-3.5 w-3.5 shrink-0 text-gray-400 group-hover:text-pink-500"
        />
      </button>

      <template v-if="styleSource !== 'none'">
        <button
          type="button"
          class="inline-flex shrink-0 items-center rounded-full border border-gray-200 bg-white px-2.5 py-1 text-[11px] font-medium text-gray-500 transition hover:border-red-200 hover:bg-red-50 hover:text-red-500 dark:border-gray-600 dark:bg-gray-700/50 dark:text-gray-400 dark:hover:bg-red-950/40 dark:hover:text-red-400"
          @click="clearAll"
        >
          {{ t('community.style.clear') }}
        </button>
        <button
          v-if="styleSource === 'custom'"
          type="button"
          class="inline-flex shrink-0 items-center rounded-full border border-gray-200 bg-white px-2.5 py-1 text-[11px] font-medium text-gray-700 transition hover:border-pink-300 hover:text-pink-600 dark:border-gray-600 dark:bg-gray-700/50 dark:text-gray-200 dark:hover:border-pink-500/35 dark:hover:text-pink-300"
          @click="openCustomModal"
        >
          {{ t('community.style.edit') }}
        </button>
        <button
          v-else
          type="button"
          class="inline-flex shrink-0 items-center rounded-full border border-gray-200 bg-white px-2.5 py-1 text-[11px] font-medium text-gray-700 transition hover:border-pink-300 hover:text-pink-600 dark:border-gray-600 dark:bg-gray-700/50 dark:text-gray-200 dark:hover:border-pink-500/35 dark:hover:text-pink-300"
          @click="openTemplateModal"
        >
          {{ t('community.style.change_template') }}
        </button>
      </template>
    </div>

    <!-- 选择：模版 or 自定义 -->
    <QhxModal v-model="showModeModal">
      <div
        class="flex w-[min(92vw,22rem)] flex-col overflow-hidden rounded-2xl border border-gray-200/60 bg-white shadow-2xl dark:border-gray-700/60 dark:bg-gray-800"
      >
        <div class="flex items-center justify-between gap-3 border-b border-gray-200 px-4 py-3 dark:border-gray-700">
          <div class="min-w-0">
            <h3 class="text-sm font-semibold text-gray-900 dark:text-gray-100">
              {{ t('community.style.choose_mode_title') }}
            </h3>
            <p class="mt-0.5 text-[11px] text-gray-500 dark:text-gray-400">
              {{ t('community.style.choose_mode_desc') }}
            </p>
          </div>
          <button
            type="button"
            class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-700"
            :aria-label="t('community.style.close')"
            @click="showModeModal = false"
          >
            <UIcon name="i-heroicons-x-mark" class="h-4 w-4" />
          </button>
        </div>
        <div class="space-y-2 p-3">
          <button
            type="button"
            class="flex w-full items-center gap-3 rounded-xl border border-gray-200 bg-gray-50 px-3 py-3 text-left transition hover:border-pink-300 hover:bg-white dark:border-gray-600 dark:bg-gray-700/40 dark:hover:border-pink-500/35 dark:hover:bg-gray-700/80"
            @click="onPickModeTemplate"
          >
            <div class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-qhx-primary/10 ring-1 ring-inset ring-qhx-primary/20">
              <UIcon name="i-heroicons-squares-2x2" class="h-4 w-4 text-qhx-primary" />
            </div>
            <div class="min-w-0 flex-1">
              <p class="text-sm font-medium text-gray-900 dark:text-gray-100">
                {{ t('community.style.choose_template') }}
              </p>
              <p class="mt-0.5 text-[11px] text-gray-500 dark:text-gray-400">
                {{ t('community.style.pick_template_desc') }}
              </p>
            </div>
            <UIcon name="i-heroicons-chevron-right" class="h-4 w-4 shrink-0 text-gray-400" />
          </button>
          <button
            type="button"
            class="flex w-full items-center gap-3 rounded-xl border border-gray-200 bg-gray-50 px-3 py-3 text-left transition hover:border-pink-300 hover:bg-white dark:border-gray-600 dark:bg-gray-700/40 dark:hover:border-pink-500/35 dark:hover:bg-gray-700/80"
            @click="onPickModeCustom"
          >
            <div class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-500/10 ring-1 ring-inset ring-slate-400/20">
              <UIcon name="i-heroicons-paint-brush" class="h-4 w-4 text-slate-600 dark:text-slate-300" />
            </div>
            <div class="min-w-0 flex-1">
              <p class="text-sm font-medium text-gray-900 dark:text-gray-100">
                {{ t('community.style.choose_custom') }}
              </p>
              <p class="mt-0.5 text-[11px] text-gray-500 dark:text-gray-400">
                {{ t('community.style.choose_custom_desc') }}
              </p>
            </div>
            <UIcon name="i-heroicons-chevron-right" class="h-4 w-4 shrink-0 text-gray-400" />
          </button>
        </div>
      </div>
    </QhxModal>

    <!-- 模版列表：定高，兼顾底部 Tab / safe inset -->
    <QhxModal v-model="showTemplateModal" :bottom-inset="tabBarInsetPx">
      <div
        class="flex w-[96vw] max-w-lg flex-col overflow-hidden rounded-2xl border border-gray-200/60 bg-white shadow-2xl dark:border-gray-700/60 dark:bg-gray-800"
        :style="templateModalPanelStyle"
      >
        <div class="flex flex-shrink-0 items-center justify-between gap-2 border-b border-gray-200 px-3 py-2.5 dark:border-gray-700">
          <div class="min-w-0 flex-1">
            <h3 class="text-sm font-semibold text-gray-900 dark:text-gray-100">
              {{ t('community.style.pick_template_title') }}
            </h3>
            <p class="mt-0.5 text-[11px] text-gray-500 dark:text-gray-400">
              {{ t('community.style.pick_template_desc') }}
            </p>
          </div>
          <button
            type="button"
            class="mr-1 inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition"
            :class="
              templateMineOnly
                ? 'border-pink-400 bg-pink-50 text-pink-700 dark:border-pink-500/50 dark:bg-pink-950/40 dark:text-pink-200'
                : 'border-gray-200 bg-white text-gray-600 dark:border-gray-600 dark:bg-gray-700/50 dark:text-gray-300'
            "
            @click="templateMineOnly = !templateMineOnly"
          >
            <UIcon
              :name="templateMineOnly ? 'i-heroicons-user-solid' : 'i-heroicons-user'"
              class="h-3.5 w-3.5"
            />
            {{ t('template.mine_only') }}
          </button>
          <button
            type="button"
            class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-700"
            :aria-label="t('community.style.close')"
            @click="showTemplateModal = false"
          >
            <UIcon name="i-heroicons-x-mark" class="h-4 w-4" />
          </button>
        </div>
        <div class="flex min-h-0 flex-1 flex-col overflow-hidden px-2 pb-2 pt-1">
          <TemplateList
            v-if="showTemplateModal"
            compact
            :pk-type="templatePkType"
            :mine-only="templateMineOnly"
            @choose="onChooseTemplate"
          />
        </div>
      </div>
    </QhxModal>

    <!-- 自定义设置 -->
    <QhxModal v-model="showCustomModal">
      <div
        class="flex max-h-[85vh] w-[96vw] max-w-lg flex-col overflow-hidden rounded-2xl border border-gray-200/60 bg-white shadow-2xl dark:border-gray-700/60 dark:bg-gray-800"
      >
        <div class="flex flex-shrink-0 items-center justify-between gap-3 border-b border-gray-200 px-4 py-3 dark:border-gray-700">
          <div class="min-w-0">
            <h3 class="text-sm font-semibold text-gray-900 dark:text-gray-100">
              {{ t('community.style.custom_settings_title') }}
            </h3>
            <p class="mt-0.5 text-[11px] text-gray-500 dark:text-gray-400">
              {{ t('community.style.custom_settings_desc') }}
            </p>
          </div>
          <button
            type="button"
            class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-700"
            :aria-label="t('community.style.close')"
            @click="closeCustomModal"
          >
            <UIcon name="i-heroicons-x-mark" class="h-4 w-4" />
          </button>
        </div>

        <div class="min-h-0 flex-1 space-y-3 overflow-y-auto p-3">
          <div>
            <label class="mb-1 block text-xs font-medium text-gray-700 dark:text-gray-300">
              {{ t('community.style.background') }}
              <span class="ml-1 text-[11px] font-normal text-gray-500 dark:text-gray-400">{{ resolvedBackgroundHint }}</span>
            </label>
            <QhxImagePicker
              ref="backgroundPickerRef"
              :multiple="false"
              @update:files="onBackgroundFiles"
            />
          </div>

          <div>
            <label class="mb-1 block text-xs font-medium text-gray-700 dark:text-gray-300">
              {{ t('community.style.back_mode_label') }}
            </label>
            <div class="flex flex-wrap gap-1.5">
              <button
                v-for="opt in backModeOptions"
                :key="String(opt.value)"
                type="button"
                class="rounded-full border px-2.5 py-1 text-xs font-medium transition"
                :class="
                  model.back_mode === opt.value
                    ? 'border-pink-400 bg-pink-50 text-pink-700 dark:border-pink-500/50 dark:bg-pink-950/40 dark:text-pink-200'
                    : 'border-gray-200 bg-white text-gray-600 hover:border-pink-200 hover:text-pink-600 dark:border-gray-600 dark:bg-gray-700/50 dark:text-gray-300 dark:hover:border-pink-500/35'
                "
                @click="model.back_mode = opt.value"
              >
                {{ opt.label }}
              </button>
            </div>
          </div>

          <div v-for="field in colorFields" :key="field.key">
            <label class="mb-1 block text-xs font-medium text-gray-700 dark:text-gray-300">
              {{ field.label }}
              <span class="ml-1 text-[11px] font-normal text-gray-500 dark:text-gray-400">{{ field.hint }}</span>
            </label>
            <div class="flex flex-wrap items-center gap-1.5">
              <div
                v-if="model[field.key]"
                class="relative inline-flex items-center gap-1.5 rounded-full border border-gray-200 bg-white py-1 pl-1 pr-1.5 dark:border-gray-600 dark:bg-gray-700/50"
              >
                <div
                  class="h-5 w-5 shrink-0 rounded-full border border-white ring-1 ring-gray-200 dark:border-gray-700 dark:ring-gray-600"
                  :style="{ background: model[field.key]! }"
                />
                <span class="max-w-[6rem] truncate font-mono text-[11px] uppercase text-gray-600 dark:text-gray-300">
                  {{ model[field.key] }}
                </span>
                <button
                  type="button"
                  class="flex h-5 w-5 items-center justify-center rounded-full text-gray-400 transition-colors hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-950/40"
                  :aria-label="t('community.style.clear_field', { label: field.label })"
                  @click="model[field.key] = null"
                >
                  <UIcon name="i-heroicons-x-mark" class="h-3 w-3" />
                </button>
              </div>
              <span v-else class="text-[11px] text-gray-400 dark:text-gray-500">{{ t('community.style.unset') }}</span>
              <button
                type="button"
                class="inline-flex items-center gap-1 rounded-full border border-gray-200 bg-white px-2.5 py-1 text-xs font-medium text-gray-700 transition hover:border-pink-300 hover:text-pink-600 dark:border-gray-600 dark:bg-gray-700/50 dark:text-gray-200 dark:hover:border-pink-500/35 dark:hover:text-pink-300"
                @click="showColorPicker(field.key)"
              >
                <UIcon name="i-heroicons-swatch" class="h-3.5 w-3.5" />
                {{ model[field.key] ? t('community.style.change_color') : t('community.style.pick_color') }}
              </button>
            </div>
          </div>

          <div>
            <label class="mb-1 block text-xs font-medium text-gray-700 dark:text-gray-300">
              {{ t('community.style.opacity') }}
              <span class="ml-1 text-[11px] font-normal text-gray-500 dark:text-gray-400">
                {{ model.back_opacity.toFixed(1) }}
              </span>
            </label>
            <div
              class="flex items-center gap-2 rounded-full border border-gray-200 bg-white px-2.5 py-1.5 dark:border-gray-600 dark:bg-gray-700/50"
            >
              <UIcon name="i-heroicons-eye" class="h-3.5 w-3.5 shrink-0 text-gray-400" />
              <input
                v-model.number="model.back_opacity"
                type="range"
                min="0"
                max="1"
                step="0.1"
                class="custom-style-range flex-1"
              />
              <span class="w-7 shrink-0 text-right text-[11px] font-semibold tabular-nums text-gray-600 dark:text-gray-300">
                {{ Math.round(model.back_opacity * 100) }}%
              </span>
            </div>
          </div>
        </div>

        <div class="flex flex-shrink-0 gap-2 border-t border-gray-200 px-3 py-2.5 dark:border-gray-700">
          <button
            type="button"
            class="inline-flex flex-1 items-center justify-center gap-1 rounded-full border border-gray-200 bg-white px-4 py-2 text-xs font-medium text-gray-600 disabled:opacity-50 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-200"
            :disabled="!canSaveAsTemplate || savingTemplate"
            @click="openSaveTemplateModal"
          >
            <UIcon name="i-heroicons-bookmark" class="h-3.5 w-3.5" />
            {{ t('community.style.save_as_template') }}
          </button>
          <button
            type="button"
            class="inline-flex flex-1 items-center justify-center rounded-full bg-qhx-primary px-4 py-2 text-xs font-medium text-white hover:bg-qhx-primaryHover disabled:opacity-50"
            :disabled="savingTemplate"
            @click="closeCustomModal"
          >
            {{ t('community.style.done') }}
          </button>
        </div>
      </div>
    </QhxModal>

    <!-- 保存为模版：单独弹层（标题 + 是否仅自己可见） -->
    <QhxModal
      v-model="showSaveTemplateModal"
      :bottom-inset="tabBarInsetPx"
      :z-index="320"
      :close-on-backdrop="!savingTemplate"
      @close="onSaveTemplateModalClose"
    >
      <div
        class="w-[min(92vw,22rem)] overflow-hidden rounded-2xl border border-gray-200/60 bg-white shadow-2xl dark:border-gray-700/60 dark:bg-gray-800"
      >
        <div class="flex items-center justify-between gap-3 border-b border-gray-200 px-4 py-3 dark:border-gray-700">
          <h3 class="text-sm font-semibold text-gray-900 dark:text-gray-100">
            {{ t('community.style.save_as_template_title') }}
          </h3>
          <button
            type="button"
            class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-700"
            :aria-label="t('community.style.close')"
            :disabled="savingTemplate"
            @click="cancelSaveTemplate"
          >
            <UIcon name="i-heroicons-x-mark" class="h-4 w-4" />
          </button>
        </div>
        <div class="space-y-3 p-4">
          <div>
            <label class="mb-1 block text-xs font-medium text-gray-700 dark:text-gray-300">
              {{ t('community.style.template_name') }}
            </label>
            <input
              v-model="saveTemplateTitle"
              type="text"
              maxlength="32"
              :placeholder="t('community.style.template_name_placeholder')"
              class="w-full rounded-full border border-gray-200 bg-gray-50 px-3.5 py-2 text-sm outline-none focus:ring-2 focus:ring-pink-400/50 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100"
              :disabled="savingTemplate"
              @keydown.enter.prevent="confirmSaveTemplate"
            >
          </div>
          <button
            type="button"
            class="flex w-full items-center justify-between gap-2 rounded-full border border-gray-200 bg-gray-50 px-3.5 py-2 text-left transition dark:border-gray-600 dark:bg-gray-700/50"
            :disabled="savingTemplate"
            @click="saveTemplatePublic = !saveTemplatePublic"
          >
            <div class="min-w-0">
              <p class="text-xs font-medium text-gray-700 dark:text-gray-200">
                {{ t('community.style.template_is_public') }}
              </p>
              <p class="mt-0.5 text-[11px] text-gray-500 dark:text-gray-400">
                {{
                  saveTemplatePublic
                    ? t('community.style.template_status_public')
                    : t('community.style.template_status_private')
                }}
              </p>
            </div>
            <span
              class="inline-flex h-5 w-9 shrink-0 items-center rounded-full px-0.5 transition"
              :class="saveTemplatePublic ? 'bg-qhx-primary' : 'bg-gray-300 dark:bg-gray-600'"
            >
              <span
                class="h-4 w-4 rounded-full bg-white shadow transition"
                :class="saveTemplatePublic ? 'translate-x-4' : 'translate-x-0'"
              />
            </span>
          </button>
        </div>
        <div class="flex gap-2 border-t border-gray-200 px-3 py-2.5 dark:border-gray-700">
          <button
            type="button"
            class="inline-flex flex-1 items-center justify-center rounded-full border border-gray-200 bg-white px-4 py-2 text-xs font-medium text-gray-600 disabled:opacity-50 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-200"
            :disabled="savingTemplate"
            @click="cancelSaveTemplate"
          >
            {{ t('common.cancel') }}
          </button>
          <button
            type="button"
            class="inline-flex flex-1 items-center justify-center gap-1 rounded-full bg-qhx-primary px-4 py-2 text-xs font-medium text-white hover:bg-qhx-primaryHover disabled:opacity-50"
            :disabled="savingTemplate || !saveTemplateTitle.trim()"
            @click="confirmSaveTemplate"
          >
            <span
              v-if="savingTemplate"
              class="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent"
            />
            {{ savingTemplate ? t('community.style.saving_template') : t('community.style.save_template_btn') }}
          </button>
        </div>
      </div>
    </QhxModal>

    <ClientOnly>
      <QhxColorPicker ref="btnColorPickerRef" @choose="(c: string) => (model.btnColor = c)" />
      <QhxColorPicker ref="btnFontColorPickerRef" @choose="(c: string) => (model.btnFontColor = c)" />
      <QhxColorPicker ref="fontColorPickerRef" @choose="(c: string) => (model.fontColor = c)" />
      <QhxColorPicker ref="backColorPickerRef" @choose="(c: string) => (model.backColor = c)" />
    </ClientOnly>
  </div>
</template>

<script setup lang="ts">
import { ref, watch, nextTick, computed, onMounted } from 'vue'
import type { TemplateInterface } from '@/types/api'
import QhxModal from '@/components/Qhx/Modal.vue'
import TemplateList from '@/components/Template/TemplateList.vue'
import type QhxImagePicker from '@/components/Qhx/ImagePicker.vue'
import type QhxColorPicker from '@/components/Qhx/ColorPicker.vue'
import { BASE_IMG } from '@/utils/ipConfig'
import { showToast } from '@/utils/qhxToast'
import { uploadImageOSS } from '@/utils/ossUpload'
import { insertTemplate } from '@/api/temeplate'
import { useConfigStore } from '@/stores/config'
import {
  createDefaultCommunityCustomStyle,
  hasCommunityCustomStyle,
  parseCommunityCustomStyleFromTemplateJsonData,
  serializeCommunityCustomStyle,
  type CommunityCustomStyle
} from '@/utils/communityCustomStyle'

const { t } = useI18n()
const configStore = useConfigStore()

const props = withDefaults(
  defineProps<{
    /** 背景图说明文案 */
    backgroundHint?: string
    /** 主题模版 pk_type */
    templatePkType?: number
  }>(),
  {
    backgroundHint: '',
    templatePkType: 1,
  }
)

const resolvedBackgroundHint = computed(
  () => props.backgroundHint || t('community.style.background_hint'),
)

/** iOS Tab 内嵌：底部留白 */
const tabBarInsetPx = computed(() => {
  const n = Number(configStore.tabBarHeight || 0)
  return Number.isFinite(n) && n > 0 ? n : 0
})

/** 选择模版弹窗写死高度，扣掉底部 Tab / safe inset */
const templateModalPanelStyle = computed(() => {
  const inset = tabBarInsetPx.value
  const h =
    inset > 0
      ? `calc(80dvh - ${inset}px)`
      : '80dvh'
  return {
    height: h,
    maxHeight: h,
  }
})

const model = defineModel<CommunityCustomStyle>({ required: true })

type StyleSource = 'none' | 'template' | 'custom'

const styleSource = ref<StyleSource>('none')
const showModeModal = ref(false)
const showTemplateModal = ref(false)
const showCustomModal = ref(false)
const showSaveTemplateModal = ref(false)
const templateMineOnly = ref(false)
const selectedTemplateTitle = ref<string | null>(null)
/** 弹窗关闭后仍保留，供发帖上传读取 */
const bgPreviewImages = ref<{ url: string; file?: File }[]>([])

const saveTemplateTitle = ref('')
/** 是否公开；默认私有 */
const saveTemplatePublic = ref(false)
const savingTemplate = ref(false)
/** 取消保存时是否回到自定义设置弹窗 */
const reopenCustomAfterSaveCancel = ref(false)
/** 本次保存已成功，关闭保存弹窗时不要回自定义 */
const saveTemplateSucceeded = ref(false)

const canSaveAsTemplate = computed(
  () => hasCommunityCustomStyle(model.value) || bgPreviewImages.value.length > 0,
)

const backgroundPickerRef = ref<InstanceType<typeof QhxImagePicker> | null>(null)
const btnColorPickerRef = ref<InstanceType<typeof QhxColorPicker> | null>(null)
const btnFontColorPickerRef = ref<InstanceType<typeof QhxColorPicker> | null>(null)
const fontColorPickerRef = ref<InstanceType<typeof QhxColorPicker> | null>(null)
const backColorPickerRef = ref<InstanceType<typeof QhxColorPicker> | null>(null)

type ColorKey = 'btnColor' | 'btnFontColor' | 'fontColor' | 'backColor'

const backModeOptions = computed(() => [
  { label: t('community.style.back_mode.tile'), value: 'tile' as const },
  { label: t('community.style.back_mode.cover'), value: 'cover' as const },
  { label: t('community.style.back_mode.contain'), value: 'contain' as const },
])

const colorFields = computed(() => [
  { key: 'btnColor' as const, label: t('community.style.btn_color'), hint: t('community.style.btn_color_hint') },
  { key: 'btnFontColor' as const, label: t('community.style.btn_font_color'), hint: t('community.style.btn_font_color_hint') },
  { key: 'fontColor' as const, label: t('community.style.font_color'), hint: t('community.style.font_color_hint') },
  { key: 'backColor' as const, label: t('community.style.back_color'), hint: t('community.style.back_color_hint') },
])

const hasConfig = computed(() => hasCommunityCustomStyle(model.value))

const summaryTitle = computed(() => {
  if (styleSource.value === 'template' && selectedTemplateTitle.value) {
    return selectedTemplateTitle.value
  }
  if (styleSource.value === 'custom' || hasConfig.value) {
    return t('community.style.custom_label')
  }
  return t('community.style.default')
})

const summaryText = computed(() => {
  if (styleSource.value === 'template' && selectedTemplateTitle.value) {
    return t('community.style.template_prefix', { name: selectedTemplateTitle.value })
  }
  if (styleSource.value === 'custom' || hasConfig.value) {
    const parts: string[] = []
    if (model.value.background) parts.push(t('community.style.part.background'))
    if (model.value.backColor) parts.push(t('community.style.part.back_color'))
    if (model.value.fontColor) parts.push(t('community.style.part.font_color'))
    if (model.value.btnColor) parts.push(t('community.style.part.btn_color'))
    return parts.length ? parts.join(' · ') : t('community.style.adjusted')
  }
  return t('community.style.expand_hint')
})

const themeUi = computed(() => {
  if (styleSource.value !== 'none' || hasConfig.value) {
    return {
      icon: styleSource.value === 'template' ? 'i-heroicons-squares-2x2' : 'i-heroicons-swatch',
      iconWrap:
        'bg-pink-500/[0.11] ring-1 ring-inset ring-pink-500/15 dark:bg-pink-400/10 dark:ring-pink-400/20',
      iconClass: 'text-pink-600 dark:text-pink-300',
    }
  }
  return {
    icon: 'i-heroicons-paint-brush',
    iconWrap:
      'bg-slate-500/[0.09] ring-1 ring-inset ring-slate-400/20 dark:bg-slate-400/10 dark:ring-slate-500/25',
    iconClass: 'text-slate-600 dark:text-slate-300',
  }
})

function syncSourceFromModel() {
  if (selectedTemplateTitle.value) {
    styleSource.value = 'template'
    return
  }
  if (hasCommunityCustomStyle(model.value)) {
    styleSource.value = 'custom'
    return
  }
  styleSource.value = 'none'
}

function onMainClick() {
  if (styleSource.value === 'none') {
    showModeModal.value = true
    return
  }
  // 已配置：主按钮仍可重新选方式
  showModeModal.value = true
}

function onPickModeTemplate() {
  showModeModal.value = false
  openTemplateModal()
}

function onPickModeCustom() {
  showModeModal.value = false
  selectedTemplateTitle.value = null
  styleSource.value = 'custom'
  openCustomModal()
}

function openTemplateModal() {
  templateMineOnly.value = false
  showTemplateModal.value = true
}

function openCustomModal() {
  showCustomModal.value = true
  nextTick(() => hydrateBackgroundPicker())
}

function syncBgFromPicker() {
  const imgs = backgroundPickerRef.value?.previewImages
  if (!imgs) return
  bgPreviewImages.value = imgs.map((img) => ({
    url: img.url,
    file: img.file,
  }))
}

function closeCustomModal() {
  syncBgFromPicker()
  if (hasCommunityCustomStyle(model.value) || bgPreviewImages.value.length > 0) {
    styleSource.value = 'custom'
    selectedTemplateTitle.value = null
  } else if (!selectedTemplateTitle.value) {
    styleSource.value = 'none'
  }
  showCustomModal.value = false
}

function hydrateBackgroundPicker() {
  const picker = backgroundPickerRef.value
  if (!picker) return
  if (bgPreviewImages.value.length > 0) {
    picker.previewImages = bgPreviewImages.value.map((img) => ({
      url: img.url,
      file: img.file as File,
    }))
    return
  }
  const path = model.value.background
  if (path) {
    picker.previewImages = [{ url: BASE_IMG + path, file: undefined as unknown as File }]
    bgPreviewImages.value = [{ url: BASE_IMG + path }]
  }
}

function showColorPicker(key: ColorKey) {
  const current = model.value[key]
  switch (key) {
    case 'btnColor':
      btnColorPickerRef.value?.showModel(undefined, current)
      break
    case 'btnFontColor':
      btnFontColorPickerRef.value?.showModel(undefined, current)
      break
    case 'fontColor':
      fontColorPickerRef.value?.showModel(undefined, current)
      break
    case 'backColor':
      backColorPickerRef.value?.showModel(undefined, current)
      break
  }
}

function onBackgroundFiles(files: File[]) {
  nextTick(() => {
    syncBgFromPicker()
    // 新选背景图时，透明度默认 80%（回显已有图不改）
    if ((files?.length ?? 0) > 0) {
      model.value.back_opacity = 0.8
    }
  })
}

function openSaveTemplateModal() {
  syncBgFromPicker()
  if (!canSaveAsTemplate.value) {
    showToast({ title: t('community.style.save_template_empty'), color: 'amber' })
    return
  }
  if (!saveTemplateTitle.value.trim()) {
    saveTemplateTitle.value = selectedTemplateTitle.value?.trim() || ''
  }
  saveTemplatePublic.value = false
  saveTemplateSucceeded.value = false
  reopenCustomAfterSaveCancel.value = true
  // 先关自定义，再弹保存层，避免嵌套模态被挡住
  showCustomModal.value = false
  nextTick(() => {
    showSaveTemplateModal.value = true
  })
}

function cancelSaveTemplate() {
  if (savingTemplate.value) return
  showSaveTemplateModal.value = false
}

function onSaveTemplateModalClose() {
  if (savingTemplate.value) return
  if (saveTemplateSucceeded.value) {
    saveTemplateSucceeded.value = false
    reopenCustomAfterSaveCancel.value = false
    return
  }
  if (reopenCustomAfterSaveCancel.value) {
    reopenCustomAfterSaveCancel.value = false
    nextTick(() => openCustomModal())
  }
}

/** 背景图：有本地文件则上传，否则尽量还原为相对路径 */
async function resolveBackgroundPathForSave(): Promise<string | null> {
  syncBgFromPicker()
  const img = bgPreviewImages.value[0]
  if (!img) return model.value.background || null
  if (img.file) {
    return await uploadImageOSS({ file: img.file, url: img.url || '' })
  }
  const url = String(img.url || '')
  if (!url) return model.value.background || null
  if (BASE_IMG && url.startsWith(BASE_IMG)) {
    return url.slice(BASE_IMG.length)
  }
  if (/^https?:\/\//i.test(url) || url.startsWith('blob:') || url.startsWith('data:')) {
    return model.value.background || null
  }
  return url
}

async function confirmSaveTemplate() {
  const title = saveTemplateTitle.value.trim()
  if (!title || savingTemplate.value) return
  savingTemplate.value = true
  try {
    const background = await resolveBackgroundPathForSave()
    const stylePayload: CommunityCustomStyle = {
      ...model.value,
      background,
    }
    if (!hasCommunityCustomStyle(stylePayload) && !background) {
      showToast({ title: t('community.style.save_template_empty'), color: 'amber' })
      return
    }
    model.value = stylePayload
    if (background) {
      bgPreviewImages.value = [{ url: BASE_IMG + background }]
    }
    const created = await insertTemplate({
      title: title.slice(0, 32),
      pk_type: props.templatePkType,
      json_data: serializeCommunityCustomStyle(stylePayload),
      cover: background || '',
      is_private: saveTemplatePublic.value ? 0 : 1,
      is_free: 1,
    })
    selectedTemplateTitle.value = created?.title || title
    styleSource.value = 'template'
    saveTemplateSucceeded.value = true
    reopenCustomAfterSaveCancel.value = false
    showSaveTemplateModal.value = false
    showToast({
      title: t('community.style.save_template_success'),
      description: selectedTemplateTitle.value,
      color: 'green',
    })
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : t('community.style.save_template_failed')
    showToast({
      title: t('community.style.save_template_failed'),
      description: msg,
      color: 'red',
    })
  } finally {
    savingTemplate.value = false
  }
}

function onChooseTemplate(item: TemplateInterface) {
  try {
    model.value = parseCommunityCustomStyleFromTemplateJsonData(item.json_data)
    selectedTemplateTitle.value = item.title
    styleSource.value = 'template'
    showTemplateModal.value = false
    // 模版带背景路径时同步预览缓存
    const path = model.value.background
    bgPreviewImages.value = path ? [{ url: BASE_IMG + path }] : []
    showToast({
      title: t('community.style.template_applied'),
      description: item.title,
      color: 'green',
    })
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : t('community.style.template_invalid')
    showToast({
      title: t('community.style.template_load_failed'),
      description: msg,
      color: 'red',
    })
  }
}

function clearAll() {
  reset()
}

watch(
  () => model.value.background,
  (path) => {
    if (!path) return
    if (bgPreviewImages.value.length === 0) {
      bgPreviewImages.value = [{ url: BASE_IMG + path }]
    }
    nextTick(() => {
      if (showCustomModal.value && backgroundPickerRef.value) {
        hydrateBackgroundPicker()
      }
    })
  },
)

watch(
  () => hasConfig.value,
  () => {
    if (styleSource.value === 'none' && hasConfig.value && !selectedTemplateTitle.value) {
      styleSource.value = 'custom'
    }
  },
)

onMounted(() => {
  syncSourceFromModel()
  const path = model.value.background
  if (path && bgPreviewImages.value.length === 0) {
    bgPreviewImages.value = [{ url: BASE_IMG + path }]
  }
})

function reset() {
  model.value = createDefaultCommunityCustomStyle()
  selectedTemplateTitle.value = null
  styleSource.value = 'none'
  bgPreviewImages.value = []
  showModeModal.value = false
  showTemplateModal.value = false
  showCustomModal.value = false
  nextTick(() => {
    backgroundPickerRef.value?.clear()
  })
}

function getBackgroundPicker() {
  return {
    get previewImages() {
      return bgPreviewImages.value
    },
    clear() {
      bgPreviewImages.value = []
      backgroundPickerRef.value?.clear()
    },
  }
}

defineExpose({ reset, getBackgroundPicker })
</script>

<style scoped>
.custom-style-range {
  -webkit-appearance: none;
  appearance: none;
  height: 4px;
  border-radius: 9999px;
  background: rgb(236 72 153 / 0.35);
  outline: none;
}

.custom-style-range::-webkit-slider-thumb {
  -webkit-appearance: none;
  appearance: none;
  width: 14px;
  height: 14px;
  border-radius: 9999px;
  border: 2px solid white;
  background: rgb(236 72 153);
  box-shadow: 0 1px 3px rgb(0 0 0 / 0.12);
  cursor: pointer;
}

.custom-style-range::-moz-range-thumb {
  width: 14px;
  height: 14px;
  border-radius: 9999px;
  border: 2px solid white;
  background: rgb(236 72 153);
  box-shadow: 0 1px 3px rgb(0 0 0 / 0.12);
  cursor: pointer;
}

:global(.dark) .custom-style-range {
  background: rgb(236 72 153 / 0.28);
}
</style>
