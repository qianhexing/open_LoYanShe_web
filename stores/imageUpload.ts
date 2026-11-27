import { defineStore } from 'pinia'

const STORAGE_KEY = 'qhx_image_compress_enabled'
const UPLOAD_VIA_SERVER_KEY = 'qhx_image_upload_via_server'

export const useImageUploadStore = defineStore('imageUpload', {
  state: () => ({
    /** 开启后对全部图片统一压缩；关闭时原图直传（不解码、不经过 Canvas）。超过 10MB 仍由 ImagePicker 强制压缩 */
    compressEnabled: false,
    /** false=OSS 直传（默认）；true=经服务器 /qhxUpload 中转 */
    uploadViaServer: false,
    hydrated: false,
  }),
  actions: {
    initFromLocalStorage() {
      if (this.hydrated || !import.meta.client) return
      try {
        const v = localStorage.getItem(STORAGE_KEY)
        if (v !== null) this.compressEnabled = v === '1'
        const viaServer = localStorage.getItem(UPLOAD_VIA_SERVER_KEY)
        if (viaServer !== null) this.uploadViaServer = viaServer === '1'
      } catch {
        /* ignore */
      }
      this.hydrated = true
    },
    setCompressEnabled(enabled: boolean) {
      this.compressEnabled = enabled
      if (!import.meta.client) return
      try {
        localStorage.setItem(STORAGE_KEY, enabled ? '1' : '0')
      } catch {
        /* ignore */
      }
    },
    setUploadViaServer(enabled: boolean) {
      this.uploadViaServer = enabled
      if (!import.meta.client) return
      try {
        localStorage.setItem(UPLOAD_VIA_SERVER_KEY, enabled ? '1' : '0')
      } catch {
        /* ignore */
      }
    },
  },
})
