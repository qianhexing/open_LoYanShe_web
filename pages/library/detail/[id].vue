<script setup lang="ts">
import { defineAsyncComponent } from 'vue'
import { waitForMountedRef } from '@/composables/useWaitMountedRef'
import { showToast } from '@/utils/qhxToast'
import type { Library, LibrarySimilarItem, PaginationResponse, Shop, LibraryVideo, LibraryPipe, Community, User, Compilations, SenceForeign, Scene, Comment, WardrobeClothes, PlanForeign, PlanList } from '@/types/api';
import { getMatchingListListVisitor, type MatchingListItem } from '@/api/matching_list'
import type MatchingAddEditType from '@/components/matching/MatchingAddEdit.vue'
import { getLibraryDetail, getLibraryList, getLibraryVideo, getLibraryPipeListAll, getLibrarySimilar, updateStateMultiple, updatePatternElementsMultiple, updateSaleTimeMultiple } from '@/api/library'
import QhxTag from '~/components/Qhx/Tag.vue';
import type LibraryTypeColorChooseType from '@/components/library/LibraryTypeColorChoose.vue'
import type ClothesAddType from '@/components/Clothes/ClothesAdd.vue'
import type PlanAddEditType from '@/components/Plan/PlanAddEdit.vue'
import { librarySeedFromTypeColorChoose, type LibraryTypeColorChooseResult } from '@/utils/libraryClothesSeed'
import { getWardrobeListOptions } from '@/api/wardrobe'
import { useToast } from '#imports'
import type { Wiki } from '@/types/api'
import dayjs from 'dayjs'
import { getWikiDetail, type WikiDetailParams } from '@/api/wiki'
import { insertCompDetail } from '@/api/compilations'
import type LibraryChooseType from '@/components/library/LibraryChoose.vue'
import type CompilationsChooseType from '@/components/compilations/CompilationsChoose.vue'
import type QhxSelect from '@/components/Qhx/Select.vue'
import type CommunityCommentModalType from '@/components/community/CommentModal.vue'
import type WikiOptionsChooseType from '@/components/wiki/wikiOptionsChoose.vue'
import { insertCommunityForeign, getCommunityForeignList } from '@/api/community'
import { getEventRedblackList } from '@/api/event_redblack'
import { getScoreOne, insertScore, type ScoreRecord } from '@/api/score'
import {
  clampUserLibraryScore,
  formatLibraryScoreLabel,
  getScoreCaption,
  normalizeAggregateScore,
  starFillRatio
} from '@/utils/libraryScore'
import type { CommunityPostForeignContext } from '@/utils/communityPost'
import { isHtml5PlusWebview, openLibraryWebPath, openLibraryDetailTab, libraryDetailPageHref, openMatchingDetailTab, openHumanPlatform } from '@/composables/useLibraryDetailNavigation'
import { BASE_IMG } from '@/utils/ipConfig'
import { deleteSenceForeign, getSenceForeignList, getSceneId, insertScene, insertSenceForeign } from '@/api/scene'
import {
  deletePlanForeign,
  getPlanForeignList,
  insertPlanForeign,
} from '@/api/plan'
import { firstPlanCoverPath, isPlanDeadlinePassed, PLAN_COVER_DEFAULT } from '@/utils/planCover'
import type SceneChooseType from '@/components/scene/SceneChoose.vue'
import type PlanChooseType from '@/components/Plan/PlanChoose.vue'
import type { SceneJSON } from '@/utils/threeCore'
import { getCommentList } from '@/api/comment'
import {
  communityCommentSectionRefreshKey,
  type CommentOpenReplyPayload,
  type RefreshCommentRepliesFn,
} from '@/composables/communityCommentSection'
import { useCommentUiStore } from '@/stores/commentUi'
import type { LibrarySharePayload, LibraryRecommendPayload } from '@/utils/libraryShareCanvas'
import { plainTextFromHtml } from '@/utils/libraryShareCanvas'
import { libraryVideoAddrIsRad } from '@/utils/humanPlatformNav'
const loadCommentSection = () => import('@/components/comment/CommentSection.vue')
const loadCommunityCommentModal = () => import('@/components/community/CommentModal.vue')
const loadCommunityChoose = () => import('@/components/community/CommunityChoose.vue')
const loadCommunityPostModal = () => import('@/components/community/CommunityPostModal.vue')
const loadSPZModelViewer = () => import('@/components/ModelViewer/SPZModelViewer.vue')
const loadWikiOptionsChoose = () => import('@/components/wiki/wikiOptionsChoose.vue')
const loadMatchingAddEdit = () => import('@/components/matching/MatchingAddEdit.vue')
const loadClothesAdd = () => import('@/components/Clothes/ClothesAdd.vue')
const loadLibraryTypeColorChoose = () =>
  import('@/components/library/LibraryTypeColorChoose.vue')
const loadCompilationsChoose = () => import('@/components/compilations/CompilationsChoose.vue')
const loadLibraryChoose = () => import('@/components/library/LibraryChoose.vue')
const loadSceneChoose = () => import('@/components/scene/SceneChoose.vue')
const loadPlanChoose = () => import('@/components/Plan/PlanChoose.vue')
const loadPlanAddEdit = () => import('@/components/Plan/PlanAddEdit.vue')

const CommentSection = defineAsyncComponent(loadCommentSection)
const CommunityCommentModal = defineAsyncComponent(loadCommunityCommentModal)
const LibraryDetailActionBar = defineAsyncComponent(
  () => import('@/components/library/LibraryDetailActionBar.vue'),
)
const LibrarySimilarRecommendImage = defineAsyncComponent(
  () => import('@/components/library/LibrarySimilarRecommendImage.vue'),
)
const CommunityChoose = defineAsyncComponent(loadCommunityChoose)
const CommunityPostModal = defineAsyncComponent(loadCommunityPostModal)
const SPZModelViewer = defineAsyncComponent(loadSPZModelViewer)
const PhysicsDrop = defineAsyncComponent(
  () => import('@/components/PhysicsDrop.client.vue'),
)
const WikiOptionsChoose = defineAsyncComponent(loadWikiOptionsChoose)
const MatchingAddEdit = defineAsyncComponent(loadMatchingAddEdit)
const ClothesAdd = defineAsyncComponent(loadClothesAdd)
const CompilationsChoose = defineAsyncComponent(loadCompilationsChoose)
const LibraryChoose = defineAsyncComponent(loadLibraryChoose)
const LibraryTypeColorChoose = defineAsyncComponent(loadLibraryTypeColorChoose)
const SceneChoose = defineAsyncComponent(loadSceneChoose)
const PlanChoose = defineAsyncComponent(loadPlanChoose)
const PlanAddEdit = defineAsyncComponent(loadPlanAddEdit)

/** 临时：图鉴详情隐藏场景，改为展示定尾计划 */
const SHOW_LIBRARY_SCENE = false

/** 重型弹窗：首次打开再挂载，避免 WebView 冷启动即拉 three / tiptap / vuedraggable */
const spzModelViewerMounted = ref(false)
const commentModalEverOpened = ref(false)
const matchingEditorMounted = ref(false)
const clothesEditorMounted = ref(false)
const libraryTypeColorChooseMounted = ref(false)
const libraryCommunityChooseMounted = ref(false)
const librarySceneChooseMounted = ref(false)
const libraryPlanChooseMounted = ref(false)
const libraryPlanImportMounted = ref(false)
const libraryReturnPostModalMounted = ref(false)
const compilationsChooseMounted = ref(false)
const libraryChooseForBatchMounted = ref(false)
const batchPatternWikiMounted = ref(false)

definePageMeta({
  ssr: false,
})

const customInput = defineAsyncComponent(() => import('~/components/Clothes/customInput.vue'))
const user = useUserStore()
const config = useConfigStore()
const { t } = useI18n()
const isMobile = computed(() => config.isMobile)
const route = useRoute()
const toast = useToast()

/** 图鉴返图 community foreign（pk_type 见 types/api CommunityForeign） */
const LIBRARY_RETURN_GRAPH_PK_TYPE = 7 as const
/** 图鉴关联场景 sence_foreign pk_type（与 good/collect、event_redblack 一致） */
const LIBRARY_SENCE_FOREIGN_PK_TYPE = 2 as const
const SENCE_FOREIGN_PAGE_SIZE = 10
/** 定尾计划投稿 plan_foreign pk_type：2 图鉴 */
const LIBRARY_PLAN_FOREIGN_PK_TYPE = 2 as const
const PLAN_FOREIGN_PAGE_SIZE = 10

const libraryForeignRefreshKey = ref(0)
const libraryForeignLinkLoading = ref(false)
const libraryCommunityChooseRef = ref<{ showModel: (e?: MouseEvent) => void } | null>(null)
const libraryReturnPostModalRef = ref<{
  open: (e?: MouseEvent) => void
  close: () => void
} | null>(null)
const showLibraryReturnPostModal = ref(false)

const id = route.params.id as string
const libraryId = Number.parseInt(id, 10)

type LibraryDetailPageData = {
  detail: Awaited<ReturnType<typeof getLibraryDetail>>
  commentCount: Awaited<ReturnType<typeof getCommentList>> | null
  children: Library[]
}

/** 首屏只拉详情；评论数 / 子款 idle 补齐，缩短 App 冷启动阻塞 */
const { data: pageData, refresh: refreshPageData } = await useAsyncData(
  `library-detail-${id}`,
  async (): Promise<LibraryDetailPageData> => {
    const detailRes = await getLibraryDetail({ library_id: libraryId })
    return {
      detail: detailRes,
      commentCount: null,
      children: [],
    }
  },
)

function runWhenIdle(fn: () => void, timeout = 2000): number {
  if (!import.meta.client) return 0
  if (typeof window.requestIdleCallback === 'function') {
    return window.requestIdleCallback(fn, { timeout }) as unknown as number
  }
  return window.setTimeout(fn, Math.min(timeout, 900))
}

async function loadLibrarySecondaryData() {
  const detailRes = pageData.value?.detail
  if (!detailRes?.library) return
  const lid = detailRes.library.library_id ?? libraryId
  const [commentRes, childListRes] = await Promise.all([
    getCommentList({ type: 'library', id: lid, page: 1, pageSize: 1 }),
    detailRes.library.library_type === '系列'
      ? getLibraryList({
          filter_list: [{
            field: 'parent_id',
            op: 'and',
            value: id,
          }],
          page: 1,
          pageSize: 999,
        })
      : Promise.resolve(null),
  ])
  if (!pageData.value) return
  pageData.value = {
    ...pageData.value,
    commentCount: commentRes,
    children: childListRes?.rows ?? [],
  }
}

onMounted(() => {
  runWhenIdle(() => {
    void loadLibrarySecondaryData()
  })
})

const library = ref<Library | null>(null)
const libraryRef = ref(null)
const shop = ref<Shop | null>(null)
const uploadUser = ref<User | null>(null)
const style_list = ref<Wiki[]>([])
const parent = ref<Library | null>(null)
const child_list = ref<Library[]>([])

function applyPageData(payload: LibraryDetailPageData | null) {
  if (!payload) return
  library.value = payload.detail.library ?? null
  style_list.value = payload.detail.style_list ?? []
  parent.value = payload.detail.parent ?? null
  shop.value = payload.detail.shop ?? null
  uploadUser.value = payload.detail.upload_user ?? null
  child_list.value = payload.children
}

watch(pageData, (val) => applyPageData(val), { immediate: true })

const library_video = ref<LibraryVideo[]>([])
const library_pipe = ref<LibraryPipe[]>([])
const spzModelViewerRef = ref<{ showModel: (models: Array<{ url: string; type?: 'splat' | 'model'; position?: [number, number, number]; rotation?: [number, number, number]; scale?: [number, number, number]; options?: Record<string, unknown> }>) => Promise<void> } | null>(null)

type LibrarySkuStageKind = '定金' | '尾款'
type LibrarySkuStageTime = [string, string]

interface LibrarySkuStage {
  stage: LibrarySkuStageKind
  amount?: number
  /** [开始, 结束] YYYY-MM-DD HH:mm:ss */
  time?: LibrarySkuStageTime
}

interface LibrarySkuItem {
  library_pattern: string
  library_price?: number
  /** 定金/尾款阶段（金额 + 时间） */
  stages: LibrarySkuStage[]
  /** 版型备注（SKU 同级自定义字符串） */
  note?: string
  cover?: string
}

interface LibrarySkuRaw {
  library_pattern: string
  library_price?: unknown
  stages?: unknown
  note?: unknown
  cover?: unknown
}

const parseLibraryJsonData = (jsonData: unknown): Record<string, unknown> => {
  if (jsonData == null) return {}
  if (typeof jsonData === 'string') {
    try {
      const parsed = JSON.parse(jsonData)
      return typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)
        ? (parsed as Record<string, unknown>)
        : {}
    } catch {
      return {}
    }
  }
  if (typeof jsonData === 'object' && !Array.isArray(jsonData)) {
    return jsonData as Record<string, unknown>
  }
  return {}
}

const resolveSkuRawList = (jsonData: Record<string, unknown>): LibrarySkuRaw[] => {
  const raw = jsonData.sku
  let list: unknown[] = []
  if (Array.isArray(raw)) {
    list = raw
  } else if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed)) list = parsed
    } catch {
      return []
    }
  }
  return list
    .filter((item): item is LibrarySkuRaw =>
      !!item
      && typeof item === 'object'
      && 'library_pattern' in item
      && String((item as LibrarySkuRaw).library_pattern).trim() !== ''
    )
    .map((item) => ({
      library_pattern: String(item.library_pattern).trim(),
      library_price: item.library_price,
      stages: item.stages,
      note: item.note,
      cover: item.cover
    }))
}

const normalizeSkuStageTime = (raw: unknown): LibrarySkuStageTime | undefined => {
  if (!Array.isArray(raw) || raw.length < 2) return undefined
  const start = String(raw[0] ?? '').trim()
  const end = String(raw[1] ?? '').trim()
  if (!start && !end) return undefined
  return [start, end]
}

const normalizeSkuStages = (raw: unknown): LibrarySkuStage[] => {
  if (!Array.isArray(raw)) return []
  const out: LibrarySkuStage[] = []
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue
    const stageName = String((item as LibrarySkuStage).stage || '').trim()
    if (stageName !== '定金' && stageName !== '尾款') continue
    const amountRaw = (item as { amount?: unknown }).amount
    const amount = amountRaw != null && amountRaw !== '' ? Number(amountRaw) : undefined
    const time = normalizeSkuStageTime((item as { time?: unknown }).time)
    if ((amount == null || !Number.isFinite(amount)) && !time) continue
    out.push({
      stage: stageName,
      amount: amount != null && Number.isFinite(amount) ? amount : undefined,
      time
    })
  }
  return out
}

const getSkuStage = (item: LibrarySkuItem, stage: LibrarySkuStageKind) =>
  item.stages.find((row) => row.stage === stage)

const formatSkuStagesSummary = (item: LibrarySkuItem) => {
  const parts = item.stages
    .filter((stage) => stage.amount != null)
    .map((stage) => `${stage.stage} ${stage.amount}`)
  return parts.join(' + ')
}

const formatSkuStageTimeText = (stage?: LibrarySkuStage) => {
  const time = stage?.time
  if (!time) return ''
  const [start, end] = time
  const fmt = (v: string) => (v && dayjs(v).isValid() ? dayjs(v).format('YY-MM-DD HH:mm') : '')
  const a = fmt(start)
  const b = fmt(end)
  if (a && b) return `${a} ~ ${b}`
  return a || b
}

const normalizeSkuCoverPath = (cover: string | undefined) => {
  if (!cover?.trim()) return ''
  let path = cover.trim().split('?')[0]
  if (/^https?:\/\//i.test(path) || path.startsWith('//')) {
    path = path.replace(/^https?:\/\/[^/]+\//, '').replace(/^\//, '')
  }
  return path.replace(BASE_IMG, '').replace(/^\//, '')
}

const librarySkuCoverThumb = (cover: string | undefined) => {
  const path = normalizeSkuCoverPath(cover)
  if (!path) return ''
  return `${path}?x-oss-process=image/quality,q_80/resize,w_300,h_300`
}

const librarySkuCoverPreview = (cover: string | undefined) => normalizeSkuCoverPath(cover)

const librarySkuList = computed((): LibrarySkuItem[] => {
  const lib = library.value
  if (!lib) return []

  const skuItems = resolveSkuRawList(parseLibraryJsonData(lib.json_data))
  const toSkuItem = (name: string, record?: LibrarySkuRaw): LibrarySkuItem => {
    const cover = record?.cover != null && String(record.cover).trim() !== ''
      ? String(record.cover).trim()
      : undefined
    const note = record?.note != null && String(record.note).trim() !== ''
      ? String(record.note).trim()
      : undefined
    return {
      library_pattern: name,
      library_price: record?.library_price != null ? Number(record.library_price) : undefined,
      stages: normalizeSkuStages(record?.stages),
      note,
      cover
    }
  }

  // 按名称顺序消费 sku，支持同名版型各自保留价格/封面/备注
  if (lib.library_pattern) {
    const patternNames = lib.library_pattern.split(',').map((s) => s.trim()).filter(Boolean)
    if (!patternNames.length) return []
    const remaining = [...skuItems]
    return patternNames.map((name) => {
      const skuIndex = remaining.findIndex((record) => record.library_pattern === name)
      const record = skuIndex !== -1 ? remaining.splice(skuIndex, 1)[0] : undefined
      return toSkuItem(name, record)
    })
  }

  return skuItems.map((item) => toSkuItem(item.library_pattern, item))
})

/** json_data.use_ai === 1 时展示 AI 提示 */
const libraryUsesAi = computed(() => {
  const lib = library.value
  if (!lib) return false
  return Number(parseLibraryJsonData(lib.json_data).use_ai) === 1
})

const hasSku = computed(() => librarySkuList.value.length > 0)

const libraryReturnForeignPk = computed((): CommunityPostForeignContext | null => {
  const lid = library.value?.library_id
  if (lid == null) return null
  return { pk_id: lid, pk_type: LIBRARY_RETURN_GRAPH_PK_TYPE }
})

const libraryReturnTabCount = ref<number | undefined>(undefined)
const libraryEventTabCount = ref<number | undefined>(undefined)
const libraryCommentTabCount = ref<number | undefined>(undefined)

const showReturnModal = ref(false)
const showEventModal = ref(false)
const showMatchingModal = ref(false)

const MATCHING_LIST_PAGE_SIZE = 20
const libraryMatchingTabCount = ref<number | undefined>(undefined)
const matchingListLoading = ref(false)
const matchingListItems = ref<MatchingListItem[]>([])
const matchingListPage = ref(1)
const matchingListTotal = ref(0)
const matchingListRefreshKey = ref(0)
const matchingAddEditRef = ref<InstanceType<typeof MatchingAddEditType> | null>(null)

const FAB_ACTIONS_STORAGE_KEY = 'library-detail-fab-actions-expanded'
const fabActionsExpanded = ref(true)

const libraryMatchingFilterList = computed(() => {
  const lid = library.value?.library_id
  if (lid == null) return undefined
  return [{ field: 'library_id', value: lid }]
})

function getMatchingCover(item: MatchingListItem): string {
  if (item.cover) return item.cover
  if (item.clothes_list?.length && item.clothes_list[0].clothes_img) {
    return item.clothes_list[0].clothes_img
  }
  if (item.library_list?.length) {
    const lib = item.library_list[0]
    return lib.cover ?? lib.square_cover ?? ''
  }
  return ''
}

function parseMatchingSeasons(season?: string | null): string[] {
  if (!season) return []
  return season.split(',').map((s) => s.trim()).filter(Boolean)
}

const MATCHING_SEASON_THEME_CLASS: Record<string, string> = {
  春: 'matching-season-badge--spring',
  夏: 'matching-season-badge--summer',
  秋: 'matching-season-badge--autumn',
  冬: 'matching-season-badge--winter'
}

function getMatchingSeasonThemeClass(season: string): string {
  return MATCHING_SEASON_THEME_CLASS[season] ?? 'matching-season-badge--default'
}

function getMatchingSingleSeasonClass(season: string): string {
  return `matching-season-badge matching-season-badge--single ${getMatchingSeasonThemeClass(season)}`
}

function getMatchingMultiSeasonClass(season: string): string {
  return `matching-season-badge matching-season-badge--multi ${getMatchingSeasonThemeClass(season)}`
}

const fetchMatchingListCount = async () => {
  const lid = library.value?.library_id
  if (lid == null) return
  try {
    const res = await getMatchingListListVisitor({
      page: 1,
      pageSize: 1,
      keyword: '',
      filter_list: libraryMatchingFilterList.value as unknown as Record<string, unknown>
    })
    libraryMatchingTabCount.value = res.count ?? 0
  } catch {
    /* 保持原数量 */
  }
}

const fetchMatchingList = async (reset = false) => {
  const lid = library.value?.library_id
  if (lid == null || matchingListLoading.value) return
  if (reset) {
    matchingListPage.value = 1
    matchingListItems.value = []
  }
  matchingListLoading.value = true
  try {
    const res = await getMatchingListListVisitor({
      page: matchingListPage.value,
      pageSize: MATCHING_LIST_PAGE_SIZE,
      keyword: '',
      filter_list: libraryMatchingFilterList.value as unknown as Record<string, unknown>
    })
    matchingListTotal.value = res.count ?? 0
    libraryMatchingTabCount.value = res.count ?? 0
    const rows = res.rows ?? []
    if (reset || matchingListPage.value === 1) {
      matchingListItems.value = rows
    } else {
      matchingListItems.value.push(...rows)
    }
  } catch {
    toast.add({
      title: '加载搭配列表失败',
      icon: 'i-heroicons-exclamation-circle',
      color: 'red'
    })
  } finally {
    matchingListLoading.value = false
  }
}

const loadMoreMatchingList = () => {
  if (matchingListLoading.value) return
  if (matchingListItems.value.length >= matchingListTotal.value) return
  matchingListPage.value += 1
  void fetchMatchingList()
}

const jumpToMatchingDetail = (item: MatchingListItem) => {
  if (!item.matching_id) return
  openMatchingDetailTab(item.matching_id)
}

async function openNewMatching() {
  if (!user.token) {
    toast.add({
      title: '请先登录',
      icon: 'i-heroicons-exclamation-circle',
      color: 'orange'
    })
    return
  }
  const lib = library.value
  if (!lib?.library_id) return
  showMatchingModal.value = false
  const editor = await waitForMountedRef({
    mounted: matchingEditorMounted,
    getRef: () => matchingAddEditRef.value,
    preload: loadMatchingAddEdit,
  })
  editor.showModel([{
    library_id: lib.library_id,
    clothes_img: lib.cover,
    clothes_note: lib.name
  } as WardrobeClothes])
}

function onMatchingAddSuccess() {
  matchingListRefreshKey.value += 1
  void fetchMatchingListCount()
  if (showMatchingModal.value) {
    void fetchMatchingList(true)
  }
}

function restoreFabActionsExpanded() {
  if (!import.meta.client || typeof localStorage === 'undefined') return
  try {
    const v = localStorage.getItem(FAB_ACTIONS_STORAGE_KEY)
    if (v !== null) fabActionsExpanded.value = v === '1'
  } catch {
    /* 忽略读取失败 */
  }
}

function persistFabActionsExpanded(expanded: boolean) {
  if (!import.meta.client || typeof localStorage === 'undefined') return
  try {
    localStorage.setItem(FAB_ACTIONS_STORAGE_KEY, expanded ? '1' : '0')
  } catch {
    /* 忽略写入失败 */
  }
}

function toggleFabActions() {
  fabActionsExpanded.value = !fabActionsExpanded.value
}

restoreFabActionsExpanded()

watch(fabActionsExpanded, (expanded) => {
  persistFabActionsExpanded(expanded)
})

/** 地址栏 `?comment_id=`：定位该条主楼评论 */
const focusCommentId = computed(() => {
  const raw = route.query.comment_id
  if (raw == null) return undefined
  const s = Array.isArray(raw) ? raw[0] : raw
  const n = Number.parseInt(String(s), 10)
  return Number.isFinite(n) && n > 0 ? n : undefined
})

const commentTotal = ref(0)
watch(
  () => pageData.value?.commentCount?.count,
  (n) => {
    if (typeof n === 'number') commentTotal.value = n
  },
  { immediate: true },
)
const mountCommentSection = ref(false)
onMounted(() => {
  runWhenIdle(() => {
    mountCommentSection.value = true
  }, 1200)
})

const showCommentModal = ref(false)
const commentModalRef = ref<InstanceType<typeof CommunityCommentModalType> | null>(null)
const commentSectionKey = ref(0)
const commentSectionRefreshFn = shallowRef<RefreshCommentRepliesFn | null>(null)
provide(communityCommentSectionRefreshKey, commentSectionRefreshFn)
const commentUiStore = useCommentUiStore()

async function ensureCommentModal() {
  return waitForMountedRef({
    mounted: commentModalEverOpened,
    getRef: () => commentModalRef.value,
    preload: loadCommunityCommentModal,
  })
}

const openCommentComposer = async () => {
  if (!user.token) {
    toast.add({
      title: '请先登录',
      icon: 'i-heroicons-exclamation-circle',
      color: 'red',
    })
    return
  }
  const lid = library.value?.library_id
  if (lid == null) return
  showCommentModal.value = true
  const modal = await ensureCommentModal()
  modal.showModel({
    id: lid,
    type: 'library',
  })
}

const openReplyComposer = async (payload: CommentOpenReplyPayload) => {
  if (!user.token) {
    toast.add({
      title: '请先登录',
      icon: 'i-heroicons-exclamation-circle',
      color: 'red',
    })
    return
  }
  const { comment, threadRootCommentId, subReply } = payload
  showCommentModal.value = true
  const modal = await ensureCommentModal()
  modal.showModel({
    id: comment.comment_id,
    type: 'reply',
    reply_to: subReply?.reply_to,
    reply_to_user: subReply?.replyToUser,
    reply_to_name:
      subReply?.replyToUser?.user_name ?? comment.user?.user_name ?? '',
    threadRootCommentId,
  })
}

async function refreshCommentCount() {
  const commentRes = await getCommentList({
    type: 'library',
    id: libraryId,
    page: 1,
    pageSize: 1,
  })
  if (pageData.value) {
    pageData.value = { ...pageData.value, commentCount: commentRes }
  }
}

const onCommentSuccess = async (
  comment: Comment,
  meta?: { parentCommentId: number }
) => {
  await refreshCommentCount()
  commentUiStore.flashNewCommentHighlight(comment.comment_id)
  if (meta?.parentCommentId != null) {
    await nextTick()
    commentSectionRefreshFn.value?.(meta.parentCommentId)
  } else {
    commentSectionKey.value += 1
  }
}

const onCommentTotalChange = (count: number) => {
  const n = count ?? 0
  libraryCommentTabCount.value = n
  commentTotal.value = n
}

const libraryCommentMyAvatar = computed(() => {
  const face = user.user?.user_face
  if (!face) {
    return `https://api.dicebear.com/7.x/avataaars/svg?seed=${user.user?.user_name || 'guest'}`
  }
  const trimmed = face.trim()
  if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith('//')) {
    return trimmed
  }
  return `${BASE_IMG}${trimmed.replace(/^\//, '')}`
})

async function prefetchLibraryTabCounts() {
  const lid = library.value?.library_id
  if (lid == null) return
  try {
    const [foreignRes, eventRes, matchingRes] = await Promise.all([
      getCommunityForeignList({
        page: 1,
        pageSize: 1,
        pk_id: lid,
        pk_type: LIBRARY_RETURN_GRAPH_PK_TYPE
      }),
      getEventRedblackList({
        page: 1,
        pageSize: 1,
        pk_id: lid,
        pk_type: 2
      }),
      getMatchingListListVisitor({
        page: 1,
        pageSize: 1,
        keyword: '',
        filter_list: [{ field: 'library_id', value: lid }] as unknown as Record<string, unknown>
      })
    ])
    libraryReturnTabCount.value = foreignRes.count ?? 0
    libraryEventTabCount.value = eventRes.count ?? 0
    libraryMatchingTabCount.value = matchingRes.count ?? 0
  } catch {
    // 角标预取失败时保持不显示
  }
}

async function openLibraryReturnChooseCommunity(e?: MouseEvent) {
  if (!user.token) {
    toast.add({
      title: '请先登录',
      icon: 'i-heroicons-exclamation-circle',
      color: 'orange'
    })
    return
  }
  if (!library.value?.library_id) return
  const chooser = await waitForMountedRef({
    mounted: libraryCommunityChooseMounted,
    getRef: () => libraryCommunityChooseRef.value,
    preload: loadCommunityChoose,
  })
  chooser.showModel(e)
}

async function onLibraryReturnCommunityChosen(item: Community) {
  const lid = library.value?.library_id
  if (lid == null) return
  libraryForeignLinkLoading.value = true
  try {
    await insertCommunityForeign({
      pk_type: LIBRARY_RETURN_GRAPH_PK_TYPE,
      community_id: item.community_id,
      pk_id: lid
    })
    toast.add({
      title: '已关联到本图鉴返图',
      icon: 'i-heroicons-check-circle',
      color: 'green'
    })
    libraryForeignRefreshKey.value += 1
  } catch (error: unknown) {
    console.error('关联返图帖子失败:', error)
    const msg = error instanceof Error ? error.message : '请稍后重试'
    toast.add({
      title: '关联失败',
      description: msg,
      icon: 'i-heroicons-x-circle',
      color: 'red'
    })
  } finally {
    libraryForeignLinkLoading.value = false
  }
}

async function goLibraryReturnNewPost(e?: MouseEvent) {
  if (!user.token) {
    toast.add({
      title: '请先登录',
      icon: 'i-heroicons-exclamation-circle',
      color: 'orange'
    })
    return
  }
  if (!library.value?.library_id) return
  const modal = await waitForMountedRef({
    mounted: libraryReturnPostModalMounted,
    getRef: () => libraryReturnPostModalRef.value,
    preload: loadCommunityPostModal,
  })
  modal.open(e)
}

function onLibraryReturnPostSuccess() {
  libraryForeignRefreshKey.value += 1
}

const formateState = (state: number) => {
  // 0 预约中 1尾款中 2截团制作 3现货在售
  switch (state) {
    case 0:
      return '预约中'
    case 1:
      return '尾款中'
    case 2:
      return '截团制作'
    case 3:
      return '现货在售'
    case 4:
      return '上新图透'
    default:
      return '未知'
  }
}

// 根据状态返回对应的背景颜色
const getStateColor = (state: number): string => {
  switch (state) {
    case 0: // 预约中
      return '#096e00' // 蓝色
    case 1: // 尾款中
      return '#f59e0b' // 橙色
    case 2: // 截团制作
      return '#8b5cf6' // 紫色
    case 3: // 现货在售
      return '#10b981' // 绿色
    case 4: // 上新图透
      return '#ff9eb5' // 粉色
    default:
      return '#6b7280' // 灰色（未知状态）
  }
}

const showSaleHistoryModal = ref(false)

/** 未发生或正在进行的贩售阶段（结束日不早于今天） */
const isLibraryPipeUpcomingOrActive = (pipe: LibraryPipe) => {
  if (!pipe.end_time) return true
  return !dayjs(pipe.end_time).isBefore(dayjs(), 'day')
}

const sortLibraryPipesDesc = (pipes: LibraryPipe[]) =>
  [...pipes].sort((a, b) => dayjs(b.start_time).valueOf() - dayjs(a.start_time).valueOf())

const hasLibraryPipe = computed(() => library_pipe.value.length > 0)
const activeLibraryPipes = computed(() =>
  sortLibraryPipesDesc(library_pipe.value.filter(isLibraryPipeUpcomingOrActive))
)
const sortedAllLibraryPipes = computed(() => sortLibraryPipesDesc(library_pipe.value))
const hasPastLibraryPipes = computed(() =>
  library_pipe.value.some((pipe) => !isLibraryPipeUpcomingOrActive(pipe))
)
const fetchLibraryVideo = async () => {
  const params = {
    pk_id: libraryId,
  }
  library_video.value = await getLibraryVideo(params)
}

// 处理人台图点击事件
function jumpToHumanPlatform(item: LibraryVideo) {
  const vid = item.video_id
  if (vid == null) return
  openHumanPlatform({
    videoId: vid,
    libraryId: library.value?.library_id,
    addr: item.addr,
    inAppNavigate: true,
  })
}

const handleVideoClick = async (item: LibraryVideo) => {
  // 点云类型：非 rad 跳转旧版人台；手机端 rad 跳转人台图页；桌面端 rad 弹窗查看
  if (item.pk_type === 2 && item.addr) {
    if (!libraryVideoAddrIsRad(item.addr) || isMobile.value) {
      jumpToHumanPlatform(item)
      return
    }
    const modelUrls = item.addr.split(',').filter(url => url.trim())
    const modelList = modelUrls.map((url, index) => ({
      url: url.trim(),
      type: 'splat' as const,
      position: [index * 3, 0, 0] as [number, number, number],
      options: {
        useDracoLoader: true,
        dracoDecoderPath: '/draco/gltf/'
      }
    }))
    const viewer = await waitForMountedRef({
      mounted: spzModelViewerMounted,
      getRef: () => spzModelViewerRef.value,
      preload: loadSPZModelViewer,
    })
    await viewer.showModel(modelList)
  }
}
const fetchLibraryPipe = async () => {
  let pk_id = libraryId
  if (library.value?.library_type !== '系列' && library.value?.parent_id !== 0) {
    pk_id = library.value?.parent_id as number
  }
  const res = await getLibraryPipeListAll({
    pk_id,
    pk_type: 0,
  })
  if (library.value?.library_type !== '系列' && library.value?.parent_id !== 0) {
    library_pipe.value = res.filter((item) => item.library_list?.some((child) => child.library_id === libraryId))
  } else {
    library_pipe.value = res
  }
}
const LIBRARY_DETAIL_SIMILAR_RECOMMEND_KEY = 'library-detail-similar-recommend-enabled'
const similarRows = ref<LibrarySimilarItem[]>([])
const similarLoading = ref(false)
const similarRecommendEnabled = ref(true)
/** onMounted 读取缓存后再响应开关变更，避免初始化时重复请求 */
const similarRecommendPrefsHydrated = ref(false)

function restoreSimilarRecommendEnabled() {
  if (!import.meta.client || typeof localStorage === 'undefined') return
  try {
    const v = localStorage.getItem(LIBRARY_DETAIL_SIMILAR_RECOMMEND_KEY)
    if (v !== null) similarRecommendEnabled.value = v === '1'
  } catch {
    /* 忽略读取失败 */
  }
}

function persistSimilarRecommendEnabled(enabled: boolean) {
  if (!import.meta.client || typeof localStorage === 'undefined') return
  try {
    localStorage.setItem(LIBRARY_DETAIL_SIMILAR_RECOMMEND_KEY, enabled ? '1' : '0')
  } catch {
    /* 忽略写入失败 */
  }
}

const senceForeignRows = ref<SenceForeign[]>([])
const senceForeignLoading = ref(false)
const senceForeignPage = ref(1)
const senceForeignTotal = ref(0)
const senceForeignHasMore = computed(() => senceForeignRows.value.length < senceForeignTotal.value)

const fabTotalBadgeCount = computed(() => {
  const returnCount = libraryReturnTabCount.value ?? 0
  const eventCount = libraryEventTabCount.value ?? 0
  const matchingCount = libraryMatchingTabCount.value ?? 0
  return returnCount + eventCount + matchingCount
})

const resolveSenceForeignSceneId = (item: SenceForeign) => item.sence?.sence_id ?? item.sence_id

async function fetchSenceForeignList(reset = false) {
  const lid = library.value?.library_id
  if (lid == null) return
  if (senceForeignLoading.value) return
  if (reset) {
    senceForeignPage.value = 1
  }
  senceForeignLoading.value = true
  try {
    const res = await getSenceForeignList({
      page: senceForeignPage.value,
      pageSize: SENCE_FOREIGN_PAGE_SIZE,
      where: {
        pk_id: lid,
        pk_type: LIBRARY_SENCE_FOREIGN_PK_TYPE
      }
    })
    const rows = (res.rows ?? []).filter((item) => resolveSenceForeignSceneId(item) != null)
    senceForeignTotal.value = res.count ?? 0
    if (reset || senceForeignPage.value === 1) {
      senceForeignRows.value = rows
    } else {
      senceForeignRows.value.push(...rows)
    }
  } catch {
    if (reset || senceForeignPage.value === 1) {
      senceForeignRows.value = []
      senceForeignTotal.value = 0
    }
  } finally {
    senceForeignLoading.value = false
  }
}

function loadMoreSenceForeign() {
  if (!senceForeignHasMore.value || senceForeignLoading.value) return
  senceForeignPage.value += 1
  void fetchSenceForeignList()
}

const cloneSceneLoading = ref(false)
const showCloneSceneConfirm = ref(false)
const cloneTargetSceneId = ref<number | null>(null)
const cloneTargetSceneName = ref('')

const deleteSenceForeignLoading = ref(false)
const showDeleteSenceForeignConfirm = ref(false)
const deleteSenceForeignTarget = ref<SenceForeign | null>(null)

const librarySceneChooseRef = ref<InstanceType<typeof SceneChooseType> | null>(null)
const librarySceneSubmitLoading = ref(false)

async function openLibrarySubmitScene(e?: MouseEvent) {
  if (!user.token) {
    toast.add({
      title: '请先登录',
      description: '登录后可将自己的场景投稿到本图鉴',
      icon: 'i-heroicons-exclamation-circle',
      color: 'orange'
    })
    return
  }
  if (!library.value?.library_id || librarySceneSubmitLoading.value) return
  const chooser = await waitForMountedRef({
    mounted: librarySceneChooseMounted,
    getRef: () => librarySceneChooseRef.value,
    preload: loadSceneChoose,
  })
  chooser.showModel(e)
}

async function onLibrarySceneChosen(list: Scene[]) {
  const lid = library.value?.library_id
  const selected = list[0]
  if (lid == null || selected?.sence_id == null || librarySceneSubmitLoading.value) return

  librarySceneSubmitLoading.value = true
  try {
    await insertSenceForeign({
      sence_id: selected.sence_id,
      pk_type: LIBRARY_SENCE_FOREIGN_PK_TYPE,
      pk_id: lid
    })
    toast.add({
      title: '投稿成功',
      description: '场景已关联到本图鉴',
      icon: 'i-heroicons-check-circle',
      color: 'green'
    })
    senceForeignPage.value = 1
    await fetchSenceForeignList(true)
  } catch (error: unknown) {
    console.error('投稿场景失败:', error)
    const msg = error instanceof Error ? error.message : '请稍后重试'
    toast.add({
      title: '投稿失败',
      description: msg,
      icon: 'i-heroicons-x-circle',
      color: 'red'
    })
  } finally {
    librarySceneSubmitLoading.value = false
  }
}

function isSenceForeignSceneOwner(item: SenceForeign) {
  const myId = user.user?.user_id
  if (myId == null) return false
  return item.user_id === myId
}

/** 场景详情 / 编辑：UniApp outerLink2、鸿蒙 Outlink、浏览器新标签 */
function openSceneInNewTab(senceId: number, edit = false) {
  const sceneUrl = `/scene/detail/${senceId}${edit ? '?edit=1' : ''}`
  const fullUrl = `https://lolitalibrary.com${sceneUrl}`

  if (isHtml5PlusWebview()) {
    void ensureUniWebview().then((u) => {
      if (u?.navigateTo) {
        u.navigateTo({
          url: `/pages/common/outerLink2?fullScreen=true&url=${fullUrl}`,
          fail: () => {
            console.log('跳转错误')
          },
        })
      } else {
        window.open(sceneUrl, '_blank', 'noopener,noreferrer')
      }
    })
    return
  }

  if (port.value) {
    try {
      port.value.postMessage(JSON.stringify({
        type: 'jump',
        path: 'Outlink',
        params: { url: fullUrl },
      }))
    } catch {
      window.open(sceneUrl, '_blank', 'noopener,noreferrer')
    }
    return
  }

  window.open(sceneUrl, '_blank', 'noopener,noreferrer')
}

function jumpToSceneDetail(senceId: number | null | undefined) {
  if (senceId == null) return
  openSceneInNewTab(senceId, false)
}

function jumpToSceneEdit(senceId: number | null | undefined) {
  if (senceId == null) return
  openSceneInNewTab(senceId, true)
}

function openCloneSenceForeignConfirm(item: SenceForeign) {
  if (!user.user?.user_id) {
    toast.add({
      title: '请先登录',
      description: '登录后可克隆场景到自己的账号',
      icon: 'i-heroicons-exclamation-circle',
      color: 'orange'
    })
    return
  }
  const sourceId = resolveSenceForeignSceneId(item)
  if (sourceId == null) return
  if (cloneSceneLoading.value) return

  cloneTargetSceneId.value = sourceId
  cloneTargetSceneName.value = item.sence?.sence_desc || '未命名场景'
  showCloneSceneConfirm.value = true
}

async function confirmCloneSenceForeign() {
  const sourceId = cloneTargetSceneId.value
  if (sourceId == null || cloneSceneLoading.value) return

  cloneSceneLoading.value = true
  try {
    const detail = await getSceneId({ sence_id: sourceId })
    const json = detail.json_data
    if (json == null || !Array.isArray(json.objects)) {
      toast.add({
        title: '无法克隆',
        description: '场景数据无效',
        icon: 'i-heroicons-exclamation-circle',
        color: 'orange'
      })
      return
    }

    const json_data = JSON.parse(JSON.stringify(json)) as SceneJSON
    json_data.origin = sourceId
    const res = await insertScene({ json_data })
    toast.add({
      title: '克隆成功',
      description: '正在打开新场景',
      icon: 'i-heroicons-check-circle',
      color: 'green'
    })
    showCloneSceneConfirm.value = false
    jumpToSceneEdit(res.sence_id)
  } catch (error) {
    console.error('克隆场景失败:', error)
    toast.add({
      title: '克隆失败',
      icon: 'i-heroicons-x-circle',
      color: 'red'
    })
  } finally {
    cloneSceneLoading.value = false
  }
}

function openDeleteSenceForeignConfirm(item: SenceForeign) {
  if (!isSenceForeignSceneOwner(item)) return
  if (deleteSenceForeignLoading.value) return
  deleteSenceForeignTarget.value = item
  showDeleteSenceForeignConfirm.value = true
}

async function confirmDeleteSenceForeign() {
  const item = deleteSenceForeignTarget.value
  const lid = library.value?.library_id
  const sourceId = item ? resolveSenceForeignSceneId(item) : null
  if (item == null || lid == null || sourceId == null || deleteSenceForeignLoading.value) return
  if (!isSenceForeignSceneOwner(item)) return

  deleteSenceForeignLoading.value = true
  try {
    const detail = await getSceneId({ sence_id: sourceId })
    if (detail.user_id !== user.user?.user_id) {
      toast.add({
        title: '无法删除',
        description: '仅场景拥有者可移除投稿',
        icon: 'i-heroicons-exclamation-circle',
        color: 'orange'
      })
      return
    }

    await deleteSenceForeign({
      sence_id: sourceId,
      pk_type: LIBRARY_SENCE_FOREIGN_PK_TYPE,
      pk_id: lid
    })
    toast.add({
      title: '已移除投稿',
      icon: 'i-heroicons-check-circle',
      color: 'green'
    })
    showDeleteSenceForeignConfirm.value = false
    deleteSenceForeignTarget.value = null
    senceForeignPage.value = 1
    await fetchSenceForeignList(true)
  } catch (error) {
    console.error('移除场景投稿失败:', error)
    toast.add({
      title: '移除失败',
      icon: 'i-heroicons-x-circle',
      color: 'red'
    })
  } finally {
    deleteSenceForeignLoading.value = false
  }
}

const planForeignRows = ref<PlanForeign[]>([])
const planForeignLoading = ref(false)
const planForeignPage = ref(1)
const planForeignTotal = ref(0)
const planForeignHasMore = computed(() => planForeignRows.value.length < planForeignTotal.value)
const libraryPlanChooseRef = ref<InstanceType<typeof PlanChooseType> | null>(null)
const libraryPlanSubmitLoading = ref(false)
const libraryPlanImportRef = ref<InstanceType<typeof PlanAddEditType> | null>(null)
const libraryPlanImportDraft = ref<PlanList | null>(null)
/** 从图鉴入库服饰后导入定尾时，预关联刚创建的服饰 */
const linkedClothesForPlanImport = ref<WardrobeClothes | null>(null)
const deletePlanForeignLoading = ref(false)
const showDeletePlanForeignConfirm = ref(false)
const deletePlanForeignTarget = ref<PlanForeign | null>(null)

function planForeignCoverSrc(plan?: PlanList | null) {
  const path = firstPlanCoverPath(plan?.plan_cover) || PLAN_COVER_DEFAULT
  return `${BASE_IMG}${path}?x-oss-process=image/quality,q_80/resize,w_300,h_300`
}

function isPlanForeignStarted(item: PlanForeign) {
  return isPlanDeadlinePassed(item.plan?.end_time)
}

function isPlanForeignOwner(item: PlanForeign) {
  const myId = user.user?.user_id
  if (myId == null) return false
  // 投稿用户可删（兼容 number/string）
  return Number(item.user_id) === Number(myId)
    || Number(item.plan?.create_user) === Number(myId)
}

function buildPlanImportDraft(plan: PlanList): PlanList {
  return {
    plan_name: plan.plan_name,
    need_money: plan.need_money,
    plan_note: plan.plan_note,
    plan_cover: plan.plan_cover,
    end_time: plan.end_time,
    have_money: 0,
    plan_list: (plan.plan_list || []).map((c) => ({
      need_money: c.need_money,
      end_time: c.end_time,
      plan_note: c.plan_note
    }))
  }
}

let planForeignFetchSeq = 0

async function fetchPlanForeignList(reset = false) {
  const lid = library.value?.library_id
  if (lid == null) return
  // 非强制刷新时避免并发；reset 用序号丢弃过期响应，避免投稿后刷新被跳过
  if (planForeignLoading.value && !reset) return
  if (reset) {
    planForeignPage.value = 1
  }
  const seq = ++planForeignFetchSeq
  planForeignLoading.value = true
  try {
    const res = await getPlanForeignList({
      page: planForeignPage.value,
      pageSize: PLAN_FOREIGN_PAGE_SIZE,
      where: {
        pk_id: lid,
        pk_type: LIBRARY_PLAN_FOREIGN_PK_TYPE
      }
    })
    if (seq !== planForeignFetchSeq) return
    const rows = (res.rows ?? [])
      .map((item) => {
        const listId = item.list_id ?? item.plan?.list_id
        return listId == null ? item : { ...item, list_id: Number(listId) }
      })
      .filter((item) => item.list_id != null && item.plan != null)
    planForeignTotal.value = res.count ?? 0
    if (reset || planForeignPage.value === 1) {
      planForeignRows.value = rows
    } else {
      planForeignRows.value.push(...rows)
    }
  } catch (error) {
    console.error('获取定尾投稿列表失败:', error)
    if (seq !== planForeignFetchSeq) return
    if (reset || planForeignPage.value === 1) {
      planForeignRows.value = []
      planForeignTotal.value = 0
    }
  } finally {
    if (seq === planForeignFetchSeq) {
      planForeignLoading.value = false
    }
  }
}

function loadMorePlanForeign() {
  if (!planForeignHasMore.value || planForeignLoading.value) return
  planForeignPage.value += 1
  void fetchPlanForeignList()
}

async function openLibrarySubmitPlan(e?: MouseEvent) {
  if (!user.token) {
    toast.add({
      title: '请先登录',
      description: '登录后可将自己的定尾计划投稿到本图鉴',
      icon: 'i-heroicons-exclamation-circle',
      color: 'orange'
    })
    return
  }
  if (!library.value?.library_id || libraryPlanSubmitLoading.value) return
  const chooser = await waitForMountedRef({
    mounted: libraryPlanChooseMounted,
    getRef: () => libraryPlanChooseRef.value,
    preload: loadPlanChoose,
  })
  chooser.showModel(e)
}

async function onLibraryPlanChosen(list: PlanList[]) {
  const lid = library.value?.library_id
  const selected = list[0]
  if (lid == null || selected?.list_id == null || libraryPlanSubmitLoading.value) return

  libraryPlanSubmitLoading.value = true
  try {
    await insertPlanForeign({
      list_id: selected.list_id,
      pk_type: LIBRARY_PLAN_FOREIGN_PK_TYPE,
      pk_id: lid
    })
    toast.add({
      title: '投稿成功',
      description: '定尾计划已关联到本图鉴',
      icon: 'i-heroicons-check-circle',
      color: 'green'
    })
    planForeignPage.value = 1
    await fetchPlanForeignList(true)
  } catch (error: unknown) {
    console.error('投稿定尾失败:', error)
    const msg = error instanceof Error ? error.message : '请稍后重试'
    toast.add({
      title: '投稿失败',
      description: msg,
      icon: 'i-heroicons-x-circle',
      color: 'red'
    })
  } finally {
    libraryPlanSubmitLoading.value = false
  }
}

/** 导入定尾：直接打开定尾计划创建弹窗（可选手动关联服饰） */
async function openLibraryImportPlan(item: PlanForeign, e?: MouseEvent) {
  if (!user.token) {
    toast.add({
      title: '请先登录',
      description: '登录后可导入定尾计划到自己的账号',
      icon: 'i-heroicons-exclamation-circle',
      color: 'orange'
    })
    return
  }
  const plan = item.plan
  if (!plan) return
  linkedClothesForPlanImport.value = null
  libraryPlanImportDraft.value = buildPlanImportDraft(plan)
  const editor = await waitForMountedRef({
    mounted: libraryPlanImportMounted,
    getRef: () => libraryPlanImportRef.value,
    preload: loadPlanAddEdit,
  })
  await nextTick()
  editor.showModel(e)
}

/* ---------- 定尾车：版型有价格可加入，本地缓存；以 parent_id（为 0 则以自身 library_id）为基准 ---------- */
/** 加入时的图鉴信息快照：同父图鉴的子图鉴共用一辆车 */
interface PlanCartLibraryInfo {
  libraryId: number
  name: string
  shopName: string
  state: string
  link: string
  /** 封面相对路径（当前图鉴） */
  cover: string
  /** 顶级图鉴（有父则用父，否则自身） */
  topLibraryId: number
  topLibraryName: string
  topLibraryCover: string
  /** 尾款结束时间（YYYY-MM-DD HH:mm:ss） */
  arrearsEnd: string | null
  shopCountry?: number
  currency: string
}

interface PatternPlanCartEntry {
  id: string
  patternName: string
  note: string
  price: number
  stages: LibrarySkuStage[]
  info: PlanCartLibraryInfo
}

interface PatternPlanCartRow {
  entryId: string
  patternName: string
  note: string
  amount: number
  /** 定金 / 尾款；单一价格时为空 */
  stage: '定金' | '尾款' | ''
  /** 该阶段截止时间（time[1]） */
  endTime?: string | null
}

interface PlanCartGroup {
  topLibraryId: number
  topLibraryName: string
  topLibraryCover: string
  entries: PatternPlanCartEntry[]
  rows: PatternPlanCartRow[]
  total: number
}

const PLAN_CART_STORAGE_PREFIX = 'qhx_library_plan_cart_v1:'
const planCartList = ref<PatternPlanCartEntry[]>([])
const showPlanCart = ref(false)
const planImportSourceIds = ref<string[]>([])

/** 缓存基准：有父图鉴用 parent_id，否则用自己的 library_id；详情未加载时为空 */
const planCartBaseId = computed(() => {
  const lib = library.value
  if (!lib) return 0
  return Number(lib.parent_id) || Number(lib.library_id) || 0
})
const planCartStorageKey = computed(() =>
  planCartBaseId.value ? `${PLAN_CART_STORAGE_PREFIX}${planCartBaseId.value}` : ''
)

/** 当前内存中的车对应的缓存 key；与 planCartStorageKey 不一致时禁止写入，避免串到别的图鉴 */
let planCartLoadedKey = ''

const loadPlanCartFromStorage = () => {
  if (typeof window === 'undefined') return
  const key = planCartStorageKey.value
  planCartLoadedKey = key
  if (!key) {
    planCartList.value = []
    return
  }
  try {
    const raw = window.localStorage.getItem(key)
    const parsed = raw ? JSON.parse(raw) : []
    planCartList.value = Array.isArray(parsed)
      ? parsed
        .filter((entry): entry is PatternPlanCartEntry => !!entry?.id && !!entry?.patternName && !!entry?.info)
        .map((entry) => ({
          ...entry,
          stages: Array.isArray(entry.stages) ? normalizeSkuStages(entry.stages) : []
        }))
      : []
  } catch {
    planCartList.value = []
  }
}

const savePlanCartToStorage = () => {
  if (typeof window === 'undefined') return
  const key = planCartStorageKey.value
  if (!key || planCartLoadedKey !== key) return
  try {
    if (planCartList.value.length) {
      window.localStorage.setItem(key, JSON.stringify(planCartList.value))
    } else {
      window.localStorage.removeItem(key)
    }
  } catch (error) {
    console.warn('定尾车写入本地缓存失败', error)
  }
}

const planCartHydrated = ref(false)
onMounted(() => {
  loadPlanCartFromStorage()
  planCartHydrated.value = true
})
watch(planCartStorageKey, () => {
  if (planCartHydrated.value) loadPlanCartFromStorage()
})
watch(planCartList, () => {
  if (planCartHydrated.value) savePlanCartToStorage()
}, { deep: true })

const getSkuPlanPrice = (item: LibrarySkuItem): number => {
  const amountStages = item.stages.filter((stage) => stage.amount != null)
  const value = amountStages.length
    ? amountStages.reduce((sum, stage) => sum + (stage.amount ?? 0), 0)
    : Number(item.library_price) || 0
  return Math.round(value * 100) / 100
}

const canAddSkuToPlanCart = (item: LibrarySkuItem) => getSkuPlanPrice(item) > 0

/** 当前图鉴信息快照（含顶级图鉴） */
const snapshotLibraryInfo = (): PlanCartLibraryInfo => {
  const lib = library.value
  const top = parent.value || lib
  const arrearsEnd = lib?.arrears_end
  return {
    libraryId: Number(lib?.library_id) || 0,
    name: lib?.name || '',
    shopName: shop.value?.shop_name?.trim() || lib?.shop?.shop_name?.trim() || '',
    state: lib?.state || '',
    link: lib?.link || '',
    cover: normalizeSkuCoverPath(lib?.cover),
    topLibraryId: Number(top?.library_id) || Number(lib?.parent_id) || Number(lib?.library_id) || 0,
    topLibraryName: top?.name || lib?.name || '',
    topLibraryCover: normalizeSkuCoverPath(top?.cover || lib?.cover),
    arrearsEnd: arrearsEnd && dayjs(arrearsEnd).isValid()
      ? dayjs(arrearsEnd).format('YYYY-MM-DD HH:mm:ss')
      : null,
    shopCountry: lib?.shop_country,
    currency: formatLabel(lib?.shop_country || 0, config.config?.money_type) || ''
  }
}

const makePlanCartEntry = (item: LibrarySkuItem, id: string): PatternPlanCartEntry => ({
  id,
  patternName: item.library_pattern,
  note: item.note?.trim() || '',
  price: getSkuPlanPrice(item),
  stages: item.stages
    .filter((stage) => stage.amount != null && stage.amount > 0)
    .map((stage) => ({
      stage: stage.stage,
      amount: stage.amount,
      time: stage.time
    })),
  info: snapshotLibraryInfo()
})

/** 按「图鉴 + 版型 + 备注」识别同一条 */
const findPlanCartIndexBySku = (item: LibrarySkuItem): number => {
  const libraryId = Number(library.value?.library_id) || 0
  const note = item.note?.trim() || ''
  return planCartList.value.findIndex(
    (entry) =>
      entry.info.libraryId === libraryId
      && entry.patternName === item.library_pattern
      && entry.note === note
  )
}

const isSkuInPlanCart = (item: LibrarySkuItem) => findPlanCartIndexBySku(item) >= 0

const addSkuToPlanCart = (item: LibrarySkuItem) => {
  if (!canAddSkuToPlanCart(item)) return
  const index = findPlanCartIndexBySku(item)
  // 已在车内：再点即移除
  if (index >= 0) {
    planCartList.value.splice(index, 1)
    if (!planCartList.value.length) showPlanCart.value = false
    showToast('已移出定尾车')
    return
  }
  planCartList.value.push(
    makePlanCartEntry(
      item,
      `cart-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
    )
  )
  showToast('已加入定尾车')
}

const removeFromPlanCart = (id: string) => {
  const index = planCartList.value.findIndex((entry) => entry.id === id)
  if (index >= 0) planCartList.value.splice(index, 1)
  if (!planCartList.value.length) showPlanCart.value = false
}

const clearPlanCartGroup = (topLibraryId: number) => {
  planCartList.value = planCartList.value.filter((entry) => {
    const tid = entry.info.topLibraryId || entry.info.libraryId
    return tid !== topLibraryId
  })
  if (!planCartList.value.length) showPlanCart.value = false
}

const clearPlanCart = () => {
  planCartList.value = []
  showPlanCart.value = false
}

/** 金额换算为人民币（定尾计划按人民币记；无汇率则原值） */
const toPlanMoney = (amount: number, info: PlanCartLibraryInfo): number => {
  if (info.shopCountry == null) return amount
  const rmb = exchangeRate(info.shopCountry, amount)
  const value = rmb ? Number(rmb) : amount
  return Number.isFinite(value) ? Math.round(value * 100) / 100 : amount
}

/** 条目 → 子计划行：有定金/尾款拆成两条，否则一条（金额已换算为人民币） */
const getEntryRows = (entry: PatternPlanCartEntry): PatternPlanCartRow[] => {
  const base = { entryId: entry.id, patternName: entry.patternName, note: entry.note }
  const amountStages = (entry.stages || []).filter((stage) => stage.amount != null && stage.amount > 0)
  if (amountStages.length) {
    return amountStages.map((stage) => ({
      ...base,
      amount: toPlanMoney(stage.amount ?? 0, entry.info),
      stage: stage.stage,
      endTime: stage.time?.[1]?.trim() || null
    }))
  }
  return [{ ...base, amount: toPlanMoney(entry.price, entry.info), stage: '', endTime: null }]
}

/** 按顶级图鉴分组：每个顶级图鉴一张卡片，下列子计划 */
const planCartGroups = computed((): PlanCartGroup[] => {
  const map = new Map<number, PlanCartGroup>()
  for (const entry of planCartList.value) {
    const topId = entry.info.topLibraryId || entry.info.libraryId || 0
    let group = map.get(topId)
    if (!group) {
      group = {
        topLibraryId: topId,
        topLibraryName: entry.info.topLibraryName || entry.info.name || '未命名图鉴',
        topLibraryCover: entry.info.topLibraryCover || entry.info.cover || '',
        entries: [],
        rows: [],
        total: 0
      }
      map.set(topId, group)
    }
    group.entries.push(entry)
    group.rows.push(...getEntryRows(entry))
  }
  for (const group of map.values()) {
    group.total = Math.round(group.rows.reduce((sum, row) => sum + row.amount, 0) * 100) / 100
  }
  return [...map.values()]
})

const planCartCount = computed(() => planCartList.value.length)

/** 条目列表 + 图鉴信息 → 定尾计划草稿（计划名/封面取顶级图鉴） */
const buildPlanDraft = (entries: PatternPlanCartEntry[], info: PlanCartLibraryInfo): PlanList => {
  const rows = entries.flatMap((entry) => getEntryRows(entry))
  const stages = rows.map((row) => {
    const label = [row.patternName, row.note].filter(Boolean).join(' ')
    const sourceName = info.name && info.name !== info.topLibraryName ? info.name : ''
    const noteCore = [sourceName, label].filter(Boolean).join(' · ')
    const stageEnd = row.endTime && dayjs(row.endTime).isValid()
      ? dayjs(row.endTime).format('YYYY-MM-DD HH:mm:ss')
      : null
    return {
      need_money: row.amount,
      end_time: stageEnd || (row.stage === '尾款' ? info.arrearsEnd : null),
      plan_note: row.stage ? `${noteCore || label} · ${row.stage}` : (noteCore || label)
    } as unknown as PlanList
  })
  const planName = (info.topLibraryName || info.name || '').slice(0, 20)
  const noteParts = [
    info.topLibraryName ? `图鉴：${info.topLibraryName}` : '',
    info.shopName,
    info.state,
    info.link
  ].filter(Boolean)
  return {
    plan_name: planName,
    need_money: Math.round(rows.reduce((sum, row) => sum + row.amount, 0) * 100) / 100,
    have_money: 0,
    plan_note: noteParts.join(' · '),
    plan_cover: info.topLibraryCover || info.cover,
    plan_list: stages
  }
}

const openPlanCart = () => {
  if (!planCartList.value.length) {
    showToast('定尾车是空的，先给有价格的版型点加号')
    return
  }
  showPlanCart.value = true
}

const openPlanEditor = async (draft: PlanList, sourceIds: string[], e?: MouseEvent) => {
  if (!user.token) {
    showToast('请先登录')
    return
  }
  // 定尾车生成：不带刚入库服饰关联
  if (sourceIds.length) {
    linkedClothesForPlanImport.value = null
  }
  libraryPlanImportDraft.value = draft
  planImportSourceIds.value = sourceIds
  showPlanCart.value = false
  const editor = await waitForMountedRef({
    mounted: libraryPlanImportMounted,
    getRef: () => libraryPlanImportRef.value,
    preload: loadPlanAddEdit,
  })
  await nextTick()
  editor.showModel(e)
}

/** 按顶级图鉴分组生成 */
const generatePlanFromGroup = (group: PlanCartGroup, e?: MouseEvent) => {
  if (!group.entries.length) return
  const info = {
    ...group.entries[0].info,
    topLibraryId: group.topLibraryId,
    topLibraryName: group.topLibraryName,
    topLibraryCover: group.topLibraryCover,
    name: group.topLibraryName,
    cover: group.topLibraryCover
  }
  return openPlanEditor(
    buildPlanDraft(group.entries, info),
    group.entries.map((entry) => entry.id),
    e
  )
}

/** 创建成功：把已用于生成的条目移出车；清空入库定尾关联 */
const onLibraryPlanImportInserted = () => {
  const ids = new Set(planImportSourceIds.value)
  planCartList.value = planCartList.value.filter((entry) => !ids.has(entry.id))
  planImportSourceIds.value = []
  libraryPlanImportDraft.value = null
  linkedClothesForPlanImport.value = null
  pendingImportedClothes.value = null
}

function openDeletePlanForeignConfirm(item: PlanForeign) {
  if (!isPlanForeignOwner(item)) return
  if (deletePlanForeignLoading.value) return
  deletePlanForeignTarget.value = item
  showDeletePlanForeignConfirm.value = true
}

async function confirmDeletePlanForeign() {
  const item = deletePlanForeignTarget.value
  const lid = library.value?.library_id
  if (item == null || lid == null || deletePlanForeignLoading.value) return
  if (!isPlanForeignOwner(item)) return

  deletePlanForeignLoading.value = true
  try {
    await deletePlanForeign({
      list_id: item.list_id,
      pk_type: LIBRARY_PLAN_FOREIGN_PK_TYPE,
      pk_id: lid
    })
    toast.add({
      title: '已移除投稿',
      icon: 'i-heroicons-check-circle',
      color: 'green'
    })
    showDeletePlanForeignConfirm.value = false
    deletePlanForeignTarget.value = null
    planForeignPage.value = 1
    await fetchPlanForeignList(true)
  } catch (error) {
    console.error('移除定尾投稿失败:', error)
    toast.add({
      title: '移除失败',
      icon: 'i-heroicons-x-circle',
      color: 'red'
    })
  } finally {
    deletePlanForeignLoading.value = false
  }
}

const routeLibraryId = computed(() => {
  const n = Number.parseInt(String(route.params.id), 10)
  return Number.isNaN(n) ? null : n
})
const formatSimilarityScore = (score: number) => {
  if (score >= 0 && score <= 1) {
    return `${(score * 100).toFixed(0)}%`
  }
  return Number.isInteger(score) ? String(score) : score.toFixed(2)
}
const fetchSimilarLibraries = async (lid: number) => {
  similarLoading.value = true
  try {
    const res = await getLibrarySimilar({ library_id: lid, pageSize: 20 })
    const rows = res.rows ?? []
    similarRows.value = rows.filter((r) => r.library_id !== lid)
  } catch {
    similarRows.value = []
  } finally {
    similarLoading.value = false
  }
}

onMounted(async () => {
  if (!library.value) {
    try {
      await refreshPageData()
    } catch {
      // SSR 或首次 useAsyncData 异常时客户端补拉失败则保持空状态
    }
  }

  restoreSimilarRecommendEnabled()
  similarRecommendPrefsHydrated.value = true

  const lid = routeLibraryId.value
  const clientTasks: Promise<unknown>[] = [
    fetchLibraryVideo(),
    fetchLibraryPipe(),
    prefetchLibraryTabCounts(),
  ]
  if (lid != null) {
    if (SHOW_LIBRARY_SCENE) {
      clientTasks.push(fetchSenceForeignList(true))
    }
    clientTasks.push(fetchPlanForeignList(true))
    if (similarRecommendEnabled.value) {
      clientTasks.push(fetchSimilarLibraries(lid))
    }
  }
  await Promise.all(clientTasks)

  await nextTick()
  detailImageLayout.value = readDetailImageLayoutPref()
  detailImageLayoutReady.value = true
})

onUnmounted(() => {
  commentUiStore.clearNewCommentHighlight()
})

watch(routeLibraryId, (lid) => {
  if (!import.meta.client) {
    return
  }
  if (lid == null) {
    similarRows.value = []
    senceForeignRows.value = []
    senceForeignTotal.value = 0
    senceForeignPage.value = 1
    planForeignRows.value = []
    planForeignTotal.value = 0
    planForeignPage.value = 1
    libraryMatchingTabCount.value = undefined
    matchingListItems.value = []
    matchingListTotal.value = 0
    return
  }
  libraryMatchingTabCount.value = undefined
  matchingListItems.value = []
  matchingListTotal.value = 0
  void prefetchLibraryTabCounts()
  if (similarRecommendEnabled.value) {
    void fetchSimilarLibraries(lid)
  } else {
    similarRows.value = []
    similarLoading.value = false
  }
  if (SHOW_LIBRARY_SCENE) {
    void fetchSenceForeignList(true)
  }
  void fetchPlanForeignList(true)
})

watch(showMatchingModal, (open) => {
  if (open) {
    void fetchMatchingList(true)
  } else {
    void fetchMatchingListCount()
  }
})

watch(similarRecommendEnabled, (enabled) => {
  if (!similarRecommendPrefsHydrated.value) return
  persistSimilarRecommendEnabled(enabled)
  const lid = routeLibraryId.value
  if (lid == null) return
  if (enabled) {
    void fetchSimilarLibraries(lid)
  } else {
    similarRows.value = []
    similarLoading.value = false
  }
})
interface WikiParams {
  wiki_name: string
  type_id: number
}

// biome-ignore lint/suspicious/noExplicitAny: uni-webview-js 类型声明缺失
let uni: any

async function ensureUniWebview() {
  if (uni) return uni
  uni = await import('@dcloudio/uni-webview-js').catch((err) => {
    console.error('Failed to load uni-webview-js:', err)
    return undefined
  })
  return uni
}

const port = computed(() => config.getPort())
const jumpToWiki = async (params: WikiParams) => {
  const { wiki_name, type_id } = params
  if (!wiki_name) return
  
  try {
    // 调用接口查询 wiki，获取 wiki_id
    const wikiParams: WikiDetailParams = {
      wiki_name: wiki_name.trim(),
      type_id: type_id
    }
    const wikiDetail = await getWikiDetail(wikiParams)
    
    if (!wikiDetail || !wikiDetail.wiki_id) {
      toast.add({
        title: '未找到对应的百科词条',
        icon: 'i-heroicons-exclamation-circle',
        color: 'orange'
      })
      return
    }
    
    const wikiId = typeof wikiDetail.wiki_id === 'number' 
      ? wikiDetail.wiki_id 
      : Number.parseInt(String(wikiDetail.wiki_id))
    
    if (Number.isNaN(wikiId)) {
      toast.add({
        title: '百科ID无效',
        icon: 'i-heroicons-exclamation-circle',
        color: 'red'
      })
      return
    }
    
    // 根据 wiki_id 跳转
    const isInUniApp =
      typeof window !== 'undefined' &&
      navigator.userAgent.includes('Html5Plus')

    if (isInUniApp) {
      void ensureUniWebview().then((u) => {
        if (u?.navigateTo) {
          u.navigateTo({
            url: `/pages/lolitaWiki/detail/${wikiId}`,
            fail: () => {
              console.log('跳转错误')
            },
          })
        } else {
          void navigateTo(`/lolitaWiki/detail/${wikiId}`)
        }
      })
    } else if (port.value) {
      // 鸿蒙系统
      port.value.postMessage(JSON.stringify({
        type: 'jump',
        path: 'Outlink',
        params: {
          url: `https://lolitalibrary.com/lolitaWiki/detail/${wikiId}`
        }
      }))
    } else {
      // 普通网页环境
      navigateTo(`/lolitaWiki/detail/${wikiId}`)
    }
  } catch (error) {
    console.error('查询wiki失败:', error)
    toast.add({
      title: '查询百科失败',
      icon: 'i-heroicons-exclamation-circle',
      color: 'red'
    })
  }
}
useHead({
  title: library.value ? library.value.name : 'Lolita图鉴',
  meta: [
    {
      name: 'keywords',
      content: `${library.value?.name} Lo研社,Lolita图鉴,Lolita图书馆`
    },
    {
      name: 'description',
      content: '洛丽塔图书馆汇总,Lolita图书馆'
    }
  ]
})
const exchangeRate = (shop_country: number, price: number) => {
  if (!config.config) {
    return false
  }
  const index = config.config.money_type.findIndex((item) => {
    return item.value === shop_country
  })
  if (!price) {
    return false
  }
  if (index !== -1 && config.config.money_type[index].exchange_rate) {
    const exchange_rate = config.config.money_type[index].exchange_rate
    if (!config.config.exchange_rate[exchange_rate]) {
      return false
    }
    return (price / config.config.exchange_rate[exchange_rate]).toFixed(2)
  }
  return false
}

// 加入衣柜相关
const libraryTypeColorChooseRef = ref<InstanceType<typeof LibraryTypeColorChooseType> | null>(null)
const clothesAddRef = ref<InstanceType<typeof ClothesAddType> | null>(null)
const wardrobeCount = ref(0)
const isInWardrobe = ref(false)
const wardrobeLoading = ref(false)

// 检查是否已加入衣柜
const checkWardrobeStatus = async () => {
  if (!library.value?.library_id || !user.token) {
    return
  }
  
  wardrobeLoading.value = true
  try {
    const data = await getWardrobeListOptions({
      library_id: library.value.library_id
    })
    // 检查是否有至少一个衣柜包含该图鉴
    isInWardrobe.value = data.some(item => item.is_wardrobe !== 0 && !!item.is_wardrobe)
    // 统计已加入的衣柜数量
    // wardrobeCount.value = data.filter(item => item.is_wardrobe !== 0 && !!item.is_wardrobe).length
  } catch (error) {
    console.error('检查衣柜状态失败:', error)
  } finally {
    wardrobeLoading.value = false
  }
}

/** 加入衣柜时记住型色选择，成功后若未建计划可带入定尾 */
const pendingClothesImportChoose = ref<LibraryTypeColorChooseResult | null>(null)
const pendingImportedClothes = ref<WardrobeClothes | null>(null)
const showImportPlanAfterClothesConfirm = ref(false)
const showClothesImportPlanStagePicker = ref(false)

interface ClothesImportPlanStageOption {
  id: string
  patternName: string
  note?: string
  stage: LibrarySkuStageKind
  amount: number
  endTime: string | null
  selected: boolean
}

const clothesImportPlanStageOptions = ref<ClothesImportPlanStageOption[]>([])

const resolveSkuStageEndTime = (stage?: LibrarySkuStage | null) => {
  const end = stage?.time?.[1]?.trim()
  if (end && dayjs(end).isValid()) return dayjs(end).format('YYYY-MM-DD HH:mm:ss')
  const start = stage?.time?.[0]?.trim()
  if (start && dayjs(start).isValid()) return dayjs(start).format('YYYY-MM-DD HH:mm:ss')
  return null
}

/** 按入库所选版型（无则全量 SKU）列出定金/尾款；无金额按 0，有时间带结束时间 */
const buildClothesImportPlanStageOptions = (): ClothesImportPlanStageOption[] => {
  const labels = (pendingClothesImportChoose.value?.selected_type_labels || [])
    .map((s) => String(s || '').trim())
    .filter(Boolean)
  const skus = librarySkuList.value
  const patterns = labels.length
    ? labels.map((name) => {
      const sku = skus.find((item) => item.library_pattern === name)
      return { name, sku, note: sku?.note }
    })
    : skus.map((sku) => ({
      name: sku.library_pattern,
      sku,
      note: sku.note
    }))

  if (!patterns.length) {
    patterns.push({
      name: library.value?.name || '定尾计划',
      sku: undefined,
      note: undefined
    })
  }

  const stageKinds: LibrarySkuStageKind[] = ['定金', '尾款']
  const options: ClothesImportPlanStageOption[] = []
  for (const pattern of patterns) {
    for (const stage of stageKinds) {
      const row = pattern.sku ? getSkuStage(pattern.sku, stage) : undefined
      options.push({
        id: `${pattern.name}__${stage}__${options.length}`,
        patternName: pattern.name,
        note: pattern.note,
        stage,
        amount: row?.amount != null && Number.isFinite(row.amount) ? Number(row.amount) : 0,
        endTime: resolveSkuStageEndTime(row),
        selected: true
      })
    }
  }
  return options
}

const clearClothesImportPlanFlow = () => {
  pendingClothesImportChoose.value = null
  pendingImportedClothes.value = null
  showImportPlanAfterClothesConfirm.value = false
  showClothesImportPlanStagePicker.value = false
  clothesImportPlanStageOptions.value = []
}

const cancelClothesImportPlanFlow = () => {
  clearClothesImportPlanFlow()
  linkedClothesForPlanImport.value = null
}

// 监听衣柜添加成功：记录返回的服饰；未创建计划时询问是否导入定尾
const handleClothesAddSuccess = (clothes?: WardrobeClothes) => {
  // 重新检查状态
  void checkWardrobeStatus()
  // 更新总数
  if (library.value) {
    wardrobeCount.value = (wardrobeCount.value || 0) + 1
    isInWardrobe.value = true
  }

  const created = clothes?.clothes_id != null ? clothes : null
  const hasPlan = created != null && created.plan_id != null && Number(created.plan_id) > 0
  if (!created || hasPlan) {
    clearClothesImportPlanFlow()
    return
  }

  pendingImportedClothes.value = created
  showImportPlanAfterClothesConfirm.value = true
}

const confirmImportPlanAfterClothes = () => {
  showImportPlanAfterClothesConfirm.value = false
  clothesImportPlanStageOptions.value = buildClothesImportPlanStageOptions()
  showClothesImportPlanStagePicker.value = true
}

const toggleClothesImportPlanStage = (id: string) => {
  const row = clothesImportPlanStageOptions.value.find((item) => item.id === id)
  if (row) row.selected = !row.selected
}

const selectAllClothesImportPlanStages = (selected: boolean) => {
  for (const row of clothesImportPlanStageOptions.value) {
    row.selected = selected
  }
}

const buildPlanDraftFromClothesImportStages = (stages: ClothesImportPlanStageOption[]): PlanList => {
  const lib = library.value
  const top = parent.value || lib
  const planList = stages.map((row) => {
    const label = [row.patternName, row.note].filter(Boolean).join(' ')
    return {
      need_money: row.amount,
      end_time: row.endTime,
      plan_note: `${label || row.patternName} · ${row.stage}`
    } as unknown as PlanList
  })
  const needMoney = Math.round(
    stages.reduce((sum, row) => sum + (Number(row.amount) || 0), 0) * 100
  ) / 100
  const planName = (top?.name || lib?.name || '定尾计划').slice(0, 20)
  const cover = normalizeSkuCoverPath(top?.cover || lib?.cover)
  return {
    plan_name: planName,
    need_money: needMoney,
    have_money: 0,
    plan_note: [
      planName ? `图鉴：${planName}` : '',
      shop.value?.shop_name || lib?.shop?.shop_name || '',
      lib?.state || '',
      lib?.link || ''
    ].filter(Boolean).join(' · '),
    plan_cover: cover || undefined,
    plan_list: planList
  }
}

const confirmClothesImportPlanStages = async (e?: MouseEvent) => {
  const selected = clothesImportPlanStageOptions.value.filter((row) => row.selected)
  if (!selected.length) {
    showToast('请至少选择一条定金/尾款')
    return
  }
  const clothes = pendingImportedClothes.value
  if (!clothes?.clothes_id) {
    cancelClothesImportPlanFlow()
    return
  }
  linkedClothesForPlanImport.value = {
    clothes_id: clothes.clothes_id,
    clothes_note: clothes.clothes_note,
    clothes_img: clothes.clothes_img,
    plan_id: clothes.plan_id
  }
  const draft = buildPlanDraftFromClothesImportStages(selected)
  showClothesImportPlanStagePicker.value = false
  pendingClothesImportChoose.value = null
  clothesImportPlanStageOptions.value = []
  await openPlanEditor(draft, [], e)
}

// 打开加入衣柜流程 - 第一步：选择图鉴颜色
const handleAddToWardrobe = async () => {
  if (!user.token) {
    toast.add({
      title: '请先登录',
      description: '请先登录',
      icon: 'i-heroicons-exclamation-circle',
      color: 'red'
    })
    return
  }
  
  if (!library.value) {
    toast.add({
      title: '图鉴信息不存在',
      icon: 'i-heroicons-exclamation-circle',
      color: 'red'
    })
    return
  }
  clearClothesImportPlanFlow()
  linkedClothesForPlanImport.value = null
  const chooser = await waitForMountedRef({
    mounted: libraryTypeColorChooseMounted,
    getRef: () => libraryTypeColorChooseRef.value,
    preload: loadLibraryTypeColorChoose,
  })
  chooser.showModel(library.value)
}

// 图鉴颜色选择完成 → 打开新增服饰
const handleLibraryTypeColorChoose = async (data: LibraryTypeColorChooseResult) => {
  pendingClothesImportChoose.value = data
  // 等型色弹窗 Teleport leave 结束再开 ClothesAdd，避免 Safari：null.parentNode
  await nextTick()
  await new Promise<void>((resolve) => setTimeout(resolve, 280))
  const editor = await waitForMountedRef({
    mounted: clothesEditorMounted,
    getRef: () => clothesAddRef.value,
    preload: loadClothesAdd,
  })
  await editor.showModel(librarySeedFromTypeColorChoose(data))
}

// 初始化时检查状态
watch(() => library.value, (newLibrary) => {
  if (newLibrary) {
    console.log(newLibrary,'newLibrary')
    wardrobeCount.value = newLibrary.wardrobe_count || 0
    checkWardrobeStatus()
  }
}, { immediate: true })

const jumpToLibraryHistory = () => {
  if (!library.value?.library_id) return
  openLibraryWebPath(`/library/history?library_id=${library.value.library_id}`)
}
const handleEditLibrary = () => {
  if (!library.value?.library_id) return
  openLibraryWebPath(`/addLibrary?library_id=${library.value.library_id}`)
}
const jumpToLibraryVideoManage = () => {
  if (!library.value?.library_id) return
  openLibraryWebPath(`/library/manageVideo/${library.value.library_id}`)
}
const jumpToManagePipeline = () => {
  if (!library.value?.library_id) return
  openLibraryWebPath(`/library/managePipeline/${library.value.library_id}`)
}
const jumpToAddChildLibrary = () => {
  if (!library.value?.library_id) return
  const params = new URLSearchParams({
    parent_id: String(library.value.library_id),
    parent_name: library.value.name || ''
  })
  if (library.value.shop_id != null) {
    params.set('shop_id', String(library.value.shop_id))
  }
  if (shop.value?.shop_name) {
    params.set('shop_name', shop.value.shop_name)
  }
  openLibraryWebPath(`/addLibrary?${params.toString()}`)
}

const canUpdateLibrary = computed(() => user.hasPermi('library:detail:update'))
const canInsertComp = computed(() => user.hasPermi('comp:detail:insert'))
const isSeriesWithChildren = computed(
  () => library.value?.library_type === '系列' && child_list.value.length > 0
)
const MAX_SIDE_CHILD_COUNT = 4
const BELOW_CHILD_ROW_COUNT = 4
const sideChildList = computed(() => child_list.value.slice(0, MAX_SIDE_CHILD_COUNT))
const belowChildList = computed(() => child_list.value.slice(MAX_SIDE_CHILD_COUNT))
const childListExpanded = ref(false)
const belowFirstRowList = computed(() => belowChildList.value.slice(0, BELOW_CHILD_ROW_COUNT))
const belowExtraList = computed(() => belowChildList.value.slice(BELOW_CHILD_ROW_COUNT))
const canToggleBelowChildList = computed(() => belowExtraList.value.length > 0)

const toggleChildListExpanded = () => {
  childListExpanded.value = !childListExpanded.value
}

const childTypeFilter = ref('')

const childTypeTagOptions = computed(() => {
  const types: string[] = []
  const seen = new Set<string>()
  for (const item of child_list.value) {
    const type = item.library_type?.trim()
    if (type && !seen.has(type)) {
      seen.add(type)
      types.push(type)
    }
  }
  return types
})

const filteredChildList = computed(() => {
  if (!childTypeFilter.value) return child_list.value
  return child_list.value.filter((item) => item.library_type?.trim() === childTypeFilter.value)
})

const LIBRARY_DETAIL_CHILD_LIST_SECTION_KEY = 'libraryDetailChildListSectionExpanded'
const childListSectionExpanded = ref(true)

function restoreChildListSectionExpanded() {
  if (!import.meta.client || typeof localStorage === 'undefined') return
  try {
    const v = localStorage.getItem(LIBRARY_DETAIL_CHILD_LIST_SECTION_KEY)
    if (v !== null) childListSectionExpanded.value = v === '1'
  } catch {
    /* 忽略读取失败 */
  }
}

function persistChildListSectionExpanded(expanded: boolean) {
  if (!import.meta.client || typeof localStorage === 'undefined') return
  try {
    localStorage.setItem(LIBRARY_DETAIL_CHILD_LIST_SECTION_KEY, expanded ? '1' : '0')
  } catch {
    /* 忽略写入失败 */
  }
}

function toggleChildListSectionExpanded() {
  childListSectionExpanded.value = !childListSectionExpanded.value
}

restoreChildListSectionExpanded()

watch(childListSectionExpanded, (expanded) => {
  persistChildListSectionExpanded(expanded)
})

watch(routeLibraryId, () => {
  childListExpanded.value = false
  childTypeFilter.value = ''
})
const canManagePipeline = computed(
  () => canUpdateLibrary.value && library.value?.parent_id === 0
)

const compilationsChooseRef = ref<InstanceType<typeof CompilationsChooseType> | null>(null)
const libraryChooseForBatchRef = ref<InstanceType<typeof LibraryChooseType> | null>(null)
const compInsertLoading = ref(false)

const showCompChoose = async (e?: MouseEvent) => {
  const chooser = await waitForMountedRef({
    mounted: compilationsChooseMounted,
    getRef: () => compilationsChooseRef.value,
    preload: loadCompilationsChoose,
  })
  chooser.showModel(e)
}

const onCompChoose = async (items: Compilations[]) => {
  if (!library.value?.library_id || !items.length || compInsertLoading.value) return
  compInsertLoading.value = true
  try {
    for (const item of items) {
      await insertCompDetail({
        comp_id: item.comp_id,
        library_id: library.value.library_id
      })
    }
    toast.add({ title: '已添加进合集', color: 'green' })
  } catch (error) {
    console.error(error)
    toast.add({ title: '添加失败', color: 'red' })
  } finally {
    compInsertLoading.value = false
  }
}

const batchStateIds = ref('')
const showBatchStateModal = ref(false)
const batchStateValue = ref<string | undefined>(undefined)
const batchStateStartDate = ref<string | null>(null)
const batchStateEndDate = ref<string | null>(null)
const batchStateSaving = ref(false)
const batchStateSelectRef = ref<InstanceType<typeof QhxSelect> | null>(null)

type BatchOperationType = 'state' | 'pattern' | 'saleTime'
const showBatchTypeModal = ref(false)
const pendingBatchType = ref<BatchOperationType | null>(null)

const batchTypeOptions: { type: BatchOperationType; label: string; desc: string }[] = [
  { type: 'state', label: '批量修改状态', desc: '统一修改选中图鉴的贩售状态' },
  { type: 'pattern', label: '批量修改柄图', desc: '统一修改选中图鉴的柄图元素' },
  { type: 'saleTime', label: '批量修改初贩时间', desc: '统一修改选中图鉴的初次贩售时间' }
]

const openBatchOperation = () => {
  pendingBatchType.value = null
  showBatchTypeModal.value = true
}

const selectBatchType = async (type: BatchOperationType) => {
  pendingBatchType.value = type
  showBatchTypeModal.value = false
  const chooser = await waitForMountedRef({
    mounted: libraryChooseForBatchMounted,
    getRef: () => libraryChooseForBatchRef.value,
    preload: loadLibraryChoose,
  })
  chooser.showModel()
}

const libraryStateQhxOptions = computed(() =>
  (config.config?.library_state || []).map((item) => ({
    label: item.label,
    value: item.value
  }))
)

const openBatchStateSelect = (e: MouseEvent) => {
  batchStateSelectRef.value?.showPicker(e)
}

const onBatchStateSelect = (option: { label: string; value: string | number }) => {
  batchStateValue.value = option.label
}

const onLibraryBatchChoose = (items: Library[]) => {
  const ids = [
    ...items.map((item) => item.library_id),
    library.value?.library_id
  ].filter((id): id is number => id != null)
  if (!ids.length || !pendingBatchType.value) return

  const idsStr = ids.join(',')
  const batchType = pendingBatchType.value
  pendingBatchType.value = null

  if (batchType === 'state') {
    batchStateIds.value = idsStr
    batchStateValue.value = undefined
    batchStateStartDate.value = null
    batchStateEndDate.value = null
    showBatchStateModal.value = true
    return
  }

  if (batchType === 'pattern') {
    batchPatternIds.value = idsStr
    const current = library.value?.pattern_elements
    selectedPatternElements.value = current
      ? String(current).split(',').map((s) => s.trim()).filter(Boolean).map((item) => ({
          wiki_name: item,
          wiki_id: item
        }))
      : []
    showBatchPatternModal.value = true
    return
  }

  batchSaleTimeIds.value = idsStr
  batchSaleTimeValue.value = library.value?.sale_time
    ? dayjs(library.value.sale_time).format('YYYY-MM-DD')
    : null
  showBatchSaleTimeModal.value = true
}

const confirmBatchStateUpdate = async () => {
  if (!batchStateIds.value || !batchStateValue.value || batchStateSaving.value) return
  const params: Parameters<typeof updateStateMultiple>[0] = {
    ids: batchStateIds.value,
    state: batchStateValue.value
  }
  if (batchStateValue.value === '预约中' || batchStateValue.value === '尾款中') {
    if (!batchStateStartDate.value || !batchStateEndDate.value) {
      toast.add({ title: '请选择时间范围', color: 'orange' })
      return
    }
    if (batchStateValue.value === '预约中') {
      params.start_time = `${dayjs(batchStateStartDate.value).format('YYYY-MM-DD')} 00:00:00`
      params.end_time = `${dayjs(batchStateEndDate.value).format('YYYY-MM-DD')} 23:59:59`
    } else {
      params.arrears_start = `${dayjs(batchStateStartDate.value).format('YYYY-MM-DD')} 00:00:00`
      params.arrears_end = `${dayjs(batchStateEndDate.value).format('YYYY-MM-DD')} 23:59:59`
    }
  }
  batchStateSaving.value = true
  try {
    await updateStateMultiple(params)
    toast.add({ title: '修改成功', color: 'green' })
    showBatchStateModal.value = false
    await refreshLibraryData()
  } catch (error) {
    console.error(error)
    toast.add({ title: '修改失败', color: 'red' })
  } finally {
    batchStateSaving.value = false
  }
}

const batchPatternIds = ref('')
const showBatchPatternModal = ref(false)
const selectedPatternElements = ref<Wiki[]>([])
const batchPatternSaving = ref(false)
const batchPatternWikiOptionsChooseRef = ref<InstanceType<typeof WikiOptionsChooseType> | null>(null)
const batchPatternElementsCustomInputRef = ref<{ showModel: (e: MouseEvent) => void } | null>(null)

const showBatchPatternChooseWiki = async () => {
  const chooser = await waitForMountedRef({
    mounted: batchPatternWikiMounted,
    getRef: () => batchPatternWikiOptionsChooseRef.value,
    preload: loadWikiOptionsChoose,
  })
  chooser.showModel({ type_id: '3' })
}

const onBatchPatternWikiChoose = (wiki_list: Array<{ wiki_id?: number | string; wiki_name?: string }>) => {
  for (const item of wiki_list) {
    if (!item.wiki_name) continue
    const index = selectedPatternElements.value.findIndex((child) => child.wiki_name === item.wiki_name)
    if (index === -1) {
      selectedPatternElements.value.push({
        wiki_name: item.wiki_name,
        wiki_id: item.wiki_id ?? item.wiki_name
      })
    }
  }
}

const insertBatchPatternCustomTag = (tag: string) => {
  const index = selectedPatternElements.value.findIndex((child) => child.wiki_name === tag)
  if (index === -1) {
    selectedPatternElements.value.push({
      wiki_name: tag,
      wiki_id: tag
    })
  }
}

const openBatchPatternElementsCustomInput = (e: MouseEvent) => {
  batchPatternElementsCustomInputRef.value?.showModel(e)
}

const confirmBatchPatternUpdate = async () => {
  if (!batchPatternIds.value || batchPatternSaving.value) return
  if (selectedPatternElements.value.length === 0) {
    toast.add({ title: '请选择柄图元素', color: 'orange' })
    return
  }
  batchPatternSaving.value = true
  try {
    await updatePatternElementsMultiple({
      ids: batchPatternIds.value,
      pattern_elements: selectedPatternElements.value.map((item) => item.wiki_name).join(',')
    })
    toast.add({ title: '修改成功', color: 'green' })
    showBatchPatternModal.value = false
    await refreshLibraryData()
  } catch (error) {
    console.error(error)
    toast.add({ title: '修改失败', color: 'red' })
  } finally {
    batchPatternSaving.value = false
  }
}

const batchSaleTimeIds = ref('')
const showBatchSaleTimeModal = ref(false)
const batchSaleTimeValue = ref<string | null>(null)
const batchSaleTimeSaving = ref(false)

const confirmBatchSaleTimeUpdate = async () => {
  if (!batchSaleTimeIds.value || !batchSaleTimeValue.value || batchSaleTimeSaving.value) return
  const saleTime = dayjs(batchSaleTimeValue.value).format('YYYY-MM-DD')
  if (!dayjs(saleTime, 'YYYY-MM-DD', true).isValid()) {
    toast.add({ title: '初次贩售时间格式错误', color: 'orange' })
    return
  }
  batchSaleTimeSaving.value = true
  try {
    await updateSaleTimeMultiple({
      ids: batchSaleTimeIds.value,
      sale_time: saleTime
    })
    toast.add({ title: '修改成功', color: 'green' })
    showBatchSaleTimeModal.value = false
    await refreshLibraryData()
  } catch (error) {
    console.error(error)
    toast.add({ title: '修改失败', color: 'red' })
  } finally {
    batchSaleTimeSaving.value = false
  }
}

async function refreshLibraryData() {
  const lid = library.value?.library_id
  if (lid == null) return
  const detail = await getLibraryDetail({ library_id: lid })
  library.value = detail.library ?? library.value
  style_list.value = detail.style_list ?? style_list.value
  parent.value = detail.parent ?? parent.value
  shop.value = detail.shop ?? shop.value
  uploadUser.value = detail.upload_user ?? uploadUser.value
  if (library.value?.library_type === '系列') {
    const childRes = await getLibraryList({
      filter_list: [{ field: 'parent_id', op: 'and', value: String(lid) }],
      page: 1,
      pageSize: 999
    })
    child_list.value = childRes.rows ?? []
  }
  fetchLibraryPipe()
}

// PhysicsDrop 组件相关 - 从接口返回的 model_list 动态生成
interface LibraryModelItem {
  foreign_id: number
  pk_type: number
  pk_id: number
  materia_id: number
  create_time: string
  is_enable: number
  material_box?: {
    materia_id: number
    user_id: number
    pk_type: number
    pk_id: number
    create_time: string
    is_enable: number
    is_private: number
    materia_url: string
    materia_title: string
    cover: string | null
    options?: {
      useDracoLoader?: boolean
      [key: string]: unknown
    }
  }
}

const physicsDropModels = computed(() => {
  // 没有图鉴或没有模型列表时不展示
  const modelList = (library.value as Library & { model_list?: LibraryModelItem[] })?.model_list
  if (!library.value || !Array.isArray(modelList)) {
    return []
  }

  // model_list 示例：
  // [
  //   {
  //     foreign_id: 1,
  //     pk_type: 0,
  //     pk_id: 43,
  //     materia_id: 13,
  //     create_time: '2026-02-03T08:48:09.000Z',
  //     is_enable: 0,
  //     material_box: {
  //       materia_id: 13,
  //       user_id: 1,
  //       pk_type: 1,
  //       pk_id: 0,
  //       create_time: '2026-01-01T05:46:51.000Z',
  //       is_enable: 0,
  //       is_private: 0,
  //       materia_url: '/sence/13.glb',
  //       materia_title: '叶子',
  //       cover: null,
  //       options: { useDracoLoader: true }
  //     }
  //   }
  // ]

  return modelList
    // 只取启用并且有 material_box 的数据
    .filter((item): item is LibraryModelItem & { material_box: NonNullable<LibraryModelItem['material_box']> } => {
      return !!item && item.is_enable === 0 && !!item.material_box && !!item.material_box.materia_url
    })
    // 格式化成 PhysicsDrop 组件需要的结构
    .map((item) => ({
      url: item.material_box.materia_url,
      id: item.materia_id ?? item.material_box.materia_id,
      name: item.material_box.materia_title,
      options: item.material_box.options || { useDracoLoader: true }
    }))
})

const handleObjectClick = (data: { url: string; name: string; id: string | number }) => {
  console.log('点击了物体:', data)
  toast.add({
    title: `点击了: ${data.name}`,
    description: `ID: ${data.id}`,
    icon: 'i-heroicons-information-circle',
    color: 'blue'
  })
}

// PhysicsDrop 显示/隐藏控制
const PHYSICS_DROP_VISIBLE_KEY = 'physicsDropVisible'
// 从 localStorage 读取初始状态；默认关闭，避免冷启动立刻拉 three/ammo
const getInitialVisibility = (): boolean => {
  if (import.meta.client) {
    const savedState = localStorage.getItem(PHYSICS_DROP_VISIBLE_KEY)
    return savedState === 'true'
  }
  return false
}
const isPhysicsDropVisible = ref(getInitialVisibility())

// 切换显示/隐藏状态
const togglePhysicsDrop = () => {
  isPhysicsDropVisible.value = !isPhysicsDropVisible.value
  if (import.meta.client) {
    localStorage.setItem(PHYSICS_DROP_VISIBLE_KEY, String(isPhysicsDropVisible.value))
  }
}

const userLibraryScore = ref<number | null>(null)
const userScoreRecord = ref<ScoreRecord | null>(null)
const userScoreLoading = ref(false)
const scoreSaving = ref(false)
const scoreHoverPreview = ref<number | null>(null)

const fetchMyLibraryScore = async () => {
  const lid = library.value?.library_id
  if (!user.token || lid == null) {
    userLibraryScore.value = null
    userScoreRecord.value = null
    return
  }
  userScoreLoading.value = true
  try {
    const res = await getScoreOne({ id: lid, type: 'library' })
    if (res === false) {
      userLibraryScore.value = null
      userScoreRecord.value = null
      if (library.value) {
        library.value.is_score = 0
      }
    } else {
      userScoreRecord.value = res
      userLibraryScore.value = clampUserLibraryScore(res.score)
      if (library.value) {
        library.value.is_score = 1
      }
    }
  } catch (error) {
    console.error('获取我的评分失败:', error)
    userLibraryScore.value = null
    userScoreRecord.value = null
  } finally {
    userScoreLoading.value = false
  }
}

watch(
  () => [user.token, library.value?.library_id] as const,
  ([token, lid]) => {
    if (!import.meta.client) return
    if (token && lid != null) {
      void fetchMyLibraryScore()
    } else {
      userLibraryScore.value = null
      userScoreRecord.value = null
    }
  },
  { immediate: true }
)

const scoreDisplay = computed(() => userLibraryScore.value ?? 0)
const scoreUiValue = computed(() => scoreHoverPreview.value ?? scoreDisplay.value)
const scoreCaption = computed(() =>
  scoreUiValue.value >= 1 ? getScoreCaption(scoreUiValue.value) : ''
)

const libraryScoreStats = computed(() => {
  const lib = library.value
  if (!lib) return { total: null as number | null, count: 0 }
  const count = Number(lib.score_number) || 0
  const total = lib.score
  if (total == null || !Number.isFinite(Number(total)) || count <= 0) {
    return { total: null, count }
  }
  return { total: normalizeAggregateScore(Number(total)), count }
})

const applyLibraryScoreFields = (src: Library) => {
  if (!library.value) return
  library.value.score = src.score
  library.value.score_number = src.score_number
  if (src.is_score !== undefined) {
    library.value.is_score = src.is_score
  }
}

const setLibraryScore = async (score: number) => {
  if (!user.token) {
    toast.add({
      title: '请先登录',
      icon: 'i-heroicons-exclamation-circle',
      color: 'orange'
    })
    return
  }
  const lid = library.value?.library_id
  if (lid == null || scoreSaving.value) return
  const next = clampUserLibraryScore(score)
  scoreHoverPreview.value = null
  scoreSaving.value = true
  try {
    await insertScore({ id: lid, type: 'library', score: next })
    userLibraryScore.value = next
    if (library.value) {
      library.value.is_score = 1
    }
    await fetchMyLibraryScore()
    const refreshed = await getLibraryDetail({ library_id: lid })
    if (refreshed.library) {
      applyLibraryScoreFields(refreshed.library)
    }
    if (refreshed.upload_user !== undefined) {
      uploadUser.value = refreshed.upload_user ?? null
    }
    // toast.add({
    //   title: `已评为 ${formatLibraryScoreLabel(next)} 星 · ${getScoreCaption(next)}`,
    //   icon: 'i-heroicons-check-circle',
    //   color: 'green'
    // })
  } catch (error: unknown) {
    console.error('评分失败:', error)
    const msg = error instanceof Error ? error.message : '请稍后重试'
    toast.add({
      title: '评分失败',
      description: msg,
      icon: 'i-heroicons-x-circle',
      color: 'red'
    })
  } finally {
    scoreSaving.value = false
  }
}

const splitLibraryCsv = (value?: string | null) =>
  value ? value.split(',').map((item) => item.trim()).filter(Boolean) : []

const librarySharePayload = computed((): LibrarySharePayload | null => {
  const lib = library.value
  if (!lib) return null

  let priceText = ''
  let priceRmbText = ''
  if (lib.library_price) {
    const currency = formatLabel(lib.shop_country || 0, config.config?.money_type)
    priceText = `参考价 ${lib.library_price} ${currency}`
    const rmb = exchangeRate(lib.shop_country ?? 0, lib.library_price)
    if (rmb) priceRmbText = `≈ ${rmb} 元`
  }

  const stats = libraryScoreStats.value
  let scoreText = ''
  let scoreCaptionText = ''
  if (stats.total != null && stats.count > 0) {
    scoreText = `${formatLibraryScoreLabel(stats.total)} · ${stats.count} 人评分`
    scoreCaptionText = getScoreCaption(stats.total)
  }

  const infoSections: LibrarySharePayload['infoSections'] = []

  const themes = splitLibraryCsv(lib.theme)
  if (themes.length) infoSections.push({ title: '主题', tags: themes })

  if (!hasSku.value && lib.library_pattern) {
    infoSections.push({ title: '版型/部位', tags: splitLibraryCsv(lib.library_pattern) })
  }

  if (lib.sale_time?.trim()) {
    infoSections.push({ title: '发售时间', text: lib.sale_time.trim() })
  }

  const styles = style_list.value.map((item) => item.wiki_name).filter(Boolean)
  if (styles.length) infoSections.push({ title: '主要风格', tags: styles })

  const colors = splitLibraryCsv(lib.color)
  if (colors.length) infoSections.push({ title: '颜色', tags: colors })

  if (lib.state === '预约中' && lib.start_time && lib.end_time) {
    infoSections.push({
      title: '预约时间',
      text: `${dayjs(lib.start_time).format('YYYY-MM-DD HH:mm')} - ${dayjs(lib.end_time).format('YYYY-MM-DD HH:mm')}`,
    })
  } else if (lib.state === '尾款中' && lib.arrears_start && lib.arrears_end) {
    infoSections.push({
      title: '尾款时间',
      text: `${dayjs(lib.arrears_start).format('YYYY-MM-DD HH:mm')} - ${dayjs(lib.arrears_end).format('YYYY-MM-DD HH:mm')}`,
    })
  } else if (lib.state) {
    infoSections.push({ title: '状态', text: lib.state })
  }

  if (lib.size?.trim()) {
    const sizeLines = plainTextFromHtml(lib.size)
    if (sizeLines.length) infoSections.push({ title: '尺码', lines: sizeLines })
  }

  const patternElements = splitLibraryCsv(lib.pattern_elements)
  if (patternElements.length) infoSections.push({ title: '柄图元素', tags: patternElements })

  const designElements = splitLibraryCsv(lib.design_elements)
  if (designElements.length) infoSections.push({ title: '设计元素', tags: designElements })

  const fabric = splitLibraryCsv(lib.fabric_composition)
  if (fabric.length) infoSections.push({ title: '面料成分', tags: fabric })

  const clothElements = splitLibraryCsv(lib.cloth_elements)
  if (clothElements.length) infoSections.push({ title: '主料', tags: clothElements })

  const secondaryCloth = splitLibraryCsv(lib.secondary_cloth)
  if (secondaryCloth.length) infoSections.push({ title: '辅料/里衬', tags: secondaryCloth })

  if (lib.notes?.trim()) {
    const noteLines = plainTextFromHtml(lib.notes)
    if (noteLines.length) infoSections.push({ title: '笔记', lines: noteLines })
  }

  const childItems = child_list.value.map((item) => ({
    name: item.name,
    cover: item.cover,
    libraryType: item.library_type || '图鉴',
  }))

  const similarList = similarRows.value.slice(0, 4).map((item) => ({
    name: item.name,
    cover: item.cover,
    libraryType: item.library_type || '图鉴',
    similarityText:
      item.similarity_score != null && !Number.isNaN(Number(item.similarity_score))
        ? formatSimilarityScore(Number(item.similarity_score))
        : undefined,
    shopName: item.shop?.shop_name?.trim() || undefined,
  }))

  const skuList = hasSku.value
    ? librarySkuList.value.map((item) => {
        const currency = formatLabel(lib.shop_country || 0, config.config?.money_type)
        let skuPriceText = ''
        let skuPriceRmb = ''
        if (item.library_price) {
          skuPriceText = `${item.library_price} ${currency}`
          const rmb = exchangeRate(lib.shop_country ?? 0, item.library_price)
          if (rmb) skuPriceRmb = `≈${rmb}元`
        }
        return {
          pattern: item.library_pattern,
          note: item.note || undefined,
          priceText: skuPriceText || undefined,
          priceRmbText: skuPriceRmb || undefined,
          cover: item.cover || undefined,
        }
      })
    : undefined

  return {
    name: lib.name,
    cover: lib.cover,
    libraryType: lib.library_type || '图鉴',
    libraryId: lib.library_id,
    shopName: shop.value?.shop_name?.trim() || lib.shop?.shop_name?.trim() || undefined,
    shopLogo: shop.value?.shop_logo?.trim() || lib.shop?.shop_logo?.trim() || undefined,
    parent: parent.value
      ? {
          name: parent.value.name,
          cover: parent.value.cover,
          libraryType: parent.value.library_type || '图鉴',
        }
      : undefined,
    childList: childItems,
    scoreText: scoreText || undefined,
    scoreCaption: scoreCaptionText || undefined,
    priceText: !hasSku.value ? priceText || undefined : undefined,
    priceRmbText: !hasSku.value ? priceRmbText || undefined : undefined,
    skuList,
    infoSections,
    similarList: similarList.length ? similarList : undefined,
    uploadUserName: uploadUser.value?.user_name?.trim() || undefined,
  }
})

const libraryRecommendPayload = computed((): LibraryRecommendPayload | null => {
  const lib = library.value
  if (!lib || !similarRows.value.length) return null

  const similarList = similarRows.value.slice(0, 8).map((item) => ({
    name: item.name,
    cover: item.cover,
    libraryType: item.library_type || '图鉴',
    similarityText:
      item.similarity_score != null && !Number.isNaN(Number(item.similarity_score))
        ? formatSimilarityScore(Number(item.similarity_score))
        : undefined,
    shopName: item.shop?.shop_name?.trim() || undefined,
  }))

  return {
    name: lib.name,
    cover: lib.cover,
    libraryType: lib.library_type || '图鉴',
    libraryId: lib.library_id,
    shopName: shop.value?.shop_name?.trim() || lib.shop?.shop_name?.trim() || undefined,
    shopLogo: shop.value?.shop_logo?.trim() || lib.shop?.shop_logo?.trim() || undefined,
    similarList,
  }
})

/** 图鉴缩略图：手机端三列等宽网格，桌面端保持原 flex + 固定尺寸 */
const libraryThumbGridClass =
  'library-thumb-grid flex flex-wrap my-2 max-md:grid max-md:grid-cols-3 max-md:gap-2'
const libraryThumbImgClass =
  'cursor-pointer ml-3 w-[100px] h-[100px] aspect-square object-cover object-center rounded-[10px] shadow-lg border border-gray-200 max-md:ml-0 max-md:w-full'

const LIBRARY_DETAIL_IMAGE_LAYOUT_KEY = 'libraryDetailImageLayout'
type LibraryDetailImageLayout = 'thumb' | 'long'

function readDetailImageLayoutPref(): LibraryDetailImageLayout {
  if (!import.meta.client || typeof localStorage === 'undefined') return 'thumb'
  return localStorage.getItem(LIBRARY_DETAIL_IMAGE_LAYOUT_KEY) === 'long' ? 'long' : 'thumb'
}

function persistDetailImageLayoutPref(layout: LibraryDetailImageLayout) {
  if (!import.meta.client || typeof localStorage === 'undefined') return
  localStorage.setItem(LIBRARY_DETAIL_IMAGE_LAYOUT_KEY, layout)
}

const detailImageLayout = ref<LibraryDetailImageLayout>('thumb')
/** 客户端 onMounted 读取缓存后再展示详情图，避免首屏误渲染 */
const detailImageLayoutReady = ref(false)

function setDetailImageLayout(layout: LibraryDetailImageLayout) {
  detailImageLayout.value = layout
  persistDetailImageLayoutPref(layout)
}

const detailImageUrls = computed(() => {
  const raw = library.value?.detail_image
  if (!raw) return [] as string[]
  return raw.split(',').map(item => item.trim()).filter(Boolean)
})

const detailImageThumbList = computed(() =>
  detailImageUrls.value.map(image => ({
    src: `${image}?x-oss-process=image/quality,q_80/resize,w_300,h_300`,
  })),
)

const libraryDetailImageLongImgClass =
  'cursor-pointer w-full h-auto object-contain rounded-[10px] shadow-lg border border-gray-200'

const libraryVideoGridClass =
  'library-thumb-grid flex flex-wrap pb-3 max-md:grid max-md:grid-cols-3 max-md:gap-2'
const libraryVideoItemClass = 'w-[100px] mr-3 mb-2 max-md:w-full max-md:mr-0'
/** 子图鉴超出侧栏部分：与主图+侧栏同宽，桌面/手机均一排 4 个等比正方形 */
const libraryChildBelowWrapClass =
  'mt-2 ml-3 w-[412px] max-md:ml-0 max-md:w-full flex flex-col gap-[10px] max-md:gap-1.5'
const libraryChildBelowGridClass =
  'library-child-below-grid grid grid-cols-4 gap-[10px] max-md:gap-1.5 w-full'
const libraryChildThumbLinkClass = 'relative block aspect-square cursor-pointer'
const libraryChildThumbImgClass =
  'w-full h-full object-cover object-center rounded-[10px] shadow-lg'
</script>
<template>
  <div>
    <!-- 状态栏高度占位（WebView 通过 query statusbar 注入，见 layouts/default） -->
    <div
      v-if="config.statusBarHeight > 0"
      class="shrink-0"
      aria-hidden="true"
      :style="{ height: `${config.statusBarHeight}px` }"
    />
    <div class="container mx-auto p-4 max-md:p-2 library-detail-page">
    <div
      v-if="library"
      class="library-fab-anchor fixed top-20 max-md:top-16 inset-x-0 z-[60] pointer-events-none"
    >
      <div class="container mx-auto px-4 max-md:px-0">
        <div class="library-fab-stack flex w-fit max-w-full flex-col items-end gap-1 ml-auto mt-2 mr-3 max-md:fixed max-md:top-16 max-md:right-2 max-md:mt-0 max-md:mr-0 max-md:ml-0">
      <button
        type="button"
        class="library-fab-btn library-fab-btn--toggle"
        :aria-expanded="fabActionsExpanded"
        :aria-label="fabActionsExpanded ? '收起返图、大事记与搭配' : '展开返图、大事记与搭配'"
        @click="toggleFabActions"
      >
        <UIcon
          name="i-heroicons-chevron-down-20-solid"
          class="library-fab-toggle-icon h-3 w-3 shrink-0"
          :class="{ 'library-fab-toggle-icon--expanded': fabActionsExpanded }"
        />
        <span
          v-if="!fabActionsExpanded && fabTotalBadgeCount > 0"
          class="library-fab-badge"
        >{{ fabTotalBadgeCount > 99 ? '99+' : fabTotalBadgeCount }}</span>
      </button>
      <Transition name="library-fab-panel">
        <div
          v-if="fabActionsExpanded"
          class="library-fab-actions-panel flex flex-col items-end gap-1"
        >
          <button
            type="button"
            class="library-fab-btn library-fab-btn--action"
            @click="showReturnModal = true"
          >
            <span class="library-fab-btn__inner">
              <UIcon name="i-heroicons-photo" class="library-fab-btn__icon" />
              <span class="library-fab-btn__label">返图</span>
              <span
                v-if="libraryReturnTabCount != null && libraryReturnTabCount > 0"
                class="library-fab-badge library-fab-badge--corner"
              >{{ libraryReturnTabCount > 99 ? '99+' : libraryReturnTabCount }}</span>
            </span>
          </button>
          <button
            type="button"
            class="library-fab-btn library-fab-btn--action"
            @click="showEventModal = true"
          >
            <span class="library-fab-btn__inner">
              <UIcon name="i-heroicons-clipboard-document-list" class="library-fab-btn__icon" />
              <span class="library-fab-btn__label">大事记</span>
              <span
                v-if="libraryEventTabCount != null && libraryEventTabCount > 0"
                class="library-fab-badge library-fab-badge--corner"
              >{{ libraryEventTabCount > 99 ? '99+' : libraryEventTabCount }}</span>
            </span>
          </button>
          <button
            type="button"
            class="library-fab-btn library-fab-btn--action"
            @click="showMatchingModal = true"
          >
            <span class="library-fab-btn__inner">
              <UIcon name="material-symbols:style" class="library-fab-btn__icon" />
              <span class="library-fab-btn__label">搭配</span>
              <span
                v-if="libraryMatchingTabCount != null && libraryMatchingTabCount > 0"
                class="library-fab-badge library-fab-badge--corner"
              >{{ libraryMatchingTabCount > 99 ? '99+' : libraryMatchingTabCount }}</span>
            </span>
          </button>
        </div>
      </Transition>
        </div>
      </div>
    </div>

    <div v-if="library" ref="libraryRef" class="bg-qhx-bg-card rounded-lg shadow-lg" :key="library.library_id">
      <div class="p-3 flex max-md:block max-md:px-1">
        <div class="flex my-2 w-[434px] max-md:w-full flex-col">
          <div class="flex relative">
            <div
              class=" absolute left-0 top-0 p-1 bg-qhx-primary text-qhx-inverted text-xs rounded-tl-[10px] rounded-br-[10px]"
              :class="child_list.length > 0 || parent ? 'ml-3' : ''">
              {{ library.library_type }}</div>
            <QhxPreviewImage :key="library.library_id" :list="[{ src: library.cover, alt: library.name }]" :className="child_list.length > 0 || parent ? 'cursor-pointer ml-3 w-[300px] max-md:w-0 max-md:flex-1 h-[430px]  object-cover rounded-[10px] shadow-lg border border-gray-200'
              : 'cursor-pointer w-full ml-0 h-[430px]  object-cover rounded-[10px] shadow-lg border border-gray-200'">
            </QhxPreviewImage>
            <div class="w-[100px] h-[430px] ml-3 shrink-0" v-if="child_list.length > 0 || parent">
              <div class="w-[100px]" v-if="child_list && child_list.length > 0">
                <nuxt-link :to="`/library/detail/${item.library_id}`" v-for="(item) in sideChildList"
                  :key="item.library_id" class="mb-[10px] relative block last:mb-[0px] cursor-pointer">
                  <div
                    class=" absolute left-0 top-0 p-1 bg-qhx-primary text-qhx-inverted text-xs rounded-tl-[10px] rounded-br-[10px]">
                    {{ item.library_type }}</div>
                  <img :src="`${BASE_IMG}${item.cover}`" :alt="item.name"
                    class="w-[100px] h-[100px] object-cover rounded-[10px] shadow-lg" loading="lazy" />
                </nuxt-link>
              </div>
              <div class="w-[100px]" v-else-if="parent">
                <nuxt-link :to="`/library/detail/${parent.library_id}`"
                  class="mb-[10px] relative block last:mb-[0px] cursor-pointer">
                  <div
                    class=" absolute left-0 top-0 p-1 bg-qhx-primary text-qhx-inverted text-xs rounded-tl-[10px] rounded-br-[10px]">
                    {{ parent.library_type }}</div>
                  <img :src="`${BASE_IMG}${parent.cover}`" :alt="parent.name"
                    class="w-[100px] h-[100px] object-cover rounded-[10px] shadow-lg" loading="lazy" />
                </nuxt-link>
              </div>
            </div>
          </div>
          <div :class="libraryChildBelowWrapClass" v-if="belowChildList.length > 0">
            <div :class="libraryChildBelowGridClass">
              <nuxt-link :to="`/library/detail/${item.library_id}`" v-for="(item) in belowFirstRowList"
                :key="item.library_id" :class="libraryChildThumbLinkClass">
                <div
                  class=" absolute left-0 top-0 p-1 bg-qhx-primary text-qhx-inverted text-xs rounded-tl-[10px] rounded-br-[10px]">
                  {{ item.library_type }}</div>
                <img :src="`${BASE_IMG}${item.cover}`" :alt="item.name" :class="libraryChildThumbImgClass"
                  loading="lazy" />
              </nuxt-link>
            </div>
            <Transition name="library-child-expand">
              <div v-if="childListExpanded && belowExtraList.length > 0" :class="libraryChildBelowGridClass">
                <nuxt-link :to="`/library/detail/${item.library_id}`" v-for="(item) in belowExtraList"
                  :key="item.library_id" :class="libraryChildThumbLinkClass">
                  <div
                    class=" absolute left-0 top-0 p-1 bg-qhx-primary text-qhx-inverted text-xs rounded-tl-[10px] rounded-br-[10px]">
                    {{ item.library_type }}</div>
                  <img :src="`${BASE_IMG}${item.cover}`" :alt="item.name" :class="libraryChildThumbImgClass"
                    loading="lazy" />
                </nuxt-link>
              </div>
            </Transition>
            <button
              v-if="canToggleBelowChildList"
              type="button"
              class="flex w-full items-center justify-center gap-1 rounded-[10px] py-1.5 text-xs text-gray-500 transition-colors duration-300 hover:text-qhx-primary"
              :aria-expanded="childListExpanded"
              @click="toggleChildListExpanded"
            >
              <UIcon
                name="i-heroicons-chevron-down-20-solid"
                class="text-base transition-transform duration-300 ease-in-out"
                :class="childListExpanded ? 'rotate-180' : ''"
              />
              <span>{{ childListExpanded ? '收起' : `展开更多（${belowExtraList.length}）` }}</span>
            </button>
          </div>
        </div>
        <div class="m-2 flex-1">
          <div class="library-info mb-3">
            <h1 class="text-lg font-semibold">{{ library.name }}</h1>
            <p v-if="libraryUsesAi" class="mt-1 text-xs text-red-500">该图鉴疑似使用AI</p>
          </div>
          <div class="flex flex-wrap gap-1">
            <QhxTag
              v-if="library.examin !== 1 && canUpdateLibrary"
              class="cursor-pointer"
              @click="handleEditLibrary"
              :active="true"
              color="blue"
            >
              修改图鉴
            </QhxTag>
            <QhxTag
              v-else-if="library.examin !== 1"
              class="cursor-pointer"
              @click="handleEditLibrary"
              :active="true"
              color="blue"
            >
              申请纠错
            </QhxTag>
            <QhxTag v-else :active="true" color="blue">
              已被锁定
            </QhxTag>
            <QhxTag class="cursor-pointer" @click="jumpToLibraryHistory" :active="true" color="blue">
              修改历史
            </QhxTag>
            <QhxTag
              v-if="library.library_type === '系列'"
              class="cursor-pointer"
              @click="jumpToAddChildLibrary"
              :active="true"
              color="blue"
            >
              添加下级图鉴
            </QhxTag>
            <QhxTag
              v-if="canInsertComp"
              class="cursor-pointer"
              @click="showCompChoose($event)"
              :active="true"
              color="blue"
            >
              添加进合集
            </QhxTag>
            <QhxTag
              v-if="isSeriesWithChildren && canUpdateLibrary"
              class="cursor-pointer"
              @click="openBatchOperation"
              :active="true"
              color="blue"
            >
              批量操作
            </QhxTag>
            <QhxTag
              v-if="canUpdateLibrary"
              class="cursor-pointer"
              @click="jumpToLibraryVideoManage"
              :active="true"
              color="blue"
            >
              管理人台图
            </QhxTag>
            <QhxTag
              v-if="canManagePipeline"
              class="cursor-pointer"
              @click="jumpToManagePipeline"
              :active="true"
              color="blue"
            >
              状态流水线
            </QhxTag>
          </div>
          <div v-if="hasSku" class="mb-1">
            <h3 class="text-sm m-1">版型/参考价</h3>
            <div class="flex gap-2 overflow-x-auto overflow-y-visible pb-1 pt-2 m-2 -mx-1 px-2">
              <div
                v-for="(item, index) in librarySkuList"
                :key="index"
                class="relative flex flex-shrink-0 flex-col w-[108px] max-md:w-[96px]"
              >
                <button
                  v-if="canAddSkuToPlanCart(item)"
                  type="button"
                  class="absolute -right-1.5 -top-1.5 z-10 flex h-6 w-6 items-center justify-center rounded-full border border-white text-white shadow-sm dark:border-gray-800"
                  :class="isSkuInPlanCart(item) ? 'bg-red-500' : 'bg-qhx-primary'"
                  :title="isSkuInPlanCart(item) ? '移出定尾车' : '加入定尾车'"
                  @click="addSkuToPlanCart(item)"
                >
                  <UIcon
                    :name="isSkuInPlanCart(item) ? 'i-heroicons-minus' : 'i-heroicons-plus'"
                    class="h-3.5 w-3.5"
                  />
                </button>
                <div class="overflow-hidden rounded-[10px] border border-gray-100 bg-white shadow-sm dark:border-gray-700 dark:bg-gray-900/40">
                  <div class="w-full h-[108px] max-md:h-[96px] overflow-hidden bg-gray-100 dark:bg-gray-800">
                    <QhxPreviewImage
                      v-if="item.cover"
                      :list="[{ src: librarySkuCoverThumb(item.cover), alt: item.library_pattern }]"
                      :preview="[librarySkuCoverPreview(item.cover)]"
                      className="block w-full h-full object-cover cursor-pointer"
                    />
                    <div
                      v-else
                      class="flex h-full w-full items-center justify-center text-[10px] leading-tight text-center text-gray-400 dark:text-gray-500 px-1"
                    >
                      暂无封面
                    </div>
                  </div>
                  <div class="p-1.5 flex flex-col gap-1 min-h-[52px]">
                    <p
                      class="text-xs font-medium text-gray-900 dark:text-gray-100 leading-snug line-clamp-2"
                      :title="item.library_pattern"
                    >
                      <!-- @click="jumpToWiki({ wiki_name: item.library_pattern, type_id: 1 })" -->
                      {{ item.library_pattern }}
                    </p>
                    <p
                      v-if="item.note"
                      class="text-[10px] text-gray-500 dark:text-gray-400 leading-snug line-clamp-2"
                      :title="item.note"
                    >
                      {{ item.note }}
                    </p>
                    <div v-if="item.library_price" class="mt-auto text-qhx-primary font-semibold text-[11px] leading-tight">
                      <p>
                        {{ item.library_price }} {{ formatLabel(library.shop_country || 0, config.config?.money_type) }}
                      </p>
                      <p
                        v-if="library.shop_country !== undefined && exchangeRate(library.shop_country, item.library_price)"
                        class="text-[10px] font-normal mt-0.5"
                        style="color: #ffaa7f;"
                      >
                        ≈{{ exchangeRate(library.shop_country, item.library_price) }}元
                      </p>
                    </div>
                    <p
                      v-if="formatSkuStagesSummary(item)"
                      class="text-[10px] text-gray-500 dark:text-gray-400 leading-snug"
                    >
                      {{ formatSkuStagesSummary(item) }}
                    </p>
                    <p
                      v-if="formatSkuStageTimeText(getSkuStage(item, '定金'))"
                      class="text-[10px] text-gray-400 dark:text-gray-500 leading-snug"
                    >
                      定金 {{ formatSkuStageTimeText(getSkuStage(item, '定金')) }}
                    </p>
                    <p
                      v-if="formatSkuStageTimeText(getSkuStage(item, '尾款'))"
                      class="text-[10px] text-gray-400 dark:text-gray-500 leading-snug"
                    >
                      尾款 {{ formatSkuStageTimeText(getSkuStage(item, '尾款')) }}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
          <div v-if="library.library_price" class="text-qhx-primary m-2 font-semibold">
            <div>
              参考价 {{ library.library_price }} {{ formatLabel(library.shop_country || 0, config.config?.money_type) }}
            </div>
            <div class=" text-sm" v-if="library.shop_country !== undefined && exchangeRate(library.shop_country, library.library_price)">
              汇率换算参考 <p style="color: #ffaa7f;">{{ exchangeRate(library.shop_country, library.library_price) +
                '元' }}
              </p>
            </div>
          </div>

          <!-- 评分（状态上方，样式参考数字展馆铭牌） -->
          <div class="mb-4 flex flex-wrap items-center gap-x-3 gap-y-2">
            <p
              v-if="libraryScoreStats.count > 0 && libraryScoreStats.total != null"
              class="text-[18px] font-serif ml-[10px] tracking-wide text-amber-800/80 dark:text-amber-200/80"
            >
              总分
              <span class="font-semibold text-amber-600 dark:text-amber-400">{{ formatLibraryScoreLabel(libraryScoreStats.total) }}</span>
              <span class="text-amber-700/40 dark:text-amber-300/40 mx-1">·</span>
              {{ libraryScoreStats.count }} 人评分
            </p>
            <p v-else class="text-xs font-serif text-gray-500 dark:text-gray-500">暂无评分</p>
            <p
              v-if="libraryScoreStats.count > 0 && libraryScoreStats.total != null"
              class="text-[18px] font-serif ml-[10px] tracking-wide text-amber-800/80 dark:text-amber-200/80"
            >
            <!-- 评分评语 夯爆了  -->
            {{ getScoreCaption(libraryScoreStats.total) }}
            </p>
          </div>
          <div
              v-if="user.token"
              class="inline-flex flex-wrap items-center gap-2 rounded-lg border border-amber-400/35 bg-amber-500/[0.06] px-2 py-1.5 shadow-[0_0_12px_rgba(212,175,55,0.08)] dark:border-amber-400/25 dark:bg-amber-500/10"
              :class="(scoreSaving || userScoreLoading) ? 'pointer-events-none opacity-60' : ''"
            >
              <div class="inline-flex items-center gap-0.5">
                <div
                  v-for="s in 5"
                  :key="s"
                  class="relative inline-flex h-7 w-7 shrink-0 items-center justify-center"
                  @mouseleave="scoreHoverPreview = null"
                >
                  <UIcon name="i-heroicons-star" class="h-7 w-7 text-amber-200/70 dark:text-stone-500" />
                  <UIcon
                    v-if="starFillRatio(s, scoreUiValue) > 0"
                    name="i-heroicons-star-solid"
                    class="pointer-events-none absolute inset-0 h-7 w-7 text-amber-500 dark:text-amber-400"
                    :style="starFillRatio(s, scoreUiValue) === 0.5 ? { clipPath: 'inset(0 50% 0 0)' } : undefined"
                  />
                  <button
                    v-if="s > 1"
                    type="button"
                    class="absolute left-0 top-0 z-10 h-full w-1/2 rounded-l focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/60"
                    :aria-label="`设为 ${formatLibraryScoreLabel(s - 0.5)} 星`"
                    @mouseenter="scoreHoverPreview = s - 0.5"
                    @focus="scoreHoverPreview = s - 0.5"
                    @blur="scoreHoverPreview = null"
                    @click="setLibraryScore(s - 0.5)"
                  />
                  <button
                    type="button"
                    class="absolute top-0 z-10 h-full rounded-r focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/60"
                    :class="s > 1 ? 'right-0 w-1/2' : 'inset-0 w-full'"
                    :aria-label="`设为 ${s} 星`"
                    @mouseenter="scoreHoverPreview = s"
                    @focus="scoreHoverPreview = s"
                    @blur="scoreHoverPreview = null"
                    @click="setLibraryScore(s)"
                  />
                </div>
              </div>
              <span
                v-if="scoreCaption"
                class="shrink-0 px-1.5 py-0.5 text-[11px] font-serif tracking-wider rounded border border-amber-400/35 text-amber-800/90 bg-amber-400/5 dark:border-amber-400/30 dark:text-amber-100/90"
              >
                {{ scoreCaption }}
              </span>
            </div>
            <div
              v-else-if="scoreDisplay >= 1"
              class="inline-flex items-center gap-2 rounded-lg border border-amber-400/35 bg-amber-500/[0.06] px-2 py-1.5 dark:border-amber-400/25 dark:bg-amber-500/10"
            >
              <div class="inline-flex items-center gap-0.5">
                <div
                  v-for="s in 5"
                  :key="s"
                  class="relative inline-flex h-6 w-6 items-center justify-center"
                >
                  <UIcon name="i-heroicons-star" class="h-6 w-6 text-amber-200/70 dark:text-stone-500" />
                  <UIcon
                    v-if="starFillRatio(s, scoreDisplay) > 0"
                    name="i-heroicons-star-solid"
                    class="absolute inset-0 h-6 w-6 text-amber-500 dark:text-amber-400"
                    :style="starFillRatio(s, scoreDisplay) === 0.5 ? { clipPath: 'inset(0 50% 0 0)' } : undefined"
                  />
                </div>
              </div>
            </div>

          <!-- 贩售历史（有数据才显示；仅展示未发生或进行中的阶段） -->
          <div v-if="hasLibraryPipe" class="mb-3">
            <div class="flex items-center justify-between m-1">
              <h3 class="text-sm">贩售历史</h3>
              <button
                v-if="hasPastLibraryPipes"
                type="button"
                class="text-xs text-qhx-primary hover:opacity-80 transition-opacity"
                @click="showSaleHistoryModal = true"
              >
                查看全部
              </button>
            </div>
            <div v-if="activeLibraryPipes.length > 0" class="space-y-2 m-2">
              <div
                v-for="pipe in activeLibraryPipes"
                :key="pipe.pipe_id"
                class="rounded-xl border border-gray-100 dark:border-gray-700 bg-gradient-to-r from-white to-gray-50/60 dark:from-gray-900/40 dark:to-gray-800/40 shadow-sm overflow-hidden"
              >
                <div class="px-2 py-2 flex flex-wrap items-center gap-2 border-b border-gray-50 dark:border-gray-700/60">
                  <QhxTag :active="true" :backgroundColor="getStateColor(pipe.state || 0)">
                    <span class="text-xs">{{ formateState(pipe.state || 0) }}</span>
                  </QhxTag>
                  <span class="text-xs text-gray-500 dark:text-gray-400">
                    {{ dayjs(pipe.start_time).format('YY-MM-DD') }} - {{ dayjs(pipe.end_time).format('YY-MM-DD') }}
                  </span>
                </div>
                <p v-if="pipe.note" class="text-xs px-2 py-2 text-gray-600 dark:text-gray-400 line-clamp-2">
                  备注：{{ pipe.note }}
                </p>
              </div>
            </div>
            <p v-else-if="hasPastLibraryPipes" class="text-xs text-gray-500 dark:text-gray-400 m-2">
              暂无进行中的贩售阶段
            </p>
          </div>

          <!-- 主题 -->
          <div v-if="library.theme" class="mb-1">
            <h3 class="text-sm m-1">主题</h3>
            <div class="flex flex-wrap gap-2">
              <QhxTag
                v-for="(tags, index) in library.theme.split(',')"
                :key="index"
                @click="jumpToWiki({ wiki_name: tags.trim(), type_id: 14 })"
                class="cursor-pointer hover:opacity-80 transition-opacity"
              >
                {{ tags }}
              </QhxTag>
            </div>
          </div>

          <!-- 版型/部位 -->
          <div v-if="!hasSku && library.library_pattern" class="mb-1">
            <h3 class="text-sm m-1">版型/部位</h3>
            <div class="flex flex-wrap gap-2">
              <QhxTag
                v-for="(tags, index) in library.library_pattern.split(',')"
                :key="index"
                @click="jumpToWiki({ wiki_name: tags.trim(), type_id: 1 })"
                class="cursor-pointer hover:opacity-80 transition-opacity"
              >
                {{ tags }}
              </QhxTag>
            </div>
          </div>

          <!-- 发售时间 -->
          <div v-show="library.sale_time" class="mb-1">
            <h3 class="text-sm m-1">发售时间</h3>
            <p class="text-xs p-2">{{ library.sale_time }}</p>
          </div>
          <div v-if="style_list" class="mb-1">
            <h3 class="text-sm m-1">主要风格</h3>
            <div class="flex flex-wrap gap-2">
              <QhxTag v-for="(tags, index) in style_list" :key="index">
                {{ tags.wiki_name }}
              </QhxTag>
            </div>
          </div>
          <!-- 颜色 -->
          <div v-if="library.color" class="mb-1">
            <h3 class="text-sm m-1">颜色</h3>
            <div class="flex flex-wrap gap-2">
              <QhxTag v-for="(tags, index) in library.color.split(',')" :key="index">
                {{ tags }}
              </QhxTag>
            </div>
          </div>

          <div v-if="library.state === '预约中'" class="mb-4">
            <h3 class="text-sm m-1">预约时间</h3>
            <p class="text-xs">
              <QhxTag :active="true">{{ dayjs(library.start_time).format('YYYY-MM-DD HH:mm') }}</QhxTag>
              <span>-</span>
              <QhxTag :active="true">{{ dayjs(library.end_time).format('YYYY-MM-DD HH:mm') }}</QhxTag>
            </p>
          </div>
          <div v-else-if="library.state === '尾款中'" class="mb-4">
            <h3 class="text-sm m-1">尾款时间</h3>
            <p class="text-xs">
              <QhxTag :active="true">{{ dayjs(library.arrears_start).format('YYYY-MM-DD HH:mm') }}</QhxTag>
              <span>-</span>
              <QhxTag :active="true">{{ dayjs(library.arrears_end).format('YYYY-MM-DD HH:mm') }}</QhxTag>
            </p>
          </div>
          <div v-else class="mb-4">
            <h3 class="text-sm m-1">状态</h3>
            <p class="text-xs">
              <QhxTag :active="true">{{ library.state }}</QhxTag>
            </p>
          </div>
          <div v-if="library.size" class="mb-4">
            <h3 class="text-sm m-1">尺码</h3>
            <p class="text-xs p-2">
              <ClientOnly>
                <SafeRichText :nodes="parseRichText(library.size.replace(/\n/g, '<br>'))" />
              </ClientOnly>
            </p>
          </div>
          <!-- 信息表 -->
          <div v-if="library.size_image" class="mb-4">
            <h3 class="text-sm m-1">信息表</h3>
            <div :class="libraryThumbGridClass">
              <QhxPreviewImage
                :list="library.size_image.split(',').map((image) => { return { src: image + '?x-oss-process=image/quality,q_80/resize,w_300,h_300' } })"
                :preview="library.size_image.split(',')"
                :className="libraryThumbImgClass">
              </QhxPreviewImage>
            </div>
          </div>

          <!-- 柄图元素 -->
          <div v-if="library.pattern_elements" class="mb-1">
            <h3 class="text-sm m-1">柄图元素</h3>
            <div class="flex flex-wrap gap-2">
              <QhxTag
                v-for="(tags, index) in library.pattern_elements.split(',')"
                :key="index"
                @click="jumpToWiki({ wiki_name: tags.trim(), type_id: 3 })"
                class="cursor-pointer hover:opacity-80 transition-opacity"
              >
                {{ tags }}
              </QhxTag>
            </div>
          </div>

          <!-- Design Elements -->
          <div v-if="library.design_elements" class="mb-4">
            <h3 class="text-sm m-1">设计元素</h3>
            <div class="flex flex-wrap gap-2">
              <QhxTag
                v-for="(tags, index) in library.design_elements.split(',')"
                :key="index"
                @click="jumpToWiki({ wiki_name: tags.trim(), type_id: 2 })"
                class="cursor-pointer hover:opacity-80 transition-opacity"
              >
                {{ tags }}
              </QhxTag>
            </div>
          </div>
          <!-- Fabric Composition -->
          <div v-if="library.fabric_composition" class="mb-4">
            <h3 class="text-sm m-1">面料成分</h3>
            <div class="flex flex-wrap gap-2">
              <QhxTag v-for="(tags, index) in library.fabric_composition.split(',')" :key="index"
                @click="jumpToWiki({ wiki_name: tags.split('%').length > 1 ? tags.split('%')[1] : tags, type_id: 15 })"
                class="cursor-pointer">
                {{ tags }}
              </QhxTag>
            </div>
          </div>

          <!-- 主料 -->
          <div v-if="library.cloth_elements" class="mb-4">
            <h3 class="text-sm m-1">主料</h3>
            <div class="flex flex-wrap gap-2">
              <QhxTag v-for="(tags, index) in library.cloth_elements.split(',')" :key="index"
                @click="jumpToWiki({ wiki_name: tags, type_id: 5 })" class="cursor-pointer">
                {{ tags }}
              </QhxTag>
            </div>
          </div>

          <!-- 辅料/里衬 -->
          <div v-if="library.secondary_cloth" class="mb-4">
            <h3 class="text-sm m-1">辅料/里衬</h3>
            <div class="flex flex-wrap gap-2">
              <QhxTag v-for="(item, index) in library.secondary_cloth.split(',')" :key="index"
                @click="jumpToWiki({ wiki_name: item, type_id: 5 })" class="cursor-pointer">
                {{ item }}
              </QhxTag>
            </div>
          </div>

          <!-- 笔记 -->
          <div v-show="library.notes" class="mb-4">
            <h3 class="text-sm m-1">笔记</h3>
            <!-- <div class="text-xs p-2" v-html="library.notes"></div> -->
            <ClientOnly>
              <SafeRichText v-if="library.notes" :nodes="parseRichText(library.notes.replace(/\n/g, '<br>'))" />
            </ClientOnly>
          </div>


        </div>
      </div>
      <div v-if="library?.detail_image && detailImageLayoutReady" class="my-2">
        <div class="flex items-center justify-end gap-1 px-3 max-md:px-2 mb-1.5">
          <div
            class="library-layout-capsule"
            role="group"
            aria-label="详情图布局"
          >
            <button
              type="button"
              class="library-layout-capsule__btn"
              :class="{ 'library-layout-capsule__btn--active': detailImageLayout === 'thumb' }"
              :aria-pressed="detailImageLayout === 'thumb'"
              @click="setDetailImageLayout('thumb')"
            >
              缩略图
            </button>
            <button
              type="button"
              class="library-layout-capsule__btn"
              :class="{ 'library-layout-capsule__btn--active': detailImageLayout === 'long' }"
              :aria-pressed="detailImageLayout === 'long'"
              @click="setDetailImageLayout('long')"
            >
              长图
            </button>
          </div>
        </div>
        <div v-if="detailImageLayout === 'long'" class="flex flex-col gap-2 px-3 max-md:px-2">
          <QhxPreviewImage
            v-for="(img, index) in detailImageUrls"
            :key="`detail-long-${index}`"
            :list="[{ src: `${img}?x-oss-process=image/quality,q_80/resize,w_750` }]"
            :preview="detailImageUrls"
            :className="libraryDetailImageLongImgClass"
          />
        </div>
        <div v-else :class="libraryThumbGridClass">
          <QhxPreviewImage
            :list="detailImageThumbList"
            :preview="detailImageUrls"
            :className="libraryThumbImgClass"
          />
        </div>
      </div>
      <div v-if="shop" class="p-3 px-6 max-md:px-3">
        <ShopItem v-if="shop" :item="shop" size="small" />
      </div>
      <div
        v-if="library"
        class="p-3 px-8 max-md:px-3"
      >
        <!-- 场景投稿：临时隐藏，改展示定尾计划 -->
        <template v-if="SHOW_LIBRARY_SCENE">
          <div class="mb-2 flex items-center justify-between gap-2">
            <p class="text-xs text-gray-500 dark:text-gray-400">关联场景</p>
            <button
              type="button"
              class="inline-flex items-center gap-1.5 rounded-full bg-qhx-primary px-3 py-1.5 text-sm font-medium text-qhx-inverted shadow-sm hover:bg-qhx-primaryHover transition-colors disabled:opacity-50"
              :disabled="librarySceneSubmitLoading || !library?.library_id"
              @click="openLibrarySubmitScene($event)"
            >
              <UIcon
                :name="librarySceneSubmitLoading ? 'i-heroicons-arrow-path' : 'i-heroicons-plus'"
                class="text-base"
                :class="{ 'animate-spin': librarySceneSubmitLoading }"
              />
              <span>{{ librarySceneSubmitLoading ? '投稿中…' : '投稿场景' }}</span>
            </button>
          </div>
          <div v-if="senceForeignLoading && senceForeignRows.length === 0" class="text-sm text-gray-500 py-2">
            加载中…
          </div>
          <div v-else-if="senceForeignRows.length === 0" class="text-sm text-gray-500 dark:text-gray-400 py-2">
            暂无关联场景，可将自己的场景投稿到本图鉴
          </div>
          <div v-else class="flex gap-3 overflow-x-auto pb-1">
            <div
              v-for="item in senceForeignRows"
              :key="item.foreign_id"
              class="relative flex-shrink-0 w-[120px] max-md:w-[100px] rounded-[10px] border border-gray-100 dark:border-gray-700 overflow-hidden shadow-sm hover:shadow-md transition-shadow bg-white dark:bg-gray-900/40"
            >
              <button
                v-if="isSenceForeignSceneOwner(item)"
                type="button"
                class="absolute top-2 right-2 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-white/95 text-red-500 shadow-md ring-1 ring-gray-200/80 hover:bg-red-50 dark:bg-gray-800/95 dark:ring-gray-600 dark:hover:bg-red-950/40 disabled:opacity-50"
                :disabled="deleteSenceForeignLoading && deleteSenceForeignTarget?.foreign_id === item.foreign_id"
                aria-label="移除投稿"
                @click.stop="openDeleteSenceForeignConfirm(item)"
              >
                <UIcon
                  :name="deleteSenceForeignLoading && deleteSenceForeignTarget?.foreign_id === item.foreign_id ? 'i-heroicons-arrow-path' : 'i-heroicons-trash'"
                  class="h-4 w-4"
                  :class="{ 'animate-spin': deleteSenceForeignLoading && deleteSenceForeignTarget?.foreign_id === item.foreign_id }"
                />
              </button>
              <button
                type="button"
                class="block w-full text-left cursor-pointer"
                :aria-label="item.sence?.sence_desc || '查看场景'"
                @click="jumpToSceneDetail(resolveSenceForeignSceneId(item))"
              >
                <div class="relative aspect-[3/4] w-full bg-gray-100 dark:bg-gray-800">
                  <img
                    :src="`${BASE_IMG}${item.sence?.sence_cover || 'static/plan_cover/default.jpg'}?x-oss-process=image/quality,q_80/resize,w_300,h_400`"
                    :alt="item.sence?.sence_desc || '场景封面'"
                    class="w-full h-full object-cover"
                    loading="lazy"
                  />
                </div>
              </button>
              <button
                type="button"
                class="w-full flex items-center justify-center gap-1 px-2 py-1.5 text-[11px] font-medium bg-qhx-primary text-qhx-inverted hover:bg-qhx-primaryHover transition-colors disabled:opacity-50"
                :disabled="cloneSceneLoading && cloneTargetSceneId === resolveSenceForeignSceneId(item)"
                @click.stop="openCloneSenceForeignConfirm(item)"
              >
                <UIcon
                  :name="cloneSceneLoading && cloneTargetSceneId === resolveSenceForeignSceneId(item) ? 'i-heroicons-arrow-path' : 'i-heroicons-document-duplicate'"
                  class="text-sm"
                  :class="{ 'animate-spin': cloneSceneLoading && cloneTargetSceneId === resolveSenceForeignSceneId(item) }"
                />
                <span>克隆</span>
              </button>
            </div>
            <button
              v-if="senceForeignHasMore"
              type="button"
              class="flex-shrink-0 w-[88px] max-md:w-[72px] self-stretch min-h-[120px] rounded-[10px] border border-dashed border-gray-200 dark:border-gray-600 flex flex-col items-center justify-center gap-1 text-xs text-gray-500 dark:text-gray-400 hover:border-qhx-primary hover:text-qhx-primary transition-colors disabled:opacity-60"
              :disabled="senceForeignLoading"
              @click="loadMoreSenceForeign"
            >
              <UIcon
                :name="senceForeignLoading ? 'i-heroicons-arrow-path' : 'i-heroicons-plus'"
                class="text-lg"
                :class="{ 'animate-spin': senceForeignLoading }"
              />
              <span>{{ senceForeignLoading ? '加载中' : '加载更多' }}</span>
            </button>
          </div>
        </template>

        <div class="mb-2 flex items-center justify-between gap-2">
          <p class="text-xs text-gray-500 dark:text-gray-400">定尾计划</p>
          <button
            type="button"
            class="inline-flex items-center gap-1.5 rounded-full bg-qhx-primary px-3 py-1.5 text-sm font-medium text-qhx-inverted shadow-sm hover:bg-qhx-primaryHover transition-colors disabled:opacity-50"
            :disabled="libraryPlanSubmitLoading || !library?.library_id"
            @click="openLibrarySubmitPlan($event)"
          >
            <UIcon
              :name="libraryPlanSubmitLoading ? 'i-heroicons-arrow-path' : 'i-heroicons-plus'"
              class="text-base"
              :class="{ 'animate-spin': libraryPlanSubmitLoading }"
            />
            <span>{{ libraryPlanSubmitLoading ? '投稿中…' : '投稿定尾' }}</span>
          </button>
        </div>
        <div v-if="planForeignLoading && planForeignRows.length === 0" class="text-sm text-gray-500 py-2">
          加载中…
        </div>
        <div v-else-if="planForeignRows.length === 0" class="text-sm text-gray-500 dark:text-gray-400 py-2">
          暂无定尾计划。投稿后他人可导入到自己的定尾（可选关联服饰）
        </div>
        <div v-else class="flex gap-3 overflow-x-auto pb-1">
          <div
            v-for="item in planForeignRows"
            :key="item.foreign_id"
            class="relative flex-shrink-0 w-[140px] max-md:w-[120px] rounded-[10px] border border-gray-100 dark:border-gray-700 overflow-hidden shadow-sm hover:shadow-md transition-shadow bg-white dark:bg-gray-900/40"
          >
            <button
              v-if="isPlanForeignOwner(item)"
              type="button"
              class="absolute top-2 right-2 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-white/95 text-red-500 shadow-md ring-1 ring-gray-200/80 hover:bg-red-50 dark:bg-gray-800/95 dark:ring-gray-600 dark:hover:bg-red-950/40 disabled:opacity-50"
              :disabled="deletePlanForeignLoading && deletePlanForeignTarget?.foreign_id === item.foreign_id"
              aria-label="移除投稿"
              @click.stop="openDeletePlanForeignConfirm(item)"
            >
              <UIcon
                :name="deletePlanForeignLoading && deletePlanForeignTarget?.foreign_id === item.foreign_id ? 'i-heroicons-arrow-path' : 'i-heroicons-trash'"
                class="h-4 w-4"
                :class="{ 'animate-spin': deletePlanForeignLoading && deletePlanForeignTarget?.foreign_id === item.foreign_id }"
              />
            </button>
            <div class="relative aspect-square w-full bg-gray-100 dark:bg-gray-800">
              <img
                :src="planForeignCoverSrc(item.plan)"
                :alt="item.plan?.plan_name || '定尾计划'"
                class="w-full h-full object-cover"
                loading="lazy"
              />
              <span
                v-if="isPlanForeignStarted(item)"
                class="absolute left-1.5 top-1.5 z-[1] rounded px-1.5 py-0.5 text-[10px] font-medium leading-none bg-black/65 text-white"
              >
                已开始
              </span>
            </div>
            <div class="px-2 py-1.5">
              <div class="text-xs font-medium text-gray-900 dark:text-gray-100 truncate">
                {{ item.plan?.plan_name || '未命名计划' }}
              </div>
              <div class="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5">
                需 {{ item.plan?.need_money ?? 0 }}
              </div>
            </div>
            <button
              type="button"
              class="w-full flex items-center justify-center gap-1 px-2 py-1.5 text-[11px] font-medium bg-qhx-primary text-qhx-inverted hover:bg-qhx-primaryHover transition-colors"
              @click.stop="openLibraryImportPlan(item, $event)"
            >
              <UIcon name="i-heroicons-arrow-down-tray" class="text-sm" />
              <span>导入</span>
            </button>
          </div>
          <button
            v-if="planForeignHasMore"
            type="button"
            class="flex-shrink-0 w-[88px] max-md:w-[72px] self-stretch min-h-[120px] rounded-[10px] border border-dashed border-gray-200 dark:border-gray-600 flex flex-col items-center justify-center gap-1 text-xs text-gray-500 dark:text-gray-400 hover:border-qhx-primary hover:text-qhx-primary transition-colors disabled:opacity-60"
            :disabled="planForeignLoading"
            @click="loadMorePlanForeign"
          >
            <UIcon
              :name="planForeignLoading ? 'i-heroicons-arrow-path' : 'i-heroicons-plus'"
              class="text-lg"
              :class="{ 'animate-spin': planForeignLoading }"
            />
            <span>{{ planForeignLoading ? '加载中' : '加载更多' }}</span>
          </button>
        </div>
      </div>
      <div
          v-if="uploadUser"
          class="p-3 px-8 max-md:px-3"
        >
          <p class="text-xs text-gray-500 dark:text-gray-400 mb-2">上传用户</p>
          <UserInfo :user="uploadUser" :need-jump="true" size="mini" />
        </div>
    </div>
    <div v-if="library" class="bg-qhx-bg-card rounded-lg shadow-lg mt-3 p-3 max-md:p-2">
      <div class="mb-3 flex items-center justify-between gap-3">
        <h2 class="text-lg font-semibold">相似推荐</h2>
        <div class="flex shrink-0 items-center gap-3">
          <LibrarySimilarRecommendImage
            v-if="similarRecommendEnabled && !similarLoading && similarRows.length > 0"
            :payload="libraryRecommendPayload"
          />
          <label class="flex shrink-0 items-center gap-2 cursor-pointer">
            <span class="text-xs text-gray-500 dark:text-gray-400">开启</span>
            <UToggle v-model="similarRecommendEnabled" color="primary" />
          </label>
        </div>
      </div>
      <template v-if="similarRecommendEnabled">
      <div v-if="similarLoading" class="text-sm text-gray-500 py-4 text-center">加载中…</div>
      <div v-else-if="similarRows.length > 0" class="flex gap-3 overflow-x-auto pb-1">
        <a
          v-for="item in similarRows"
          :key="item.library_id"
          :href="libraryDetailPageHref(item.library_id)"
          target="_blank"
          rel="noopener noreferrer"
          class="flex-shrink-0 w-[120px] max-md:w-[100px] block rounded-[10px] border border-gray-100 overflow-hidden shadow-sm hover:shadow-md transition-shadow bg-white dark:bg-gray-900/40 no-underline"
          :title="item.name"
          @click.prevent="openLibraryDetailTab(item.library_id)"
        >
          <div class="relative aspect-[3/4] w-full">
            <img
              :src="`${BASE_IMG}${item.cover}?x-oss-process=image/quality,q_80/resize,w_300,h_400`"
              :alt="item.name"
              class="w-full h-full object-cover"
              loading="lazy"
            />
            <span
              v-if="item.similarity_score != null && !Number.isNaN(Number(item.similarity_score))"
              class="absolute bottom-1 right-1 px-1.5 py-0.5 rounded text-[10px] font-medium bg-black/60 text-white"
            >
              {{ formatSimilarityScore(Number(item.similarity_score)) }}
            </span>
          </div>
          <div class="p-2 pt-1.5">
            <p class="text-xs font-medium text-gray-900 dark:text-gray-100 leading-snug line-clamp-2" :title="item.name">{{ item.name }}</p>
            <p v-if="item.shop?.shop_name" class="text-[10px] text-gray-500 truncate mt-0.5" :title="item.shop.shop_name">{{ item.shop.shop_name }}</p>
          </div>
        </a>
      </div>
      </template>
    </div>
    <div v-if="library && child_list.length > 0" class="bg-qhx-bg-card rounded-lg shadow-lg mt-3 p-3 max-md:p-2">
      <button
        type="button"
        class="flex w-full items-center justify-between gap-2 mb-2 text-left"
        :aria-expanded="childListSectionExpanded"
        @click="toggleChildListSectionExpanded"
      >
        <h2 class="text-lg font-semibold">
          子图鉴
          <span class="text-sm font-normal text-gray-400 dark:text-gray-500">（{{ filteredChildList.length }}）</span>
        </h2>
        <span class="flex shrink-0 items-center gap-1 text-xs text-gray-500 transition-colors hover:text-qhx-primary">
          <UIcon
            name="i-heroicons-chevron-down-20-solid"
            class="text-base transition-transform duration-300 ease-in-out"
            :class="childListSectionExpanded ? 'rotate-180' : ''"
          />
          <span>{{ childListSectionExpanded ? '收起' : '展开' }}</span>
        </span>
      </button>
      <Transition name="library-child-expand">
        <div v-if="childListSectionExpanded">
          <div v-if="childTypeTagOptions.length > 0" class="flex flex-wrap gap-1.5 mb-3">
            <QhxTag
              class="cursor-pointer"
              :active="childTypeFilter === ''"
              @click="childTypeFilter = ''"
            >
              全部
            </QhxTag>
            <QhxTag
              v-for="tag in childTypeTagOptions"
              :key="tag"
              class="cursor-pointer"
              :active="childTypeFilter === tag"
              @click="childTypeFilter = tag"
            >
              {{ tag }}
            </QhxTag>
          </div>
          <div
            v-if="filteredChildList.length > 0"
            class="divide-y divide-gray-100 dark:divide-gray-700 rounded-xl border border-gray-100 dark:border-gray-700 overflow-hidden"
          >
            <nuxt-link
              v-for="item in filteredChildList"
              :key="item.library_id"
              :to="`/library/detail/${item.library_id}`"
              class="flex items-center gap-3 px-3 py-2.5 bg-white dark:bg-gray-900/30 hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors"
            >
              <div class="relative w-14 h-14 shrink-0 rounded-[10px] overflow-hidden shadow-sm border border-gray-100 dark:border-gray-700">
                <img
                  :src="`${BASE_IMG}${item.cover}?x-oss-process=image/quality,q_80/resize,w_200,h_200`"
                  :alt="item.name"
                  class="w-full h-full object-cover"
                  loading="lazy"
                />
                <div
                  class="absolute left-0 top-0 px-1 py-0.5 bg-qhx-primary text-qhx-inverted text-[10px] rounded-br-[6px] leading-none"
                >
                  {{ item.library_type }}
                </div>
              </div>
              <div class="flex-1 min-w-0">
                <p class="text-sm font-medium text-gray-900 dark:text-gray-100 truncate" :title="item.name">
                  {{ item.name }}
                </p>
                <div class="flex flex-wrap items-center gap-1 mt-1">
                  <QhxTag v-if="item.library_pattern">{{ item.library_pattern }}</QhxTag>
                  <QhxTag v-if="item.state">{{ item.state }}</QhxTag>
                  <QhxTag v-if="item.library_price" :active="true">
                    参考价 {{ item.library_price }} {{ formatLabel(item.shop_country || library?.shop_country || 0, config.config?.money_type) }}
                  </QhxTag>
                </div>
              </div>
              <UIcon name="i-heroicons-chevron-right-20-solid" class="text-gray-400 shrink-0" />
            </nuxt-link>
          </div>
          <p v-else class="text-sm text-gray-500 dark:text-gray-400 py-4 text-center">
            暂无匹配子图鉴
          </p>
        </div>
      </Transition>
    </div>
    <div v-if="library && library_video.length > 0" class="bg-qhx-bg-card rounded-lg shadow-lg mt-3">
      <div class="p-3 max-md:block">
        <h1 class="mb-3 text-lg font-semibold">人台图</h1>
        <div :class="libraryVideoGridClass">
          <div v-for="(item) in library_video" :key="item.video_id" :class="libraryVideoItemClass">
            <div class="relative">
              <!-- 点云类型：点击打开点云弹窗 -->
              <div
                v-if="item.pk_type === 2"
                @click="handleVideoClick(item)"
                :class="`${libraryThumbImgClass} relative overflow-hidden`"
              >
                <img
                  v-if="item.cover"
                  :src="BASE_IMG + item.cover + '?x-oss-process=image/quality,q_80/resize,w_300,h_300'"
                  :alt="item.title || library.name"
                  class="w-full h-full object-cover"
                />
                <div v-else class="w-full h-full bg-gray-200 dark:bg-gray-700 flex items-center justify-center">
                  <UIcon name="i-heroicons-cube" class="w-8 h-8 text-gray-400" />
                </div>
                <div class="absolute left-[0px] top-[0px] px-1.5 py-0.5 flex justify-center items-center bg-qhx-primary text-[10px] text-qhx-inverted rounded-[4px] font-semibold">
                  3D
                </div>
                <div v-if="item.addr" class="absolute right-[-20px] top-[-10px] max-md:right-1 max-md:top-1 w-[20px] h-[20px] flex justify-center items-center bg-qhx-primary text-xs text-qhx-inverted rounded-[50%]">
                  {{ item.addr.split(',').length }}
                </div>
              </div>
              <!-- 普通类型：使用预览图片组件，优先使用 cover 字段 -->
              <QhxPreviewImage
                v-else
                :list="[{ src: (item.cover || item.addr?.split(',')[0] || '') + '?x-oss-process=image/quality,q_80/resize,w_300,h_300', alt: item.title || library.name }]"
                :preview="(item.json_data?.laxian_list?.length && item.addr)
                  ? item.addr.split(',').map((image) => ({ src: image.trim(), title: item.title }))
                  : (item.cover ? [item.cover] : (item.addr ? item.addr.split(',').map((image) => ({ src: image.trim(), title: item.title })) : []))"
                :laxian-list="item.json_data?.laxian_list ?? []"
                :className="`${libraryThumbImgClass} relative`">
                <div v-if="item.addr" class="absolute right-[-20px] top-[-10px] max-md:right-1 max-md:top-1 w-[20px] h-[20px] flex justify-center items-center bg-qhx-primary text-xs text-qhx-inverted rounded-[50%]">{{ item.addr.split(',').length }}</div>
              </QhxPreviewImage>
            </div>
            <div v-if="item.title" class="ml-3 max-md:ml-0 mt-2 text-xs text-gray-600 dark:text-gray-400 truncate" :title="item.title">{{ item.title }}</div>
          </div>
        </div>
      </div>
    </div>
    
    <!-- SPZ模型查看器弹窗：首次点开点云再挂载 three -->
    <ClientOnly>
      <SPZModelViewer v-if="spzModelViewerMounted" ref="spzModelViewerRef" />
    </ClientOnly>
    <div v-if="library" class="bg-qhx-bg-card rounded-lg shadow-lg mt-3">
      <div class="flex items-center gap-2 px-4 py-3 border-b border-gray-100 dark:border-gray-700/60">
        <h3 class="text-base font-semibold text-gray-900 dark:text-gray-100">{{ t('comment.title') }}</h3>
        <span class="text-xs text-gray-500 dark:text-gray-400">{{ t('comment.total_count', { n: commentTotal }) }}</span>
      </div>
      <div class="bg-white dark:bg-gray-900 min-h-[min(50vh,480px)]">
        <div class="px-4 pt-4 pb-2">
          <div class="flex items-center gap-3 mb-3">
            <UAvatar
              :src="libraryCommentMyAvatar"
              :alt="user.user?.user_name || t('comment.anonymous')"
              size="sm"
              class="bg-gray-100 flex-shrink-0"
            />
            <button
              type="button"
              class="flex-1 bg-gray-100 dark:bg-gray-800 rounded-full h-10 flex items-center px-4 text-gray-400 text-sm text-left hover:bg-gray-200 dark:hover:bg-gray-700 transition"
              @click="openCommentComposer"
            >
              <span class="i-heroicons-pencil w-4 h-4 mr-2"></span>
              {{ t('comment.say_something') }}
            </button>
          </div>
        </div>
        <CommentSection
          v-if="mountCommentSection && library.library_id"
          :key="commentSectionKey"
          :type="'library'"
          :id="library.library_id"
          :focus-comment-id="focusCommentId"
          @open-reply="openReplyComposer"
          @total="onCommentTotalChange"
        />
      </div>
    </div>
    
    <!-- 重型弹窗：首次打开再挂载，避免冷启动并行拉 tiptap / 编辑器 chunk -->
    <ClientOnly>
      <CommunityCommentModal
        v-if="commentModalEverOpened"
        ref="commentModalRef"
        v-model="showCommentModal"
        @success="onCommentSuccess"
      />
      <CommunityChoose
        v-if="libraryCommunityChooseMounted"
        ref="libraryCommunityChooseRef"
        :only-mine="true"
        title="选择要关联的返图帖子"
        placeholder="搜索我的帖子..."
        @choose="onLibraryReturnCommunityChosen"
      />
      <SceneChoose
        v-if="librarySceneChooseMounted"
        ref="librarySceneChooseRef"
        :multiple="false"
        @choose="onLibrarySceneChosen"
      />
      <PlanChoose
        v-if="libraryPlanChooseMounted"
        ref="libraryPlanChooseRef"
        @choose="onLibraryPlanChosen"
      />
      <PlanAddEdit
        v-if="libraryPlanImportMounted"
        ref="libraryPlanImportRef"
        :plan-list="libraryPlanImportDraft"
        :as-import="true"
        :enable-link-clothes="true"
        :linked-clothes="linkedClothesForPlanImport"
        @insert="onLibraryPlanImportInserted"
      />
      <CommunityPostModal
        v-if="libraryReturnPostModalMounted"
        ref="libraryReturnPostModalRef"
        v-model="showLibraryReturnPostModal"
        :foreign-pk="libraryReturnForeignPk"
        modal-title="投稿返图"
        :skip-summary-link="true"
        :success-redirect="false"
        @success="onLibraryReturnPostSuccess"
      />
      <LibraryTypeColorChoose
        v-if="libraryTypeColorChooseMounted"
        ref="libraryTypeColorChooseRef"
        @choose="handleLibraryTypeColorChoose"
      />
      <ClothesAdd
        v-if="clothesEditorMounted"
        ref="clothesAddRef"
        enable-wardrobe-picker
        @success="handleClothesAddSuccess"
      />
      <CompilationsChoose
        v-if="compilationsChooseMounted"
        ref="compilationsChooseRef"
        @choose="onCompChoose"
      />
      <LibraryChoose
        v-if="libraryChooseForBatchMounted"
        ref="libraryChooseForBatchRef"
        :multiple="true"
        :need-parent="false"
        :filter_list="library?.library_id ? [{ field: 'parent_id', op: 'and', value: library.library_id }] : []"
        @choose="onLibraryBatchChoose"
      />
    </ClientOnly>
    
    <QhxModal v-model="showBatchTypeModal" :close-on-backdrop="true">
      <div class="w-[95vw] max-w-md bg-white dark:bg-gray-800 rounded-2xl shadow-xl overflow-hidden border border-gray-200/50 dark:border-gray-700/50">
        <div class="px-4 py-3 border-b border-gray-200 dark:border-gray-700">
          <div class="text-base font-semibold text-gray-800 dark:text-gray-100">批量操作</div>
          <p class="mt-1 text-xs text-gray-500 dark:text-gray-400">选择要执行的批量修改类型</p>
        </div>
        <div class="p-3 space-y-2">
          <button
            v-for="option in batchTypeOptions"
            :key="option.type"
            type="button"
            class="w-full text-left rounded-xl border border-gray-200 dark:border-gray-600 px-4 py-3 hover:border-qhx-primary/50 hover:bg-qhx-primary/5 transition-colors"
            @click="selectBatchType(option.type)"
          >
            <div class="text-sm font-medium text-gray-800 dark:text-gray-100">{{ option.label }}</div>
            <div class="mt-0.5 text-xs text-gray-500 dark:text-gray-400">{{ option.desc }}</div>
          </button>
        </div>
        <div class="flex justify-end px-4 py-3 border-t border-gray-200 dark:border-gray-700">
          <button
            type="button"
            class="px-4 py-2 text-sm rounded-full border border-gray-200 dark:border-gray-600 text-gray-600 dark:text-gray-300"
            @click="showBatchTypeModal = false"
          >
            取消
          </button>
        </div>
      </div>
    </QhxModal>

    <QhxModal v-model="showReturnModal">
      <div
        class="w-[95vw] max-w-3xl h-[90vh] max-h-[90vh] bg-white dark:bg-gray-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col border border-gray-200/50 dark:border-gray-700/50 backdrop-blur-xl"
      >
        <div
          class="flex items-center justify-between px-4 py-3 md:px-6 md:py-4 border-b border-gray-200 dark:border-gray-700 flex-shrink-0 bg-gradient-to-r from-pink-50/90 to-purple-50/80 dark:from-gray-800 dark:to-gray-800"
        >
          <h3 class="text-base md:text-lg font-semibold text-gray-900 dark:text-gray-100">返图</h3>
          <button
            type="button"
            class="w-9 h-9 flex items-center justify-center rounded-full hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-500"
            aria-label="关闭"
            @click="showReturnModal = false"
          >
            <UIcon name="i-heroicons-x-mark" class="w-5 h-5" />
          </button>
        </div>
        <div class="overflow-y-auto flex-1 min-h-0 bg-white dark:bg-gray-900">
          <p class="text-sm text-gray-500 dark:text-gray-400 text-center px-4 pt-4 pb-2">
            分享你与这条图鉴相关的返图，或关联已有帖子
          </p>
          <div class="flex flex-wrap gap-2 justify-center px-4 pb-4">
            <QhxJellyButton>
              <button
                type="button"
                class="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm rounded-full border border-qhx-primary/40 text-qhx-primary hover:bg-qhx-primary/5 disabled:opacity-50"
                :disabled="libraryForeignLinkLoading || !library?.library_id"
                @click="openLibraryReturnChooseCommunity($event)"
              >
                <UIcon name="i-heroicons-link" class="w-4 h-4" />
                {{ libraryForeignLinkLoading ? '处理中…' : '关联已有帖子' }}
              </button>
            </QhxJellyButton>
            <QhxJellyButton>
              <button
                type="button"
                class="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm rounded-full bg-qhx-primary text-qhx-inverted hover:bg-qhx-primaryHover disabled:opacity-50"
                :disabled="!library?.library_id"
                @click="goLibraryReturnNewPost($event)"
              >
                <UIcon name="i-heroicons-pencil-square" class="w-4 h-4" />
                投稿返图
              </button>
            </QhxJellyButton>
          </div>
          <ClientOnly>
            <CommunityForeignList
              v-if="showReturnModal && library"
              :key="libraryForeignRefreshKey"
              :pk_type="LIBRARY_RETURN_GRAPH_PK_TYPE"
              :pk_id="library.library_id"
              allow-delete-foreign
              :can_load="showReturnModal"
              @count-change="libraryReturnTabCount = $event"
            />
            <template #fallback>
              <div class="text-center text-gray-500 py-8">加载中…</div>
            </template>
          </ClientOnly>
        </div>
      </div>
    </QhxModal>

    <QhxModal v-model="showEventModal">
      <div
        class="w-[95vw] max-w-3xl h-[90vh] max-h-[90vh] bg-white dark:bg-gray-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col border border-gray-200/50 dark:border-gray-700/50 backdrop-blur-xl"
      >
        <div
          class="flex items-center justify-between px-4 py-3 md:px-6 md:py-4 border-b border-gray-200 dark:border-gray-700 flex-shrink-0 bg-gradient-to-r from-rose-50/90 to-orange-50/80 dark:from-gray-800 dark:to-gray-800"
        >
          <h3 class="text-base md:text-lg font-semibold text-gray-900 dark:text-gray-100">大事记</h3>
          <button
            type="button"
            class="w-9 h-9 flex items-center justify-center rounded-full hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-500"
            aria-label="关闭"
            @click="showEventModal = false"
          >
            <UIcon name="i-heroicons-x-mark" class="w-5 h-5" />
          </button>
        </div>
        <div class="overflow-y-auto flex-1 min-h-0">
          <EventRedblack
            v-if="showEventModal && library"
            :pk_id="library.library_id"
            :pk_type="2"
            :can_load="showEventModal"
            @load="libraryEventTabCount = $event"
          />
        </div>
      </div>
    </QhxModal>

    <QhxModal v-model="showMatchingModal">
      <div
        class="w-[95vw] max-w-3xl h-[90vh] max-h-[90vh] bg-white dark:bg-gray-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col border border-gray-200/50 dark:border-gray-700/50 backdrop-blur-xl"
      >
        <div
          class="flex items-center justify-between px-4 py-3 md:px-6 md:py-4 border-b border-gray-200 dark:border-gray-700 flex-shrink-0 bg-gradient-to-r from-purple-50/90 to-pink-50/80 dark:from-gray-800 dark:to-gray-800"
        >
          <h3 class="text-base md:text-lg font-semibold text-gray-900 dark:text-gray-100">搭配</h3>
          <button
            type="button"
            class="w-9 h-9 flex items-center justify-center rounded-full hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-500"
            aria-label="关闭"
            @click="showMatchingModal = false"
          >
            <UIcon name="i-heroicons-x-mark" class="w-5 h-5" />
          </button>
        </div>
        <div class="p-2 md:p-6 overflow-y-auto flex-1 min-h-0">
          <p class="text-sm text-gray-500 dark:text-gray-400 text-center mb-3">
            包含本款图鉴的搭配清单
          </p>
          <div class="flex flex-wrap gap-2 justify-center mb-4">
            <UButton
              color="primary"
              size="sm"
              icon="i-heroicons-plus"
              :disabled="!library?.library_id"
              @click="openNewMatching"
            >
              新建搭配
            </UButton>
          </div>
          <div
            v-if="matchingListLoading && matchingListItems.length === 0"
            class="flex flex-col items-center justify-center gap-3 py-16 text-gray-500"
          >
            <UIcon name="i-heroicons-arrow-path" class="w-8 h-8 animate-spin" />
            <span class="text-sm">加载中…</span>
          </div>
          <div
            v-else-if="matchingListItems.length === 0"
            class="text-center py-12 text-sm text-gray-500 dark:text-gray-400"
          >
            暂无包含本款图鉴的搭配
          </div>
          <div v-else :key="matchingListRefreshKey" class="space-y-3">
            <div
              v-for="item in matchingListItems"
              :key="item.matching_id"
              class="flex gap-3 p-3 rounded-xl bg-gray-50 dark:bg-gray-900/50 border border-gray-200/60 dark:border-gray-700/60 cursor-pointer transition hover:ring-2 hover:ring-qhx-primary/30"
              @click="jumpToMatchingDetail(item)"
            >
              <div class="relative w-20 h-20 shrink-0 rounded-lg overflow-hidden bg-gray-200 dark:bg-gray-700">
                <img
                  v-if="getMatchingCover(item)"
                  :src="`${BASE_IMG}${getMatchingCover(item)}?x-oss-process=image/quality,q_80/resize,w_200`"
                  :alt="item.note || '搭配'"
                  class="w-full h-full object-cover"
                />
                <div
                  v-else
                  class="w-full h-full flex items-center justify-center text-gray-400"
                >
                  <UIcon name="material-symbols:style" class="text-2xl" />
                </div>
                <div
                  v-if="parseMatchingSeasons(item.season).length > 0"
                  class="absolute left-1 top-1 z-10 flex max-w-[calc(100%-0.5rem)] flex-wrap gap-0.5"
                >
                  <span
                    v-if="parseMatchingSeasons(item.season).length === 1"
                    :class="getMatchingSingleSeasonClass(parseMatchingSeasons(item.season)[0])"
                  >
                    {{ parseMatchingSeasons(item.season)[0] }}
                  </span>
                  <span
                    v-for="(seasonItem, seasonIndex) in parseMatchingSeasons(item.season)"
                    v-else
                    :key="`${item.matching_id}-season-${seasonIndex}`"
                    :class="getMatchingMultiSeasonClass(seasonItem)"
                  >
                    {{ seasonItem }}
                  </span>
                </div>
              </div>
              <div class="flex-1 min-w-0">
                <div class="font-medium text-gray-900 dark:text-gray-100 line-clamp-1">
                  {{ item.note || '未命名搭配' }}
                </div>
                <div v-if="item.main_style" class="mt-1 text-xs text-qhx-primary dark:text-pink-300 line-clamp-1">
                  {{ item.main_style.split(',').map((s) => `★${s}`).join(' ') }}
                </div>
              </div>
            </div>
            <div v-if="matchingListItems.length < matchingListTotal" class="flex justify-center pt-2">
              <UButton
                variant="soft"
                color="gray"
                size="sm"
                :loading="matchingListLoading"
                @click="loadMoreMatchingList"
              >
                加载更多
              </UButton>
            </div>
          </div>
        </div>
      </div>
    </QhxModal>

    <QhxModal v-model="showSaleHistoryModal">
      <div
        class="w-[95vw] max-w-2xl max-h-[85vh] bg-white dark:bg-gray-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col border border-gray-200/50 dark:border-gray-700/50"
      >
        <div class="flex items-center justify-between px-4 py-3 border-b border-gray-200 dark:border-gray-700 flex-shrink-0">
          <h3 class="text-base font-semibold text-gray-900 dark:text-gray-100">贩售历史</h3>
          <button
            type="button"
            class="w-9 h-9 flex items-center justify-center rounded-full hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-500"
            aria-label="关闭"
            @click="showSaleHistoryModal = false"
          >
            <UIcon name="i-heroicons-x-mark" class="w-5 h-5" />
          </button>
        </div>
        <div class="overflow-y-auto flex-1 min-h-0 p-4 space-y-3">
          <div
            v-for="pipe in sortedAllLibraryPipes"
            :key="pipe.pipe_id"
            class="rounded-xl border border-gray-100 dark:border-gray-700 bg-gradient-to-r from-white to-gray-50/60 dark:from-gray-900/40 dark:to-gray-800/40 shadow-sm overflow-hidden"
          >
            <div class="px-2 py-3 flex items-center justify-between border-b border-gray-50 dark:border-gray-700/60">
              <div class="flex items-center gap-2">
                <QhxTag :active="true" :backgroundColor="getStateColor(pipe.state || 0)">
                  <span class="text-xs">{{ formateState(pipe.state || 0) }}</span>
                </QhxTag>
                <span class="text-xs text-gray-500 dark:text-gray-400">
                  {{ dayjs(pipe.start_time).format('YY-MM-DD') }} - {{ dayjs(pipe.end_time).format('YY-MM-DD') }}
                </span>
              </div>
            </div>
            <div class="px-4 py-3 flex gap-3 items-start">
              <div class="flex-1 min-w-0">
                <div class="flex items-center gap-2 mb-1">
                  <div class="w-[36px] h-[36px] rounded-[50%] flex-shrink-0">
                    <QhxPreviewImage
                      v-if="pipe.library?.cover"
                      :list="[{ src: pipe.library.cover + '?x-oss-process=image/quality,q_80/resize,w_300,h_300', alt: pipe.library.name }]"
                      :preview="[pipe.library.cover]"
                      :className="'w-[36px] h-[36px] rounded-xl object-cover shadow-sm border border-gray-200 cursor-pointer'"
                    />
                  </div>
                  <span class="text-sm font-medium text-gray-800 dark:text-gray-100 truncate">
                    {{ pipe.library?.name || library?.name }}
                  </span>
                </div>
                <p v-if="pipe.note" class="text-xs p-2 text-gray-600 dark:text-gray-400 line-clamp-2">
                  备注：{{ pipe.note }}
                </p>
                <div v-if="pipe.library_list && pipe.library_list.length > 0" class="mt-2">
                  <div class="text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">包含版型</div>
                  <div class="flex flex-wrap gap-2">
                    <div
                      v-for="child in pipe.library_list"
                      :key="child.library_id"
                      class="flex items-center gap-2 rounded-full px-2 py-1 shadow-sm border border-gray-100 dark:border-gray-700"
                      :class="child.library_id === Number.parseInt(id) ? 'bg-qhx-primary text-qhx-inverted' : 'bg-white/80 dark:bg-gray-800/80'"
                    >
                      <div class="w-[24px] h-[24px] rounded-full overflow-hidden flex-shrink-0">
                        <QhxPreviewImage
                          v-if="child.cover"
                          :list="[{ src: child.cover + '?x-oss-process=image/quality,q_80/resize,w_200,h_200', alt: child.name }]"
                          :preview="[child.cover]"
                          :className="'w-[24px] h-[24px] rounded-full object-cover cursor-pointer'"
                        />
                      </div>
                      <span class="text-[11px]">
                        {{ child.library_type }}
                        <span v-if="child.library_pattern">· {{ child.library_pattern }}</span>
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </QhxModal>

    <QhxModal v-model="showBatchStateModal" :close-on-backdrop="false">
      <div class="w-[95vw] max-w-md bg-white dark:bg-gray-800 rounded-2xl shadow-xl overflow-hidden border border-gray-200/50 dark:border-gray-700/50">
        <div class="px-4 py-3 border-b border-gray-200 dark:border-gray-700">
          <div class="text-base font-semibold text-gray-800 dark:text-gray-100">批量修改状态</div>
        </div>
        <div class="p-4 space-y-4">
          <div>
            <label class="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">状态 <span class="text-red-500">*</span></label>
            <div class="flex flex-wrap items-center gap-2">
              <QhxTag v-if="batchStateValue" :active="true">{{ batchStateValue }}</QhxTag>
              <button
                type="button"
                class="px-3 py-1.5 text-sm rounded-full bg-qhx-primary text-qhx-inverted hover:bg-qhx-primaryHover"
                @click="openBatchStateSelect($event)"
              >
                {{ batchStateValue ? '重新选择' : '选择状态' }}
              </button>
            </div>
            <QhxSelect ref="batchStateSelectRef" :options="libraryStateQhxOptions" @select="onBatchStateSelect" />
          </div>
          <div v-if="batchStateValue === '预约中' || batchStateValue === '尾款中'">
            <label class="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              {{ batchStateValue === '预约中' ? '预约时间' : '尾款时间' }} <span class="text-red-500">*</span>
            </label>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <QhxDateTimePicker
                v-model="batchStateStartDate"
                placeholder="开始日期"
                :enable-time-picker="false"
                format="YYYY-MM-DD"
              />
              <QhxDateTimePicker
                v-model="batchStateEndDate"
                placeholder="结束日期"
                :enable-time-picker="false"
                format="YYYY-MM-DD"
              />
            </div>
          </div>
        </div>
        <div class="flex justify-end gap-2 px-4 py-3 border-t border-gray-200 dark:border-gray-700">
          <button
            type="button"
            class="px-4 py-2 text-sm rounded-full border border-gray-200 dark:border-gray-600 text-gray-600 dark:text-gray-300"
            @click="showBatchStateModal = false"
          >
            取消
          </button>
          <button
            type="button"
            class="px-4 py-2 text-sm rounded-full bg-qhx-primary text-qhx-inverted hover:bg-qhx-primaryHover disabled:opacity-50"
            :disabled="batchStateSaving"
            @click="confirmBatchStateUpdate"
          >
            {{ batchStateSaving ? '提交中…' : '确定' }}
          </button>
        </div>
      </div>
    </QhxModal>

    <QhxModal v-model="showBatchPatternModal" :close-on-backdrop="false">
      <div class="w-[95vw] max-w-md bg-white dark:bg-gray-800 rounded-2xl shadow-xl overflow-hidden border border-gray-200/50 dark:border-gray-700/50">
        <div class="px-4 py-3 border-b border-gray-200 dark:border-gray-700">
          <div class="text-base font-semibold text-gray-800 dark:text-gray-100">批量修改柄图元素</div>
        </div>
        <div class="p-4 space-y-4">
          <div class="flex items-center m-1 flex-wrap gap-1" v-if="selectedPatternElements.length > 0">
            <QhxTag v-for="(item, index) in selectedPatternElements" :key="`${item.wiki_id}-${index}`">
              {{ item.wiki_name }}
              <UIcon
                name="ant-design:close-outlined"
                class="ml-1 text-sm cursor-pointer"
                @click="selectedPatternElements.splice(index, 1)"
              />
            </QhxTag>
          </div>
          <div class="flex gap-2 flex-wrap">
            <UButton color="primary" size="sm" @click="showBatchPatternChooseWiki">选择柄图元素</UButton>
            <customInput ref="batchPatternElementsCustomInputRef" @insert="insertBatchPatternCustomTag" />
            <UButton color="primary" size="sm" @click="(e: MouseEvent) => openBatchPatternElementsCustomInput(e)">
              添加自定义标签
            </UButton>
          </div>
        </div>
        <div class="flex justify-end gap-2 px-4 py-3 border-t border-gray-200 dark:border-gray-700">
          <button
            type="button"
            class="px-4 py-2 text-sm rounded-full border border-gray-200 dark:border-gray-600 text-gray-600 dark:text-gray-300"
            @click="showBatchPatternModal = false"
          >
            取消
          </button>
          <button
            type="button"
            class="px-4 py-2 text-sm rounded-full bg-qhx-primary text-qhx-inverted hover:bg-qhx-primaryHover disabled:opacity-50"
            :disabled="batchPatternSaving"
            @click="confirmBatchPatternUpdate"
          >
            {{ batchPatternSaving ? '提交中…' : '确定' }}
          </button>
        </div>
      </div>
    </QhxModal>

    <QhxModal v-model="showBatchSaleTimeModal" :close-on-backdrop="false">
      <div class="w-[95vw] max-w-md bg-white dark:bg-gray-800 rounded-2xl shadow-xl overflow-hidden border border-gray-200/50 dark:border-gray-700/50">
        <div class="px-4 py-3 border-b border-gray-200 dark:border-gray-700">
          <div class="text-base font-semibold text-gray-800 dark:text-gray-100">批量修改初贩时间</div>
        </div>
        <div class="p-4 space-y-4">
          <div>
            <label class="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">初贩时间 <span class="text-red-500">*</span></label>
            <QhxDateTimePicker
              v-model="batchSaleTimeValue"
              placeholder="选择贩售年月"
              mode="yearmonth"
              format="YYYY-MM-DD"
              :enable-time-picker="false"
            />
          </div>
        </div>
        <div class="flex justify-end gap-2 px-4 py-3 border-t border-gray-200 dark:border-gray-700">
          <button
            type="button"
            class="px-4 py-2 text-sm rounded-full border border-gray-200 dark:border-gray-600 text-gray-600 dark:text-gray-300"
            @click="showBatchSaleTimeModal = false"
          >
            取消
          </button>
          <button
            type="button"
            class="px-4 py-2 text-sm rounded-full bg-qhx-primary text-qhx-inverted hover:bg-qhx-primaryHover disabled:opacity-50"
            :disabled="batchSaleTimeSaving"
            @click="confirmBatchSaleTimeUpdate"
          >
            {{ batchSaleTimeSaving ? '提交中…' : '确定' }}
          </button>
        </div>
      </div>
    </QhxModal>

    <QhxModal
      v-model="showDeleteSenceForeignConfirm"
      :close-on-backdrop="!deleteSenceForeignLoading"
    >
      <div class="w-[min(calc(100vw-2rem),360px)] rounded-[12px] bg-white p-4 shadow-lg dark:bg-gray-800">
        <h3 class="text-base font-semibold text-gray-900 dark:text-gray-100">
          确认移除投稿
        </h3>
        <p class="mt-2 text-sm leading-relaxed text-gray-600 dark:text-gray-400">
          将把「{{ deleteSenceForeignTarget?.sence?.sence_desc || '未命名场景' }}」从本图鉴关联场景中移除，场景本身不会被删除。是否继续？
        </p>
        <div class="mt-4 flex justify-end gap-2">
          <button
            type="button"
            class="px-4 py-2 text-sm rounded-full border border-gray-200 dark:border-gray-600 text-gray-600 dark:text-gray-300 disabled:opacity-50"
            :disabled="deleteSenceForeignLoading"
            @click="showDeleteSenceForeignConfirm = false"
          >
            取消
          </button>
          <button
            type="button"
            class="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm rounded-full bg-red-500 text-white hover:bg-red-600 disabled:opacity-50"
            :disabled="deleteSenceForeignLoading"
            @click="confirmDeleteSenceForeign"
          >
            <UIcon
              v-if="deleteSenceForeignLoading"
              name="i-heroicons-arrow-path"
              class="h-4 w-4 animate-spin"
            />
            {{ deleteSenceForeignLoading ? '删除中…' : '确认删除' }}
          </button>
        </div>
      </div>
    </QhxModal>

    <!-- 定尾车悬浮按钮：类似衣柜搭配车（仅客户端挂载，避免 SSR / 水合碰 DOM） -->
    <ClientOnly>
      <QhxFloatingButton
        v-show="planCartCount > 0"
        initial-position="bottom-left"
        :snap-edges="['left', 'right']"
      >
        <button
          type="button"
          class="relative flex h-12 w-12 items-center justify-center rounded-full bg-qhx-primary text-white shadow-lg"
          aria-label="打开定尾车"
          @click="openPlanCart"
        >
          <UIcon name="material-symbols:add-shopping-cart-rounded" class="text-2xl" />
          <span
            class="absolute -right-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white"
          >
            {{ planCartCount > 99 ? '99+' : planCartCount }}
          </span>
        </button>
      </QhxFloatingButton>
    </ClientOnly>

    <!-- 定尾车：按顶级图鉴分组，下列子计划；每组右下角生成定尾计划 -->
    <QhxModal v-model="showPlanCart">
      <div
        class="flex max-h-[min(640px,calc(100dvh-4rem))] w-[95vw] max-w-md flex-col overflow-hidden rounded-2xl border border-gray-200/60 bg-white shadow-xl dark:border-gray-700 dark:bg-gray-800"
      >
        <div class="flex shrink-0 items-center justify-between border-b border-gray-200/60 px-4 py-3 dark:border-gray-700">
          <h3 class="flex items-center gap-2 text-base font-semibold text-gray-800 dark:text-gray-100">
            <UIcon name="material-symbols:add-shopping-cart-rounded" class="h-5 w-5 text-qhx-primary" />
            定尾车
            <span class="text-sm font-normal text-gray-400">（{{ planCartCount }}）</span>
          </h3>
          <button
            type="button"
            class="flex h-8 w-8 items-center justify-center rounded-full text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-700"
            aria-label="关闭"
            @click="showPlanCart = false"
          >
            <UIcon name="i-heroicons-x-mark" class="h-5 w-5" />
          </button>
        </div>
        <div class="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
          <div
            v-for="group in planCartGroups"
            :key="group.topLibraryId"
            class="rounded-xl border border-gray-200 bg-gray-50 p-3 dark:border-gray-700 dark:bg-gray-900"
          >
            <div class="flex items-center gap-2">
              <div class="h-11 w-11 shrink-0 overflow-hidden rounded-lg bg-gray-200 dark:bg-gray-800">
                <img
                  v-if="group.topLibraryCover"
                  :src="`${BASE_IMG}${group.topLibraryCover}?x-oss-process=image/quality,q_80/resize,w_120,h_120`"
                  :alt="group.topLibraryName"
                  class="h-full w-full object-cover"
                />
              </div>
              <div class="min-w-0 flex-1">
                <p class="truncate text-sm font-semibold text-gray-800 dark:text-gray-100">
                  {{ group.topLibraryName }}
                </p>
                <p class="text-xs text-gray-400">
                  {{ group.rows.length }} 条子计划 · 合计 ¥{{ group.total }}
                </p>
              </div>
              <button
                type="button"
                class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-gray-400 hover:bg-gray-200 hover:text-gray-600 dark:hover:bg-gray-700"
                aria-label="清空该图鉴"
                @click="clearPlanCartGroup(group.topLibraryId)"
              >
                <UIcon name="i-heroicons-trash" class="h-4 w-4" />
              </button>
            </div>
            <div class="mt-2 space-y-1.5 border-t border-gray-200/70 pt-2 dark:border-gray-700">
              <div
                v-for="(row, rowIndex) in group.rows"
                :key="`${row.entryId}-${row.stage}-${rowIndex}`"
                class="flex items-center gap-2"
              >
                <div class="min-w-0 flex-1">
                  <div class="flex flex-wrap items-center gap-1.5">
                    <span class="truncate text-sm text-gray-800 dark:text-gray-100">{{ row.patternName }}</span>
                    <span
                      v-if="row.stage"
                      class="shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium"
                      :class="row.stage === '定金'
                        ? 'bg-qhx-primary/10 text-qhx-primary'
                        : 'bg-orange-100 text-orange-600 dark:bg-orange-500/20 dark:text-orange-300'"
                    >
                      {{ row.stage }}
                    </span>
                  </div>
                  <p v-if="row.note" class="mt-0.5 truncate text-xs text-gray-500 dark:text-gray-400">{{ row.note }}</p>
                </div>
                <span class="shrink-0 text-sm font-semibold text-gray-800 dark:text-gray-100">¥{{ row.amount }}</span>
                <button
                  v-if="group.rows.findIndex((r) => r.entryId === row.entryId) === rowIndex"
                  type="button"
                  class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-gray-400 hover:bg-gray-200 hover:text-gray-600 dark:hover:bg-gray-700"
                  aria-label="移出"
                  @click="removeFromPlanCart(row.entryId)"
                >
                  <UIcon name="i-heroicons-x-mark" class="h-3.5 w-3.5" />
                </button>
                <span v-else class="h-6 w-6 shrink-0" />
              </div>
            </div>
            <div class="mt-3 flex justify-end">
              <button
                type="button"
                class="inline-flex items-center justify-center rounded-full bg-qhx-primary px-4 py-1.5 text-xs font-medium text-white hover:bg-qhx-primaryHover"
                @click="generatePlanFromGroup(group, $event)"
              >
                生成定尾计划
              </button>
            </div>
          </div>
        </div>
        <div class="flex shrink-0 items-center justify-between border-t border-gray-200/60 px-4 py-3 dark:border-gray-700">
          <span class="text-sm text-gray-500 dark:text-gray-400">共 {{ planCartGroups.length }} 个顶级图鉴</span>
          <button
            type="button"
            class="inline-flex items-center justify-center rounded-full border border-gray-200 bg-white px-4 py-1.5 text-xs font-medium text-gray-600 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-200"
            @click="clearPlanCart"
          >
            清空全部
          </button>
        </div>
      </div>
    </QhxModal>

    <QhxModal
      v-model="showImportPlanAfterClothesConfirm"
      @close="cancelClothesImportPlanFlow"
    >
      <div class="w-[min(calc(100vw-2rem),360px)] rounded-[12px] bg-white p-4 shadow-lg dark:bg-gray-800">
        <h3 class="text-base font-semibold text-gray-900 dark:text-gray-100">
          导入定尾计划？
        </h3>
        <p class="mt-2 text-sm leading-relaxed text-gray-600 dark:text-gray-400">
          服饰已加入衣柜，且未关联定尾计划。是否根据版型定金/尾款导入一份定尾计划，并关联到刚添加的服饰？
        </p>
        <div class="mt-4 flex justify-end gap-2">
          <button
            type="button"
            class="px-4 py-2 text-sm rounded-full border border-gray-200 dark:border-gray-600 text-gray-600 dark:text-gray-300"
            @click="cancelClothesImportPlanFlow"
          >
            否
          </button>
          <button
            type="button"
            class="inline-flex items-center justify-center rounded-full bg-qhx-primary px-4 py-2 text-sm font-medium text-white hover:bg-qhx-primaryHover"
            @click="confirmImportPlanAfterClothes"
          >
            是
          </button>
        </div>
      </div>
    </QhxModal>

    <QhxModal
      v-model="showClothesImportPlanStagePicker"
      @close="cancelClothesImportPlanFlow"
    >
      <div class="flex max-h-[min(640px,calc(100dvh-4rem))] w-[95vw] max-w-md flex-col overflow-hidden rounded-2xl border border-gray-200/60 bg-white shadow-xl dark:border-gray-700 dark:bg-gray-800">
        <div class="flex shrink-0 items-center justify-between border-b border-gray-200/60 px-4 py-3 dark:border-gray-700">
          <h3 class="text-base font-semibold text-gray-800 dark:text-gray-100">选择定金/尾款</h3>
          <button
            type="button"
            class="flex h-8 w-8 items-center justify-center rounded-full text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-700"
            aria-label="关闭"
            @click="cancelClothesImportPlanFlow"
          >
            <UIcon name="i-heroicons-x-mark" class="h-5 w-5" />
          </button>
        </div>
        <div class="flex shrink-0 items-center justify-between gap-2 px-4 py-2 text-xs text-gray-500 dark:text-gray-400">
          <span>有金额带金额，无则 0；有时间带截止时间</span>
          <div class="flex gap-2">
            <button type="button" class="text-qhx-primary" @click="selectAllClothesImportPlanStages(true)">全选</button>
            <button type="button" class="text-gray-500" @click="selectAllClothesImportPlanStages(false)">清空</button>
          </div>
        </div>
        <div class="min-h-0 flex-1 space-y-2 overflow-y-auto px-4 pb-3">
          <button
            v-for="row in clothesImportPlanStageOptions"
            :key="row.id"
            type="button"
            class="flex w-full items-start gap-3 rounded-xl border p-3 text-left transition-colors"
            :class="row.selected
              ? 'border-qhx-primary bg-qhx-primary/5'
              : 'border-gray-200 dark:border-gray-700'"
            @click="toggleClothesImportPlanStage(row.id)"
          >
            <span
              class="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border"
              :class="row.selected
                ? 'border-qhx-primary bg-qhx-primary text-white'
                : 'border-gray-300 dark:border-gray-600'"
            >
              <UIcon v-if="row.selected" name="i-heroicons-check-20-solid" class="h-3.5 w-3.5" />
            </span>
            <div class="min-w-0 flex-1">
              <div class="flex flex-wrap items-center gap-1.5">
                <span class="text-sm font-medium text-gray-900 dark:text-gray-100">{{ row.patternName }}</span>
                <span
                  class="rounded-full px-2 py-0.5 text-[10px] font-medium"
                  :class="row.stage === '定金'
                    ? 'bg-qhx-primary/10 text-qhx-primary'
                    : 'bg-orange-100 text-orange-600 dark:bg-orange-500/20 dark:text-orange-300'"
                >
                  {{ row.stage }}
                </span>
              </div>
              <p v-if="row.note" class="mt-0.5 truncate text-xs text-gray-500 dark:text-gray-400">{{ row.note }}</p>
              <p class="mt-1 text-xs text-gray-500 dark:text-gray-400">
                金额 {{ row.amount }}
                <span v-if="row.endTime"> · 截止 {{ dayjs(row.endTime).format('YY-MM-DD HH:mm') }}</span>
              </p>
            </div>
          </button>
        </div>
        <div class="flex shrink-0 justify-end gap-2 border-t border-gray-200/60 px-4 py-3 dark:border-gray-700">
          <button
            type="button"
            class="inline-flex items-center justify-center rounded-full border border-gray-200 bg-white px-4 py-1.5 text-xs font-medium text-gray-600 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-200"
            @click="cancelClothesImportPlanFlow"
          >
            取消
          </button>
          <button
            type="button"
            class="inline-flex items-center justify-center rounded-full bg-qhx-primary px-4 py-1.5 text-xs font-medium text-white hover:bg-qhx-primaryHover"
            @click="confirmClothesImportPlanStages($event)"
          >
            下一步
          </button>
        </div>
      </div>
    </QhxModal>

    <QhxModal
      v-model="showDeletePlanForeignConfirm"
      :close-on-backdrop="!deletePlanForeignLoading"
    >
      <div class="w-[min(calc(100vw-2rem),360px)] rounded-[12px] bg-white p-4 shadow-lg dark:bg-gray-800">
        <h3 class="text-base font-semibold text-gray-900 dark:text-gray-100">
          确认移除定尾投稿
        </h3>
        <p class="mt-2 text-sm leading-relaxed text-gray-600 dark:text-gray-400">
          将把「{{ deletePlanForeignTarget?.plan?.plan_name || '未命名计划' }}」从本图鉴定尾中移除，计划本身不会被删除。是否继续？
        </p>
        <div class="mt-4 flex justify-end gap-2">
          <button
            type="button"
            class="px-4 py-2 text-sm rounded-full border border-gray-200 dark:border-gray-600 text-gray-600 dark:text-gray-300 disabled:opacity-50"
            :disabled="deletePlanForeignLoading"
            @click="showDeletePlanForeignConfirm = false"
          >
            取消
          </button>
          <button
            type="button"
            class="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm rounded-full bg-red-500 text-white hover:bg-red-600 disabled:opacity-50"
            :disabled="deletePlanForeignLoading"
            @click="confirmDeletePlanForeign"
          >
            <UIcon
              v-if="deletePlanForeignLoading"
              name="i-heroicons-arrow-path"
              class="h-4 w-4 animate-spin"
            />
            {{ deletePlanForeignLoading ? '删除中…' : '确认删除' }}
          </button>
        </div>
      </div>
    </QhxModal>

    <QhxModal
      v-model="showCloneSceneConfirm"
      :close-on-backdrop="!cloneSceneLoading"
    >
      <div class="w-[min(calc(100vw-2rem),360px)] rounded-[12px] bg-white p-4 shadow-lg dark:bg-gray-800">
        <h3 class="text-base font-semibold text-gray-900 dark:text-gray-100">
          确认克隆场景
        </h3>
        <p class="mt-2 text-sm leading-relaxed text-gray-600 dark:text-gray-400">
          将把「{{ cloneTargetSceneName }}」完整复制到你的账号下，并进入编辑模式。是否继续？
        </p>
        <div class="mt-4 flex justify-end gap-2">
          <button
            type="button"
            class="px-4 py-2 text-sm rounded-full border border-gray-200 dark:border-gray-600 text-gray-600 dark:text-gray-300 disabled:opacity-50"
            :disabled="cloneSceneLoading"
            @click="showCloneSceneConfirm = false"
          >
            取消
          </button>
          <button
            type="button"
            class="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm rounded-full bg-qhx-primary text-qhx-inverted hover:bg-qhx-primaryHover disabled:opacity-50"
            :disabled="cloneSceneLoading"
            @click="confirmCloneSenceForeign"
          >
            <UIcon
              v-if="cloneSceneLoading"
              name="i-heroicons-arrow-path"
              class="h-4 w-4 animate-spin"
            />
            {{ cloneSceneLoading ? '克隆中…' : '确认克隆' }}
          </button>
        </div>
      </div>
    </QhxModal>
    <ClientOnly>
      <WikiOptionsChoose
        v-if="batchPatternWikiMounted"
        ref="batchPatternWikiOptionsChooseRef"
        @choose="onBatchPatternWikiChoose"
      />
      <MatchingAddEdit
        v-if="matchingEditorMounted"
        ref="matchingAddEditRef"
        @success="onMatchingAddSuccess"
      />
    </ClientOnly>
    <!-- 物理掉落组件 -->
    <!-- <ClientOnly>
      <PhysicsDrop 
        v-if="isPhysicsDropVisible && physicsDropModels.length > 0"
        :models="physicsDropModels"
        @object-click="handleObjectClick"
      />
    </ClientOnly> -->
    
    <!-- 悬浮开关按钮 -->
    <!-- <div class="fixed bottom-8 left-8 z-50 pointer-events-none" v-if="library && physicsDropModels.length > 0">
      <button
        @click="togglePhysicsDrop"
        class="pointer-events-auto bg-gray-900/80 dark:bg-white/80 backdrop-blur-md text-white dark:text-gray-900 px-4 py-2 rounded-full shadow-2xl flex items-center gap-1.5 transform transition-all duration-300 hover:scale-105 active:scale-95 group"
      >
        <UIcon
          :name="isPhysicsDropVisible ? 'weui:eyes-on-filled' : 'weui:eyes-off-filled'"
          class="text-[16px] group-hover:rotate-12 transition-transform"
        />
        <span class="text-sm font-semibold">{{ isPhysicsDropVisible ? '关闭掉落' : '开启掉落' }}</span>
      </button>
    </div> -->
    </div>
    <LibraryDetailActionBar
      v-if="library"
      :library-id="library.library_id"
      :good-count="library.good_count || 0"
      :collect-count="library.collect_count || 0"
      :wardrobe-count="wardrobeCount"
      :is-in-wardrobe="isInWardrobe"
      :share-payload="librarySharePayload"
      @comment="openCommentComposer"
      @add-to-wardrobe="handleAddToWardrobe"
    />
  </div>
</template>

<style scoped>
.library-child-expand-enter-active,
.library-child-expand-leave-active {
  overflow: hidden;
  transition:
    max-height 0.3s ease-in-out,
    opacity 0.3s ease-in-out;
}

.library-child-expand-enter-from,
.library-child-expand-leave-to {
  max-height: 0;
  opacity: 0;
}

.library-child-expand-enter-to,
.library-child-expand-leave-from {
  max-height: 1200px;
  opacity: 1;
}

/* 缩略图 1:1，避免手机端网格内因原图尺寸导致高度不齐 */
.library-thumb-grid :deep(img),
.library-child-below-grid :deep(img) {
  aspect-ratio: 1 / 1;
  object-fit: cover;
  object-position: center;
}

.library-detail-page {
  padding-bottom: calc(5.5rem + env(safe-area-inset-bottom, 0px));
}

.library-layout-capsule {
  display: inline-flex;
  align-items: center;
  gap: 0.2rem;
  padding: 0.18rem;
  border-radius: 9999px;
  border: 1.5px solid color-mix(in srgb, var(--primary-color, #ff9eb5) 40%, transparent);
  background: color-mix(in srgb, var(--primary-color, #ff9eb5) 6%, #fff);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.65),
    0 2px 8px rgba(0, 0, 0, 0.05);
}

.dark .library-layout-capsule {
  border-color: color-mix(in srgb, var(--primary-color, #ff9eb5) 45%, rgba(255, 255, 255, 0.1));
  background: color-mix(in srgb, var(--primary-color, #ff9eb5) 10%, rgba(17, 24, 39, 0.72));
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.06),
    0 2px 10px rgba(0, 0, 0, 0.28);
}

.library-layout-capsule__btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0.28rem 0.75rem;
  border-radius: 9999px;
  border: none;
  background: transparent;
  color: color-mix(in srgb, var(--primary-color, #ff9eb5) 72%, #6b7280);
  font-size: 11px;
  font-weight: 500;
  letter-spacing: 0.04em;
  white-space: nowrap;
  cursor: pointer;
  transition:
    background 0.18s ease,
    color 0.18s ease,
    box-shadow 0.18s ease,
    transform 0.14s ease;
}

.library-layout-capsule__btn:hover:not(.library-layout-capsule__btn--active) {
  background: color-mix(in srgb, var(--primary-color, #ff9eb5) 10%, transparent);
}

.library-layout-capsule__btn:active {
  transform: scale(0.97);
}

.library-layout-capsule__btn--active {
  background: linear-gradient(
    145deg,
    color-mix(in srgb, var(--primary-color, #ff9eb5) 90%, #fff) 0%,
    color-mix(in srgb, var(--primary-color, #ff9eb5) 68%, #f472b6) 100%
  );
  color: #fff;
  box-shadow:
    inset 0 1px 0 rgb(255 255 255 / 0.38),
    0 2px 8px color-mix(in srgb, var(--primary-color, #ff9eb5) 22%, transparent);
}

.dark .library-layout-capsule__btn {
  color: color-mix(in srgb, var(--primary-color, #ff9eb5) 70%, #e5e7eb);
}

.dark .library-layout-capsule__btn--active {
  background: linear-gradient(
    135deg,
    color-mix(in srgb, var(--primary-color, #ff9eb5) 75%, #831843) 0%,
    color-mix(in srgb, var(--primary-color, #ff9eb5) 58%, #4c0519) 100%
  );
  color: #fce7f3;
  box-shadow:
    inset 0 1px 0 rgb(255 255 255 / 0.12),
    0 2px 10px color-mix(in srgb, var(--primary-color, #ff9eb5) 28%, transparent);
}

.library-fab-stack {
  transform-origin: top right;
}

.library-fab-actions-panel {
  pointer-events: none;
}

.library-fab-btn {
  pointer-events: auto;
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 9999px;
  border: 2px solid color-mix(in srgb, var(--primary-color, #ff9eb5) 55%, transparent);
  background: color-mix(in srgb, var(--primary-color, #ff9eb5) 5%, #fff);
  color: var(--primary-color, #ff9eb5);
  font-family: ui-serif, Georgia, 'Times New Roman', 'Songti SC', 'STSong', serif;
  font-size: 10px;
  font-weight: 500;
  letter-spacing: 0.07em;
  white-space: nowrap;
  cursor: pointer;
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.65),
    0 2px 8px rgba(0, 0, 0, 0.06);
  transition:
    background 0.2s ease,
    border-color 0.2s ease,
    transform 0.16s ease;
}

.library-fab-btn:hover {
  background: color-mix(in srgb, var(--primary-color, #ff9eb5) 9%, #fff);
  border-color: color-mix(in srgb, var(--primary-color, #ff9eb5) 68%, transparent);
}

.library-fab-btn:active {
  transform: scale(0.97);
}

.dark .library-fab-btn {
  background: color-mix(in srgb, var(--primary-color, #ff9eb5) 10%, rgba(17, 24, 39, 0.72));
  border-color: color-mix(in srgb, var(--primary-color, #ff9eb5) 58%, rgba(255, 255, 255, 0.12));
  color: color-mix(in srgb, var(--primary-color, #ff9eb5) 78%, #fce7f3);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.08),
    0 2px 10px rgba(0, 0, 0, 0.28);
}

.dark .library-fab-btn:hover {
  background: color-mix(in srgb, var(--primary-color, #ff9eb5) 16%, rgba(17, 24, 39, 0.78));
}

.library-fab-btn--toggle {
  padding: 0.22rem 0.38rem;
}

.library-fab-btn--action {
  padding: 0.24rem 0.48rem 0.24rem 0.42rem;
}

.library-fab-btn__inner {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 0.2rem;
}

.library-fab-btn__icon {
  width: 0.875rem;
  height: 0.875rem;
  flex-shrink: 0;
}

.library-fab-btn__label {
  line-height: 1.2;
}

.library-fab-badge {
  position: absolute;
  top: -0.45rem;
  right: -0.55rem;
  z-index: 10;
  display: flex;
  min-height: 1rem;
  min-width: 1rem;
  align-items: center;
  justify-content: center;
  padding: 0 0.2rem;
  border-radius: 9999px;
  border: 1px solid rgba(255, 255, 255, 0.65);
  background: #ef4444;
  color: #fff;
  font-family: ui-serif, Georgia, 'Times New Roman', 'Songti SC', 'STSong', serif;
  font-size: 9px;
  font-weight: 700;
  line-height: 1;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.2);
}

.library-fab-badge--corner {
  top: -0.45rem;
  right: -0.55rem;
}

.library-fab-panel-enter-active,
.library-fab-panel-leave-active {
  transition:
    opacity 0.28s cubic-bezier(0.22, 1, 0.36, 1),
    transform 0.32s cubic-bezier(0.22, 1, 0.36, 1),
    max-height 0.34s cubic-bezier(0.22, 1, 0.36, 1);
  overflow: hidden;
  transform-origin: top right;
}

.library-fab-panel-enter-from,
.library-fab-panel-leave-to {
  opacity: 0;
  transform: translateY(-10px) scale(0.94);
  max-height: 0;
}

.library-fab-panel-enter-to,
.library-fab-panel-leave-from {
  max-height: 7rem;
}

.library-fab-panel-enter-active .library-fab-btn--action {
  transition:
    opacity 0.26s cubic-bezier(0.22, 1, 0.36, 1),
    transform 0.3s cubic-bezier(0.22, 1, 0.36, 1);
}

.library-fab-panel-leave-active .library-fab-btn--action {
  transition:
    opacity 0.18s ease,
    transform 0.2s ease;
}

.library-fab-panel-enter-from .library-fab-btn--action,
.library-fab-panel-leave-to .library-fab-btn--action {
  opacity: 0;
  transform: translateY(-6px);
}

.library-fab-panel-enter-active .library-fab-btn--action:nth-child(1) {
  transition-delay: 0.04s;
}

.library-fab-panel-enter-active .library-fab-btn--action:nth-child(2) {
  transition-delay: 0.08s;
}

.library-fab-panel-enter-active .library-fab-btn--action:nth-child(3) {
  transition-delay: 0.12s;
}

.library-fab-panel-leave-active .library-fab-btn--action:nth-child(3) {
  transition-delay: 0s;
}

.library-fab-panel-leave-active .library-fab-btn--action:nth-child(2) {
  transition-delay: 0.04s;
}

.library-fab-panel-leave-active .library-fab-btn--action:nth-child(1) {
  transition-delay: 0.08s;
}

.library-fab-toggle-icon {
  transition: transform 0.32s cubic-bezier(0.22, 1, 0.36, 1);
}

.library-fab-toggle-icon--expanded {
  transform: rotate(180deg);
}

@media (max-width: 767px) {
  .library-thumb-grid :deep(img),
  .library-child-below-grid :deep(img) {
    display: block;
    width: 100%;
    height: auto;
  }
}

.matching-season-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 10px;
  font-weight: 600;
  line-height: 1;
  border-radius: 9999px;
  backdrop-filter: blur(4px);
}

.matching-season-badge--single {
  padding: 2px 6px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.12);
}

.matching-season-badge--multi {
  padding: 1px 4px;
  font-size: 9px;
}

.matching-season-badge--spring {
  background: rgba(236, 253, 245, 0.92);
  color: #047857;
}

.matching-season-badge--summer {
  background: rgba(254, 243, 199, 0.92);
  color: #b45309;
}

.matching-season-badge--autumn {
  background: rgba(255, 237, 213, 0.92);
  color: #c2410c;
}

.matching-season-badge--winter {
  background: rgba(239, 246, 255, 0.92);
  color: #1d4ed8;
}

.matching-season-badge--default {
  background: rgba(255, 255, 255, 0.88);
  color: #6b7280;
}

</style>
