import type {
  BaseResponse,
  Journal,
  PaginationParams,
  PaginationResponse
} from '@/types/api'

/**
 * 手账条目接口。
 * 手账本元数据 CRUD 走合集 `/comp/*`（pk_type=2），见 `@/api/compilations`。
 * 本内按月查询 / 轮播结构走下方 `/journal/comp/*`。
 */

/** 轮播日条（与 JournalCarouselMode 一致） */
export interface JournalCompCarouselDay {
  day: number
  count: number
  firstImage: string | null
  isToday: boolean
}

export interface JournalCompCarouselPayload {
  /** journal_time ASC，供轮播左→右 */
  journals: Journal[]
  days: JournalCompCarouselDay[]
}

/**
 * 手账本合集内按年月查询（服务端按 comp 过滤，勿再用 listByDate 客户端求交）
 * POST /journal/comp/listByDate
 * 分日按 COALESCE(comp_list.update_time, journal.journal_time)；返回的 journal_time 已是本内有效日
 */
export async function journalCompListByDate(params: {
  comp_id: number
  year: string
  month: string
  day?: string
  user_id: number
  /** 手账类型多选，如 [3] 仅搭配 */
  pk_types?: number[]
}): Promise<Journal[]> {
  const body: Record<string, unknown> = {
    comp_id: params.comp_id,
    year: params.year,
    month: params.month,
    user_id: params.user_id,
  }
  if (params.day != null) body.day = params.day
  if (params.pk_types != null) body.pk_types = params.pk_types
  const response = await use$Post<BaseResponse<Journal[]>>(
    '/journal/comp/listByDate',
    body,
  )
  return response.data ?? []
}

/**
 * 手账本轮播数据包：扁平 journals + 日条 days
 * POST /journal/comp/carousel
 * 分日同 listByDate：优先 comp_list.update_time
 */
export async function journalCompCarousel(params: {
  comp_id: number
  year: string
  month: string
  user_id: number
}): Promise<JournalCompCarouselPayload> {
  const response = await use$Post<BaseResponse<JournalCompCarouselPayload>>(
    '/journal/comp/carousel',
    params,
  )
  return (
    response.data ?? {
      journals: [],
      days: [],
    }
  )
}

/** 新增手账 */
export async function journalInsert(params: {
  journal_time: string
  pk_type: number
  pk_id: number
  note?: string
  tags?: string // 逗号分隔
  json_data?: Record<string, unknown>
}): Promise<Journal> {
  const response = await use$Post<BaseResponse<Journal>>('/journal/insert', params)
  return response.data
}

/** 修改手账 */
export async function journalUpdate(params: {
  journal_id: number
  journal_time?: string
  pk_type?: number
  pk_id?: number
  note?: string
  tags?: string
}): Promise<Journal> {
  const response = await use$Post<BaseResponse<Journal>>('/journal/update', params)
  return response.data
}

/** 删除手账 */
export async function journalDelete(params: { journal_id: number }): Promise<null> {
  const response = await use$Post<BaseResponse<null>>('/journal/delete', params)
  return response.data
}

/** 按日统计当月数量；可选 pk_types */
export async function journalCountByDay(params: {
  year: string
  month: string
  user_id: number
  pk_types?: number[]
}): Promise<{ day: number; count: number }[]> {
  const body: Record<string, unknown> = {
    year: params.year,
    month: params.month,
    user_id: params.user_id,
  }
  if (params.pk_types != null) body.pk_types = params.pk_types
  const response = await use$Post<
    BaseResponse<{ day: number; count: number }[]>
  >('/journal/countByDay', body)
  return response.data
}

/** 按年月(日)查询数据：不传 day 时返回当月所有数据，传 day 时返回当日数据；可选 pk_types */
export async function journalListByDate(params: {
  year: string
  month: string
  day?: string
  user_id: number
  pk_types?: number[]
}): Promise<Journal[]> {
  const body: Record<string, unknown> = {
    year: params.year,
    month: params.month,
    user_id: params.user_id,
  }
  if (params.day != null) body.day = params.day
  if (params.pk_types != null) body.pk_types = params.pk_types
  const response = await use$Post<BaseResponse<Journal[]>>(
    '/journal/listByDate',
    body,
  )
  return response.data
}

/**
 * 手账「列表模式」时间线（单次分页，前端可多页拼接）。
 *
 * **POST** `/journal/list`
 *
 * **请求 body（与其它分页接口对齐：`page` + `pageSize`）**
 * - `user_id`（number，必填）：要查看的手账所属用户；**权限规则与 `/journal/listByDate` 相同**
 * - `page`（number，可选，默认 1）
 * - `pageSize`（number，可选，默认 100，建议服务端封顶例如 200）
 * - `pk_types`（number[]，可选）：按手账类型多选筛选，如 `[0, 1]` 随手记+帖子；不传不过滤
 *
 * **响应 `data`**：本项目通用的 `{ rows: Journal[]; count: number }`（即 PaginationResponse）
 * - `rows`：每条 **结构与 `/journal/listByDate` 单条一致**
 * - `count`：满足条件的总条数
 *
 * **排序建议**：`journal_time` 降序，同一天内 `create_time` 降序
 */
export async function journalList(
  params: {
    user_id: number
    /** 手账类型多选：0随手记 1帖子 2服饰 3搭配 4图鉴 5计划 6场景 */
    pk_types?: number[]
  } & Partial<PaginationParams>
): Promise<PaginationResponse<Journal>> {
  const body: Record<string, unknown> = {
    user_id: params.user_id,
    page: params.page ?? 1,
    pageSize: params.pageSize ?? 100,
  }
  if (params.pk_types != null) {
    body.pk_types = params.pk_types
  }
  const response = await use$Post<BaseResponse<PaginationResponse<Journal>>>(
    '/journal/list',
    body
  )
  return response.data
}
