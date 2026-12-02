import type { BaseResponse, PaginationParams, PaginationResponse, Library, LibrarySimilarItem, FilterList, Shop, LibraryVideo, LibraryPipe, User } from '@/types/api';
import type { Wiki } from '@/types/api'
interface SearchParams extends PaginationParams {
  keyword?: string | null  // 可选字段
  filter_list?: FilterList[]
  need_Statistics?: boolean
  parent_id?: boolean
  examin?: number[]
  sort?: number  // 排序模式
}
export async function getLibraryList(
  params: SearchParams
): Promise<PaginationResponse<Library>> {
  const response = await use$Post<BaseResponse<PaginationResponse<Library>>>(
    '/library/list',
    params
  );
  return response.data;
}

/** @ 提及等场景；请求体与 `/library/list` 一致 */
export async function getLibraryMentionList(
  params: SearchParams
): Promise<PaginationResponse<Library>> {
  const response = await use$Post<BaseResponse<PaginationResponse<Library>>>(
    '/library/mention',
    params
  );
  return response.data;
}

interface DetailParams{
  library_id?: number | null  // 可选字段
  attributes?: string[]
}
interface DetailResponse extends PaginationParams {
  library: Library
  parent?: Library
  shop?: Shop
  style_list?: Wiki[]
  /** 图鉴上传者 */
  upload_user?: User
}
export interface UserLibraryStatistics {
  count_library_insert: { create_time: string; total: number }[]
}
/** 当前用户图鉴上传统计（近 7 日） */
export async function getUserLibraryStatistics(): Promise<UserLibraryStatistics> {
  const response = await use$Get<BaseResponse<UserLibraryStatistics>>(
    '/user/library/statistics'
  )
  return response.data
}
export async function getLibraryDetail(
  params: DetailParams
): Promise<DetailResponse> {
  const response = await use$Get<BaseResponse<DetailResponse>>(
    `/library/detail?library_id=${params.library_id}`
  );
  return response.data;
}
interface VideoParams{
  pk_id: number
}
export async function getLibraryVideo(
  params: VideoParams
): Promise<LibraryVideo[]> {
  const response = await use$Post<BaseResponse<LibraryVideo[]>>(
    '/libraryVideo/all',
    params
  );
  return response.data;
}

/** libraryVideo/list 接口参数 */
export interface LibraryVideoListParams extends PaginationParams {
  keywords?: string
  create_time?: string
  pk_type?: number
}

export async function getLibraryVideoList(
  params: LibraryVideoListParams
): Promise<PaginationResponse<LibraryVideo>> {
  const response = await use$Post<BaseResponse<PaginationResponse<LibraryVideo>>>(
    '/libraryVideo/list',
    params
  )
  return response.data
}

export async function getLibraryVideoById(
  params: { video_id: number }
): Promise<LibraryVideo> {
  const response = await use$Post<BaseResponse<LibraryVideo>>(
    '/libraryVideo/id',
    params
  );
  return response.data;
}

export async function insertLibraryVideo(params: LibraryVideo): Promise<LibraryVideo> {
  const response = await use$Post<BaseResponse<LibraryVideo>>('/libraryVideo/insert', params)
  return response.data
}

export async function updateLibraryVideo(params: LibraryVideo): Promise<LibraryVideo> {
  const response = await use$Post<BaseResponse<LibraryVideo>>('/libraryVideo/update', params)
  return response.data
}

export interface LibraryVideoJsonUpdateParams {
  video_id: number
  json_data?: LibraryVideo['json_data']
}
export async function updateLibraryVideoJson(params: LibraryVideoJsonUpdateParams): Promise<LibraryVideo> {
  const response = await use$Post<BaseResponse<LibraryVideo>>('/libraryVideo/update/json', params)
  return response.data
}

export interface LibraryVideoDeleteParams {
  video_id: number
}
export async function deleteLibraryVideo(params: LibraryVideoDeleteParams): Promise<boolean> {
  const response = await use$Post<BaseResponse<boolean>>('/libraryVideo/delete', params)
  return response.data
}

export interface LibraryVideoSortParams {
  pk_id: number
  sort: Array<{ video_id: number; sort: number }>
}
export async function sortLibraryVideo(params: LibraryVideoSortParams): Promise<boolean> {
  const response = await use$Post<BaseResponse<boolean>>('/libraryVideo/update/sort', params)
  return response.data
}

export interface InsertParams {
  library_id?: number | null
  name: string
  cover?: string
  shop_id: number | null
  main_style?: string | null
  library_type?: string | null
  size?: string | null
  fabric_composition?: string | null
  theme?: string | null
  library_pattern?: string | null
  pattern_elements?: string | null
  design_elements?: string | null
  cloth_elements?: string | null
  state?: string | null
  start_time?: string | null
  end_time?: string | null
  arrears_start?: string | null
  arrears_end?: string | null
  secondary_cloth?: string | null
  sale_time?: string | null
  notes?: string | null
  season?: string | null
  library_price?: number | null
  color?: string | null
  link?: string | null
  parent_id?: number | null
  square_cover?: string | null
  detail_image?: string | null
  quality_test?: string | null
  size_image?: string | null
  complete?: 0 | 1
  json_data?: Record<string, unknown>
}
export async function insertLibrary(params: InsertParams): Promise<Library> {
  const response = await use$Post<BaseResponse<Library>>('/library/insert', params)
  return response.data
}
export async function getLibraryById(params: DetailParams): Promise<Library> {
  const response = await use$Post<BaseResponse<Library>>(
    '/library/id',
    params
  );
  return response.data;
}

export interface LibrarySimilarParams {
  library_id: number
  /** 1~100，默认 20 */
  pageSize?: number
  /** 排除已抽过的图鉴 id */
  exclude_ids?: number[]
}

export async function getLibrarySimilar(
  params: LibrarySimilarParams
): Promise<PaginationResponse<LibrarySimilarItem>> {
  const response = await use$Post<BaseResponse<PaginationResponse<LibrarySimilarItem>>>(
    '/library/similar',
    {
      library_id: params.library_id,
      pageSize: params.pageSize ?? 20,
      exclude_ids: params.exclude_ids,
    }
  );
  return response.data;
}

/** 多图鉴合并画像相似推荐（需登录；勿与单点 `/library/similar` 混用） */
export interface LibrarySimilarBatchParams extends Partial<PaginationParams> {
  ids: number[]
  need_Statistics?: boolean
}

export async function getLibrarySimilarBatch(
  params: LibrarySimilarBatchParams
): Promise<PaginationResponse<LibrarySimilarItem>> {
  const response = await use$Post<BaseResponse<PaginationResponse<LibrarySimilarItem>>>(
    '/library/similar/batch',
    {
      ids: params.ids,
      page: params.page ?? 1,
      pageSize: params.pageSize ?? 20,
      need_Statistics: params.need_Statistics ?? false,
    }
  )
  return response.data
}
export async function updateLibrary(params: InsertParams): Promise<Library> {
  const response = await use$Post<BaseResponse<Library>>('/library/update', params)
  return response.data
}

// 审核模式：获取修改参数
export interface ReviewParams {
  library_id: number
  review: number
}
export interface ReviewData {
  link: string | null
  name: string
  size: string | null
  color: string | null
  cover: string | null
  notes: string | null
  state: string | null
  theme: string | null
  season: string | null
  shop_id: number | null
  complete: boolean
  end_time: string | null
  edit_user: number
  parent_id: number
  sale_time: string | null
  main_style: string | null
  size_image: string | null
  start_time: string | null
  arrears_end: string | null
  detail_image: string | null
  library_type: string | null
  square_cover: string | null
  arrears_start: string | null
  library_price: number | null
  cloth_elements: string | null
  design_elements: string | null
  library_pattern: string | null
  secondary_cloth: string | null
  pattern_elements: string | null
  fabric_composition: string | null
  json_data?: Record<string, unknown>
}
export interface LibraryHistoryNew {
  history_id?: number
  params: Library
  user_id?: number
  create_time?: string
  type?: number
  library_id?: number
  is_apply?: number
  user?: User
  reason?: string | null
}
export async function getLibraryReviewData(params: ReviewParams): Promise<LibraryHistoryNew> {
  const response = await use$Post<BaseResponse<LibraryHistoryNew>>('/library/history/review', params)
  return response.data
}

// 提交审核
export interface ReviewSubmitParams {
  library_id: number
  history_id: number
  is_apply: number
  reason?: string | null
}
export async function submitLibraryReview(params: ReviewSubmitParams): Promise<void> {
  const response = await use$Post<BaseResponse<void>>('/library/review/submit', params)
  return response.data
}

/** 图鉴审核队列项（POST /library/review/list） */
export interface LibraryReviewListItem {
  history_id?: number
  library_id: number
  user_id?: number
  is_apply?: number
  /** 0 新建 / 1 修改 / 2 纠错 */
  type?: number
  name?: string
  date?: string
  create_time?: string
  library: Library
}

/** 获取待审核图鉴队列 */
export async function getLibraryExaminAll(): Promise<LibraryReviewListItem[]> {
  const response = await use$Post<BaseResponse<LibraryReviewListItem[]>>('/library/review/list', {})
  return response.data
}

export interface UpdateLibraryExaminParams {
  library_id: number
  examin: number
  examin_reason?: string | null
}

/** 提交新建图鉴审核结果 */
export async function updateLibraryExamin(params: UpdateLibraryExaminParams): Promise<void> {
  const response = await use$Post<BaseResponse<void>>('/library/examin', params)
  return response.data
}

interface PipeParams extends PaginationParams {
  time?: string
  state?: number
  shop_id?: number
  examin?: number
  sort?: number
  filter_list?: FilterList[]
  create_time?: string
}
export async function getLibraryPipeList(params: PipeParams): Promise<PaginationResponse<LibraryPipe>> {
  const response = await use$Post<BaseResponse<PaginationResponse<LibraryPipe>>>('/library/pipe/list', params)
  return response.data
}
interface PipeParamsAll {
  start_time?: string
  end_time?: string
  shop_id?: number
  pk_type?: number
  pk_id?: number
  cache?: boolean
}
export async function getLibraryPipeListAll(params: PipeParamsAll): Promise<LibraryPipe[]> {
  const response = await use$Post<BaseResponse<LibraryPipe[]>>('/library/pipe/all', params)
  return response.data
}

export interface PipeInsertParams {
  state: number
  start_time: string
  end_time: string
  note: string
  pk_id: number
  pk_type: number
  include_library?: string
}
export async function insertLibraryPipe(params: PipeInsertParams): Promise<LibraryPipe> {
  const response = await use$Post<BaseResponse<LibraryPipe>>('/library/pipe/insert', params)
  return response.data
}

export interface PipeUpdateParams extends PipeInsertParams {
  pipe_id: number
}

export async function updateLibraryPipe(params: PipeUpdateParams): Promise<LibraryPipe> {
  const response = await use$Post<BaseResponse<LibraryPipe>>('/library/pipe/update', params)
  return response.data
}

export async function deleteLibraryPipe(params: { pipe_id: number }): Promise<void> {
  const response = await use$Post<BaseResponse<void>>('/library/pipe/delete', params)
  return response.data
}

export interface UpdateStateMultipleParams {
  ids: string
  state: string
  start_time?: string
  end_time?: string
  arrears_start?: string
  arrears_end?: string
}

export async function updateStateMultiple(params: UpdateStateMultipleParams): Promise<void> {
  const response = await use$Post<BaseResponse<void>>('/library/update/state', params)
  return response.data
}

export interface UpdatePatternElementsMultipleParams {
  ids: string
  pattern_elements: string
}

export async function updatePatternElementsMultiple(
  params: UpdatePatternElementsMultipleParams
): Promise<void> {
  const response = await use$Post<BaseResponse<void>>('/library/update/patternElements', params)
  return response.data
}

export interface UpdateSaleTimeMultipleParams {
  ids: string
  sale_time: string
}

export async function updateSaleTimeMultiple(
  params: UpdateSaleTimeMultipleParams
): Promise<Library[]> {
  const response = await use$Post<BaseResponse<Library[]>>('/library/update/saleTime', params)
  return response.data
}

export interface LibraryHistoryParams {
  library_id: number
}
export async function getLibraryHistory(params: LibraryHistoryParams): Promise<LibraryHistoryNew[]> {
  const response = await use$Post<BaseResponse<LibraryHistoryNew[]>>('/library/histroy/all', params)
  return response.data
}

export async function cheackLibraryName(params: { name: string, shop_id?: number | null }): Promise<boolean> {
  const response = await use$Post<BaseResponse<boolean>>('/library/cheackName', params)
  return response.data
}