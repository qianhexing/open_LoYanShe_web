<!--
  按 journal.pk_type 调度类型内容组件，便于列表/轮播等场景复用。
  类型组件按需异步加载，减轻轮播首屏 JS。
-->
<script setup lang="ts">
import { computed, defineAsyncComponent, type Component } from 'vue'
import type { Journal } from '@/types/api'
import TypeNoteFallback from '@/components/journal/carousel/TypeNoteFallback.vue'

const TypeNote = defineAsyncComponent(() => import('@/components/journal/carousel/TypeNote.vue'))
const TypePost = defineAsyncComponent(() => import('@/components/journal/carousel/TypePost.vue'))
const TypeClothes = defineAsyncComponent(() => import('@/components/journal/carousel/TypeClothes.vue'))
const TypeMatching = defineAsyncComponent(() => import('@/components/journal/carousel/TypeMatching.vue'))
const TypeLibrary = defineAsyncComponent(() => import('@/components/journal/carousel/TypeLibrary.vue'))
const TypePlan = defineAsyncComponent(() => import('@/components/journal/carousel/TypePlan.vue'))
const TypeScene = defineAsyncComponent(() => import('@/components/journal/carousel/TypeScene.vue'))

const props = withDefaults(
  defineProps<{
    journal: Journal
    imageParams?: string
    /** 透传给需要按激活态联动的类型（如 3D 宿主） */
    active?: boolean
  }>(),
  { active: true }
)

const TYPE_MAP: Record<number, Component> = {
  0: TypeNote,
  1: TypePost,
  2: TypeClothes,
  3: TypeMatching,
  4: TypeLibrary,
  5: TypePlan,
  6: TypeScene
}

const typeComponent = computed(() => TYPE_MAP[props.journal.pk_type] ?? null)
</script>

<template>
  <div class="journal-carousel-type-body contents">
    <Suspense>
      <component
        :is="typeComponent"
        v-if="typeComponent"
        :journal="journal"
        :image-params="imageParams"
        :active="active"
        class="min-h-0 h-full w-full flex-1"
      />
      <template #fallback>
        <div class="min-h-0 h-full w-full flex-1" aria-hidden="true" />
      </template>
    </Suspense>
    <TypeNoteFallback v-if="!typeComponent" :journal="journal" />
  </div>
</template>
