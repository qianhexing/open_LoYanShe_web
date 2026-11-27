import type { BaseResponse } from '@/types/api'

/** 举报目标：与后端 ReportPkType / 旧 PHP 对齐 */
export const ReportPkType = {
  /** 社区帖子 */
  Community: 3,
  /** 评论 */
  Comment: 6,
} as const

export type ReportPkTypeValue = (typeof ReportPkType)[keyof typeof ReportPkType]

/** 举报原因 */
export const ReportType = {
  Spam: 1,
  Harassment: 2,
  Sexual: 3,
  Illegal: 4,
  Other: 5,
} as const

export type ReportTypeValue = (typeof ReportType)[keyof typeof ReportType]

export interface InsertReportParams {
  pk_id: number
  pk_type: number
  report_type?: number
  report_describe?: string
}

export async function insertReport(
  params: InsertReportParams
): Promise<unknown> {
  const response = await use$Post<BaseResponse<unknown>>('/report/insert', params)
  return response.data
}
