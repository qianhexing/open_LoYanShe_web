/**
 * 原生待上传登记表（协议 v4）：挑选阶段原生只做本地暂存，不上传 OSS；
 * H5 真正提交时，上传入口命中占位 File 后调用所属「待上传组」的 resolve()，
 * 由原生按 pendingId 上传并回传 OSS 相对路径。
 *
 * 占位 File 只用于走通现有 `update:files` 流程，内容为空；size 通过 defineProperty 伪造为原始字节数。
 * 同一组（如实况的视频 + 封面）共用一个 group，resolve 只向原生请求一次。
 */

export type NativePendingKeys = {
  /** 图片 / 视频 / 实况视频的相对路径 */
  remoteKey: string
  /** 视频与封面成对时的封面相对路径（与视频同 basename 的 .jpg） */
  posterRemoteKey?: string
}

export type NativePendingGroup = {
  /** 首次调用向原生发起上传，结果缓存；失败会清空缓存，允许重试 */
  resolve: () => Promise<NativePendingKeys>
}

export type NativePendingRole = 'main' | 'poster'

type NativePendingRef = {
  group: NativePendingGroup
  role: NativePendingRole
}

const registry = new WeakMap<File, NativePendingRef>()

/** 生成占位 File（空内容），并登记到待上传组 */
export function createNativePendingFile(
  group: NativePendingGroup,
  role: NativePendingRole,
  fileName: string,
  mime: string,
  byteLength?: number,
): File {
  const file = new File([], fileName || 'native.bin', {
    type: mime || 'application/octet-stream',
  })
  if (typeof byteLength === 'number' && byteLength > 0) {
    Object.defineProperty(file, 'size', { value: byteLength })
  }
  registry.set(file, { group, role })
  return file
}

/** 若该文件是原生待上传占位，返回其所属组与角色；否则 undefined */
export function getNativePendingRef(file: File | null | undefined): NativePendingRef | undefined {
  if (!file) return undefined
  return registry.get(file)
}
