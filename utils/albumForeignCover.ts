import {
  firstCommunityDisplayPath,
  parseCommunityImgList,
} from '@/utils/communityLiveMedia'

/**
 * 成就簿打卡封面（`album_foreign.cover`）的解析工具。
 * 存储为逗号分隔的路径串；元素为 `xxx.mp4` 时即实况，同名 `xxx.jpg` 为海报。
 */

type AlbumForeignCoverInput = string | string[] | null | undefined

/** 统一为逗号串（兼容数组写法） */
export function albumForeignCoverRaw(cover: AlbumForeignCoverInput): string {
  if (Array.isArray(cover)) return cover.map((s) => s.trim()).filter(Boolean).join(',')
  return cover?.trim() ?? ''
}

/** 全部封面的展示路径（实况已换成同名 jpg） */
export function albumForeignCoverList(cover: AlbumForeignCoverInput): string[] {
  return parseCommunityImgList(albumForeignCoverRaw(cover)).map((item) => item.displayPath)
}

/** 第一张封面的展示路径（实况为海报 jpg）；无封面返回 null */
export function albumForeignPosterPath(cover: AlbumForeignCoverInput): string | null {
  return firstCommunityDisplayPath(albumForeignCoverRaw(cover))
}

/** 第一张封面为实况时返回视频相对路径，否则 null */
export function albumForeignLiveVideoPath(cover: AlbumForeignCoverInput): string | null {
  const first = parseCommunityImgList(albumForeignCoverRaw(cover))[0]
  return first?.kind === 'live' ? (first.videoPath ?? null) : null
}

/** 第一张封面是否为实况 */
export function isAlbumForeignLiveCover(cover: AlbumForeignCoverInput): boolean {
  return albumForeignLiveVideoPath(cover) !== null
}
