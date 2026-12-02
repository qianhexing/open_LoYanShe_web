import type { BaseResponse, PaginationParams, PaginationResponse, User } from '@/types/api';
export interface LoginUser {
  accessLevel: number
  userFace: string
  userId: number
  userName: string
  userPhone: string
  permission_list?: string[]
}
interface LoginParams {
  user_password: string
  user_phone: string
}
interface RegisterParams {
  user_phone: string
  user_name: string
  user_password: string
  sms_code: string
}
interface SendCodeParams {
  user_phone: string
  phone_code: string
}
export interface Permission {
  menu_id: number
  permissions: string
}
export interface loginResonse {
  token: string
  permission: Permission[]
  data: LoginUser
}
export interface RegisterResponse {
  token: string
  permission: Permission[]
  data: LoginUser
}
export async function loginIn(
  params: LoginParams
): Promise<loginResonse> {
  const response = await use$Post<BaseResponse<loginResonse>>(
    '/user/login',
    params
  );
  return response.data;
}

export async function registerUser(
  params: RegisterParams
): Promise<RegisterResponse> {
  const response = await use$Post<BaseResponse<RegisterResponse>>(
    '/user/insert',
    params
  );
  return response.data;
}

export async function sendVerificationCode(
  params: SendCodeParams
): Promise<{ success: boolean }> {
  const response = await use$Post<BaseResponse<{ success: boolean }>>(
    '/user/sendSms',
    params
  );
  return response.data;
}

// 检查手机号是否已存在
export async function checkUserExist(
  params: { user_phone: string }
): Promise<boolean> {
  const response = await use$Post<BaseResponse<boolean>>(
    '/user/CheckUserExist',
    params
  );
  return response.data;
}

// 检查用户名是否已存在（true=可用，false=已占用）
export async function checkUserName(
  params: { user_name: string }
): Promise<boolean> {
  const response = await use$Post<BaseResponse<boolean>>(
    '/user/CheckUserName',
    params
  );
  return response.data;
}

/** 改名（固定扣 100 经验，成功才改名） */
export async function renameUser(
  params: { user_name: string }
): Promise<User> {
  const response = await use$Post<BaseResponse<User>>(
    '/user/rename',
    params
  );
  return response.data;
}

// 获取我的信息
export async function getUserMy (): Promise<User> {
  const response = await use$Post<BaseResponse<User>>(
    '/user/my',
    {}
  );
  return response.data;
}

// 更新用户信息
interface UpdateUserInfoParams {
  signature?: string
  main_style?: string | null
  province?: string | null
  city?: string | null
  area?: string | null
  show_area?: number
  is_achieve?: number
  user_face?: string
  /** 头像框 ID；0 表示无框（对齐 uni-app changeUserAvatarFrame） */
  avatar_frame?: number
  is_annual_report?: number
  email?: string
  message_config?: Record<string, unknown>
  sence_id?: number | null
}

export async function changeUserInfo(
  params: UpdateUserInfoParams
): Promise<User> {
  const response = await use$Post<BaseResponse<User>>(
    '/user/update/my',
    params
  );
  return response.data;
}

/**
 * 发送短信验证码
 * - 注册：{ user_phone, phone_code? } → 存 code_{phone}
 * - 修改/忘记密码：{ user_phone, type: 'password' } → 存 password_{phone}
 * - 换绑新号：直接传新号 user_phone（与注册相同 key）
 * 国际号 user_phone 需带 + 区号前缀（与登录一致，+86 国内号不带前缀）
 */
interface GetSmsCodeParams {
  user_phone: string
  type?: string
  phone_code?: string
}

export async function getSmsCode(
  params: GetSmsCodeParams
): Promise<{ code?: string }> {
  const response = await use$Post<BaseResponse<{ code?: string }>>(
    '/user/sendSms',
    params
  );
  return response.data;
}

/** 换绑手机：向当前绑定手机发送验证码（需登录） */
export async function sendChangePhoneOldCode(): Promise<{ code?: string }> {
  const response = await use$Post<BaseResponse<{ code?: string }>>(
    '/user/change/phone/oldCode',
    {}
  )
  return response.data
}

/** 换绑手机号（需登录；旧号 + 新号均须先验短信） */
interface ChangePhoneParams {
  old_sms_code: string
  user_phone: string
  sms_code: string
}

export async function changePhone(
  params: ChangePhoneParams
): Promise<User> {
  const response = await use$Post<BaseResponse<User>>(
    '/user/change/phone',
    params
  )
  return response.data
}

/** 通过手机验证码修改密码（无需登录；验证码须先以 type=password 发送） */
interface ChangePasswordParams {
  user_phone: string
  user_password: string
  sms_code: string
}

export async function changePassword(
  params: ChangePasswordParams
): Promise<unknown> {
  const response = await use$Post<BaseResponse<unknown>>(
    '/user/change/password',
    params
  );
  return response.data;
}

export async function getUserSpace(params: { user_id: number }): Promise<User> {
  const response = await use$Post<BaseResponse<User>>('/userSpace/id', params);
  return response.data;
}

/** 管理员将指定用户升级为正式居民（需后端权限：userSpace:admin:upgradeFormal） */
export async function adminUpgradeUserFormalResident(params: {
  user_id: number;
}): Promise<void> {
  await use$Post<BaseResponse<unknown>>('/admin/user/upgrade', params);
}

// 发送邮箱验证码
interface SendEmailCodeParams {
  email: string
}

export async function sendEmailCode(
  params: SendEmailCodeParams
): Promise<{ success: boolean }> {
  const response = await use$Post<BaseResponse<{ success: boolean }>>(
    '/email/code',
    params
  );
  return response.data;
}

// 绑定邮箱
interface BindEmailParams {
  email: string
  code: string
}

/**
 * ─────────────────────────────────────────────────────────────────────────────
 * 【@提及 / 发帖艾特联想】推荐给后端的契约（对齐后可删除本说明中的多余空行）
 * ─────────────────────────────────────────────────────────────────────────────
 *
 * **方法与路径：** `POST /user/search/mention`
 *
 * **请求体（JSON）：**
 * | 字段        | 类型   | 说明 |
 * |------------|--------|------|
 * | `keywords` | string | 可选；用户昵称关键词，空字符串可表示「默认推荐」列表 |
 * | `page`     | number | 页码，与项目内其它分页一致，从 1 起 |
 * | `pageSize` | number | 每页条数，建议上限 20 |
 *
 * **响应体：** 与 `PaginationResponse<User>` 一致（`rows` + `count`）
 * - 每条 `User` 建议至少包含：`user_id`（number）、`user_name`、`user_face`（可为相对路径，前端会拼 CDN）
 *
 * **检索范围：** 全站用户昵称搜索（不再限制「必须关注」；由服务端保证）。
 *
 * **前端落库 HTML 形态（Tiptap 默认）：**
 * `<span data-type="mention" data-id="{user_id}" data-label="{user_name}" class="mention" ...>@昵称</span>`
 * 服务端可用 `data-id` 解析被艾特用户，做通知、计数等。
 *
 * **若暂时无该接口：** 前端会捕获错误并回退到本地默认昵称列表 + 父组件传入的 `mentionUsers`。
 * ─────────────────────────────────────────────────────────────────────────────
 */
export interface SearchUsersForMentionParams {
  keywords?: string | null
  page?: number
  pageSize?: number
}

export async function searchUsersForMention(
  params: SearchUsersForMentionParams = {}
): Promise<PaginationResponse<User>> {
  const response = await use$Post<BaseResponse<PaginationResponse<User>>>('/user/search/mention', {
    keywords: params.keywords ?? '',
    page: params.page ?? 1,
    pageSize: params.pageSize ?? 12,
  })
  return response.data
}

export async function bindEmail(
  params: BindEmailParams
): Promise<{ success: boolean }> {
  const response = await use$Post<BaseResponse<{ success: boolean }>>(
    '/email/bind',
    params
  );
  return response.data;
}

// 用户徽章相关
export interface UserDecoBadgeItem {
  deco_id: number
  title?: string
  cover?: string
  url?: string
  type: number
  is_free?: number
  price_type?: number
  user_deco_id?: number
  create_time?: string
  is_displayed: number
}

export interface UserDecoBadgesResponse {
  rows: UserDecoBadgeItem[]
  display_badge: string
}

/** 获取用户已拥有的徽章列表及展示状态。不传 user_id 时为当前用户 */
export async function getUserDecoBadges(params?: { user_id?: number }): Promise<UserDecoBadgesResponse> {
  const response = await use$Post<BaseResponse<UserDecoBadgesResponse>>(
    '/user/deco/badges',
    params ?? {}
  );
  return response.data;
}

/** 修改用户展示的徽章 */
export async function updateUserDisplayBadges(params: { badge_ids: number[] }): Promise<{ display_badge: string }> {
  const response = await use$Post<BaseResponse<{ display_badge: string }>>(
    '/user/deco/display/update',
    params
  );
  return response.data;
}

/** 用户生涯统计（未传 user_id 时查当前登录用户） */
export interface UserCareerStats {
  wardrobe_count: number
  clothes_count: number
  total_spending: number
  total_wear_times: number
  achievement_count: number
  achievement_points: number
  achievement_total: number
  achievement_progress: number
  community_count: number
  journal_count: number
  matching_count: number
  days_in_lolita: number
  /** 贡献图鉴总数 */
  library_contribute_count: number
  /** 纠错图鉴总数 */
  library_correction_count: number
}

export async function getUserCareerStats(params?: { user_id?: number }): Promise<UserCareerStats> {
  const response = await use$Post<BaseResponse<UserCareerStats>>(
    '/user/career/stats',
    params ?? {},
  )
  return response.data
}