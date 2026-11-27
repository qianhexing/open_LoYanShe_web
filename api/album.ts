import type {
  BaseResponse,
  PaginationParams,
  PaginationResponse,
  Album,
  InsertAlbumParams,
  UpdateAlbumParams,
} from '@/types/api';

interface AlbumSearchParams extends PaginationParams {
  parent_id?: number | null;
  album_id?: number;
  /** owned | subscribed */
  list_type?: 'owned' | 'subscribed';
  /** 查看指定用户的相册列表（如个人空间成就簿） */
  user_id?: number;
}

export async function getAlbumList(
  params: AlbumSearchParams
): Promise<PaginationResponse<Album>> {
  const response = await use$Post<BaseResponse<PaginationResponse<Album>>>(
    '/album/list',
    params
  );
  return response.data;
}

export async function getAlbumDetail(
  params: {
    album_id: number;
    user_id?: number;
  }
): Promise<Album> {
  const response = await use$Post<BaseResponse<Album>>(
    '/album/detail',
    params
  );
  return response.data;
}

export async function insertAlbumForeign(
  data: Record<string, unknown>
): Promise<unknown> {
  const response = await use$Post<BaseResponse<unknown>>(
    '/album/foregin/insert',
    data
  );
  return response.data;
}

export async function updateAlbumForeign(
  data: Record<string, unknown>
): Promise<unknown> {
  const response = await use$Post<BaseResponse<unknown>>(
    '/album/foregin/update',
    data
  );
  return response.data;
}

/** 成就统计返回数据 */
export interface AlbumAchievementStats {
  user_id: number;
  points: number;
  achieved_count: number;
  total_count: number;
  progress: number;
}

export async function getAlbumAchievementStats(params?: { user_id?: number }): Promise<AlbumAchievementStats> {
  const response = await use$Post<BaseResponse<AlbumAchievementStats>>(
    '/album/achievement/stats',
    params ?? {}
  );
  return response.data;
}

export async function insertAlbum(data: InsertAlbumParams): Promise<Album> {
  const response = await use$Post<BaseResponse<Album>>('/album/insert', data);
  return response.data;
}

export async function updateAlbum(data: UpdateAlbumParams): Promise<Album> {
  const response = await use$Post<BaseResponse<Album>>('/album/update', data);
  return response.data;
}

/** 成就市场：浏览他人公开的成就簿 */
export async function getAlbumDiscover(
  params: PaginationParams
): Promise<PaginationResponse<Album>> {
  const response = await use$Post<BaseResponse<PaginationResponse<Album>>>(
    '/album/discover',
    params
  );
  return response.data;
}

/** 添加成就簿到我的目标 */
export async function subscribeAlbum(params: {
  album_id: number;
  sort?: number;
}): Promise<unknown> {
  const response = await use$Post<BaseResponse<unknown>>('/album/subscribe', params);
  return response.data;
}

/** 从我的目标移除（不删除原作者成就簿） */
export async function unsubscribeAlbum(params: {
  album_id: number;
}): Promise<{ album_id: number; is_subscribed: boolean }> {
  const response = await use$Post<
    BaseResponse<{ album_id: number; is_subscribed: boolean }>
  >('/album/unsubscribe', params);
  return response.data;
}

/** 删除自己创建的成就簿（含公开；软删含子目标；已订阅用户不受影响） */
export async function deleteAlbum(params: {
  album_id: number;
}): Promise<{ album_id: number }> {
  const response = await use$Post<BaseResponse<{ album_id: number }>>(
    '/album/delete',
    params,
  );
  return response.data;
}

/** 打分广场：某公开成就簿下已全部完成的用户成果 */
export interface AlbumScoreSquareCheckIn {
  album_id: number
  album_title?: string
  album_cover?: string
  pk_type?: number
  sort?: number
  album_foreign?: {
    foreign_id?: number
    cover?: string
    note?: string
    pk_type?: number
    pk_id?: number
    update_time?: string
  } | null
}

export interface AlbumScoreSquareItem {
  user_id: number
  user?: {
    user_id: number
    user_name?: string
    user_face?: string
    level?: number
  } | null
  done_count: number
  last_check_in?: string | null
  check_ins: AlbumScoreSquareCheckIn[]
}

export interface AlbumScoreSquareResult {
  count: number
  rows: AlbumScoreSquareItem[]
  page: number
  pageSize: number
  child_count: number
  /** 传入 user_id 时为定点模式，勿轮播 */
  pinned?: boolean
  album: Album
}

export async function getAlbumScoreSquare(params: {
  album_id: number
  /** 定点用户（单个或数组）；有则不随机 */
  user_id?: number | number[]
  page?: number
  pageSize?: number
  exclude?: number[]
}): Promise<AlbumScoreSquareResult> {
  const response = await use$Post<BaseResponse<AlbumScoreSquareResult>>(
    '/album/scoreSquare',
    params,
  )
  return response.data
}
