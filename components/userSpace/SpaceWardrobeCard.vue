<script setup lang="ts">
/**
 * 个人空间衣柜卡：对齐 iOS / 鸿蒙列表卡视觉
 * （白底、20 圆角、轻阴影；封面圆角 10；标题 + 件数）
 */
import type { Wardrobe } from '@/types/api'
import { openWardrobeDetail } from '@/composables/useLibraryDetailNavigation'
import { BASE_IMG } from '@/utils/ipConfig'

const props = withDefaults(
  defineProps<{
    item: Wardrobe
    /** 隐私衣柜：仅展示遮罩，不跳转（由外层处理密码） */
    locked?: boolean
  }>(),
  {
    locked: false,
  },
)

const emit = defineEmits<{
  imageLoad: []
  openLocked: [e: MouseEvent]
}>()

const { t } = useI18n()

const coverSrc = computed(
  () => `${BASE_IMG}${props.item.wardrobe_cover || 'static/plan_cover/default.jpg'}`,
)

const clothesCount = computed(() => props.item.count_clothes ?? props.item.total_count)

const onClick = (e: MouseEvent) => {
  if (props.locked) {
    emit('openLocked', e)
    return
  }
  if (!props.item.wardrobe_id || !props.item.user_id) return
  openWardrobeDetail({
    userId: props.item.user_id,
    wardrobeId: props.item.wardrobe_id,
  })
}
</script>

<template>
  <article
    class="space-wardrobe-card group cursor-pointer overflow-hidden rounded-[20px] border border-black/[0.06] bg-white shadow-[0_2px_8px_rgba(0,0,0,0.06)] transition-transform duration-300 hover:-translate-y-0.5 dark:border-white/10 dark:bg-[#2c2c2e] dark:shadow-[0_2px_8px_rgba(0,0,0,0.35)]"
    @click="onClick"
  >
    <div class="relative p-2 pb-0">
      <div class="relative overflow-hidden rounded-[10px] border border-black/[0.06] dark:border-white/10">
        <img
          :src="coverSrc"
          :alt="item.wardrobe_name || ''"
          class="aspect-[4/5] w-full object-cover transition-opacity"
          :class="locked ? 'opacity-55' : 'group-hover:opacity-95'"
          loading="lazy"
          @load="emit('imageLoad')"
        />
        <div
          v-if="locked"
          class="absolute inset-0 flex flex-col items-center justify-center bg-black/45"
        >
          <UIcon name="i-heroicons-lock-closed" class="mb-1 h-9 w-9 text-white/95" />
          <span class="text-xs text-white/95">{{ t('user.userSpace.private_wardrobe') }}</span>
        </div>
      </div>
    </div>
    <div class="px-3 py-2.5">
      <h3
        class="truncate text-[15px] font-semibold text-black/80 dark:text-white/95"
      >
        {{ item.wardrobe_name || '未命名' }}
      </h3>
      <p
        v-if="clothesCount != null"
        class="mt-0.5 text-[11px] text-black/40 dark:text-white/50"
      >
        {{ t('user.userSpace.wardrobe_clothes_count', { n: clothesCount }) }}
      </p>
    </div>
  </article>
</template>
