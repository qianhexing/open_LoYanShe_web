<script setup lang="ts">
definePageMeta({
  ssr: false,
})

import AlbumScoreSquare from '@/components/Album/AlbumScoreSquare.vue'

const { t } = useI18n()
const route = useRoute()

const albumId = computed(() => {
  const raw = route.params.id
  const n = Number(Array.isArray(raw) ? raw[0] : raw)
  return Number.isFinite(n) && n > 0 ? n : 0
})

/** ?user_id=1 或 ?user_id=1,2,3 或 ?user_id[]=1 */
const userIds = computed(() => {
  const raw = route.query.user_id ?? route.query.user_ids
  if (raw == null || raw === '') return [] as number[]
  const parts = Array.isArray(raw) ? raw : String(raw).split(',')
  return parts
    .map((s) => Number(String(s).trim()))
    .filter((n) => Number.isFinite(n) && n > 0)
})

useSeoMeta({
  title: t('album.score_square.title'),
  description: t('album.score_square.description'),
})
</script>

<template>
  <div v-if="albumId > 0">
    <AlbumScoreSquare
      :album-id="albumId"
      :user-ids="userIds.length ? userIds : undefined"
    />
  </div>
  <div
    v-else
    class="flex h-[100dvh] items-center justify-center text-sm text-gray-500"
  >
    {{ t('album.score_square.invalid_id') }}
  </div>
</template>
