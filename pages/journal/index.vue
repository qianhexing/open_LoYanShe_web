<template>
  <div class="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#fff0f3] font-serif dark:bg-[#2a1f22]">
    <div class="pointer-events-none fixed inset-0 z-0 bg-[#fff0f3] dark:bg-[#2a1f22]" aria-hidden="true" />

    <div v-if="loading" class="relative z-10 flex flex-col items-center justify-center">
      <div class="relative">
        <div class="h-16 w-16 rounded-full border-4 border-pink-100" />
        <div
          class="absolute left-0 top-0 h-16 w-16 animate-spin rounded-full border-4 border-pink-400 border-t-transparent"
        />
      </div>
      <p class="mt-4 text-sm uppercase tracking-widest text-pink-400 dark:text-pink-300">加载中...</p>
    </div>

    <ClientOnly>
      <YearlySummaryLoginModal
        v-model="showLoginModal"
        @success="handleLoginSuccess"
      />
    </ClientOnly>
  </div>
</template>

<script setup lang="ts">
definePageMeta({
  ssr: false,
})

import { ref, onMounted } from 'vue'
import { getUserMy } from '@/api/user'

const router = useRouter()
const toast = useToast()

const loading = ref(true)
const showLoginModal = ref(false)

/**
 * 各端同 WebView replace 进详情；勿再鸿蒙 Outlink / push，
 * 否则中间页 /journal 会进历史，返回又落回本页。
 */
const jumpToJournal = (userId: number) => {
  void router.replace(`/journal/${userId}`)
}

const checkLoginAndJump = async () => {
  try {
    loading.value = true

    const token =
      useCookie('token').value ||
      (import.meta.client ? localStorage.getItem('token') : null)

    if (!token) {
      loading.value = false
      showLoginModal.value = true
      return
    }

    try {
      const userInfo = await getUserMy()
      if (userInfo?.user_id) {
        jumpToJournal(userInfo.user_id)
        return
      }
    } catch (error) {
      console.error('获取用户信息失败:', error)
    }

    loading.value = false
    showLoginModal.value = true
  } catch (error) {
    console.error('检查登录状态失败:', error)
    loading.value = false
    showLoginModal.value = true
  }
}

const handleLoginSuccess = async () => {
  try {
    const userInfo = await getUserMy()
    if (userInfo?.user_id) {
      jumpToJournal(userInfo.user_id)
    }
  } catch (error) {
    console.error('获取用户信息失败:', error)
    toast.add({
      title: '获取用户信息失败',
      icon: 'i-heroicons-x-circle',
      color: 'red',
    })
  }
}

onMounted(() => {
  setTimeout(() => {
    void checkLoginAndJump()
  }, 100)
})

useHead({
  title: '我的手账 - Lo研社',
})
</script>
