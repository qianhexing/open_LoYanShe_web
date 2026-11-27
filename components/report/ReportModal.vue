<script setup lang="ts">
import QhxModal from '@/components/Qhx/Modal.vue'
import { insertReport, ReportType, type ReportPkTypeValue } from '@/api/report'
import { showToast } from '@/utils/qhxToast'

const props = defineProps<{
  modelValue: boolean
  pkId: number
  pkType: ReportPkTypeValue | number
  /** 弹窗定位（可选） */
  triggerPosition?: { x: number; y: number }
}>()

const emit = defineEmits<{
  'update:modelValue': [value: boolean]
  success: []
}>()

const { t } = useI18n()
const user = useUserStore()

const open = computed({
  get: () => props.modelValue,
  set: (v: boolean) => emit('update:modelValue', v),
})

const reasonOptions = computed(() => [
  { value: ReportType.Spam, label: t('report.reason_spam') },
  { value: ReportType.Harassment, label: t('report.reason_harassment') },
  { value: ReportType.Sexual, label: t('report.reason_sexual') },
  { value: ReportType.Illegal, label: t('report.reason_illegal') },
  { value: ReportType.Other, label: t('report.reason_other') },
])

const selectedType = ref<number | null>(null)
const describe = ref('')
const submitting = ref(false)

watch(
  () => props.modelValue,
  (v) => {
    if (v) {
      selectedType.value = null
      describe.value = ''
    }
  },
)

function close() {
  open.value = false
}

async function submit() {
  if (!user.token) {
    showToast({ title: t('common.please_login'), color: 'red' })
    return
  }
  if (!props.pkId || !props.pkType) {
    showToast({ title: t('report.invalid_target'), color: 'red' })
    return
  }
  if (selectedType.value == null) {
    showToast({ title: t('report.need_reason'), color: 'amber' })
    return
  }
  if (submitting.value) return
  submitting.value = true
  try {
    await insertReport({
      pk_id: Number(props.pkId),
      pk_type: Number(props.pkType),
      report_type: selectedType.value,
      report_describe: describe.value.trim() || undefined,
    })
    showToast({ title: t('report.success'), color: 'green' })
    emit('success')
    close()
  } catch (e: any) {
    const msg =
      e?.data?.message ||
      e?.message ||
      t('report.failed')
    showToast({ title: String(msg), color: 'red' })
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <QhxModal v-model="open" :trigger-position="triggerPosition" :close-on-backdrop="!submitting">
    <div
      class="w-[400px] max-w-[90vw] rounded-xl bg-white p-5 shadow-lg dark:bg-gray-800"
      role="dialog"
      aria-labelledby="report-modal-title"
    >
      <h3
        id="report-modal-title"
        class="mb-1 text-base font-semibold text-gray-900 dark:text-white"
      >
        {{ t('report.title') }}
      </h3>
      <p class="mb-4 text-xs text-gray-500 dark:text-gray-400">
        {{ t('report.subtitle') }}
      </p>

      <div class="mb-3 space-y-2" role="radiogroup" :aria-label="t('report.reason')">
        <button
          v-for="opt in reasonOptions"
          :key="opt.value"
          type="button"
          class="flex w-full items-center gap-3 rounded-lg border px-3 py-2.5 text-left text-sm transition-colors"
          :class="
            selectedType === opt.value
              ? 'border-qhx-primary bg-qhx-primary/10 text-gray-900 dark:text-gray-100'
              : 'border-gray-200 bg-white text-gray-700 hover:border-gray-300 dark:border-gray-600 dark:bg-gray-900 dark:text-gray-200'
          "
          role="radio"
          :aria-checked="selectedType === opt.value"
          @click="selectedType = opt.value"
        >
          <span
            class="flex h-4 w-4 shrink-0 items-center justify-center rounded-full border"
            :class="
              selectedType === opt.value
                ? 'border-qhx-primary'
                : 'border-gray-300 dark:border-gray-500'
            "
          >
            <span
              v-if="selectedType === opt.value"
              class="h-2 w-2 rounded-full bg-qhx-primary"
            />
          </span>
          <span>{{ opt.label }}</span>
        </button>
      </div>

      <label class="mb-1 block text-xs font-medium text-gray-600 dark:text-gray-300">
        {{ t('report.describe_label') }}
      </label>
      <textarea
        v-model="describe"
        rows="3"
        maxlength="500"
        class="mb-4 w-full resize-none rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-800 outline-none focus:border-qhx-primary dark:border-gray-600 dark:bg-gray-900 dark:text-gray-100"
        :placeholder="t('report.describe_placeholder')"
      />

      <div class="flex justify-end gap-2">
        <button
          type="button"
          class="inline-flex items-center justify-center rounded-full border border-gray-200 bg-white px-4 py-1.5 text-xs font-medium text-gray-600 disabled:opacity-50 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-200"
          :disabled="submitting"
          @click="close"
        >
          {{ t('common.cancel') }}
        </button>
        <button
          type="button"
          class="inline-flex items-center justify-center rounded-full bg-qhx-primary px-4 py-1.5 text-xs font-medium text-white hover:bg-qhx-primaryHover disabled:opacity-50"
          :disabled="submitting"
          @click="submit"
        >
          {{ submitting ? t('report.submitting') : t('common.submit') }}
        </button>
      </div>
    </div>
  </QhxModal>
</template>
