import type { BaseResponse } from '@/types/api'

interface InsertParams {
  balck_user: number
  pk_type?: number
  /** 拉黑上下文：来源内容类型（如帖子 3 / 评论 6），供管理员通知 */
  from_pk_type?: number
  /** 拉黑上下文：来源内容 id */
  from_pk_id?: number
  reason?: string
}

/** 拉黑用户 */
export const BlackPkType = {
  User: 0,
  Shop: 1,
} as const

// 拉黑
export async function insertBlack(
  params: InsertParams
): Promise<boolean> {
  const response = await use$Post<BaseResponse<boolean>>(
    '/black/insert',
    params
  )
  return response.data
}

// 是否拉黑
export async function isBlack(
  params: InsertParams
): Promise<boolean> {
  const response = await use$Post<BaseResponse<boolean>>(
    '/black/is',
    params
  )
  return response.data
}
