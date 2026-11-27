<!-- 通用模态框 -->
<template>
  <!-- 关闭时不要挂空 Teleport：首屏多弹窗 + Safari leave 易报 t.parentNode 空引用（同 Popover） -->
  <ClientOnly>
    <Teleport v-if="teleportActive" to="body">
      <!-- appear：关闭后 Teleport 会卸掉，再次打开是整棵挂载；无 appear 时不会走 before-enter，modalStyle 会残留 leave 的 opacity:0，只剩蒙版 -->
      <Transition
        name="modal-fade"
        appear
        @before-enter="setPosition"
        @enter="onEnter"
        @leave="onLeave"
        @after-leave="onAfterLeave"
      >
        <div
          v-if="modelValue"
          class="modal-container fixed inset-0 flex items-center justify-center"
          :style="containerStyle"
          tabindex="0"
          @keydown.esc="close"
        >
          <!--
            仅在遮罩拦滚动（对齐 QhxDrawer / 安卓 OutlinkWebView 不抢子滚动手势）。
            勿在整层 container 上挂非 passive touchmove：安卓 WebView（部分机型 + hardware layer）
            会把弹窗内 overflow 滚动一并冻住。
          -->
          <div
            class="absolute inset-0 bg-black/10 transition-opacity duration-300"
            @click="onBackdropClick"
            @touchmove.prevent
            @wheel.prevent
          ></div>

          <!-- Modal -->
          <div
            ref="modalBox"
            class="relative shadow-xl transition-transform duration-300 ease-out"
            :style="modalStyle"
          >
            <slot />
          </div>
        </div>
      </Transition>
    </Teleport>
  </ClientOnly>
</template>

<script lang="ts">
let modalOpenCount = 0
let originalBodyOverflow = ''

export function lockModalBodyScroll() {
  if (typeof document === 'undefined') return
  if (modalOpenCount === 0) {
    originalBodyOverflow = document.body.style.overflow
    // 只锁 body，不锁 html：安卓 WebView 给 documentElement 设 overflow:hidden
    // 易导致内部 overflow-y-auto（衣柜列表 / 弹窗表单）划不动，且部分机型关弹窗后仍残留。
    document.body.style.overflow = 'hidden'
  }
  modalOpenCount += 1
}

export function unlockModalBodyScroll() {
  if (typeof document === 'undefined') return
  modalOpenCount = Math.max(0, modalOpenCount - 1)
  if (modalOpenCount > 0) return
  document.body.style.overflow = originalBodyOverflow
  // 兜底清掉历史逻辑或其它组件写在 html 上的 overflow:hidden
  if (document.documentElement.style.overflow === 'hidden') {
    document.documentElement.style.overflow = ''
  }
}
</script>

<script setup lang="ts">
import { computed, ref, shallowRef, nextTick, watch, onUnmounted } from 'vue'

const isClient = process.client

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    triggerPosition?: { x: number; y: number }
    /** 点击遮罩是否关闭，默认 true */
    closeOnBackdrop?: boolean
    /** 叠层顺序，默认 200；嵌套弹窗请传更大值 */
    zIndex?: number
    /**
     * 底部额外留白（px），如 iOS Tab 内嵌传入的 tabbar 高度。
     * 加在容器 padding-bottom，让弹层在可视区内垂直居中，避免底部按钮被遮挡。
     */
    bottomInset?: number
  }>(),
  {
    closeOnBackdrop: true,
    zIndex: 200,
    bottomInset: 0,
  }
)

const emit = defineEmits(['update:modelValue', 'close', 'after-leave'])

const modalBox = ref<HTMLElement | null>(null)
const modalStyle = ref<Record<string, string>>({})
const zIndex = computed(() => props.zIndex)
const bottomInsetPx = computed(() => {
  const n = Number(props.bottomInset || 0)
  return Number.isFinite(n) && n > 0 ? n : 0
})
const containerStyle = computed(() => {
  const style: Record<string, string | number> = { zIndex: zIndex.value }
  if (bottomInsetPx.value > 0) {
    style.paddingBottom = `${bottomInsetPx.value}px`
  }
  return style
})
const didLockScroll = shallowRef(false)
/** leave 动画期间仍需挂着 Teleport，结束后再卸 */
const teleportActive = shallowRef(Boolean(props.modelValue))

watch(
  () => props.modelValue,
  (isOpen) => {
    if (isOpen) {
      // 先清 leave 残留样式，避免 Teleport 重挂时内容仍是透明的
      modalStyle.value = {}
      teleportActive.value = true
    }
  },
)

const disableBodyScroll = () => {
  if (!isClient || didLockScroll.value) return
  lockModalBodyScroll()
  didLockScroll.value = true
}

const enableBodyScroll = () => {
  if (!isClient || !didLockScroll.value) return
  unlockModalBodyScroll()
  didLockScroll.value = false
}

// 监听 modelValue 变化，控制页面滚动
watch(
  () => props.modelValue,
  (isOpen) => {
    if (!isClient) return
    if (isOpen) disableBodyScroll()
    else enableBodyScroll()
  },
  { immediate: true }
)

// 组件卸载时恢复滚动
onUnmounted(() => {
  enableBodyScroll()
})

// 关闭方法
const close = () => {
  emit('update:modelValue', false)
  emit('close')
}

const onBackdropClick = () => {
  if (props.closeOnBackdrop) close()
}

function isLiveElement(el: Element | null): el is Element {
  return Boolean(el && isClient && (el as Node).isConnected)
}

// 进入前设置初始位置和缩放
const setPosition = (el: Element | null) => {
  if (!isLiveElement(el)) return
  
  const pos = props.triggerPosition ?? {
    x: window.innerWidth,
    y: window.innerHeight
  }
  modalStyle.value = {
    transform: `translate(${pos.x - window.innerWidth / 2}px, ${pos.y -  window.innerHeight / 2}px) scale(0.2)`,
    opacity: '1',
  }
}

// 进入动画
const onEnter = (el: Element | null, done: () => void) => {
  if (!isLiveElement(el)) {
    done()
    return
  }
  requestAnimationFrame(() => {
    if (!isLiveElement(el)) {
      done()
      return
    }
    modalStyle.value = {
      transform: 'translate(0, 0) scale(1)',
      opacity: '1',
      transition: 'all 300ms ease-out',
    }
    setTimeout(done, 300)
  })
}

// 离开动画
const onLeave = async (el: Element | null, done: () => void) => {
  if (!isLiveElement(el)) {
    done()
    return
  }
  
  const pos = props.triggerPosition ?? {
    x: window.innerWidth / 2,
    y: window.innerHeight / 2,
  }

  await nextTick()
  if (!isLiveElement(el)) {
    done()
    return
  }

  requestAnimationFrame(() => {
    if (!isLiveElement(el)) {
      done()
      return
    }
    modalStyle.value = {
      transform: `translate(${pos.x}px, ${pos.y}px) scale(0.2)`,
      opacity: '0',
      transition: 'all 200ms ease-in',
    }
    setTimeout(done, 200)
  })
}

const onAfterLeave = () => {
  modalStyle.value = {}
  if (!props.modelValue) teleportActive.value = false
  emit('after-leave')
}
</script>

<style scoped>
.modal-fade-enter-active,
.modal-fade-leave-active {
  transition: opacity 0.3s ease;
}

.modal-fade-enter-from,
.modal-fade-leave-to {
  opacity: 0;
}
</style>
