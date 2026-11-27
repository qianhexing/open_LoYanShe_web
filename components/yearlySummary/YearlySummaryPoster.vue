<template>
  <QhxModal :model-value="modelValue" @update:model-value="handleUpdate" @close="handleClose">
    <div class="bg-white dark:bg-gray-800 rounded-2xl overflow-hidden max-w-4xl w-full h-[90vh] flex flex-col max-md:w-[100vw]">
      <!-- 头部 -->
      <div class="flex items-center justify-between px-6 py-4 border-b border-gray-200 dark:border-gray-700 z-10 bg-white dark:bg-gray-800">
        <h3 class="text-xl font-bold text-gray-800 dark:text-gray-100">生成分享图</h3>
        <button
          @click="handleClose"
          class="text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
        >
          <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      <!-- 预览区域 -->
      <div class="flex-1 overflow-auto bg-gray-100 dark:bg-gray-900 flex justify-center p-4 md:p-8">
        <div v-if="generating" class="flex flex-col items-center justify-center h-full absolute inset-0 z-50 bg-white/80 dark:bg-gray-900/80 backdrop-blur-sm">
          <div class="animate-spin rounded-full h-12 w-12 border-t-4 border-b-4 border-pink-500 mb-4"></div>
          <p class="text-gray-600 dark:text-gray-400 font-medium">正在绘制美好回忆...</p>
        </div>
        
        <!-- Canvas 容器 -->
        <div class="relative shadow-2xl origin-top transform-gpu transition-transform duration-300" :style="previewStyle">
          <canvas ref="canvasRef" class="bg-white"></canvas>
        </div>
      </div>

      <!-- 底部操作按钮 -->
      <div class="flex items-center justify-end gap-4 px-6 py-4 border-t border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 z-10">
        <button
          @click="handleClose"
          class="px-6 py-2 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
        >
          取消
        </button>
        <button
          @click="downloadPoster"
          :disabled="generating || saving || !drawComplete"
          class="px-8 py-2 bg-qhx-primary hover:bg-qhx-primaryHover text-white font-bold rounded-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-qhx-primary/30 flex items-center gap-2"
        >
          <span v-if="saving">保存中...</span>
          <span v-else-if="generating">处理中...</span>
          <span v-else>{{ isAppWebView ? '保存到相册' : '保存图片' }}</span>
        </button>
      </div>
    </div>
  </QhxModal>
</template>

<script setup lang="ts">
import { ref, computed, watch, nextTick, onMounted } from 'vue'
import type { YearlySummaryData } from '@/api/yearlySummary'
import QhxModal from '@/components/Qhx/Modal.vue'
import {
  isAlbumSaveAppShell,
  isHtml5PlusWebView,
  saveImageFromUrl,
} from '@/composables/useSaveNetworkImageToAlbum'
import { BASE_IMG } from '@/utils/ipConfig'
import { uploadTempFileToOSS } from '@/utils/ossUpload'

const props = defineProps<{
  modelValue: boolean
  summaryData: YearlySummaryData
  currentYear: number
}>()

const emit = defineEmits(['update:modelValue'])

const toast = useToast()
/** uni / iOS / Android 壳内优先「保存到相册」文案与上传链路 */
const isAppWebView = computed(() => isAlbumSaveAppShell())

const canvasRef = ref<HTMLCanvasElement | null>(null)
const generating = ref(false)
const saving = ref(false)
const drawComplete = ref(false)
const scale = ref(1)
const canvasHeight = ref(1334)

type StatItem = { label: string; value: number }

const STATS_MAX_COLS = 5
const STAT_LABEL_LINE_HEIGHT = 16
const STAT_VALUE_HEIGHT = 36
const STAT_ROW_GAP = 18
const STAT_BLOCK_TOP = 48
const STAT_BLOCK_BOTTOM = 24

const formatNumber = (num: number): string => {
  return num.toLocaleString('zh-CN')
}

// 画布尺寸配置
const CANVAS_WIDTH = 750
// 基础高度，后续会根据内容动态调整
const BASE_HEIGHT = 1334

// 颜色配置
const COLORS = {
  bg: '#fffcfc',
  primary: '#ff9eb5', // pink-500
  secondary: '#a855f7', // purple-500
  text: '#1f2937', // gray-800
  textLight: '#9ca3af', // gray-400
  cardBg: '#ffffff',
  cardBorder: '#f3f4f6', // gray-100
  accent: '#fdf2f8', // pink-50
}

// 计算预览缩放比例
const updateScale = () => {
  if (typeof window === 'undefined') return
  const isMobile = window.innerWidth < 800
  const availableWidth = window.innerWidth - (isMobile ? 32 : 64)
  if (availableWidth < 750) {
    scale.value = availableWidth / 750
  } else {
    scale.value = 1
  }
}

const previewStyle = computed(() => ({
  transform: `scale(${scale.value})`,
  marginBottom: `-${(canvasHeight.value) * (1 - scale.value)}px`
}))

const handleClose = () => {
  emit('update:modelValue', false)
}

const handleUpdate = (value: boolean) => {
  emit('update:modelValue', value)
}

// 图片加载工具
const loadImage = (url: string): Promise<HTMLImageElement> => {
  return new Promise((resolve, reject) => {
    if (!url) {
        resolve(new Image()) // 返回空图片对象
        return
    }
    const img = new Image()
    img.crossOrigin = 'Anonymous'
    // 替换为 HTTPS 并添加处理参数
    const fullUrl = `${BASE_IMG}${url.replace(BASE_IMG, '')}`.replace('http://', 'https://')
    img.src = `${fullUrl}?x-oss-process=image/quality,q_80/resize,w_300`
    img.onload = () => resolve(img)
    img.onerror = () => {
      // 失败时尝试加载原图或占位图
      console.warn('Failed to load image:', url)
      resolve(img) // 仍然 resolve 以免阻塞流程
    }
  })
}

// 绘制圆角矩形
const roundRect = (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) => {
  if (w < 2 * r) r = w / 2
  if (h < 2 * r) r = h / 2
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

/** 按像素宽度换行；可选限制行数并在末行加省略号 */
const getWrappedLines = (
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = Number.POSITIVE_INFINITY
): string[] => {
  if (!text) return []
  if (maxWidth <= 0) return [text]
  const lines: string[] = []
  let line = ''
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!
    const test = line + ch
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line)
      line = ch
      if (lines.length >= maxLines) break
    } else {
      line = test
    }
  }
  if (lines.length < maxLines && line) {
    lines.push(line)
  } else if (lines.length >= maxLines && (line || text.length > lines.join('').length)) {
    let last = lines[lines.length - 1] || line
    while (last.length > 1 && ctx.measureText(`${last}…`).width > maxWidth) {
      last = last.slice(0, -1)
    }
    lines[lines.length - 1] = `${last}…`
  }
  return lines
}

const truncateToWidth = (ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string => {
  if (!text) return ''
  if (ctx.measureText(text).width <= maxWidth) return text
  let result = text
  while (result.length > 1 && ctx.measureText(`${result}…`).width > maxWidth) {
    result = result.slice(0, -1)
  }
  return `${result}…`
}

type StatsLayout = {
  cols: number
  itemW: number
  rowHeights: number[]
  height: number
}

/** 计算统计块高度（标题 + 多列换行网格） */
const measureStatsBlock = (
  ctx: CanvasRenderingContext2D,
  stats: StatItem[],
  contentWidth: number
): StatsLayout => {
  if (!stats.length) {
    return { cols: 1, itemW: contentWidth, rowHeights: [], height: STAT_BLOCK_TOP + STAT_BLOCK_BOTTOM }
  }
  const cols = Math.min(STATS_MAX_COLS, stats.length)
  const itemW = contentWidth / cols
  const labelMaxW = Math.max(24, itemW - 10)
  ctx.font = '12px sans-serif'

  const rows = Math.ceil(stats.length / cols)
  const rowHeights: number[] = []
  let bodyHeight = 0
  for (let r = 0; r < rows; r++) {
    let maxLabelLines = 1
    for (let c = 0; c < cols; c++) {
      const idx = r * cols + c
      if (idx >= stats.length) break
      const lines = getWrappedLines(ctx, stats[idx]!.label || '', labelMaxW, 4)
      maxLabelLines = Math.max(maxLabelLines, Math.max(1, lines.length))
    }
    const rowH = STAT_VALUE_HEIGHT + maxLabelLines * STAT_LABEL_LINE_HEIGHT + (r < rows - 1 ? STAT_ROW_GAP : 0)
    rowHeights.push(rowH)
    bodyHeight += rowH
  }
  return {
    cols,
    itemW,
    rowHeights,
    height: STAT_BLOCK_TOP + bodyHeight + STAT_BLOCK_BOTTOM,
  }
}

/** 绘制统计网格（数值 + 居中换行标签） */
const drawStatsGrid = (
  ctx: CanvasRenderingContext2D,
  stats: StatItem[],
  layout: StatsLayout,
  startX: number,
  startY: number
) => {
  if (!stats.length) return
  const { cols, itemW, rowHeights } = layout
  const labelMaxW = Math.max(24, itemW - 10)
  let y = startY
  const rows = rowHeights.length

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const idx = r * cols + c
      if (idx >= stats.length) break
      const stat = stats[idx]!
      const x = startX + c * itemW + itemW / 2

      ctx.textAlign = 'center'
      ctx.fillStyle = COLORS.text
      ctx.font = 'bold 28px serif'
      ctx.fillText(String(stat.value), x, y + 28)

      ctx.font = '12px sans-serif'
      ctx.fillStyle = COLORS.textLight
      const lines = getWrappedLines(ctx, stat.label || '', labelMaxW, 4)
      lines.forEach((line, li) => {
        ctx.fillText(line, x, y + STAT_VALUE_HEIGHT + 12 + li * STAT_LABEL_LINE_HEIGHT)
      })
    }
    y += rowHeights[r]!
  }
}

// 主绘制逻辑
const drawPoster = async () => {
  if (!canvasRef.value) return
  const ctx = canvasRef.value.getContext('2d')
  if (!ctx) return

  generating.value = true
  drawComplete.value = false

  try {
    const PADDING = 40
    let totalHeight = 0
    
    // 1. 计算总高度
    totalHeight += 250 // Header
    
    // 风格标签高度预留
    if (props.summaryData.user_info?.main_style?.length) {
        totalHeight += 100 // 预留足够的空间防止换行裁剪
    }
    totalHeight += 320 // Stats Grid (Years + Spending)
    
    // Purchase Stats Height（按标签换行 / 多列网格动态计算）
    const statsContentWidth = CANVAS_WIDTH - PADDING * 2 - 40
    const yearStats = props.summaryData.purchase_stats || []
    const totalStats = props.summaryData.total_purchase_stats || props.summaryData.total_wardrobe_stats || []
    const yearStatsLayout = measureStatsBlock(ctx, yearStats, statsContentWidth)
    const totalStatsLayout = totalStats.length
      ? measureStatsBlock(ctx, totalStats, statsContentWidth)
      : null
    const purchaseStatsHeight =
      yearStatsLayout.height +
      (totalStatsLayout ? 1 + totalStatsLayout.height : 0) // 1px 分割线
    totalHeight += purchaseStatsHeight
    
    // 相册高度计算 (最复杂的部分 - 动态高度)
    const albumCount = props.summaryData.ablumn_items?.length || 0
    let albumSectionHeight = 0
    const albumRowHeights: number[] = []
    const ALBUM_COLS = 3 // 改为3列
    
    if (albumCount > 0) {
        // 设置字体用于计算
        ctx.font = '14px sans-serif' // Note font
        const gap = 15 // 稍微减小间隙
        const itemW = (CANVAS_WIDTH - PADDING * 2 - gap * (ALBUM_COLS - 1)) / ALBUM_COLS
        
        let currentRowMaxHeight = 0
        
        for (let i = 0; i < albumCount; i++) {
            const album = props.summaryData.ablumn_items[i]
            const imgHeight = itemW // Square image
            
            // Calculate Title Height
            const titleHeight = 30 
            
            // Calculate Note Height
            let noteHeight = 0
            if (album.note) {
                const lines = getWrappedLines(ctx, album.note, itemW - 20) // 20 padding
                noteHeight = lines.length * 20 + 10 // 20px line-height + padding
            }
            
            const totalItemHeight = imgHeight + titleHeight + noteHeight + 20 // 20 padding bottom
            
            if (totalItemHeight > currentRowMaxHeight) {
                currentRowMaxHeight = totalItemHeight
            }
            
            // End of row or last item
            if ((i + 1) % ALBUM_COLS === 0 || i === albumCount - 1) {
                albumRowHeights.push(currentRowMaxHeight)
                albumSectionHeight += currentRowMaxHeight + gap
                currentRowMaxHeight = 0
            }
        }
        
        totalHeight += albumSectionHeight + 80 // + Title and margin
    }
    
    // Favorite sections
    let favSections = 0
    if (props.summaryData.favorite?.length) {
        favSections = props.summaryData.favorite.filter(f => f.value?.length).length
    }
    totalHeight += favSections * 380
    
    // Most Worn
    if (props.summaryData.most_worn?.length) {
        totalHeight += 380
    }
    
    // Shop List (Optional)
    if (props.summaryData.shop_list?.length) {
        totalHeight += 200
    }

    // Blacklist
    if (props.summaryData.blacklisted_shops?.length) {
        totalHeight += 180
    }
    
    totalHeight += 150 // Footer

    canvasRef.value.width = CANVAS_WIDTH
    canvasRef.value.height = totalHeight
    canvasHeight.value = totalHeight

    // 2. 绘制背景
    ctx.fillStyle = COLORS.bg
    ctx.fillRect(0, 0, CANVAS_WIDTH, totalHeight)
    
    // 顶部渐变装饰
    const gradient = ctx.createLinearGradient(0, 0, 0, 500)
    gradient.addColorStop(0, '#fff1f2')
    gradient.addColorStop(1, 'rgba(255, 255, 255, 0)')
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, CANVAS_WIDTH, 500)

    let currentY = 80

    // 3. Header
    ctx.textAlign = 'center'
    ctx.fillStyle = COLORS.text
    ctx.font = 'bold 80px serif'
    ctx.fillText(props.currentYear.toString(), CANVAS_WIDTH / 2, currentY)
    
    currentY += 40
    
    ctx.beginPath()
    ctx.strokeStyle = '#d1d5db'
    ctx.lineWidth = 1
    ctx.moveTo(CANVAS_WIDTH / 2 - 140, currentY - 10)
    ctx.lineTo(CANVAS_WIDTH / 2 - 90, currentY - 10)
    ctx.moveTo(CANVAS_WIDTH / 2 + 90, currentY - 10)
    ctx.lineTo(CANVAS_WIDTH / 2 + 140, currentY - 10)
    ctx.stroke()

    ctx.fillStyle = COLORS.primary
    ctx.font = '500 20px sans-serif'
    ctx.letterSpacing = '4px'
    ctx.fillText('YEARLY SUMMARY', CANVAS_WIDTH / 2, currentY)
    
    currentY += 40
    
    // User Info
    if (props.summaryData.user_info) {
        ctx.fillStyle = COLORS.text
        ctx.font = 'bold 24px sans-serif'
        ctx.fillText(props.summaryData.user_info.user_name, CANVAS_WIDTH / 2, currentY)
        currentY += 30

        // Draw Main Style Tags
        if (props.summaryData.user_info.main_style?.length) {
            currentY += 10
            const tags = props.summaryData.user_info.main_style
            ctx.font = '14px sans-serif'
            const tagHeight = 32
            const tagPadding = 24 
            const tagGap = 12
            
            let row: {text: string, width: number}[] = []
            let rowWidth = 0
            const maxRowWidth = CANVAS_WIDTH - 80 
            
            const drawRow = (items: typeof row, rWidth: number, y: number) => {
                let startX = (CANVAS_WIDTH - rWidth) / 2
                items.forEach(item => {
                    ctx.fillStyle = '#fdf2f8'
                    ctx.strokeStyle = '#fbcfe8'
                    roundRect(ctx, startX, y, item.width, tagHeight, tagHeight/2)
                    ctx.fill()
                    ctx.stroke()
                    
                    ctx.fillStyle = '#db2777'
                    ctx.textAlign = 'center'
                    ctx.fillText('# ' + item.text, startX + item.width/2, y + 21)
                    
                    startX += item.width + tagGap
                })
            }
            
            tags.forEach((tag) => {
                 const textWidth = ctx.measureText('# ' + tag.label).width
                 const itemWidth = textWidth + tagPadding
                 
                 if (rowWidth + itemWidth > maxRowWidth && row.length > 0) {
                     drawRow(row, rowWidth - tagGap, currentY)
                     currentY += tagHeight + 10
                     row = []
                     rowWidth = 0
                 }
                 
                 row.push({ text: tag.label, width: itemWidth })
                 rowWidth += itemWidth + tagGap
            })
            
            if (row.length > 0) {
                drawRow(row, rowWidth - tagGap, currentY)
                currentY += tagHeight
            }
            currentY += 10
        }
    }

    currentY += 40

    // 4. 核心数据卡片 (Grid Layout)
    const CARD_GAP = 20
    const LEFT_COL_WIDTH = (CANVAS_WIDTH - PADDING * 2 - CARD_GAP) / 3
    const RIGHT_COL_WIDTH = LEFT_COL_WIDTH * 2 + CARD_GAP
    const CARD_HEIGHT = LEFT_COL_WIDTH

    // 入坑卡片
    ctx.save()
    roundRect(ctx, PADDING, currentY, LEFT_COL_WIDTH, CARD_HEIGHT, 30)
    ctx.fillStyle = 'rgba(255, 255, 255, 0.8)'
    ctx.shadowColor = 'rgba(0, 0, 0, 0.05)'
    ctx.shadowBlur = 10
    ctx.shadowOffsetY = 4
    ctx.fill()
    ctx.stroke()

    const cardCenterX = PADDING + LEFT_COL_WIDTH / 2
    const cardCenterY = currentY + CARD_HEIGHT / 2
    
    ctx.textAlign = 'center'
    ctx.font = '40px sans-serif'
    ctx.fillText('🕰️', cardCenterX, cardCenterY - 20)
    ctx.fillStyle = COLORS.textLight
    ctx.font = '12px sans-serif'
    ctx.fillText('SINCE', cardCenterX, cardCenterY + 10)
    ctx.fillStyle = COLORS.text
    ctx.font = 'bold 32px serif'
    ctx.fillText(props.summaryData.years_in_lolita + '天', cardCenterX, cardCenterY + 45)
    ctx.restore()

    // 消费卡片
    const rightCardX = PADDING + LEFT_COL_WIDTH + CARD_GAP
    
    ctx.save()
    roundRect(ctx, rightCardX, currentY, RIGHT_COL_WIDTH, CARD_HEIGHT, 30)
    const cardGradient = ctx.createLinearGradient(rightCardX, currentY, rightCardX + RIGHT_COL_WIDTH, currentY + CARD_HEIGHT)
    cardGradient.addColorStop(0, '#ff9eb5')
    cardGradient.addColorStop(1, '#9333ea')
    ctx.fillStyle = cardGradient
    ctx.shadowColor = 'rgba(236, 72, 153, 0.2)'
    ctx.shadowBlur = 15
    ctx.shadowOffsetY = 8
    ctx.fill()

    ctx.textAlign = 'left'
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)'
    ctx.font = 'bold 14px sans-serif'
    ctx.fillText('总花费', rightCardX + 30, currentY + 40)
    
    ctx.fillStyle = '#ffffff'
    let spendFontSize = 40
    const spendingText = `¥ ${(props.summaryData.total_year_spending || 0).toLocaleString('zh-CN')}`
    ctx.font = `bold ${spendFontSize}px sans-serif`
    const spendMaxW = RIGHT_COL_WIDTH - 40
    while (spendFontSize > 22 && ctx.measureText(spendingText).width > spendMaxW) {
      spendFontSize -= 2
      ctx.font = `bold ${spendFontSize}px sans-serif`
    }
    ctx.fillText(spendingText, rightCardX + 20, currentY + 110)
    ctx.restore()

    currentY += CARD_HEIGHT + 30

    // 5. 购买统计 & 总入柜统计（标签按列宽换行，超出按网格分行）
    const statsCardY = currentY
    ctx.save()
    roundRect(ctx, PADDING, statsCardY, CANVAS_WIDTH - PADDING * 2, purchaseStatsHeight, 30)
    ctx.fillStyle = 'rgba(255, 255, 255, 0.8)'
    ctx.shadowColor = 'rgba(0, 0, 0, 0.05)'
    ctx.shadowBlur = 10
    ctx.shadowOffsetY = 4
    ctx.fill()
    ctx.shadowColor = 'transparent'
    ctx.shadowBlur = 0
    ctx.shadowOffsetY = 0
    ctx.strokeStyle = COLORS.cardBorder
    ctx.lineWidth = 1
    ctx.stroke()
    ctx.restore()

    // 本年入柜
    ctx.textAlign = 'left'
    ctx.fillStyle = COLORS.text
    ctx.font = 'bold 18px sans-serif'
    ctx.fillText('📊 本年入柜', PADDING + 30, statsCardY + 38)
    drawStatsGrid(
      ctx,
      yearStats,
      yearStatsLayout,
      PADDING + 20,
      statsCardY + STAT_BLOCK_TOP
    )

    let nextBlockY = statsCardY + yearStatsLayout.height
    if (totalStatsLayout && totalStats.length) {
      ctx.beginPath()
      ctx.strokeStyle = '#e5e7eb'
      ctx.moveTo(PADDING + 30, nextBlockY)
      ctx.lineTo(CANVAS_WIDTH - PADDING - 30, nextBlockY)
      ctx.stroke()

      ctx.textAlign = 'left'
      ctx.fillStyle = COLORS.text
      ctx.font = 'bold 18px sans-serif'
      ctx.fillText('👗 衣柜总览', PADDING + 30, nextBlockY + 38)
      drawStatsGrid(
        ctx,
        totalStats,
        totalStatsLayout,
        PADDING + 20,
        nextBlockY + STAT_BLOCK_TOP
      )
    }

    currentY += purchaseStatsHeight + 40

    // 6. 相册展示 (重点: 支持 Note 和动态高度)
    if (albumCount > 0) {
        ctx.textAlign = 'left'
        ctx.fillStyle = COLORS.text
        ctx.font = 'bold 24px serif'
        ctx.fillText('📸 年度回忆', PADDING + 10, currentY)
        currentY += 30

        const cols = ALBUM_COLS
        const gap = 15 // Gap adjusted for 3 cols
        const itemW = (CANVAS_WIDTH - PADDING * 2 - gap * (cols - 1)) / cols
        
        // 遍历行
        const rows = Math.ceil(albumCount / cols)
        
        for (let r = 0; r < rows; r++) {
            const rowHeight = albumRowHeights[r]
            
            for (let c = 0; c < cols; c++) {
                const index = r * cols + c
                if (index >= albumCount) break
                
                const album = props.summaryData.ablumn_items[index]
                const x = PADDING + c * (itemW + gap)
                const y = currentY
                
                // Draw Card Background
                ctx.save()
                roundRect(ctx, x, y, itemW, rowHeight, 12)
                ctx.fillStyle = '#ffffff'
                ctx.shadowColor = 'rgba(0,0,0,0.05)'
                ctx.shadowBlur = 5
                ctx.fill()
                ctx.restore()
                
                // Draw Image
                const imgHeight = itemW
                ctx.save()
                // Clip top rounded corners
                ctx.beginPath()
                ctx.moveTo(x + 12, y)
                ctx.lineTo(x + itemW - 12, y)
                ctx.arcTo(x + itemW, y, x + itemW, y + 12, 12)
                ctx.lineTo(x + itemW, y + imgHeight)
                ctx.lineTo(x, y + imgHeight)
                ctx.lineTo(x, y + 12)
                ctx.arcTo(x, y, x + 12, y, 12)
                ctx.closePath()
                ctx.clip()
                
                if (album.ablumn?.album_cover || album?.cover) {
                     try {
                        const img = await loadImage(album.ablumn.album_cover || album.cover)
                        // Cover fit
                        const imgRatio = img.width / img.height
                        let dw, dh, dx, dy
                        if (imgRatio > 1) {
                            dh = imgHeight
                            dw = dh * imgRatio
                            dx = x - (dw - itemW) / 2
                            dy = y
                        } else {
                            dw = itemW
                            dh = dw / imgRatio
                            dx = x
                            dy = y - (dh - imgHeight) / 2
                        }
                        ctx.drawImage(img, dx, dy, dw, dh)
                     } catch (e) {
                         ctx.fillStyle = '#f3f4f6'
                         ctx.fillRect(x, y, itemW, imgHeight)
                     }
                } else {
                    ctx.fillStyle = '#f3f4f6'
                    ctx.fillRect(x, y, itemW, imgHeight)
                    ctx.fillStyle = '#d1d5db'
                    ctx.font = '30px serif'
                    ctx.textAlign = 'center'
                    ctx.fillText('📁', x + itemW/2, y + imgHeight/2)
                }
                ctx.restore()
                
                // Draw Title（过长截断，避免挤出卡片）
                ctx.fillStyle = COLORS.text
                ctx.font = 'bold 16px sans-serif'
                ctx.textAlign = 'left'
                const title = truncateToWidth(
                  ctx,
                  album.ablumn?.album_title || '未命名',
                  itemW - 20
                )
                ctx.fillText(title, x + 10, y + imgHeight + 25)
                
                // Draw Note
                if (album.note) {
                    ctx.fillStyle = '#4b5563' // gray-600
                    ctx.font = '14px sans-serif'
                    const lines = getWrappedLines(ctx, album.note, itemW - 20)
                    lines.forEach((line, li) => {
                        ctx.fillText(line, x + 10, y + imgHeight + 50 + (li * 20))
                    })
                }
            }
            
            currentY += rowHeight + gap
        }
        
        currentY += 20 // Padding after grid
    }

    // 7. 图片展示区域 (Favorite & Most Worn) - 保持原有逻辑
    const drawItemSection = async (title: string, icon: string, items: any[], showTimesBadge = false) => {
      if (!items || items.length === 0) return
      
      ctx.textAlign = 'left'
      ctx.fillStyle = COLORS.text
      ctx.font = 'bold 24px serif'
      ctx.fillText(`${icon} ${title}`, PADDING + 10, currentY)
      currentY += 30

      const GRID_GAP = 15
      const ITEM_WIDTH = (CANVAS_WIDTH - PADDING * 2 - GRID_GAP * 3) / 4
      const ITEM_HEIGHT = ITEM_WIDTH * 1.33 + 60 

      for (let i = 0; i < Math.min(items.length, 4); i++) {
        const item = items[i]
        const x = PADDING + i * (ITEM_WIDTH + GRID_GAP)
        
        ctx.save()
        roundRect(ctx, x, currentY, ITEM_WIDTH, ITEM_HEIGHT, 12)
        ctx.fillStyle = '#ffffff'
        ctx.shadowColor = 'rgba(0, 0, 0, 0.05)'
        ctx.shadowBlur = 8
        ctx.shadowOffsetY = 2
        ctx.fill()
        ctx.clip()

        // Get Image URL
        let imgUrl = item.clothes_img
        if (!imgUrl && item.library?.cover) imgUrl = item.library.cover
        if (!imgUrl && item.library?.square_cover) imgUrl = item.library.square_cover
        
        if (imgUrl) {
             try {
                const img = await loadImage(imgUrl)
                const imgRatio = img.width / img.height
                const targetRatio = ITEM_WIDTH / (ITEM_WIDTH * 1.33)
                let drawW, drawH, drawX, drawY

                if (imgRatio > targetRatio) {
                    drawH = ITEM_WIDTH * 1.33
                    drawW = drawH * imgRatio
                    drawX = x - (drawW - ITEM_WIDTH) / 2
                    drawY = currentY
                } else {
                    drawW = ITEM_WIDTH
                    drawH = drawW / imgRatio
                    drawX = x
                    drawY = currentY - (drawH - (ITEM_WIDTH * 1.33)) / 2
                }
                ctx.drawImage(img, drawX, drawY, drawW, drawH)
             } catch (e) {
                 ctx.fillStyle = '#f3f4f6'
                 ctx.fillRect(x, currentY, ITEM_WIDTH, ITEM_WIDTH * 1.33)
             }
        } else {
             ctx.fillStyle = '#f3f4f6'
             ctx.fillRect(x, currentY, ITEM_WIDTH, ITEM_WIDTH * 1.33)
        }
        ctx.restore()

        const textY = currentY + ITEM_WIDTH * 1.33 + 10
        ctx.fillStyle = COLORS.text
        ctx.font = '12px sans-serif'
        ctx.textAlign = 'left'
        
        // Name priority: item.clothes_note -> item.library.name
        let name = item.clothes_note || item.library?.name || ''
        if (ctx.measureText(name).width > ITEM_WIDTH - 10) {
          while (ctx.measureText(name + '...').width > ITEM_WIDTH - 10 && name.length > 0) {
            name = name.slice(0, -1)
          }
          name += '...'
        }
        ctx.fillText(name, x + 8, textY + 12)
        
        if (item.price) {
            ctx.fillStyle = COLORS.primary
            ctx.font = 'bold 14px sans-serif'
            ctx.fillText(`¥${formatNumber(item.price)}`, x + 8, textY + 32)
        }
        
        if (showTimesBadge && item.times) {
           const badgeW = 40
           const badgeH = 20
           const badgeX = x + ITEM_WIDTH - badgeW - 5
           const badgeY = currentY + ITEM_WIDTH * 1.33 - badgeH - 5
           ctx.save()
           ctx.fillStyle = 'rgba(255, 255, 255, 0.9)'
           roundRect(ctx, badgeX, badgeY, badgeW, badgeH, 4)
           ctx.fill()
           ctx.fillStyle = COLORS.text
           ctx.font = 'bold 10px sans-serif'
           ctx.textAlign = 'center'
           ctx.fillText(`${item.times}次`, badgeX + badgeW/2, badgeY + 14)
           ctx.restore()
        }
      }
      currentY += ITEM_HEIGHT + 40
    }

    if (props.summaryData.favorite && props.summaryData.favorite.length > 0) {
      const getFavoriteIcon = (label: string): string => {
        const iconMap: Record<string, string> = {
          '小物': '💍', '袜子': '🧦', '包包': '👜', '鞋子': '👠', '头饰': '👑', '手套': '🧤', '其他': '✨'
        }
        return iconMap[label] || '✨'
      }

      for (const fav of props.summaryData.favorite) {
        if (fav.value && fav.value.length > 0) {
          await drawItemSection(`最喜欢的${fav.label}`, getFavoriteIcon(fav.label), fav.value)
        }
      }
    }

    if (props.summaryData.most_worn?.length) {
        await drawItemSection('穿着率最高', '⭐', props.summaryData.most_worn, true)
    }

    // 8. 店铺排行 (简单列表)
    if (props.summaryData.shop_list?.length) {
        ctx.textAlign = 'left'
        ctx.fillStyle = COLORS.text
        ctx.font = 'bold 24px serif'
        ctx.fillText('🛍️ 常买的店', PADDING + 10, currentY)
        currentY += 30
        
        const topShops = props.summaryData.shop_list.slice(0, 5)
        let shopX = PADDING
        
        topShops.forEach((shop, i) => {
            const name = shop.shop?.shop_name || shop.label
            const text = `${i+1}. ${name} (${shop.value})`
            ctx.font = '14px sans-serif'
            ctx.fillStyle = COLORS.text
            ctx.fillText(text, shopX, currentY + 20)
            
            // Draw simple bar
            const barW = Math.min(shop.value * 2, 100)
            ctx.fillStyle = COLORS.primary
            ctx.globalAlpha = 0.6
            roundRect(ctx, shopX + ctx.measureText(text).width + 10, currentY + 8, barW, 12, 6)
            ctx.fill()
            ctx.globalAlpha = 1.0
            
            currentY += 30
        })
        currentY += 40
    }

    // 9. 黑名单
    if (props.summaryData.blacklisted_shops?.length) {
      const BL_HEIGHT = 120
      ctx.save()
      ctx.fillStyle = '#fef2f2' // red-50
      ctx.strokeStyle = '#fee2e2' // red-100
      roundRect(ctx, PADDING, currentY, CANVAS_WIDTH - PADDING * 2, BL_HEIGHT, 30)
      ctx.fill()
      ctx.stroke()
      
      ctx.textAlign = 'center'
      ctx.fillStyle = '#991b1b' // red-800
      ctx.font = 'bold 16px sans-serif'
      ctx.fillText('⛔ 拉黑的店', CANVAS_WIDTH / 2, currentY + 30)
      
      let shopY = currentY + 70
      ctx.font = '12px sans-serif'
      
      const shops = props.summaryData.blacklisted_shops
      const totalWidth = shops.reduce((acc, s) => acc + ctx.measureText(s.shop_name).width + 30, 0)
      let startX = (CANVAS_WIDTH - totalWidth) / 2 + 15
      // biome-ignore lint: <就用forEach>
      shops.forEach(shop => {
        const textW = ctx.measureText(shop.shop_name).width
        const pillW = textW + 24
        
        ctx.fillStyle = '#ffffff'
        roundRect(ctx, startX - pillW/2, shopY - 15, pillW, 30, 15)
        ctx.fill()
        
        ctx.fillStyle = '#4b5563'
        ctx.fillText(shop.shop_name, startX, shopY + 5)
        
        startX += pillW + 10
      })
      
      ctx.restore()
      currentY += BL_HEIGHT + 40
    }

    // 10. Footer
    ctx.save()
    ctx.strokeStyle = '#d1d5db'
    ctx.setLineDash([5, 5])
    ctx.beginPath()
    ctx.moveTo(PADDING, currentY)
    ctx.lineTo(CANVAS_WIDTH - PADDING, currentY)
    ctx.stroke()
    ctx.restore()
    
    currentY += 40
    
    const footerText = 'Lo研社 · My Lolita Summary'
    ctx.font = '14px serif'
    const footerW = ctx.measureText(footerText).width + 60
    
    ctx.fillStyle = '#111827'
    roundRect(ctx, (CANVAS_WIDTH - footerW) / 2, currentY, footerW, 36, 18)
    ctx.fill()
    
    ctx.fillStyle = '#ffffff'
    ctx.textAlign = 'center'
    ctx.fillText(footerText, CANVAS_WIDTH / 2, currentY + 22)
    
    ctx.fillStyle = COLORS.textLight
    ctx.font = '12px sans-serif'
    ctx.fillText(`Generated at ${new Date().toLocaleDateString()}`, CANVAS_WIDTH / 2, currentY + 60)

    drawComplete.value = true

  } catch (error) {
    console.error('Canvas drawing failed:', error)
  } finally {
    generating.value = false
  }
}

const canvasToJpegBlob = (canvas: HTMLCanvasElement): Promise<Blob> => {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob)
        else reject(new Error('toBlob 失败'))
      },
      'image/jpeg',
      0.92
    )
  })
}

const resolveOssUrl = (fileUrl: string): string => {
  const rel = fileUrl.trim()
  if (!rel) return ''
  if (/^https?:\/\//i.test(rel)) return rel
  return `${BASE_IMG}${rel.replace(/^\//, '')}`
}

const triggerBrowserDownload = (blob: Blob, filename: string) => {
  const objectUrl = URL.createObjectURL(blob)
  try {
    const link = document.createElement('a')
    link.download = filename
    link.href = objectUrl
    link.style.display = 'none'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  } finally {
    URL.revokeObjectURL(objectUrl)
  }
}

const isMobileIOSBrowser = () => {
  if (typeof navigator === 'undefined') return false
  return /iPad|iPhone|iPod/i.test(navigator.userAgent) && !isHtml5PlusWebView()
}

const downloadPoster = async () => {
  if (!canvasRef.value || generating.value || saving.value || !drawComplete.value) return
  saving.value = true
  const filename = `Lo研社_年度总结_${props.currentYear}.jpg`
  try {
    const blob = await canvasToJpegBlob(canvasRef.value)

    // uni / iOS / Android 壳：上传到本站 CDN 后走相册保存（仅 *.lolitalibrary.com https）
    if (isAppWebView.value) {
      const file = new File([blob], filename, { type: 'image/jpeg' })
      const res = await uploadTempFileToOSS(file)
      const url = resolveOssUrl(res?.file_url || '')
      if (!url) throw new Error('上传失败，未返回图片地址')
      const result = await saveImageFromUrl(url, {
        docFilename: `_doc/yearly_summary_${Date.now()}.jpg`,
        filename,
      })
      if (result === 'album') {
        toast.add({ title: '已保存到相册', color: 'green', icon: 'i-heroicons-check-circle' })
        return
      }
      if (result === 'opened') {
        toast.add({
          title: '已打开预览，请长按图片保存',
          color: 'blue',
          icon: 'i-heroicons-information-circle',
        })
        return
      }
      toast.add({ title: '图片已开始下载', color: 'green', icon: 'i-heroicons-check-circle' })
      return
    }

    // 普通浏览器：Blob 下载；iOS Safari 不支持 a.download 时新开预览页长按保存
    try {
      triggerBrowserDownload(blob, filename)
      if (isMobileIOSBrowser()) {
        const previewUrl = URL.createObjectURL(blob)
        window.open(previewUrl, '_blank', 'noopener,noreferrer')
        window.setTimeout(() => URL.revokeObjectURL(previewUrl), 60_000)
        toast.add({
          title: '已打开预览，请长按图片保存',
          color: 'blue',
          icon: 'i-heroicons-information-circle',
        })
      } else {
        toast.add({ title: '图片已开始下载', color: 'green', icon: 'i-heroicons-check-circle' })
      }
    } catch (e) {
      console.error(e)
      const previewUrl = URL.createObjectURL(blob)
      window.open(previewUrl, '_blank', 'noopener,noreferrer')
      toast.add({
        title: '已打开预览，请长按或右键保存',
        color: 'amber',
        icon: 'i-heroicons-exclamation-triangle',
      })
    }
  } catch (error) {
    console.error('Download failed:', error)
    toast.add({
      title: isAppWebView.value
        ? '保存失败，请检查网络与相册权限'
        : '保存失败，请稍后重试',
      color: 'red',
      icon: 'i-heroicons-x-circle',
    })
  } finally {
    saving.value = false
  }
}

onMounted(() => {
  updateScale()
  window.addEventListener('resize', updateScale)
})

watch(() => props.modelValue, (newVal) => {
  if (newVal) {
    nextTick(() => {
      updateScale()
      setTimeout(drawPoster, 100)
    })
  }
})
</script>

<style scoped>
/* Scoped styles remain minimal as most is done via Tailwind classes */
</style>