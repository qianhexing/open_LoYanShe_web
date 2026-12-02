<script setup lang="ts">
withDefaults(
  defineProps<{
    /** 当前用户是否可「恢复查看」（仅自己限制对方时） */
    canRestore?: boolean
    restoring?: boolean
  }>(),
  {
    canRestore: false,
    restoring: false,
  },
)

const emit = defineEmits<{
  restore: []
}>()

const { t } = useI18n()
</script>

<template>
  <div
    class="flex min-h-[40vh] flex-col items-center justify-center px-6 py-16 text-center"
    role="status"
  >
    <div
      class="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-gray-100 dark:bg-gray-800"
    >
      <UIcon
        name="i-heroicons-eye-slash"
        class="h-7 w-7 text-gray-400 dark:text-gray-500"
      />
    </div>
    <h2 class="mb-2 text-base font-semibold text-gray-800 dark:text-gray-100">
      {{ t('privacy.unavailable_title') }}
    </h2>
    <p class="max-w-sm text-sm leading-relaxed text-gray-500 dark:text-gray-400">
      {{ t('privacy.unavailable_desc') }}
    </p>
    <button
      v-if="canRestore"
      type="button"
      class="mt-6 inline-flex items-center justify-center rounded-full bg-qhx-primary px-5 py-2 text-xs font-medium text-white hover:bg-qhx-primaryHover disabled:opacity-50"
      :disabled="restoring"
      @click="emit('restore')"
    >
      {{ restoring ? t('common.loading') : t('privacy.restore_view') }}
    </button>
  </div>
</template>
