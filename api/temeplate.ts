
import type { BaseResponse, PaginationParams, PaginationResponse, TemplateInterface } from '@/types/api'

interface SearchParams extends PaginationParams {
  pk_type?: number
  /** 1 / true：只看我创建的 */
  mine_only?: number | boolean
}

export async function getTemplateList(
  params: SearchParams
): Promise<PaginationResponse<TemplateInterface>> {
  const response = await use$Post<BaseResponse<PaginationResponse<TemplateInterface>>>(
    '/template/list',
    params
  )
  return response.data
}

export async function getTemplateOne(params: {
  template_id: number
}): Promise<TemplateInterface> {
  const response = await use$Post<BaseResponse<TemplateInterface>>(
    '/template/id',
    params
  )
  return response.data
}

/** 新建模版；is_private: 0 公开 / 1 私有 */
export async function insertTemplate(params: {
  title: string
  pk_type: number
  json_data?: unknown
  cover?: string
  is_private?: number
  is_free?: number
  main_style?: string
  json_url?: string
  price?: number
}): Promise<TemplateInterface> {
  const response = await use$Post<BaseResponse<TemplateInterface>>(
    '/template/insert',
    params
  )
  return response.data
}

export async function updateTemplate(params: {
  template_id: number
  title?: string
  cover?: string
  json_data?: unknown
  is_private?: number
  is_free?: number
  main_style?: string
  json_url?: string
  price?: number
}): Promise<TemplateInterface> {
  const response = await use$Post<BaseResponse<TemplateInterface>>(
    '/template/update',
    params
  )
  return response.data
}

/** 软删除本人模版 */
export async function deleteTemplate(params: {
  template_id: number
}): Promise<null> {
  const response = await use$Post<BaseResponse<null>>(
    '/template/delete',
    params
  )
  return response.data
}
