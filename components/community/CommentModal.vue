<template>
  <Teleport to="body">
    <Transition name="modal-fade">
      <div
        v-if="modelValue"
        class="fixed inset-0 z-[200] flex items-center justify-center p-4"
        :style="overlayInsetStyle"
        @click.self="handleClose"
      >
    <!-- 背景遮罩 -->
        <div class="absolute inset-0 bg-black/25"></div>

        <!-- 弹窗内容 -->
        <div
          class="relative bg-white dark:bg-gray-800 rounded-[2rem] p-2 shadow-2xl border border-gray-200 dark:border-gray-700 max-w-2xl w-full max-h-[90vh] overflow-y-auto"
          :style="modalPanelStyle"
        >
          <!-- 关闭按钮 -->
          <button
            @click="handleClose"
            class="absolute top-4 right-4 w-8 h-8 flex items-center justify-center rounded-full hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
          >
            <span class="text-xl">✕</span>
          </button>

          <!-- 标题 -->
          <div class="mb-2 ml-2">
            <!-- <div class="text-5xl mb-4">💬</div> -->
            <div class="text-sm mt-[14px] text-gray-800 dark:text-gray-100 mb-2">
              {{ modalTitle }}
          </div>
            <!-- <p class="text-sm text-gray-500 dark:text-gray-400">分享您的想法</p> -->
          </div>

          <!-- 表单 -->
          <form @submit.prevent="handleSubmit" class="space-y-2">
            <!-- 富文本编辑器 -->
            <div>
              <!-- <label class="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                内容 <span class="text-red-500">*</span>
              </label> -->
              <QhxRichTextEditor
                v-model="editorContent"
                :placeholder="t('comment.content_placeholder')"
                :min-height="200"
                :max-height="300"
                :toolbar="commentEditorToolbar"
                :hash-insert-kinds="['library']"
                ref="richTextEditorRef"
              />
            </div>

            <!-- 图片选择 -->
            <div>
              <span class="text-gray-500 text-xs ml-2">{{ t('comment.images_hint') }}</span>
              <QhxImagePicker 
                :multiple="true" 
                :max="9"
                @update:files="onUpdateFiles" 
                ref="imagePickerRef" 
              />
            </div>

            <!-- 按钮组 -->
            <div class="flex gap-4 pt-4">
              <button
                type="button"
                @click="handleClose"
                class="flex-1 px-6 py-3 bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-200 rounded-full font-bold transition-colors"
              >
                {{ t('common.cancel') }}
              </button>
              <button
                type="submit"
                :disabled="submitting || !hasContent"
                class="flex-1 px-6 py-3 bg-qhx-primary hover:bg-qhx-primaryHover text-white rounded-full font-bold transition-colors shadow-lg shadow-qhx-primary/30 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                <span v-if="submitting" class="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                <span>{{ submitting ? t('comment.publishing') : t('comment.publish_btn') }}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </Transition>

  </Teleport>
</template>

<script setup lang="ts">
import { ref, computed, watch, defineAsyncComponent, nextTick } from 'vue'
import type { RichTextToolbarItem } from '@/components/Qhx/RichTextEditor.vue'
import type QhxRichTextEditorType from '@/components/Qhx/RichTextEditor.vue'

/** 弹窗壳与 tiptap 拆开：打开评论后再拉 RichTextEditor */
const QhxRichTextEditor = defineAsyncComponent(
  () => import('@/components/Qhx/RichTextEditor.vue'),
)

import { deleteComment, insertComment } from '@/api/comment'
import { useUserStore } from '@/stores/user'
import { useConfigStore } from '@/stores/config'
import type { Comment, CommentJsonData, User } from '@/types/api'
import type QhxImagePicker from '@/components/Qhx/ImagePicker.vue'
import { uploadImageOSS } from '@/utils/ossUpload'

interface Props {
  modelValue: boolean
  /** 是否按底部 Tab 高度上移/限高；手账随手记等场景可关 */
  adaptTabBar?: boolean
}

interface ShowModalParams {
  id: number | string
  type: string
  /** 弹窗标题；不传时：有回复对象显示「回复 xxx」，否则「发表评论」 */
  title?: string
  /** 被回复用户 user_id（子评回复时常用） */
  reply_to?: number
  reply_to_name?: string
  /** 被回复用户完整信息（展示等） */
  reply_to_user?: User
  /** 回复子评时：拉子列表用的主楼 comment_id（与 id 被回复条目可能不同） */
  threadRootCommentId?: number
  /** 附加写入评论的 json_data（如展馆坐标） */
  json_data?: CommentJsonData | Record<string, unknown>
  /** 提交前先删除的评论 id（如展馆覆盖旧留言） */
  replaceCommentIds?: number[]
}

const props = withDefaults(defineProps<Props>(), {
  adaptTabBar: true,
})

/** 评论框工具栏：站内链接 + 表情 + @提及（排版与附件走下方图片选择） */
const commentEditorToolbar: RichTextToolbarItem[] = ['internalLink', 'emoji', 'mention']

const emit = defineEmits<{
  'update:modelValue': [value: boolean]
  /** 二级回复成功时带 parentCommentId，便于只刷新该楼子评论 */
  'success': [value: Comment, meta?: { parentCommentId: number }]
  /** 提交前已删除的旧评论 id（覆盖留言） */
  'replaced': [commentIds: number[]]
}>()

const toast = useToast()
const userStore = useUserStore()
const configStore = useConfigStore()
const { t } = useI18n()

/** iOS Tab 内嵌：底部留白（query.tabbar → configStore） */
const tabBarInsetPx = computed(() => {
  if (!props.adaptTabBar) return 0
  const n = Number(configStore.tabBarHeight || 0)
  return Number.isFinite(n) && n > 0 ? n : 0
})
const overlayInsetStyle = computed(() =>
  tabBarInsetPx.value > 0 ? { paddingBottom: `${tabBarInsetPx.value}px` } : undefined,
)
const modalPanelStyle = computed(() =>
  tabBarInsetPx.value > 0
    ? { maxHeight: `calc(90dvh - ${tabBarInsetPx.value}px)` }
    : undefined,
)

const submitting = ref(false)
const imagePickerRef = ref<InstanceType<typeof QhxImagePicker> | null>(null)
const richTextEditorRef = ref<InstanceType<typeof QhxRichTextEditorType> | null>(null)

async function waitRichTextEditor(maxTries = 60) {
  for (let i = 0; i < maxTries; i++) {
    if (richTextEditorRef.value) return richTextEditorRef.value
    await new Promise<void>((r) => setTimeout(r, 25))
  }
  return richTextEditorRef.value
}

// 评论相关状态
const commentId = ref<number | string | null>(null)
const commentType = ref<string>('')
const customTitle = ref<string>('')
const replyTo = ref<number | undefined>(undefined)
const replyToName = ref<string>('')
/** 成功回调里刷新子列表用：主楼 id */
const threadRootCommentId = ref<number | undefined>(undefined)
/** 插入时附加的 json_data */
const commentJsonData = ref<CommentJsonData | Record<string, unknown> | undefined>(undefined)
/** 提交前需删除的旧评论 id */
const replaceCommentIds = ref<number[]>([])

// 编辑器内容
const editorContent = ref('')

const modalTitle = computed(() => {
  if (customTitle.value) return customTitle.value
  if (replyToName.value) return t('comment.reply_to', { name: replyToName.value })
  return t('comment.publish')
})

// 缓存内容
const cachedContent = ref('')
const cachedImages = ref<string[]>([])

// 检查是否有内容
const hasContent = computed(() => {
  if (!richTextEditorRef.value) return false
  const html = richTextEditorRef.value.getContent()
  return html && html.trim() !== '<p></p>' && html.trim() !== '<p><br></p>'
})

// Upload & Submit Logic
const fetchUpload = async (file: { file?: File; url: string }): Promise<string> => {
  try {
    const res = await uploadImageOSS(file)
    return res
  } catch (error) {
    console.error('图片上传失败:', error)
    throw error
  }
}

const onUpdateFiles = (files: File[]) => {
  if (imagePickerRef.value && imagePickerRef.value.previewImages.length > 9) {
    toast.add({
      title: t('comment.max_images'),
      icon: 'i-heroicons-exclamation-circle',
      color: 'orange'
    })
    imagePickerRef.value.previewImages = imagePickerRef.value.previewImages.slice(0, 9)
  }
  // 缓存图片
  if (imagePickerRef.value) {
    cachedImages.value = imagePickerRef.value.previewImages.map(img => typeof img === 'string' ? img : img.url || '')
  }
}

// 显示弹窗方法
const showModel = async (e: ShowModalParams) => {
  // 设置参数
  commentId.value = e.id
  commentType.value = e.type
  customTitle.value = e.title?.trim() || ''
  replyTo.value = e.reply_to
  replyToName.value = e.reply_to_name || ''
  threadRootCommentId.value = e.threadRootCommentId
  commentJsonData.value = e.json_data
  replaceCommentIds.value = (e.replaceCommentIds ?? []).filter(
    id => Number.isFinite(id) && id > 0
  )

  console.log(replyTo.value, '回复对象')

  // 先显示弹窗以挂载 async 编辑器，再恢复缓存
  emit('update:modelValue', true)
  await nextTick()
  const editor = await waitRichTextEditor()
  if (cachedContent.value && editor) {
    editor.setContent(cachedContent.value)
    editorContent.value = cachedContent.value
  }
  if (cachedImages.value.length > 0 && imagePickerRef.value) {
    // 恢复图片（需要根据实际 ImagePicker 组件的 API 调整）
    // imagePickerRef.value.previewImages = cachedImages.value
  }
}

// 关闭弹窗
const handleClose = () => {
  // 保存当前内容到缓存
  if (richTextEditorRef.value) {
    cachedContent.value = richTextEditorRef.value.getContent()
  }
  if (imagePickerRef.value) {
    cachedImages.value = imagePickerRef.value.previewImages.map(img => typeof img === 'string' ? img : img.url || '')
  }

  emit('update:modelValue', false)
}

// 提交评论
const handleSubmit = async () => {
  if (!richTextEditorRef.value || richTextEditorRef.value.isEmpty) {
    toast.add({
      title: t('comment.content_required'),
      icon: 'i-heroicons-exclamation-circle',
      color: 'orange'
    })
    return
  }

  if (commentId.value === undefined || !commentType.value) {
    console.log(commentId.value, commentType.value, '参数错误')
    toast.add({
      title: t('comment.param_error'),
      icon: 'i-heroicons-exclamation-circle',
      color: 'red'
    })
    return
  }

  submitting.value = true

  try {
    const content = richTextEditorRef.value.getContent()

    // 上传图片
    let mountImg: string | undefined = undefined
    if (imagePickerRef.value && imagePickerRef.value.previewImages.length > 0) {
      try {
        const uploadPromises = imagePickerRef.value.previewImages
          .filter((img): img is { file?: File; url: string } => typeof img === 'object' && 'url' in img && typeof img.url === 'string')
          .map(img => fetchUpload(img))
        const imgList = await Promise.all(uploadPromises)
        mountImg = imgList.join(',')
        // 缓存图片
        cachedImages.value = imgList
      } catch (error) {
        toast.add({
          title: t('comment.upload_failed'),
          description: t('comment.upload_retry'),
          icon: 'i-heroicons-x-circle',
          color: 'red'
        })
        submitting.value = false
        return
      }
    }

    // 构建参数
    if (commentId.value === null) {
      toast.add({
        title: t('comment.param_error'),
        icon: 'i-heroicons-exclamation-circle',
        color: 'red'
      })
      submitting.value = false
      return
    }

    const params: {
      page: number
      pageSize: number
      id: number
      type: string
      comment_content: string
      mount_img?: string
      reply_to?: number
      json_data?: CommentJsonData | Record<string, unknown>
    } = {
      page: 1,
      pageSize: 1,
      id: Number.parseInt(commentId.value.toString()),
      type: commentType.value,
      comment_content: content,
    }

    if (mountImg) {
      params.mount_img = mountImg
    }

    if (replyTo.value !== undefined) {
      params.reply_to = replyTo.value
    }

    if (commentJsonData.value) {
      params.json_data = commentJsonData.value
    }

    // 覆盖旧留言：先删未删除的旧评论，再插入新评
    const idsToReplace = replaceCommentIds.value.slice()
    if (idsToReplace.length > 0) {
      await Promise.all(idsToReplace.map(comment_id => deleteComment({ comment_id })))
      replaceCommentIds.value = []
      emit('replaced', idsToReplace)
    }

    const comment = await insertComment(params)

    // 接口未必回写 json_data，把本次提交的附加数据补到 success 载荷
    if (commentJsonData.value && !comment.json_data) {
      comment.json_data = commentJsonData.value
    }
    commentJsonData.value = undefined

    // toast.add({
    //   title: '评论成功',
    //   icon: 'i-heroicons-check-circle',
    //   color: 'green'
    // })

    // 清空内容
    if (richTextEditorRef.value) {
      richTextEditorRef.value.clearContent()
      editorContent.value = ''
      cachedContent.value = ''
    }
    if (imagePickerRef.value) {
      imagePickerRef.value.clear()
      cachedImages.value = []
    }

    if (commentType.value === 'reply' && commentId.value != null) {
      const refreshThreadId =
        threadRootCommentId.value ?? Number.parseInt(commentId.value.toString(), 10)
      emit('success', comment, {
        parentCommentId: refreshThreadId,
      })
    } else {
      emit('success', comment)
    }
    handleClose()
  } catch (error: unknown) {
    console.error('评论失败:', error)
    const errorMessage = error instanceof Error ? error.message : t('common.retry')
    toast.add({
      title: t('comment.failed'),
      description: errorMessage,
      icon: 'i-heroicons-x-circle',
      color: 'red'
    })
  } finally {
    submitting.value = false
  }
}

// 监听弹窗显示状态
watch(() => props.modelValue, (newVal) => {
  if (!newVal) {
    // 弹窗关闭时保存内容
    if (richTextEditorRef.value) {
      cachedContent.value = richTextEditorRef.value.getContent()
    }
  }
})

// 监听编辑器内容变化，更新缓存
watch(() => editorContent.value, (newContent) => {
  cachedContent.value = newContent
})

// 暴露方法给父组件
defineExpose({
  showModel
})
</script>

<style scoped>
/* Modal Transition */
.modal-fade-enter-active,
.modal-fade-leave-active {
  transition: opacity 0.3s ease;
}

.modal-fade-enter-from,
.modal-fade-leave-to {
  opacity: 0;
}
</style>

