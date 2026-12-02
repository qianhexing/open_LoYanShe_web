<script setup lang="ts">
import type { Wardrobe, Library } from '@/types/api'
import type ClothesBatchAdd from '@/components/Clothes/ClothesBatchAdd.vue'
import type LibraryChoose from '@/components/library/LibraryChoose.vue'
import { insertClothesMultiple, type ClothesBatchInsertItem } from '@/api/wardrobe'
import { BASE_IMG } from '@/utils/ipConfig'

const emit = defineEmits<{
  success: []
}>()

type EntryStep = 'menu' | 'import'

const { t } = useI18n()
const toast = useToast()
const show = ref(false)
const step = ref<EntryStep>('menu')
const loading = ref(false)
const clickPosition = ref({ x: 0, y: 0 })
const wardrobe = ref<Wardrobe | null>(null)
const lastOpenEvent = ref<MouseEvent | undefined>()
const importLibraries = ref<Library[]>([])

const clothesBatchAddRef = ref<InstanceType<typeof ClothesBatchAdd> | null>(null)
const libraryChooseRef = ref<InstanceType<typeof LibraryChoose> | null>(null)

const setClickPosition = (event?: MouseEvent) => {
  if (event) {
    clickPosition.value = { x: event.clientX, y: event.clientY }
  } else if (typeof window !== 'undefined') {
    clickPosition.value = {
      x: window.innerWidth / 2,
      y: window.innerHeight / 2,
    }
  }
}

const reset = () => {
  step.value = 'menu'
  importLibraries.value = []
}

const closeModel = () => {
  show.value = false
  reset()
}

const ensureWardrobe = (item: Wardrobe | null): item is Wardrobe & { wardrobe_id: number } => {
  if (!item?.wardrobe_id) {
    toast.add({
      title: t('clothes.batch.select_wardrobe_first'),
      icon: 'i-heroicons-exclamation-circle',
      color: 'amber',
    })
    return false
  }
  return true
}

const showModel = (item: Wardrobe | null, event?: MouseEvent) => {
  if (!ensureWardrobe(item)) return
  setClickPosition(event)
  lastOpenEvent.value = event
  wardrobe.value = item
  reset()
  show.value = true
}

const mergeLibraries = (list: Library[]) => {
  const ids = new Set(importLibraries.value.map((i) => i.library_id))
  for (const lib of list) {
    if (lib.library_id != null && !ids.has(lib.library_id)) {
      importLibraries.value.push(lib)
      ids.add(lib.library_id)
    }
  }
}

const onChooseBatchAdd = () => {
  show.value = false
  clothesBatchAddRef.value?.showModel(wardrobe.value, lastOpenEvent.value)
}

const onChooseBatchImport = () => {
  show.value = false
  libraryChooseRef.value?.showModel()
}

const onLibraryChoose = (list: Library[]) => {
  if (!list.length) return
  mergeLibraries(list)
  step.value = 'import'
  show.value = true
}

const openMoreLibrary = () => {
  show.value = false
  libraryChooseRef.value?.showModel()
}

const removeImportLibrary = (libraryId: number) => {
  importLibraries.value = importLibraries.value.filter((i) => i.library_id !== libraryId)
}

const backToMenu = () => {
  step.value = 'menu'
}

const libraryCoverPath = (cover?: string) => {
  if (!cover) return ''
  return cover.replace(BASE_IMG, '')
}

/** 与单条添加图鉴到衣柜（WardrobeAddLibrary / ClothesAdd.chooseLibrary）字段对齐 */
const libraryToBatchItem = (lib: Library): ClothesBatchInsertItem => {
  const item: ClothesBatchInsertItem = {
    clothes_img: libraryCoverPath(lib.cover),
    clothes_note: lib.name?.trim() || undefined,
    library_id: lib.library_id,
  }
  if (lib.library_price) {
    item.price = lib.library_price
    item.original_price = lib.library_price
  }
  if (lib.shop?.shop_id) {
    item.origin = lib.shop.shop_id
  } else if (lib.shop_id) {
    item.origin = lib.shop_id
  }
  // 图鉴 color 是文本色名（如「白色,粉色」），对应服饰 color_text；
  // 服饰 color 才是 hex，误写入会导致色块显示成一列白色。
  if (lib.color) {
    item.color_text = lib.color
  }
  if (lib.season) {
    item.season = lib.season
  }
  if (lib.size) {
    item.size = lib.size
  }
  return item
}

const submitImport = async () => {
  const withCover = importLibraries.value.filter((lib) => lib.cover)
  if (!withCover.length) {
    toast.add({
      title: t('clothes.batch.select_library_cover'),
      icon: 'i-heroicons-exclamation-circle',
      color: 'amber',
    })
    return
  }
  if (loading.value || !wardrobe.value?.wardrobe_id) return
  loading.value = true
  try {
    await insertClothesMultiple({
      wardrobe_id: wardrobe.value.wardrobe_id,
      clothes_list: withCover.map(libraryToBatchItem),
    })
    toast.add({
      title: t('clothes.batch.imported', { count: withCover.length }),
      icon: 'i-heroicons-check-circle',
      color: 'green',
    })
    emit('success')
    closeModel()
  } catch {
    toast.add({
      title: t('clothes.batch.import_failed'),
      icon: 'i-heroicons-exclamation-circle',
      color: 'red',
    })
  } finally {
    loading.value = false
  }
}

defineExpose({ showModel })
</script>

<template>
  <QhxModal v-model="show" :trigger-position="clickPosition" @close="reset">
    <div
      class="w-[95vw] max-w-md max-h-[90vh] bg-white dark:bg-gray-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col border border-gray-200/50 dark:border-gray-700/50"
    >
      <!-- 方式选择 -->
      <template v-if="step === 'menu'">
        <div
          class="flex items-center justify-between px-4 py-3 border-b border-gray-200/60 dark:border-gray-700 shrink-0"
        >
          <div class="min-w-0">
            <h2 class="text-base font-semibold text-gray-800 dark:text-gray-100">{{ t('clothes.batch.title') }}</h2>
            <p v-if="wardrobe?.wardrobe_name" class="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5 truncate">
              {{ t('clothes.batch.wardrobe', { name: wardrobe.wardrobe_name }) }}
            </p>
          </div>
          <button
            type="button"
            class="w-7 h-7 flex items-center justify-center rounded-full hover:bg-gray-100 dark:hover:bg-gray-700/80 text-gray-500 hover:text-gray-700 dark:hover:text-gray-200 transition-colors"
            @click="closeModel"
          >
            <UIcon name="i-heroicons-x-mark" class="w-5 h-5" />
          </button>
        </div>
        <div class="p-6 space-y-3">
          <button
            type="button"
            class="w-full flex items-center gap-4 p-4 rounded-xl border-2 border-gray-100 dark:border-gray-600 hover:border-qhx-primary hover:bg-pink-50/50 dark:hover:bg-pink-900/10 transition-colors text-left"
            @click="onChooseBatchImport"
          >
            <div
              class="w-12 h-12 rounded-full bg-qhx-primary/10 text-qhx-primary flex items-center justify-center shrink-0"
            >
              <UIcon name="i-heroicons-book-open" class="text-2xl" />
            </div>
            <div class="min-w-0">
              <div class="font-semibold text-gray-900 dark:text-gray-100">{{ t('clothes.batch.import_title') }}</div>
              <div class="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                {{ t('clothes.batch.import_desc') }}
              </div>
            </div>
          </button>
          <button
            type="button"
            class="w-full flex items-center gap-4 p-4 rounded-xl border-2 border-gray-100 dark:border-gray-600 hover:border-qhx-primary hover:bg-pink-50/50 dark:hover:bg-pink-900/10 transition-colors text-left"
            @click="onChooseBatchAdd"
          >
            <div
              class="w-12 h-12 rounded-full bg-qhx-primary/10 text-qhx-primary flex items-center justify-center shrink-0"
            >
              <UIcon name="i-heroicons-squares-plus" class="text-2xl" />
            </div>
            <div class="min-w-0">
              <div class="font-semibold text-gray-900 dark:text-gray-100">{{ t('clothes.batch.add_title') }}</div>
              <div class="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                {{ t('clothes.batch.add_desc') }}
              </div>
            </div>
          </button>
        </div>
      </template>

      <!-- 图鉴导入回显 -->
      <template v-else>
        <div
          class="flex items-center justify-between px-4 py-3 border-b border-gray-200/60 dark:border-gray-700 shrink-0"
        >
          <div class="flex items-center gap-2 min-w-0">
            <button
              type="button"
              class="w-7 h-7 flex items-center justify-center rounded-full hover:bg-gray-100 dark:hover:bg-gray-700/80 text-gray-500 shrink-0 transition-colors"
              @click="backToMenu"
            >
              <UIcon name="i-heroicons-arrow-left" class="w-5 h-5" />
            </button>
            <div class="min-w-0">
              <h2 class="text-base font-semibold text-gray-800 dark:text-gray-100 truncate">{{ t('clothes.batch.import_title') }}</h2>
              <p class="text-[11px] text-gray-500 dark:text-gray-400">
                {{ t('clothes.batch.selected_libraries', { count: importLibraries.length }) }}
              </p>
            </div>
          </div>
          <button
            type="button"
            class="w-7 h-7 flex items-center justify-center rounded-full hover:bg-gray-100 dark:hover:bg-gray-700/80 text-gray-500 hover:text-gray-700 dark:hover:text-gray-200 transition-colors shrink-0"
            @click="closeModel"
          >
            <UIcon name="i-heroicons-x-mark" class="w-5 h-5" />
          </button>
        </div>

        <div class="flex-1 overflow-y-auto p-6 space-y-4 min-h-0">
          <UButton
            color="primary"
            variant="soft"
            class="w-full justify-center"
            icon="i-heroicons-plus"
            @click="openMoreLibrary"
          >
            {{ t('clothes.batch.continue_select') }}
          </UButton>

          <div v-if="importLibraries.length" class="space-y-2">
            <div
              v-for="item in importLibraries"
              :key="item.library_id"
              class="flex items-center gap-2 p-2 rounded-xl bg-gray-50 dark:bg-gray-700/40 border border-gray-100 dark:border-gray-600 min-w-0"
            >
              <div class="flex-1 min-w-0 overflow-hidden">
                <LibraryItem :needJump="false" size="mini-list" :item="item" />
              </div>
              <QhxJellyButton>
                <button
                  type="button"
                  class="w-8 h-8 flex items-center justify-center rounded-full bg-red-600 hover:bg-red-700 text-white shrink-0"
                  @click.stop="removeImportLibrary(item.library_id!)"
                >
                  <UIcon name="i-heroicons-x-mark" class="text-sm" />
                </button>
              </QhxJellyButton>
            </div>
          </div>
          <div v-else class="text-center py-10 text-gray-400 dark:text-gray-500 text-sm">
            {{ t('clothes.batch.empty_library') }}
          </div>
        </div>

        <div
          class="flex justify-end gap-2 px-6 py-4 border-t border-gray-200 dark:border-gray-700 shrink-0"
        >
          <UButton color="gray" variant="ghost" :disabled="loading" @click="closeModel">{{ t('common.cancel') }}</UButton>
          <UButton
            color="primary"
            :loading="loading"
            :disabled="!importLibraries.length"
            @click="submitImport"
          >
            {{ t('clothes.batch.confirm_import') }}
          </UButton>
        </div>
      </template>
    </div>
  </QhxModal>

  <clothes-batch-add ref="clothesBatchAddRef" @success="emit('success')" />
  <LibraryChoose
    ref="libraryChooseRef"
    :multiple="true"
    :keywordMode="true"
    @choose="onLibraryChoose"
  />
</template>
