import { checkFileAndGetUploadInfo, insertFile, uploadFileViaServer } from '@/api'
import type { FileInterface } from '@/types/api'
import { ensureAllowedImageForUpload } from '@/utils/heicUploadGate'
import { BASE_IMG } from '@/utils/ipConfig'
import { useImageUploadStore } from '@/stores/imageUpload'
import { getNativePendingRef } from '@/utils/nativePendingFile'

const IMAGE_EXT_RE = /\.(jpe?g|png|gif|webp|heic|heif|bmp)$/i

/** 是否按「通过服务器上传」走旧中转（仅图片；视频/模型仍直传） */
function shouldUploadImageViaServer(file: File): boolean {
  if (!import.meta.client) return false
  try {
    const store = useImageUploadStore()
    store.initFromLocalStorage()
    if (!store.uploadViaServer) return false
  } catch {
    return false
  }
  if (file.type.startsWith('image/')) return true
  return IMAGE_EXT_RE.test(file.name)
}

/** 上传时再拉 SDK，避免任意 import ossUpload 的页面冷启动拖进 ali-oss */
// biome-ignore lint/suspicious/noExplicitAny: ali-oss / spark-md5 无完整类型
async function loadOssCtor(): Promise<any> {
  const mod = await import('ali-oss')
  return (mod as { default?: unknown }).default ?? mod
}

// biome-ignore lint/suspicious/noExplicitAny: spark-md5 无完整类型
async function loadSparkMd5(): Promise<any> {
  const mod = await import('spark-md5')
  return (mod as { default?: unknown }).default ?? mod
}

/**
 * 计算文件的 MD5 值
 * 使用分块读取方式，类似后端实现
 */
export async function calculateFileMD5(file: File): Promise<string> {
  const SparkMD5 = await loadSparkMd5()
  return new Promise((resolve, reject) => {
    const spark = new SparkMD5.ArrayBuffer()
    const fileReader = new FileReader()
    // 兼容不同浏览器的 slice 方法
    // biome-ignore lint/suspicious/noExplicitAny: 需要兼容不同浏览器的 slice 方法
    const blobSlice = (File.prototype as any).slice || (File.prototype as any).mozSlice || (File.prototype as any).webkitSlice
    const chunkSize = 2097152 // 2MB chunks
    const chunks = Math.ceil(file.size / chunkSize)
    let currentChunk = 0

    fileReader.onload = (e) => {
      const chunk = e.target?.result as ArrayBuffer
      spark.append(chunk)
      currentChunk++

      if (currentChunk < chunks) {
        loadNext()
      } else {
        resolve(spark.end())
      }
    }

    fileReader.onerror = (err) => {
      reject(err)
    }

    function loadNext() {
      const start = currentChunk * chunkSize
      const end = start + chunkSize >= file.size ? file.size : start + chunkSize
      fileReader.readAsArrayBuffer(blobSlice.call(file, start, end))
    }

    loadNext()
  })
}

/**
 * 获取文件扩展名
 */
function getFileExtension(filename: string): string {
  const lastDot = filename.lastIndexOf('.')
  return lastDot !== -1 ? filename.substring(lastDot) : ''
}

/**
 * 判断文件格式是否为 gltf/glb，如果是则计算并返回 MD5，否则返回 false
 * @param file 要检查的文件
 * @returns 如果是 gltf/glb 格式，返回 MD5 值；否则返回 false
 */
export async function checkGLTFFormatAndGetMD5(file: File): Promise<string | false> {
  const fileExtension = getFileExtension(file.name).toLowerCase()
  
  // 检查是否为 gltf 或 glb 格式
  if (fileExtension === '.gltf' || fileExtension === '.glb') {
    // 计算并返回 MD5
    const md5 = await calculateFileMD5(file)
    return md5
  }
  
  // 不是 gltf/glb 格式，返回 false
  return false
}
export async function uploadImageOSS(file: { file?: File; url?: string; }): Promise<string> {
  let url: string
  if (file.file) {
    const res = await uploadFileToOSS(file.file)
    url = res.file_url
  } else {
    url = file.url?.replace(BASE_IMG, '') || ''
  }
  return url
}

async function gateImageFileForOss(file: File): Promise<File> {
  return ensureAllowedImageForUpload(file)
}

/**
 * 生成仅含十六进制的临时 id（与后端 STS Policy 的 md5 清洗规则一致）
 * 后端：fileMd5.replace(/[^a-fA-F0-9]/g, '')，再签发 path/{md5}*
 */
function createTempHexId(): string {
  const rand = Math.random().toString(16).slice(2, 10).padEnd(8, '0')
  return `${Date.now().toString(16)}${rand}`
}

/**
 * temp 目录 OSS 直传：不查重、不写文件记录（分享图等临时场景）
 * object key 必须落在 STS 的 path/{md5}* 范围内，不能用原始文件名。
 */
export async function uploadTempFileToOSS(
  file: File,
  onProgress?: (progress: number) => void
): Promise<{ file_url: string }> {
  const uploadFile = await gateImageFileForOss(file)
  const tempId = createTempHexId()
  const checkResult = await checkFileAndGetUploadInfo({
    file_md5: tempId,
    path: 'temp',
  })

  if (!checkResult.oss) {
    throw new Error('获取 OSS 签名失败')
  }

  const ossInfo = checkResult.oss
  const fileExtension = getFileExtension(uploadFile.name) || '.jpg'
  const objectName = `${ossInfo.path}/${tempId}${fileExtension}`

  const OSS = await loadOssCtor()
  const client = new OSS({
    region: ossInfo.region,
    accessKeyId: ossInfo.AccessKeyId,
    accessKeySecret: ossInfo.AccessKeySecret,
    stsToken: ossInfo.SecurityToken,
    bucket: ossInfo.bucket,
  })

  const uploadOptions: {
    headers: Record<string, string>
    progress?: (p: number) => void
  } = {
    headers: {
      'Content-Type': uploadFile.type || 'application/octet-stream',
    },
  }

  if (onProgress) {
    uploadOptions.progress = (p: number) => onProgress(p)
  }

  const uploadResult = await client.put(objectName, uploadFile, uploadOptions)
  return { file_url: uploadResult.name }
}

/**
 * 上传文件到 OSS（前端直传）
 * @param file 要上传的文件
 * @param path 可选的自定义路径，默认为 'editor'
 * @param customName 可选的自定义文件名，默认为 undefined
 * @param onProgress 可选的进度回调函数，参数为进度百分比 (0-1)
 * @returns 返回文件信息，包含 file_url
 */
export async function uploadFileToOSS(
  file: File,
  path = 'editor',
  customName: string | undefined = undefined,
  onProgress?: (progress: number) => void
): Promise<FileInterface> {
  // 原生待上传占位（协议 v4）：提交时才由 App 上传，这里只拿结果，不再上传空文件
  const nativePending = getNativePendingRef(file)
  if (nativePending) {
    const keys = await nativePending.group.resolve()
    const fileUrl = nativePending.role === 'poster' ? keys.posterRemoteKey : keys.remoteKey
    if (!fileUrl) throw new Error('原生上传未返回文件地址')
    return {
      file_id: 0,
      file_url: fileUrl,
      file_type: 0,
      file_md5: '',
      create_time: new Date(),
    }
  }
  if (shouldUploadImageViaServer(file)) {
    return uploadFileViaServer(file)
  }

  const uploadFile = await gateImageFileForOss(file)
  try {
    // 1. 计算文件 MD5
    const fileMD5 = await calculateFileMD5(uploadFile)
    
    // 2. 检查文件是否存在
    const checkResult = await checkFileAndGetUploadInfo({
      file_md5: fileMD5,
      path
    })
    
    // 3. 如果文件已存在，直接返回
    if (checkResult.exists && checkResult.file_url && checkResult.file_id) {
      return {
        file_id: checkResult.file_id,
        file_url: checkResult.file_url,
        file_type: 0, // 默认类型，可根据需要调整
        file_md5: fileMD5,
        create_time: new Date()
      }
    }
    
    // 4. 文件不存在，获取 OSS 签名并上传
    if (!checkResult.oss) {
      throw new Error('获取 OSS 签名失败')
    }
    
    const ossInfo = checkResult.oss
    const fileExtension = getFileExtension(uploadFile.name)
    const objectName = `${ossInfo.path}/${customName || fileMD5}${fileExtension}`
    
    // 5. 初始化 OSS 客户端（动态加载 SDK）
    const OSS = await loadOssCtor()
    const client = new OSS({
      region: ossInfo.region,
      accessKeyId: ossInfo.AccessKeyId,
      accessKeySecret: ossInfo.AccessKeySecret,
      stsToken: ossInfo.SecurityToken,
      bucket: ossInfo.bucket
    })
    
    // 6. 上传文件到 OSS
    const uploadOptions: {
      headers: Record<string, string>
      progress?: (p: number, cpt: number, res: unknown) => void
    } = {
      headers: {
        'Content-Type': uploadFile.type || 'application/octet-stream'
      }
    }
    
    // 如果提供了进度回调，添加进度监听
    if (onProgress) {
      uploadOptions.progress = (p: number) => {
        // p 是进度百分比 (0-1)
        onProgress(p)
      }
    }
    
    const uploadResult = await client.put(objectName, uploadFile, uploadOptions)
    console.log('上传结果', uploadResult)
    // 7. 构建文件 URL
    // OSS 返回的 URL 格式通常是: https://bucket.region.aliyuncs.com/path/file
    // 需要提取路径部分，格式: path/file
    const fileUrl = uploadResult.name
    // 移除协议和域名部分
    // const urlMatch = fileUrl.match(/https?:\/\/[^/]+(.+)/)
    // if (urlMatch?.[1]) {
    //   fileUrl = urlMatch[1].startsWith('/') ? urlMatch[1].substring(1) : urlMatch[1]
    // } else {
    //   // 如果匹配失败，尝试直接使用 objectName
    //   fileUrl = objectName
    // }
    
    // 8. 调用 insertFile 接口保存文件记录
    if (customName) {
      return {
        file_id: 0,
        file_url: objectName,
        file_md5: fileMD5,
        file_type: 0, // 默认类型，可根据需要调整
        create_time: new Date(),
      }
    } else {
      const fileRecord = await insertFile({
        file_url: fileUrl,
        file_md5: fileMD5,
        file_type: 0, // 默认类型，可根据需要调整
        file_size: uploadFile.size // 文件大小（字节）
      })
      return fileRecord
    }
    
    
  } catch (error) {
    console.error('上传文件到 OSS 失败:', error)
    throw error
  }
}

type OssCredential = NonNullable<Awaited<ReturnType<typeof checkFileAndGetUploadInfo>>['oss']>

async function createOssClient(ossInfo: OssCredential) {
  const OSS = await loadOssCtor()
  return new OSS({
    region: ossInfo.region,
    accessKeyId: ossInfo.AccessKeyId,
    accessKeySecret: ossInfo.AccessKeySecret,
    stsToken: ossInfo.SecurityToken,
    bucket: ossInfo.bucket,
  })
}

function toRelativeOssPath(fileUrl: string): string {
  return fileUrl.replace(/^https?:\/\/[^/]+\//, '').replace(/^\/+/, '')
}

function pairedLivePosterPath(videoRelPath: string): string {
  const q = videoRelPath.search(/[?#]/)
  const base = q >= 0 ? videoRelPath.slice(0, q) : videoRelPath
  return `${base.replace(/\.[^.]+$/, '')}.jpg`
}

/** 实况成对上传的默认 OSS 目录（`live/{md5}.mp4` + 同名 `.jpg`） */
export const LIVE_OSS_PATH = 'live'

/**
 * 实况成对上传：视频与封面同 basename（`xxx.mp4` + `xxx.jpg`），返回视频相对路径写入 img_list。
 * 默认目录为 `live`，与普通图片的 `editor` 分开。
 */
export async function uploadPairedLiveToOSS(
  videoFile: File,
  posterFile: File,
  path = LIVE_OSS_PATH,
): Promise<string> {
  // 原生待上传占位：视频与封面由 App 按 live/{md5} 成对上传，直接返回视频相对路径
  const nativePending = getNativePendingRef(videoFile)
  if (nativePending) {
    const keys = await nativePending.group.resolve()
    return keys.remoteKey
  }
  const videoMd5 = await calculateFileMD5(videoFile)
  const videoCheck = await checkFileAndGetUploadInfo({
    file_md5: videoMd5,
    path,
  })

  let videoRel: string
  let ossInfo = videoCheck.oss

  if (videoCheck.exists && videoCheck.file_url) {
    videoRel = toRelativeOssPath(videoCheck.file_url)
    if (!/\.mp4$/i.test(videoRel)) {
      videoRel = `${videoRel.replace(/\.[^.]+$/, '')}.mp4`
    }
  } else {
    if (!ossInfo) throw new Error('获取 OSS 签名失败')
    const objectName = `${ossInfo.path}/${videoMd5}.mp4`
    const client = await createOssClient(ossInfo)
    const uploadResult = await client.put(objectName, videoFile, {
      // 统一按 mp4 存，避免 iOS video/quicktime 在安卓无法播放
      headers: { 'Content-Type': 'video/mp4' },
    })
    videoRel = toRelativeOssPath(uploadResult.name || objectName)
    const fileRecord = await insertFile({
      file_url: videoRel,
      file_md5: videoMd5,
      file_type: 0,
      file_size: videoFile.size,
    })
    if (fileRecord.file_url) videoRel = toRelativeOssPath(fileRecord.file_url)
  }

  if (!ossInfo) {
    const posterMd5 = await calculateFileMD5(posterFile)
    const posterCheck = await checkFileAndGetUploadInfo({
      file_md5: posterMd5,
      path,
    })
    ossInfo = posterCheck.oss
  }
  if (!ossInfo) throw new Error('获取 OSS 签名失败')

  const posterRel = pairedLivePosterPath(videoRel)
  const posterClient = await createOssClient(ossInfo)
  await posterClient.put(posterRel, posterFile, {
    headers: { 'Content-Type': posterFile.type || 'image/jpeg' },
  })
  try {
    const posterMd5 = await calculateFileMD5(posterFile)
    await insertFile({
      file_url: posterRel,
      file_md5: posterMd5,
      file_type: 0,
      file_size: posterFile.size,
    })
  } catch {
    /* 封面记录失败不影响实况路径 */
  }

  return videoRel
}

