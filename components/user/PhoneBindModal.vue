<script setup lang="ts">
import {
  changePhone,
  checkUserExist,
  getSmsCode,
  sendChangePhoneOldCode,
} from '@/api/user'
import type { User } from '@/types/api'
import { maskPhone } from '@/utils/phone'

interface Props {
  modelValue: boolean
  user?: User | null
}

const props = withDefaults(defineProps<Props>(), {
  user: null,
})

const emit = defineEmits<{
  'update:modelValue': [value: boolean]
  success: []
}>()

const toast = useToast()
const configStore = useConfigStore()
const userStore = useUserStore()

const oldSmsCode = ref('')
const newPhoneCode = ref('+86')
const newPhone = ref('')
const newSmsCode = ref('')

const sendingOldCode = ref(false)
const oldCodeSent = ref(false)
const oldCodeCountdown = ref(0)
let oldCodeTimer: ReturnType<typeof setInterval> | null = null

const sendingNewCode = ref(false)
const newCodeSent = ref(false)
const newCodeCountdown = ref(0)
let newCodeTimer: ReturnType<typeof setInterval> | null = null

const submitting = ref(false)

const maskedCurrentPhone = computed(() =>
  maskPhone(props.user?.user_phone || userStore.user?.user_phone || '')
)

const phoneCodeOptions = computed(() => {
  const options: Array<{ label: string; value: string }> = []
  const tree = configStore.config?.phone_code
  if (tree) {
    for (const item of tree) {
      if (item?.children?.length) {
        for (const child of item.children) {
          if (child?.value != null) {
            options.push({
              label: `${child.label} ${child.value}`,
              value: String(child.value),
            })
          }
        }
      }
    }
  }
  if (!options.length) {
    return [
      { label: '+86', value: '+86' },
      { label: '+1', value: '+1' },
      { label: '+81', value: '+81' },
    ]
  }
  return options
})

const fullNewPhone = computed(() => {
  const phone = newPhone.value.trim()
  if (!phone) return ''
  return (newPhoneCode.value === '+86' ? '' : newPhoneCode.value) + phone
})

const canSendNewCode = computed(() => {
  const phone = newPhone.value.trim()
  if (!phone || newPhoneCode.value === '+86') {
    return /^1[3-9]\d{9}$/.test(phone)
  }
  return phone.length >= 8
})

const canSubmit = computed(() => {
  return Boolean(
    oldSmsCode.value.trim()
    && fullNewPhone.value
    && newSmsCode.value.trim()
    && !submitting.value
  )
})

function clearOldTimer() {
  if (oldCodeTimer) {
    clearInterval(oldCodeTimer)
    oldCodeTimer = null
  }
}

function clearNewTimer() {
  if (newCodeTimer) {
    clearInterval(newCodeTimer)
    newCodeTimer = null
  }
}

function startOldCountdown() {
  clearOldTimer()
  oldCodeCountdown.value = 60
  oldCodeTimer = setInterval(() => {
    oldCodeCountdown.value--
    if (oldCodeCountdown.value <= 0) clearOldTimer()
  }, 1000)
}

function startNewCountdown() {
  clearNewTimer()
  newCodeCountdown.value = 60
  newCodeTimer = setInterval(() => {
    newCodeCountdown.value--
    if (newCodeCountdown.value <= 0) clearNewTimer()
  }, 1000)
}

function resetForm() {
  oldSmsCode.value = ''
  newPhoneCode.value = '+86'
  newPhone.value = ''
  newSmsCode.value = ''
  oldCodeSent.value = false
  newCodeSent.value = false
  oldCodeCountdown.value = 0
  newCodeCountdown.value = 0
  clearOldTimer()
  clearNewTimer()
}

function updateModelValue(value: boolean) {
  emit('update:modelValue', value)
  if (!value) resetForm()
}

function handleCancel() {
  updateModelValue(false)
}

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message
  if (typeof error === 'string') return error
  if (error && typeof error === 'object') {
    const maybeObj = error as Record<string, unknown>
    if (typeof maybeObj.message === 'string') return maybeObj.message
  }
  return ''
}

async function sendOldVerificationCode() {
  if (!maskedCurrentPhone.value || oldCodeCountdown.value > 0) return
  sendingOldCode.value = true
  try {
    await sendChangePhoneOldCode()
    oldCodeSent.value = true
    startOldCountdown()
    toast.add({
      title: '验证码已发送',
      description: '请查收当前手机短信',
      icon: 'i-heroicons-check-circle',
      color: 'green',
    })
  } catch (error) {
    toast.add({
      title: '发送失败',
      description: getErrorMessage(error),
      icon: 'i-heroicons-x-circle',
      color: 'red',
    })
  } finally {
    sendingOldCode.value = false
  }
}

async function sendNewVerificationCode() {
  if (!canSendNewCode.value || newCodeCountdown.value > 0) return
  sendingNewCode.value = true
  try {
    const available = await checkUserExist({ user_phone: fullNewPhone.value })
    if (!available) {
      toast.add({
        title: '该手机号已被占用',
        icon: 'i-heroicons-exclamation-triangle',
        color: 'orange',
      })
      return
    }
    await getSmsCode({
      user_phone: fullNewPhone.value,
      phone_code: newPhoneCode.value,
    })
    newCodeSent.value = true
    startNewCountdown()
    toast.add({
      title: '验证码已发送',
      description: '请查收新手机短信',
      icon: 'i-heroicons-check-circle',
      color: 'green',
    })
  } catch (error) {
    toast.add({
      title: '发送失败',
      description: getErrorMessage(error),
      icon: 'i-heroicons-x-circle',
      color: 'red',
    })
  } finally {
    sendingNewCode.value = false
  }
}

async function confirmChangePhone() {
  if (!canSubmit.value) {
    toast.add({
      title: '请填写完整信息',
      icon: 'i-heroicons-exclamation-triangle',
      color: 'orange',
    })
    return
  }
  if (newPhoneCode.value === '+86' && !/^1[3-9]\d{9}$/.test(newPhone.value.trim())) {
    toast.add({
      title: '请输入正确的手机号',
      icon: 'i-heroicons-exclamation-triangle',
      color: 'orange',
    })
    return
  }

  submitting.value = true
  try {
    await changePhone({
      old_sms_code: oldSmsCode.value.trim(),
      user_phone: fullNewPhone.value,
      sms_code: newSmsCode.value.trim(),
    })
    await userStore.fetchUserInfo()
    toast.add({
      title: '换绑成功',
      icon: 'i-heroicons-check-circle',
      color: 'green',
    })
    updateModelValue(false)
    emit('success')
  } catch (error) {
    toast.add({
      title: '换绑失败',
      description: getErrorMessage(error),
      icon: 'i-heroicons-x-circle',
      color: 'red',
    })
  } finally {
    submitting.value = false
  }
}

watch(
  () => props.modelValue,
  (open) => {
    if (open) resetForm()
  }
)

onBeforeUnmount(() => {
  clearOldTimer()
  clearNewTimer()
})
</script>

<template>
  <QhxModal :model-value="modelValue" @update:model-value="updateModelValue">
    <div
      class="flex w-[92vw] max-w-md flex-col overflow-hidden rounded-2xl border border-gray-200/60 bg-white shadow-2xl dark:border-gray-700/50 dark:bg-gray-800"
    >
      <div
        class="flex items-center justify-between border-b border-gray-100 bg-pink-50/90 px-5 py-4 dark:border-gray-700 dark:bg-gray-800"
      >
        <h3 class="text-base font-semibold text-gray-900 dark:text-white">
          换绑手机号
        </h3>
        <button
          type="button"
          class="flex h-8 w-8 items-center justify-center rounded-full text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-600 dark:hover:bg-gray-700"
          aria-label="关闭"
          @click="handleCancel"
        >
          <Icon name="i-heroicons-x-mark" class="h-5 w-5" />
        </button>
      </div>

      <div class="max-h-[70vh] space-y-5 overflow-y-auto p-5">
        <!-- 当前手机号 -->
        <div class="space-y-3 rounded-2xl border border-gray-100 bg-gray-50/70 p-3.5 dark:border-gray-700 dark:bg-gray-900/40">
          <div>
            <label class="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300">
              当前手机号
            </label>
            <input
              :value="maskedCurrentPhone || '未绑定'"
              type="text"
              disabled
              class="w-full rounded-full border border-gray-200 bg-white py-2.5 px-4 text-sm text-gray-800 opacity-80 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100"
            >
          </div>
          <div>
            <label class="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300">
              当前手机验证码
            </label>
            <div class="flex gap-2">
              <input
                v-model="oldSmsCode"
                type="text"
                maxlength="6"
                placeholder="请输入验证码"
                class="min-w-0 flex-1 rounded-full border border-gray-200 bg-white py-2.5 px-4 text-sm text-gray-800 outline-none transition-shadow focus:border-qhx-primary/40 focus:ring-2 focus:ring-qhx-primary/30 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100"
              >
              <button
                type="button"
                class="shrink-0 rounded-full border border-qhx-primary/40 bg-white px-3.5 py-2 text-sm font-medium text-qhx-primary transition-colors hover:bg-qhx-primary/5 disabled:opacity-50 dark:bg-gray-800"
                :disabled="!maskedCurrentPhone || oldCodeCountdown > 0 || sendingOldCode"
                @click="sendOldVerificationCode"
              >
                <span v-if="sendingOldCode" class="inline-flex items-center gap-1">
                  <Icon name="i-heroicons-arrow-path" class="h-3.5 w-3.5 animate-spin" />
                  发送中
                </span>
                <span v-else>
                  {{ oldCodeCountdown > 0 ? `${oldCodeCountdown}s` : (oldCodeSent ? '重新发送' : '获取验证码') }}
                </span>
              </button>
            </div>
          </div>
        </div>

        <!-- 新手机号 -->
        <div class="space-y-3 rounded-2xl border border-pink-100/80 bg-pink-50/40 p-3.5 dark:border-pink-900/30 dark:bg-pink-950/20">
          <div>
            <label class="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300">
              新手机号
            </label>
            <div class="flex gap-2">
              <select
                v-model="newPhoneCode"
                class="w-28 shrink-0 rounded-full border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-800 outline-none focus:border-qhx-primary/40 focus:ring-2 focus:ring-qhx-primary/30 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100"
              >
                <option
                  v-for="opt in phoneCodeOptions"
                  :key="opt.value"
                  :value="opt.value"
                >
                  {{ opt.value }}
                </option>
              </select>
              <input
                v-model="newPhone"
                type="tel"
                placeholder="请输入新手机号"
                class="min-w-0 flex-1 rounded-full border border-gray-200 bg-white py-2.5 px-4 text-sm text-gray-800 outline-none transition-shadow focus:border-qhx-primary/40 focus:ring-2 focus:ring-qhx-primary/30 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100"
              >
            </div>
          </div>
          <div>
            <label class="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300">
              新手机验证码
            </label>
            <div class="flex gap-2">
              <input
                v-model="newSmsCode"
                type="text"
                maxlength="6"
                placeholder="请输入验证码"
                class="min-w-0 flex-1 rounded-full border border-gray-200 bg-white py-2.5 px-4 text-sm text-gray-800 outline-none transition-shadow focus:border-qhx-primary/40 focus:ring-2 focus:ring-qhx-primary/30 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100"
              >
              <button
                type="button"
                class="shrink-0 rounded-full border border-qhx-primary/40 bg-white px-3.5 py-2 text-sm font-medium text-qhx-primary transition-colors hover:bg-qhx-primary/5 disabled:opacity-50 dark:bg-gray-800"
                :disabled="!canSendNewCode || newCodeCountdown > 0 || sendingNewCode"
                @click="sendNewVerificationCode"
              >
                <span v-if="sendingNewCode" class="inline-flex items-center gap-1">
                  <Icon name="i-heroicons-arrow-path" class="h-3.5 w-3.5 animate-spin" />
                  发送中
                </span>
                <span v-else>
                  {{ newCodeCountdown > 0 ? `${newCodeCountdown}s` : (newCodeSent ? '重新发送' : '获取验证码') }}
                </span>
              </button>
            </div>
          </div>
        </div>

        <p class="text-xs leading-relaxed text-gray-500 dark:text-gray-400">
          {{ $t('user.edit.phone_sms_hint') }}
        </p>
      </div>

      <div class="flex justify-end gap-2 border-t border-gray-100 px-5 py-4 dark:border-gray-700">
        <button
          type="button"
          class="rounded-full border border-gray-200 px-4 py-2 text-sm text-gray-600 transition-colors hover:bg-gray-50 dark:border-gray-600 dark:text-gray-300 dark:hover:bg-gray-700"
          @click="handleCancel"
        >
          取消
        </button>
        <QhxJellyButton>
          <button
            type="button"
            class="inline-flex items-center gap-1.5 rounded-full bg-qhx-primary px-5 py-2 text-sm font-medium text-qhx-inverted transition-colors hover:bg-qhx-primaryHover disabled:opacity-50"
            :disabled="!canSubmit"
            @click="confirmChangePhone"
          >
            <Icon
              v-if="submitting"
              name="i-heroicons-arrow-path"
              class="h-4 w-4 animate-spin"
            />
            确认换绑
          </button>
        </QhxJellyButton>
      </div>
    </div>
  </QhxModal>
</template>
