<script setup lang="ts">

import type { Community, Library, LibrarySimilarItem, User } from '@/types/api'

import { searchByKeyword, type SearchPkType } from '@/api/search'

import { searchLibraryByImage, type LibraryImageSearchTags } from '@/api/vector'

import SearchCommunityResults from '@/components/search/SearchCommunityResults.vue'

import SearchLibraryResults from '@/components/search/SearchLibraryResults.vue'

import QhxTabs from '@/components/Qhx/Tabs.vue'

import QhxTabPanel from '@/components/Qhx/TabPanel.vue'

import type QhxImagePicker from '@/components/Qhx/ImagePicker.vue'
import QhxImageRegionSelect from '@/components/Qhx/ImageRegionSelect.vue'
import type { ImageRegionCropResult } from '@/utils/imageRegion'
import { openUserSpaceTab } from '@/composables/useLibraryDetailNavigation'
import { BASE_IMG } from '@/utils/ipConfig'
import { uploadImageOSS } from '@/utils/ossUpload'



const PAGE_SIZE = 20

const TAB_LABELS = ['帖子', '图鉴'] as const

const IMAGE_SEARCH_TOP_K = 20



type SearchMode = 'keyword' | 'image'



const route = useRoute()

const router = useRouter()

const toast = useToast()

const userStore = useUserStore()

const { navigateToLogin } = useLoginRedirect()

const { keywords: historyKeywords, add: addHistory, remove: removeHistory, clear: clearHistory } =

  useSearchHistory()



const inputValue = ref('')

const activeKeyword = ref('')

const confirmKeywords = ref<string[]>([])

const showHistory = ref(true)

const showDeleteHistory = ref(false)

const hasSearched = ref(false)

const searchMode = ref<SearchMode>('keyword')



const communityList = ref<Community[]>([])

const libraryList = ref<Library[]>([])

const matchedUser = ref<User | null>(null)



const imagePickerRef = ref<InstanceType<typeof QhxImagePicker> | null>(null)
const imageSearchLoading = ref(false)
const imageSearchUploading = ref(false)
const queryImageUrl = ref('')
const queryImagePreview = ref('')
const regionSelectOpen = ref(false)
const regionSelectSrc = ref('')
const regionSelectPos = ref({ x: 0, y: 0 })
let regionSelectObjectUrl = ''

const imageSearchTags = ref<LibraryImageSearchTags>({})

const imageSearchList = ref<LibrarySimilarItem[]>([])



const paging = reactive({

  0: { page: 1, total: 0, loading: false },

  1: { page: 1, total: 0, loading: false },

})



const isSearching = computed(() => paging[0].loading || paging[1].loading)

const isImageBusy = computed(() => imageSearchLoading.value || imageSearchUploading.value)



const tabCounts = computed(() => [paging[0].total, paging[1].total])



function toFullImageUrl(pathOrUrl: string): string {

  const trimmed = pathOrUrl.trim()

  if (!trimmed) return ''

  if (/^https?:\/\//i.test(trimmed)) return trimmed

  return `${BASE_IMG}${trimmed.replace(/^\//, '')}`

}



function resetKeywordResults() {

  communityList.value = []

  libraryList.value = []

  matchedUser.value = null

  paging[0].page = 1

  paging[1].page = 1

  paging[0].total = 0

  paging[1].total = 0

}



function resetImageResults() {

  queryImageUrl.value = ''
  queryImagePreview.value = ''
  imageSearchList.value = []
  regionSelectOpen.value = false
  revokeRegionSelectSrc()
  imagePickerRef.value?.clear()

}



function resetAllResults() {

  resetKeywordResults()

  resetImageResults()

}



async function fetchByType(pkType: SearchPkType, page: number, append: boolean) {

  const keyword = activeKeyword.value.trim()

  if (!keyword) return



  paging[pkType].loading = true

  try {

    const res = await searchByKeyword({

      keyword,

      pk_type: pkType,

      page,

      pageSize: PAGE_SIZE,

    })



    if (pkType === 0) {

      matchedUser.value = page === 1 ? res.user ?? null : matchedUser.value

      communityList.value = append ? [...communityList.value, ...(res.rows as Community[])] : (res.rows as Community[])

    } else {

      libraryList.value = append ? [...libraryList.value, ...(res.rows as Library[])] : (res.rows as Library[])

    }

    paging[pkType].total = res.count ?? 0

    paging[pkType].page = page

  } catch (e) {

    if (import.meta.client) {

      console.error('搜索失败:', e)

    }

    if (!append) {

      if (pkType === 0) communityList.value = []

      else libraryList.value = []

    }

    toast.add({

      title: '搜索失败',

      description: '请稍后重试',

      icon: 'i-heroicons-x-circle',

      color: 'red',

    })

  } finally {

    paging[pkType].loading = false

  }

}



async function runImageSearch(imageUrl: string) {

  const fullUrl = toFullImageUrl(imageUrl)

  if (!fullUrl) return



  if (!userStore.token) {

    await navigateToLogin()

    return

  }



  searchMode.value = 'image'

  hasSearched.value = true

  showHistory.value = false

  queryImageUrl.value = fullUrl

  queryImagePreview.value = fullUrl

  imageSearchList.value = []

  imageSearchLoading.value = true



  await router.replace({

    query: {

      ...route.query,

      q: undefined,

      image: fullUrl,

    },

  })



  try {

    const res = await searchLibraryByImage({

      url: fullUrl,

      topK: IMAGE_SEARCH_TOP_K,

      tags: Object.keys(imageSearchTags.value).length ? imageSearchTags.value : undefined,

      auto_analyze_tags: true,

    })

    imageSearchList.value = res.rows ?? []

  } catch (e) {

    if (import.meta.client) {

      console.error('识图搜索失败:', e)

    }

    imageSearchList.value = []

    const message = e instanceof Error ? e.message : ''

    if (!message.includes('登录')) {

      toast.add({

        title: '识图失败',

        description: message || '请稍后重试',

        icon: 'i-heroicons-x-circle',

        color: 'red',

      })

    }

  } finally {

    imageSearchLoading.value = false

  }

}



async function runSearch(keyword: string) {

  const trimmed = keyword.trim()

  if (!trimmed) return



  searchMode.value = 'keyword'

  inputValue.value = trimmed

  activeKeyword.value = trimmed

  confirmKeywords.value = trimmed.split(/\s+/).filter(Boolean)

  hasSearched.value = true

  showHistory.value = false

  resetKeywordResults()

  resetImageResults()

  addHistory(trimmed)



  await router.replace({

    query: {

      ...route.query,

      q: trimmed,

      image: undefined,

    },

  })



  await Promise.all([fetchByType(0, 1, false), fetchByType(1, 1, false)])

}



function handleSearch() {

  void runSearch(inputValue.value)

}



function handleHistorySearch(keyword: string) {

  inputValue.value = keyword

  void runSearch(keyword)

}



function handleFocus() {

  if (!hasSearched.value) {

    showHistory.value = true

  }

}



async function ensureLoggedInForImageSearch(): Promise<boolean> {

  if (userStore.token) return true

  toast.add({

    title: '请先登录',

    description: '识图搜索需要登录后使用',

    icon: 'i-heroicons-exclamation-circle',

    color: 'orange',

  })

  await navigateToLogin()

  return false

}



async function openImageSearchPicker() {

  if (!(await ensureLoggedInForImageSearch())) return

  imagePickerRef.value?.triggerInput()

}



function revokeRegionSelectSrc() {
  if (regionSelectObjectUrl) {
    URL.revokeObjectURL(regionSelectObjectUrl)
    regionSelectObjectUrl = ''
  }
  regionSelectSrc.value = ''
}

function openRegionSelect(file: File, event?: MouseEvent) {
  revokeRegionSelectSrc()
  regionSelectObjectUrl = URL.createObjectURL(file)
  regionSelectSrc.value = regionSelectObjectUrl
  if (event) {
    regionSelectPos.value = { x: event.clientX, y: event.clientY }
  } else if (typeof window !== 'undefined') {
    regionSelectPos.value = { x: window.innerWidth / 2, y: window.innerHeight / 2 }
  }
  regionSelectOpen.value = true
}

function onRegionSelectCancel() {
  regionSelectOpen.value = false
  revokeRegionSelectSrc()
  imagePickerRef.value?.clear()
}

async function onRegionSelectConfirm(result: ImageRegionCropResult) {
  regionSelectOpen.value = false
  revokeRegionSelectSrc()
  imageSearchUploading.value = true
  try {
    const path = await uploadImageOSS({ file: result.file })
    const fullUrl = toFullImageUrl(path)
    queryImagePreview.value = result.dataUrl
    await runImageSearch(fullUrl)
  } catch (e) {
    if (import.meta.client) {
      console.error('图片上传失败:', e)
    }
    toast.add({
      title: '图片上传失败',
      description: '请稍后重试',
      icon: 'i-heroicons-x-circle',
      color: 'red',
    })
  } finally {
    imageSearchUploading.value = false
    imagePickerRef.value?.clear()
  }
}

async function handleImageFiles(files: File[]) {
  const file = files[0]
  if (!file) return
  if (!(await ensureLoggedInForImageSearch())) return
  openRegionSelect(file)
}

onUnmounted(() => {
  revokeRegionSelectSrc()
})




function backToKeywordSearch() {

  searchMode.value = 'keyword'

  hasSearched.value = false

  showHistory.value = true

  resetAllResults()

  inputValue.value = ''

  activeKeyword.value = ''

  confirmKeywords.value = []

  void router.replace({ query: {} })

}



function canLoadMore(pkType: SearchPkType): boolean {

  const state = paging[pkType]

  if (state.loading || !hasSearched.value || searchMode.value !== 'keyword') return false

  const maxPage = Math.ceil(state.total / PAGE_SIZE)

  return state.page < maxPage

}



async function loadMore(pkType: SearchPkType) {

  if (!canLoadMore(pkType)) return

  await fetchByType(pkType, paging[pkType].page + 1, true)

}



function openUser(userId?: number) {

  openUserSpaceTab(userId)

}



function applyRouteQuery() {

  const image =

    typeof route.query.image === 'string' ? route.query.image.trim() : ''

  if (image) {

    void runImageSearch(image)

    return

  }



  const q = typeof route.query.q === 'string' ? route.query.q.trim() : ''

  if (!q) return

  inputValue.value = q

  void runSearch(q)

}



onMounted(() => {

  applyRouteQuery()

})



watch(

  () => [route.query.q, route.query.image] as const,

  ([nextQ, nextImage], [prevQ, prevImage]) => {

    if (nextQ === prevQ && nextImage === prevImage) return

    applyRouteQuery()

  }

)



useHead({

  title: 'Lo研社搜索',

  meta: [

    {

      name: 'keywords',

      content: 'Lo研社,搜索,Lolita图鉴,社区帖子,识图搜索',

    },

    {

      name: 'description',

      content: '检索 Lo研社 社区帖子与 Lolita 图鉴，支持以图搜图鉴',

    },

  ],

})



function goBack() {
  if (import.meta.client && window.history.length > 1) {
    router.back()
    return
  }
  void navigateTo('/')
}

definePageMeta({

  name: 'search',

})

</script>



<template>
  <div class="search-page min-h-screen bg-[#f5f5f5] pb-12 dark:bg-[#0f1115]">
    <QhxImagePicker
      ref="imagePickerRef"
      class="hidden"
      :multiple="false"
      @update:files="handleImageFiles"
    />

    <QhxImageRegionSelect
      v-model="regionSelectOpen"
      :image-src="regionSelectSrc"
      :trigger-position="regionSelectPos"
      title="选择识图区域"
      hint="框选实际要比对的图鉴区域，确认后再上传识图。"
      confirm-text="确认并识图"
      @confirm="onRegionSelectConfirm"
      @cancel="onRegionSelectCancel"
    />

    <header
      class="sticky top-0 z-30 border-b border-black/5 bg-[#f5f5f5]/92 backdrop-blur-md dark:border-white/5 dark:bg-[#0f1115]/92"
      style="padding-top: max(0.5rem, env(safe-area-inset-top, 0px))"
    >
      <div class="mx-auto flex max-w-3xl items-center gap-2 px-3 pb-2.5 pt-1">
        <button
          type="button"
          class="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-gray-700 transition active:bg-black/5 dark:text-gray-200 dark:active:bg-white/10"
          aria-label="返回"
          @click="goBack"
        >
          <UIcon name="i-heroicons-chevron-left-20-solid" class="h-5 w-5" />
        </button>

        <div class="search-input-shell min-w-0 flex-1 rounded-full px-3.5 py-2">
          <div class="flex items-center gap-2">
            <UIcon name="i-heroicons-magnifying-glass-20-solid" class="h-4 w-4 shrink-0 text-gray-400" />
            <input
              v-model="inputValue"
              type="search"
              enterkeyhint="search"
              placeholder="搜索帖子、图鉴，或点相机识图"
              class="min-w-0 flex-1 bg-transparent text-[14px] text-gray-900 outline-none placeholder:text-gray-400 dark:text-gray-100 dark:placeholder:text-gray-500"
              @focus="handleFocus"
              @keyup.enter="handleSearch"
            />
            <button
              type="button"
              class="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-gray-500 transition hover:text-qhx-primary disabled:opacity-60"
              :disabled="isImageBusy"
              aria-label="识图搜索"
              title="识图搜索图鉴（需登录）"
              @click="openImageSearchPicker"
            >
              <UIcon
                :name="isImageBusy ? 'i-heroicons-arrow-path-20-solid' : 'i-heroicons-camera-20-solid'"
                class="h-4 w-4"
                :class="{ 'animate-spin': isImageBusy }"
              />
            </button>
          </div>
        </div>

        <button
          type="button"
          class="shrink-0 px-1.5 text-[15px] font-semibold text-qhx-primary transition active:opacity-70 disabled:opacity-50"
          :disabled="isSearching"
          @click="handleSearch"
        >
          搜索
        </button>
      </div>
    </header>

    <main class="mx-auto max-w-3xl px-3 pt-3">
      <section v-if="showHistory && !hasSearched" class="pt-1">
        <div class="mb-3 flex items-center justify-between px-0.5">
          <h2 class="text-[15px] font-semibold text-gray-900 dark:text-gray-100">历史记录</h2>
          <div class="flex items-center gap-3">
            <button
              v-if="historyKeywords.length"
              type="button"
              class="text-xs text-gray-400 transition hover:text-gray-600 dark:hover:text-gray-300"
              @click="showDeleteHistory = !showDeleteHistory"
            >
              {{ showDeleteHistory ? '完成' : '管理' }}
            </button>
            <button
              v-if="historyKeywords.length && showDeleteHistory"
              type="button"
              class="text-xs text-rose-500"
              @click="clearHistory"
            >
              清空
            </button>
          </div>
        </div>

        <div v-if="historyKeywords.length" class="flex flex-wrap gap-2">
          <div
            v-for="keyword in historyKeywords"
            :key="keyword"
            class="inline-flex max-w-full items-center gap-1 rounded-full bg-white px-3 py-1.5 text-[13px] text-gray-700 shadow-[0_1px_2px_rgba(0,0,0,0.04)] dark:bg-gray-900 dark:text-gray-200"
          >
            <button type="button" class="truncate" @click="handleHistorySearch(keyword)">
              {{ keyword }}
            </button>
            <button
              v-if="showDeleteHistory"
              type="button"
              class="text-gray-300 hover:text-rose-500"
              aria-label="删除"
              @click="removeHistory(keyword)"
            >
              <UIcon name="i-heroicons-x-mark-20-solid" class="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
        <div
          v-else
          class="rounded-2xl bg-white/80 px-4 py-10 text-center dark:bg-gray-900/60"
        >
          <UIcon name="i-heroicons-magnifying-glass-20-solid" class="mx-auto mb-3 h-8 w-8 text-gray-300" />
          <p class="text-sm text-gray-500 dark:text-gray-400">
            搜帖子 / 图鉴，或点相机以图搜款
          </p>
        </div>
      </section>

      <section v-else-if="hasSearched && searchMode === 'image'" class="space-y-3">
        <div class="flex items-center gap-3 rounded-2xl bg-white px-3 py-2.5 dark:bg-gray-900/90">
          <div class="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-gray-100 dark:bg-gray-800">
            <img
              v-if="queryImagePreview"
              :src="queryImagePreview"
              alt="识图查询"
              class="h-full w-full object-cover"
            />
          </div>
          <div class="min-w-0 flex-1">
            <p class="text-sm font-semibold text-gray-900 dark:text-gray-100">识图结果</p>
            <p class="mt-0.5 text-xs text-gray-400">
              {{ imageSearchLoading ? '正在分析图片…' : `找到 ${imageSearchList.length} 条相似图鉴` }}
            </p>
          </div>
          <button
            type="button"
            class="shrink-0 text-[13px] font-medium text-qhx-primary"
            @click="backToKeywordSearch"
          >
            重选
          </button>
        </div>

        <div v-if="imageSearchLoading && !imageSearchList.length" class="py-20 text-center text-sm text-gray-400">
          正在识图搜索…
        </div>
        <div
          v-else-if="!imageSearchList.length"
          class="rounded-2xl bg-white/80 px-4 py-12 text-center text-sm text-gray-400 dark:bg-gray-900/50"
        >
          未找到相似图鉴，试试换一张或调整框选区域
        </div>
        <SearchLibraryResults
          v-else
          :items="imageSearchList"
          :keywords="[]"
          show-similarity-score
        />
      </section>

      <section v-else-if="hasSearched" class="space-y-3">
        <div
          v-if="matchedUser"
          class="flex cursor-pointer items-center gap-3 rounded-2xl bg-white px-3 py-3 dark:bg-gray-900/90"
          @click="openUser(matchedUser.user_id)"
        >
          <img
            v-if="matchedUser.user_face"
            :src="`${BASE_IMG}${matchedUser.user_face}?x-oss-process=image/quality,q_80/resize,w_96,h_96`"
            :alt="matchedUser.user_name"
            class="h-11 w-11 rounded-full object-cover"
            loading="lazy"
          />
          <div class="min-w-0 flex-1">
            <div class="flex items-center gap-2">
              <span class="truncate text-[15px] font-semibold text-gray-900 dark:text-gray-100">
                {{ matchedUser.user_name }}
              </span>
              <span
                v-if="matchedUser.level != null"
                class="rounded bg-qhx-primary/10 px-1.5 py-0.5 text-[10px] font-semibold text-qhx-primary"
              >
                LV{{ matchedUser.level }}
              </span>
            </div>
            <p class="mt-0.5 truncate text-xs text-gray-400">
              {{ matchedUser.signature?.trim() || '这个人很懒，还没有签名' }}
            </p>
          </div>
          <span class="text-xs font-medium text-qhx-primary">主页</span>
        </div>

        <QhxTabs
          :tabs="[...TAB_LABELS]"
          :tab_counts="tabCounts"
          sticky
          :sticky_offset="64"
        >
          <QhxTabPanel :index="0">
            <div class="pt-3">
              <div v-if="paging[0].loading && !communityList.length" class="py-20 text-center text-sm text-gray-400">
                正在搜索帖子…
              </div>
              <div
                v-else-if="!communityList.length"
                class="rounded-2xl bg-white/80 px-4 py-12 text-center text-sm text-gray-400 dark:bg-gray-900/50"
              >
                没有找到相关帖子
              </div>
              <template v-else>
                <SearchCommunityResults :items="communityList" :keywords="confirmKeywords" />
                <div v-if="canLoadMore(0)" class="mt-3 flex justify-center pb-2">
                  <button
                    type="button"
                    class="rounded-full bg-white px-5 py-2 text-sm text-gray-600 shadow-sm dark:bg-gray-900 dark:text-gray-300"
                    :disabled="paging[0].loading"
                    @click="loadMore(0)"
                  >
                    {{ paging[0].loading ? '加载中…' : '加载更多' }}
                  </button>
                </div>
              </template>
            </div>
          </QhxTabPanel>

          <QhxTabPanel :index="1">
            <div class="pt-3">
              <div v-if="paging[1].loading && !libraryList.length" class="py-20 text-center text-sm text-gray-400">
                正在搜索图鉴…
              </div>
              <div
                v-else-if="!libraryList.length"
                class="rounded-2xl bg-white/80 px-4 py-12 text-center text-sm text-gray-400 dark:bg-gray-900/50"
              >
                没有找到相关图鉴
              </div>
              <template v-else>
                <SearchLibraryResults :items="libraryList" :keywords="confirmKeywords" />
                <div v-if="canLoadMore(1)" class="mt-3 flex justify-center pb-2">
                  <button
                    type="button"
                    class="rounded-full bg-white px-5 py-2 text-sm text-gray-600 shadow-sm dark:bg-gray-900 dark:text-gray-300"
                    :disabled="paging[1].loading"
                    @click="loadMore(1)"
                  >
                    {{ paging[1].loading ? '加载中…' : '加载更多' }}
                  </button>
                </div>
              </template>
            </div>
          </QhxTabPanel>
        </QhxTabs>
      </section>
    </main>
  </div>
</template>

<style scoped>
.search-input-shell {
  background: #fff;
  border: 1px solid transparent;
  box-shadow: 0 1px 2px rgb(15 23 42 / 0.04);
}

.dark .search-input-shell {
  background: rgb(24 27 34 / 0.95);
  box-shadow: inset 0 0 0 1px rgb(255 255 255 / 0.06);
}
</style>



