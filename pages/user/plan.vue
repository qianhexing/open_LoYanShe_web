<template>
  <div
    class="plan-page relative min-h-screen w-full overflow-x-hidden"
    :class="{ 'plan-page--themed': hasPlanTheme }"
    :style="pageRootStyle"
  >
    <div
      v-if="pageBackgroundStyle.background"
      class="pointer-events-none fixed inset-0 z-0"
      :style="pageBackgroundStyle"
      aria-hidden="true"
    />
    <div class="relative z-[1]">
    <div
      v-if="configStore.statusBarHeight > 0"
      class="shrink-0"
      :style="{ height: `${configStore.statusBarHeight}px` }"
      aria-hidden="true"
    />
    <div
      class="container mx-auto p-2 pb-20 max-w-4xl"
      :style="tabBarInsetPx > 0 ? { paddingBottom: `${tabBarInsetPx + 80}px` } : undefined"
    >
    <!-- 功能栏：Tab 根无原生返回，勿 pl-11；z 抬高避免 iOS sticky 点击被挡 -->
    <div
      v-if="pageReady && !authBootstrapping && userStore.user"
      class="plan-toolbar flex justify-between items-center sticky z-30 mb-4"
      :style="{ top: `${10 + (configStore.statusBarHeight || 0)}px` }"
    >
      <div
        class="flex flex-wrap items-center gap-2"
        :class="needsNativeBackSlot && !isPlanTabRoot ? 'pl-11' : ''"
      >
        <QhxJellyButton>
          <!-- 用 button 承接点击，避免 iOS 上 touch + 动画导致 click 丢失 -->
          <button
            type="button"
            class="text-center px-1 cursor-pointer appearance-none bg-transparent border-0 p-0"
            :aria-label="$t('plan.add_edit.title_add')"
            @click="(e: MouseEvent) => openAddPlan(e)"
          >
            <div
              class="m-[5px] rounded-[50%] h-[30px] w-[30px] flex items-center justify-center bg-qhx-primary text-qhx-inverted shadow-[0_4px_10px_color-mix(in_srgb,var(--primary-color)_35%,transparent)]"
            >
              <UIcon name="material-symbols:add-2" class="text-[22px]" />
            </div>
          </button>
        </QhxJellyButton>
        <!-- 按月/按日/统计切换 -->
        <div class="flex rounded-full border border-qhx-primary/20 overflow-hidden bg-[color-mix(in_srgb,var(--card-color,#fff)_92%,var(--primary-color)_8%)]">
          <button
            type="button"
            class="px-2.5 py-1.5 text-xs font-medium transition-colors"
            :class="viewMode === 'month' ? 'bg-qhx-primary text-qhx-inverted' : 'bg-transparent plan-muted hover:bg-qhx-primary/10'"
            @click="switchViewMode('month')"
          >
            {{ $t('plan.tab_month') }}
          </button>
          <button
            type="button"
            class="px-2.5 py-1.5 text-xs font-medium transition-colors"
            :class="viewMode === 'day' ? 'bg-qhx-primary text-qhx-inverted' : 'bg-transparent plan-muted hover:bg-qhx-primary/10'"
            @click="switchViewMode('day')"
          >
            {{ $t('plan.tab_day') }}
          </button>
          <button
            type="button"
            class="px-2.5 py-1.5 text-xs font-medium transition-colors"
            :class="viewMode === 'all' ? 'bg-qhx-primary text-qhx-inverted' : 'bg-transparent plan-muted hover:bg-qhx-primary/10'"
            @click="switchViewMode('all')"
          >
            {{ $t('plan.tab_stats') }}
          </button>
        </div>
      </div>
      <div class="flex items-center gap-2">
        <button
          type="button"
          role="switch"
          :aria-checked="notifyMasterOn"
          :disabled="notifySaving"
          class="relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors disabled:opacity-50"
          :class="notifyMasterOn ? 'bg-qhx-primary' : 'bg-gray-300 dark:bg-gray-600'"
          @click="handleNotifyMasterToggle(!notifyMasterOn)"
        >
          <span
            class="inline-block h-3.5 w-3.5 rounded-full bg-white shadow transition-transform"
            :class="notifyMasterOn ? 'translate-x-[18px]' : 'translate-x-0.5'"
          />
        </button>
        <span class="text-xs plan-muted">
          {{ supportsAppPush ? $t('plan.push_subscribe') : $t('plan.email_subscribe') }}
        </span>
      </div>
      <!-- <div class="flex flex-wrap">
        <QhxJellyButton>
          <div class="h-[60px] text-center px-1 cursor-pointer" @click="scrollToStatistics">
            <div class="m-[5px] text-white rounded-[50%] h-[30px] w-[30px] flex items-center justify-center bg-qhx-info">
              <UIcon name="i-heroicons-chart-bar" class="text-[22px] text-[#ffffff]" />
            </div>
            <div class="text-sm text-qhx-text">统计</div>
          </div>
        </QhxJellyButton>
      </div> -->
    </div>

    <!-- 统计卡片区域 -->
    <div ref="statisticsRef" v-if="pageReady && !authBootstrapping && userStore.user && viewMode === 'all'" class="mb-4 space-y-3">
      <h2 class="plan-stats-section-title px-1">{{ $t('plan.overview') }}</h2>
      <div v-if="isLoading && planList.length === 0" class="text-center py-6 plan-muted text-xs">{{ $t('common.loading') }}</div>
      <template v-else>
      <div class="grid grid-cols-2 gap-2.5">
        <div class="plan-stats-metric">
          <div class="plan-stats-metric-icon">
            <UIcon name="i-heroicons-heart" class="w-4 h-4" />
          </div>
          <div class="plan-stats-metric-title">{{ $t('plan.stats_complete') }}</div>
          <div class="plan-stats-metric-sub">{{ $t('plan.stats_complete_sub') }}</div>
          <div class="plan-stats-metric-value">{{ displayStatistics.is_complete || 0 }} / {{ displayStatistics.total_plan || 0 }}</div>
        </div>
        <div class="plan-stats-metric">
          <div class="plan-stats-metric-icon">
            <UIcon name="i-heroicons-moon" class="w-4 h-4" />
          </div>
          <div class="plan-stats-metric-title">{{ $t('plan.stats_saving') }}</div>
          <div class="plan-stats-metric-sub">{{ $t('plan.stats_saving_sub') }}</div>
          <div class="plan-stats-metric-value">￥{{ formatMoney(displayStatistics.have_money || 0) }}</div>
        </div>
      </div>

      <div class="plan-stats-pulse">
        <div class="flex items-start gap-3 mb-4">
          <div class="plan-stats-metric-icon">
            <UIcon name="material-symbols:ecg-heart" class="w-4 h-4" />
          </div>
          <div>
            <div class="plan-stats-metric-title leading-none">{{ $t('plan.pulse_title') }}</div>
            <div class="plan-stats-metric-sub mt-1">{{ $t('plan.pulse_sub') }}</div>
          </div>
        </div>
        <div class="space-y-3.5">
          <div v-for="row in pulseRows" :key="row.label" class="plan-stats-pulse-row">
            <div class="plan-stats-pulse-label">{{ row.label }}</div>
            <div class="plan-stats-pulse-track">
              <div class="plan-stats-pulse-fill" :style="{ width: `${row.percent}%` }" />
            </div>
            <div class="plan-stats-pulse-value">{{ row.display }}</div>
          </div>
        </div>
        <div v-if="remainMoney > 0" class="plan-stats-pulse-foot">
          <span class="plan-stats-pulse-cross" aria-hidden="true">+</span>
          <span>{{ $t('plan.pulse_remain', { amount: formatMoney(remainMoney) }) }}</span>
          <span class="plan-stats-pulse-cross" aria-hidden="true">+</span>
        </div>
      </div>

      <!-- 年统计 -->
      <div class="plan-stats-years">
        <div class="flex items-center justify-between gap-2 mb-3 px-0.5">
          <div>
            <div class="plan-stats-metric-title leading-none">{{ $t('plan.year_stats') }}</div>
            <div class="plan-stats-metric-sub mt-1">{{ $t('plan.year_archive') }}</div>
          </div>
          <div class="flex items-center gap-1">
            <button
              type="button"
              class="w-7 h-7 flex items-center justify-center rounded-full plan-surface border border-qhx-primary/20 hover:bg-qhx-primary/10"
              @click="yearRangeStart = yearRangeStart - 6; fetchYearsTotal()"
            >
              <UIcon name="i-heroicons-chevron-left" class="w-3.5 h-3.5 plan-muted" />
            </button>
            <span class="text-[11px] font-semibold plan-ink min-w-[72px] text-center">{{ yearRangeStart }}-{{ yearRangeStart + 5 }}</span>
            <button
              type="button"
              class="w-7 h-7 flex items-center justify-center rounded-full plan-surface border border-qhx-primary/20 hover:bg-qhx-primary/10"
              @click="yearRangeStart = yearRangeStart + 6; fetchYearsTotal()"
            >
              <UIcon name="i-heroicons-chevron-right" class="w-3.5 h-3.5 plan-muted" />
            </button>
          </div>
        </div>
        <div v-if="yearsTotalLoading" class="text-center py-6 plan-muted text-xs">{{ $t('common.loading') }}</div>
        <div v-else class="grid grid-cols-3 gap-2">
          <div
            v-for="y in yearRangeBlocks"
            :key="y.year"
            class="plan-stats-year-cell"
          >
            <span class="text-xs plan-muted">{{ y.year }}</span>
            <span class="plan-stats-year-have" :class="{ 'has-value': y.have_money > 0 }">{{ $t('plan.paid_short', { amount: formatMoney(y.have_money) }) }}</span>
            <span class="plan-stats-year-unpaid" :class="{ 'has-value': y.unpaid_money > 0 }">{{ $t('plan.unpaid_short', { amount: formatMoney(y.unpaid_money) }) }}</span>
          </div>
        </div>
      </div>
      </template>
    </div>

    <!-- 按月视图 -->
    <div v-if="pageReady && !authBootstrapping && userStore.user && viewMode === 'month'" class="space-y-1">
      <!-- 年份切换 -->
      <div class="flex items-center gap-1.5 mb-1.5 px-1">
        <button
          type="button"
          class="w-7 h-7 flex items-center justify-center rounded-full plan-surface border border-qhx-primary/20 hover:bg-qhx-primary/10"
          @click="yearSelect = yearSelect - 1; fetchYearTotal()"
        >
          <UIcon name="i-heroicons-chevron-left" class="w-3.5 h-3.5 plan-muted" />
        </button>
        <span class="text-xs font-semibold plan-ink min-w-[52px] text-center">{{ $t('plan.year_suffix', { year: yearSelect }) }}</span>
        <button
          type="button"
          class="w-7 h-7 flex items-center justify-center rounded-full plan-surface border border-qhx-primary/20 hover:bg-qhx-primary/10"
          @click="yearSelect = yearSelect + 1; fetchYearTotal()"
        >
          <UIcon name="i-heroicons-chevron-right" class="w-3.5 h-3.5 plan-muted" />
        </button>
      </div>
      <!-- 月度汇总：12个月按块分布，无数据补0 -->
      <div v-if="monthTotalLoading" class="text-center py-6 plan-muted text-xs">{{ $t('common.loading') }}</div>
      <div v-else class="space-y-1">
        <div
          v-for="(row, rowIndex) in monthRowChunks"
          :key="rowIndex"
          class="grid grid-cols-4 gap-1"
        >
          <button
            v-for="m in row"
            :key="m.month"
            type="button"
            class="px-1.5 py-1.5 flex flex-col items-center gap-0.5 rounded-md border border-qhx-primary/20 plan-surface hover:bg-qhx-primary/5 active:scale-[0.98] transition-all text-center min-w-0"
            :class="{ 'ring-1 ring-qhx-primary border-qhx-primary': expandedMonth === m.month }"
            @click="toggleMonthExpand(m.month)"
          >
            <span class="text-xs leading-tight plan-muted">{{ $t('plan.month_suffix', { month: m.month }) }}</span>
            <span class="text-[10px] leading-tight tabular-nums truncate w-full" :class="m.have_money > 0 ? 'text-[#6f9474]' : 'text-[#c4b4b7]'">{{ $t('plan.paid_short', { amount: formatMoney(m.have_money) }) }}</span>
            <span class="text-[10px] leading-tight tabular-nums truncate w-full" :class="m.unpaid_money > 0 ? 'text-[#e05353]' : 'text-[#c4b4b7]'">{{ $t('plan.unpaid_short', { amount: formatMoney(m.unpaid_money) }) }}</span>
          </button>
        </div>
      </div>
    </div>

    <!-- 按日视图 -->
    <div v-if="pageReady && !authBootstrapping && userStore.user && viewMode === 'day'" class="space-y-1">
      <!-- 年月切换 -->
      <div class="flex items-center gap-1.5 mb-1.5 px-1 flex-wrap">
        <div class="flex items-center gap-0.5">
          <button type="button" class="w-7 h-7 flex items-center justify-center rounded-full plan-surface border border-qhx-primary/20 hover:bg-qhx-primary/10" @click="yearSelect = yearSelect - 1; fetchDayTotal()">
            <UIcon name="i-heroicons-chevron-left" class="w-3.5 h-3.5 plan-muted" />
          </button>
          <span class="text-xs font-semibold plan-ink min-w-[44px] text-center">{{ $t('plan.year_suffix', { year: yearSelect }) }}</span>
          <button type="button" class="w-7 h-7 flex items-center justify-center rounded-full plan-surface border border-qhx-primary/20 hover:bg-qhx-primary/10" @click="yearSelect = yearSelect + 1; fetchDayTotal()">
            <UIcon name="i-heroicons-chevron-right" class="w-3.5 h-3.5 plan-muted" />
          </button>
        </div>
        <div class="flex items-center gap-0.5">
          <button type="button" class="w-7 h-7 flex items-center justify-center rounded-full plan-surface border border-qhx-primary/20 hover:bg-qhx-primary/10" @click="dayMonthSelect = Math.max(1, dayMonthSelect - 1); fetchDayTotal()">
            <UIcon name="i-heroicons-chevron-left" class="w-3.5 h-3.5 plan-muted" />
          </button>
          <span class="text-xs font-semibold plan-ink min-w-[32px] text-center">{{ $t('plan.month_suffix', { month: dayMonthSelect }) }}</span>
          <button type="button" class="w-7 h-7 flex items-center justify-center rounded-full plan-surface border border-qhx-primary/20 hover:bg-qhx-primary/10" @click="dayMonthSelect = Math.min(12, dayMonthSelect + 1); fetchDayTotal()">
            <UIcon name="i-heroicons-chevron-right" class="w-3.5 h-3.5 plan-muted" />
          </button>
        </div>
      </div>
      <!-- 日块：7 列网格 -->
      <div v-if="dayTotalLoading" class="text-center py-6 plan-muted text-xs">{{ $t('common.loading') }}</div>
      <div v-else>
        <div class="grid grid-cols-7 gap-0.5">
          <button
            v-for="d in allDaysInMonth"
            :key="d.day"
            type="button"
            class="px-1 py-1.5 flex flex-col items-center gap-0.5 rounded-md border border-qhx-primary/20 plan-surface hover:bg-qhx-primary/5 active:scale-[0.98] transition-all text-center min-w-0"
            :class="{ 'ring-1 ring-qhx-primary border-qhx-primary': expandedDay === d.day }"
            @click="toggleDayExpand(d.day)"
          >
            <span class="text-[10px] leading-tight plan-muted">{{ $t('plan.day_suffix', { day: d.day }) }}</span>
            <span class="text-[9px] leading-tight tabular-nums truncate w-full" :class="d.have_money > 0 ? 'text-[#6f9474]' : 'text-[#c4b4b7]'">{{ $t('plan.paid_short', { amount: formatMoney(d.have_money) }) }}</span>
            <span class="text-[9px] leading-tight tabular-nums truncate w-full" :class="d.unpaid_money > 0 ? 'text-[#e05353]' : 'text-[#c4b4b7]'">{{ $t('plan.unpaid_short', { amount: formatMoney(d.unpaid_money) }) }}</span>
          </button>
        </div>
      </div>
    </div>

    <!-- 计划列表（完整列表与筛选列表互斥） -->
    <div
      v-if="pageReady && !authBootstrapping && userStore.user && viewMode !== 'all'"
      class="mt-4"
      :class="hasCalendarSelection
        ? 'plan-surface rounded-lg border border-qhx-primary/20'
        : 'space-y-2'"
    >
      <div
        v-if="hasCalendarSelection"
        class="px-3 py-2 border-b border-qhx-primary/20"
      >
        <div class="text-xs font-medium plan-ink">{{ filteredListTitle }}</div>
        <div
          v-if="selectedPeriodMoneySummary"
          class="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs tabular-nums"
        >
          <span :class="selectedPeriodMoneySummary.have_money > 0 ? 'text-[#6f9474]' : 'plan-muted'">
            {{ $t('plan.paid_total', { amount: formatMoney(selectedPeriodMoneySummary.have_money) }) }}
          </span>
          <span :class="selectedPeriodMoneySummary.unpaid_money > 0 ? 'text-[#e05353]' : 'plan-muted'">
            {{ $t('plan.unpaid_total', { amount: formatMoney(selectedPeriodMoneySummary.unpaid_money) }) }}
          </span>
        </div>
      </div>
      <div :class="hasCalendarSelection ? 'px-2 py-2' : ''">
        <div v-if="isListLoading" class="text-center py-6 plan-muted text-xs">{{ $t('common.loading') }}</div>
        <div v-else-if="activeDisplayPlans.length === 0" class="text-center py-12 plan-muted text-xs">{{ $t('plan.empty_list') }}</div>
        <div v-else class="space-y-2">
          <div v-for="item in activeDisplayPlans" :key="item.list_id" class="px-1">
            <PlanListItem
              :item="item"
              :variant="hasCalendarSelection ? 'compact' : 'full'"
              :add-loading="addLoading"
              :has-children="hasChildren(item)"
              :is-expanded="isExpanded(item.list_id)"
              :wardrobe-clothes-list="getWardrobeClothesList(item)"
              :image-params="imageParams"
              @cover="showCover"
              @edit="editPlan"
              @delete="confirmDeletePlan"
              @complete="confirmCompletePlan"
              @toggle-expand="toggleExpand"
              @click="handlePlanClick"
              @add-money="addHaveMoney(item.list_id, $event)"
              @link-clothes="openClothesChoose(item)"
              @unlink-clothes="handleUnlinkClothes(item, $event)"
              @jump-clothes="jumpToClothes"
            />
          </div>
        </div>
        <div v-if="!hasCalendarSelection && hasMore && !isLoading" class="text-center py-4">
          <button
            type="button"
            class="inline-flex items-center justify-center rounded-full border border-gray-200 bg-white px-4 py-1.5 text-xs font-medium text-gray-600 disabled:opacity-50 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-200"
            :disabled="isLoadingMore"
            @click="loadMore"
          >
            {{ isLoadingMore ? $t('common.loading') : $t('plan.load_more') }}
          </button>
        </div>
      </div>
    </div>

    <!-- 空状态 -->
    <div v-if="!pageReady || authBootstrapping" class="text-center py-12">
      <div class="plan-muted">{{ $t('common.loading') }}</div>
    </div>
    <div v-else-if="!userStore.user" class="text-center py-12">
      <div class="plan-muted">{{ $t('plan.login_required') }}</div>
    </div>
  </div>

  <!-- 添加/编辑计划弹窗：首次打开再挂载，避免冷启动拉 ImagePicker/vuedraggable -->
  <PlanAddEdit
    v-if="planEditorMounted"
    ref="planAddEditRef"
    :plan-list="editPlanData"
    enable-link-clothes
    @success="handlePlanSuccess"
    @insert="handlePlanSuccess"
    @updated="handlePlanSuccess"
  />
  
  <!-- 删除确认弹窗 -->
  <QhxModal v-model="deleteModal" :bottom-inset="tabBarInsetPx" :close-on-backdrop="!deleteLoading">
    <div class="p-6 w-[min(94vw,420px)] bg-white dark:bg-gray-800 rounded-[10px] shadow-lg">
      <h3 class="text-base font-bold mb-4 text-gray-800 dark:text-gray-100">{{ $t('plan.confirm_title') }}</h3>
      <p class="text-gray-700 dark:text-gray-300 mb-4">{{ $t('plan.delete_confirm') }}</p>
      <div class="flex justify-end gap-2">
        <button
          type="button"
          class="inline-flex items-center justify-center rounded-full border border-gray-200 bg-white px-4 py-1.5 text-xs font-medium text-gray-600 disabled:opacity-50 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-200"
          :disabled="deleteLoading"
          @click="deleteModal = false"
        >
          {{ $t('common.cancel') }}
        </button>
        <button
          type="button"
          class="inline-flex items-center justify-center rounded-full bg-red-500 px-4 py-1.5 text-xs font-medium text-white hover:bg-red-600 disabled:opacity-50"
          :disabled="deleteLoading"
          @click="handleDelete"
        >
          {{ deleteLoading ? $t('common.loading') : $t('plan.confirm_delete_btn') }}
        </button>
      </div>
    </div>
  </QhxModal>

  <!-- 完成确认弹窗 -->
  <QhxModal v-model="completeModal" :bottom-inset="tabBarInsetPx" :close-on-backdrop="!completeLoading">
    <div class="p-6 w-[min(94vw,420px)] bg-white dark:bg-gray-800 rounded-[10px] shadow-lg">
      <h3 class="text-base font-bold mb-4 text-gray-800 dark:text-gray-100">{{ $t('plan.confirm_title') }}</h3>
      <p class="text-gray-700 dark:text-gray-300 mb-4">{{ $t('plan.complete_confirm') }}</p>
      <div class="flex justify-end gap-2">
        <button
          type="button"
          class="inline-flex items-center justify-center rounded-full border border-gray-200 bg-white px-4 py-1.5 text-xs font-medium text-gray-600 disabled:opacity-50 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-200"
          :disabled="completeLoading"
          @click="completeModal = false"
        >
          {{ $t('common.cancel') }}
        </button>
        <button
          type="button"
          class="inline-flex items-center justify-center rounded-full bg-qhx-primary px-4 py-1.5 text-xs font-medium text-qhx-inverted hover:bg-qhx-primaryHover disabled:opacity-50"
          :disabled="completeLoading"
          @click="handleComplete"
        >
          {{ completeLoading ? $t('common.loading') : $t('plan.confirm_complete_btn') }}
        </button>
      </div>
    </div>
  </QhxModal>
  
  <!-- 封面预览（支持逗号多图） -->
  <QhxImageLightbox
    :visible="coverLightboxVisible"
    :imgs="coverPreview.map((src) => ({ src, alt: t('plan.cover_alt') }))"
    :index="0"
    @hide="coverLightboxVisible = false"
  />

  <!-- 邮箱绑定弹窗 -->
  <EmailBindModal
    v-model="showEmailModal"
    :user="userStore.user"
    @success="handleEmailBindSuccess"
  />

  <!-- 支持的 iOS：选择推送方式（邮箱 / App） -->
  <QhxModal v-model="showPushTypeModal" :bottom-inset="tabBarInsetPx" :close-on-backdrop="!pushTypeSaving">
    <div class="p-6 w-[min(94vw,420px)] bg-white dark:bg-gray-800 rounded-2xl shadow-lg">
      <h3 class="text-base font-bold mb-1 text-gray-800 dark:text-gray-100">{{ $t('plan.push_type_title') }}</h3>
      <p class="text-xs text-gray-500 dark:text-gray-400 mb-4">{{ $t('plan.push_type_hint') }}</p>
      <div class="space-y-2 mb-5">
        <button
          type="button"
          class="w-full flex items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors"
          :class="pickEmailPush
            ? 'border-qhx-primary bg-qhx-primary/5 ring-1 ring-qhx-primary/30'
            : 'border-gray-200 dark:border-gray-600 hover:border-qhx-primary/40'"
          :disabled="pushTypeSaving"
          @click="pickEmailPush = !pickEmailPush"
        >
          <span
            class="flex h-5 w-5 items-center justify-center rounded-full border flex-shrink-0"
            :class="pickEmailPush ? 'border-qhx-primary bg-qhx-primary text-qhx-inverted' : 'border-gray-300 dark:border-gray-500'"
          >
            <UIcon v-if="pickEmailPush" name="i-heroicons-check-20-solid" class="w-3.5 h-3.5" />
          </span>
          <span class="min-w-0">
            <span class="block text-sm font-medium text-gray-800 dark:text-gray-100">{{ $t('plan.push_type_email') }}</span>
            <span class="block text-[11px] text-gray-500 dark:text-gray-400 mt-0.5">{{ $t('plan.push_type_email_desc') }}</span>
          </span>
        </button>
        <button
          type="button"
          class="w-full flex items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors"
          :class="pickAppPush
            ? 'border-qhx-primary bg-qhx-primary/5 ring-1 ring-qhx-primary/30'
            : 'border-gray-200 dark:border-gray-600 hover:border-qhx-primary/40'"
          :disabled="pushTypeSaving"
          @click="pickAppPush = !pickAppPush"
        >
          <span
            class="flex h-5 w-5 items-center justify-center rounded-full border flex-shrink-0"
            :class="pickAppPush ? 'border-qhx-primary bg-qhx-primary text-qhx-inverted' : 'border-gray-300 dark:border-gray-500'"
          >
            <UIcon v-if="pickAppPush" name="i-heroicons-check-20-solid" class="w-3.5 h-3.5" />
          </span>
          <span class="min-w-0">
            <span class="block text-sm font-medium text-gray-800 dark:text-gray-100">{{ $t('plan.push_type_app') }}</span>
            <span class="block text-[11px] text-gray-500 dark:text-gray-400 mt-0.5">{{ $t('plan.push_type_app_desc') }}</span>
          </span>
        </button>
      </div>
      <div class="flex justify-end gap-2">
        <button
          type="button"
          class="inline-flex items-center justify-center rounded-full border border-gray-200 bg-white px-4 py-1.5 text-xs font-medium text-gray-600 disabled:opacity-50 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-200"
          :disabled="pushTypeSaving"
          @click="showPushTypeModal = false"
        >
          {{ $t('common.cancel') }}
        </button>
        <button
          type="button"
          class="inline-flex items-center justify-center rounded-full bg-qhx-primary px-4 py-1.5 text-xs font-medium text-qhx-inverted hover:bg-qhx-primaryHover disabled:opacity-50"
          :disabled="pushTypeSaving"
          @click="confirmPushType"
        >
          {{ pushTypeSaving ? $t('common.loading') : $t('common.confirm') }}
        </button>
      </div>
    </div>
  </QhxModal>

  <!-- 选择衣柜服饰弹框（支持一次关联多件） -->
  <WardrobeClothesChoose
    ref="wardrobeClothesChooseRef"
    multiple
    @choose-multiple="handleClothesChooseMultiple"
  />
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onActivated, onUnmounted, watch, nextTick, defineAsyncComponent } from 'vue'
import { getPlanList, getPlanListByMonth, getPlanTotalByYear, getPlanTotalByYears, getPlanTotalByDay, deletePlanList, updatePlanMoney, planComplete, planListRelate, deletePlanForeign, type PlanPeriodMoneyTotal } from '@/api/plan'
import type { PlanList, PaginationResponse, WardrobeClothes, ParentPlanSummary } from '@/types/api'
import type PlanAddEditType from '@/components/Plan/PlanAddEdit.vue'
import { waitForMountedRef } from '@/composables/useWaitMountedRef'
import { BASE_IMG } from '@/utils/ipConfig'
import dayjs from 'dayjs'
import { useUserStore } from '@/stores/user'
import { useConfigStore } from '@/stores/config'
import QhxModal from '@/components/Qhx/Modal.vue'
import QhxImageLightbox from '@/components/Qhx/ImageLightbox.vue'
import { firstPlanCoverPath, PLAN_COVER_DEFAULT } from '@/utils/planCover'
import EmailBindModal from '@/components/user/EmailBindModal.vue'
// biome-ignore lint/style/useImportType: 组件在 template 中使用
import WardrobeClothesChoose from '@/components/Wardrobe/WardrobeClothesChoose.vue'
import PlanListItem from '@/components/Plan/PlanListItem.vue'
import { needsNativeBackSlot as checkNativeBackSlot } from '@/utils/nativeShell'
import {
  canUseNativeTailNotify,
  ensureNativeTailNotifyListeners,
  subscribeNativeTailNotifyCapability,
  getNativeTailNotifyCapabilityTick,
  setTailNotify,
  type TailNotifyStatus,
} from '@/utils/nativeTailNotify'
import {
  useCommunityDetailTheme,
  buildElevatedListSurfaceColor,
} from '@/composables/useCommunityDetailTheme'
import { resolveUserGlobalCustomStyle } from '@/utils/communityCustomStyle'

definePageMeta({
  ssr: false,
})

const loadPlanAddEdit = () => import('@/components/Plan/PlanAddEdit.vue')
const PlanAddEdit = defineAsyncComponent(loadPlanAddEdit)

const { t } = useI18n()

/**
 * 本地就绪态，不依赖 layout 的 layoutReady。
 * App WebView 冷启动页：ssr:false（routeRules + definePageMeta）。
 */
const pageReady = ref(true)
/** 挂载后补登录态期间的过渡，避免闪「请先登录」 */
const authBootstrapping = ref(true)
/** 首次打开计划编辑器再挂载，避免冷启动拉 ImagePicker → vuedraggable */
const planEditorMounted = ref(false)
const planAddEditRef = ref<InstanceType<typeof PlanAddEditType> | null>(null)
const wardrobeClothesChooseRef = ref<InstanceType<typeof WardrobeClothesChoose> | null>(null)
const userStore = useUserStore()
const configStore = useConfigStore()
const toast = useToast()
const port = computed(() => configStore.getPort())
/** iOS Tab 内嵌：底部留白（query.tabbar → configStore） */
const tabBarInsetPx = computed(() => {
  const n = Number(configStore.tabBarHeight || 0)
  return Number.isFinite(n) && n > 0 ? n : 0
})
/** iOS / Android Outlink 二级页：新增按钮右移给原生返回留位 */
const needsNativeBackSlot = computed(() => checkNativeBackSlot())
/** Tab 内嵌（带 tabbar 高度）：无原生返回浮钮，勿再 pl-11 */
const isPlanTabRoot = computed(() => tabBarInsetPx.value > 0)

/** 用户全局自定义主题（message_config.custom_style），对齐手账列表 / 搭配页 */
const globalCustomStyle = computed(() =>
  resolveUserGlobalCustomStyle(userStore.user?.message_config ?? null),
)
const themeEntity = computed(() =>
  globalCustomStyle.value ? { custom_style: globalCustomStyle.value } : null,
)
const {
  customStyle,
  pageBackgroundStyle: pageBackgroundStyleRaw,
  pageContentStyle,
} = useCommunityDetailTheme(themeEntity)
const hasPlanTheme = computed(() => Boolean(customStyle.value))
/** 仅有字色/按钮色时不盖底，避免冲掉默认页底；有 backColor / 背景图才铺层 */
const pageBackgroundStyle = computed(() => {
  const t = customStyle.value
  if (!t?.backColor && !t?.backgroundPath) return {}
  return pageBackgroundStyleRaw.value
})
const pageRootStyle = computed(() => {
  const style: Record<string, string> = {
    ...(pageContentStyle.value as Record<string, string>),
  }
  const t = customStyle.value
  if (t?.btnColor) {
    style['--primary-color'] = t.btnColor
    style['--primaryHover-color'] = t.btnColor
    style['--primaryActive-color'] = t.btnColor
    style['--border-color'] = t.btnColor
  }
  if (t?.btnFontColor) {
    style['--inverted-color'] = t.btnFontColor
    style['--textInverted-color'] = t.btnFontColor
  }
  if (t?.fontColor) {
    style['--plan-ink'] = t.fontColor
    style['--text-color'] = t.fontColor
  }
  // 列表 item：对齐 iOS 主页 listSurfaceColor（backColor 上叠白抬升，与页底区分）
  const isDark = import.meta.client
    && typeof document !== 'undefined'
    && document.documentElement.classList.contains('dark')
  const listSurface = buildElevatedListSurfaceColor(t, { boost: 0.1, dark: isDark })
  const barSurface = buildElevatedListSurfaceColor(t, { boost: 0.16, dark: isDark })
  if (listSurface) {
    style['--card-color'] = listSurface
    style['--plan-surface'] = listSurface
    style['--plan-item-bg'] = listSurface
    style['--surface-color'] = listSurface
  } else if (t?.btnColor) {
    const tint = `color-mix(in srgb, ${t.btnColor} 14%, #ffffff)`
    style['--plan-surface'] = tint
    style['--plan-item-bg'] = tint
  }
  if (barSurface) {
    style['--plan-bar-bg'] = barSurface
  }
  return style
})

// biome-ignore lint/suspicious/noExplicitAny: uni-webview-js 类型声明缺失
let uni: any

// 视图模式：统计 | 按月 | 按日
const viewMode = ref<'all' | 'month' | 'day'>('month')

type PeriodMoneySummary = Required<Pick<PlanPeriodMoneyTotal, 'total_money' | 'have_money' | 'unpaid_money'>> & {
  month?: number
  day?: number
  year?: number
}

// 统计页年汇总
const currentYear = new Date().getFullYear()
const yearRangeStart = ref(currentYear - 2)
const yearsTotalsMap = ref<Record<number, PeriodMoneySummary>>({})
const yearsTotalLoading = ref(false)

const yearRangeBlocks = computed(() => {
  return Array.from({ length: 6 }, (_, i) => {
    const year = yearRangeStart.value + i
    const item = yearsTotalsMap.value[year]
    return {
      year,
      total_money: item?.total_money ?? 0,
      have_money: item?.have_money ?? 0,
      unpaid_money: item?.unpaid_money ?? 0
    }
  })
})

// 按月视图相关
const yearSelect = ref(new Date().getFullYear())

const monthTotals = ref<PeriodMoneySummary[]>([])
const monthTotalLoading = ref(false)
const expandedMonth = ref<number | null>(null)
const monthPlanList = ref<Record<number, PlanList[]>>({})
const monthPlanLoading = ref<Record<number, boolean>>({})

// 12个月块分布，无数据补0
const all12Months = computed(() => {
  const map = Object.fromEntries(monthTotals.value.map((m) => [m.month, m]))
  return Array.from({ length: 12 }, (_, i) => {
    const month = i + 1
    const item = map[month]
    return {
      month,
      total_money: item?.total_money ?? 0,
      have_money: item?.have_money ?? 0,
      unpaid_money: item?.unpaid_money ?? 0
    }
  })
})

const monthRowChunks = computed(() => {
  const months = all12Months.value
  return [months.slice(0, 4), months.slice(4, 8), months.slice(8, 12)]
})

// 按日视图相关
const dayMonthSelect = ref(new Date().getMonth() + 1)
const dayTotals = ref<PeriodMoneySummary[]>([])
const dayTotalLoading = ref(false)
const expandedDay = ref<number | null>(null)

const daysInCurrentMonth = computed(() => new Date(yearSelect.value, dayMonthSelect.value, 0).getDate())

const allDaysInMonth = computed(() => {
  const map = Object.fromEntries(dayTotals.value.map((d) => [d.day, d]))
  return Array.from({ length: daysInCurrentMonth.value }, (_, i) => {
    const day = i + 1
    const item = map[day]
    return {
      day,
      total_money: item?.total_money ?? 0,
      have_money: item?.have_money ?? 0,
      unpaid_money: item?.unpaid_money ?? 0
    }
  })
})

const plansForExpandedDay = computed(() => {
  const day = expandedDay.value
  const month = dayMonthSelect.value
  if (day === null || !monthPlanList.value[month]) return []
  return monthPlanList.value[month].filter((p) => {
    if (!p.end_time) return false
    return dayjs(p.end_time).date() === day
  })
})

const hasCalendarSelection = computed(() => {
  if (viewMode.value === 'month') return expandedMonth.value !== null
  if (viewMode.value === 'day') return expandedDay.value !== null
  return false
})

const filteredListTitle = computed(() => {
  if (viewMode.value === 'month' && expandedMonth.value !== null) {
    return t('plan.filtered_list_month', { year: yearSelect.value, month: expandedMonth.value })
  }
  if (viewMode.value === 'day' && expandedDay.value !== null) {
    return t('plan.filtered_list_day', { year: yearSelect.value, dayMonth: dayMonthSelect.value, day: expandedDay.value })
  }
  return ''
})

const displayedFilteredPlans = computed(() => {
  if (viewMode.value === 'month' && expandedMonth.value !== null) {
    return monthPlanList.value[expandedMonth.value] ?? []
  }
  if (viewMode.value === 'day' && expandedDay.value !== null) {
    return plansForExpandedDay.value
  }
  return []
})

const isFilteredListLoading = computed(() => {
  if (viewMode.value === 'month' && expandedMonth.value !== null) {
    return monthPlanLoading.value[expandedMonth.value] ?? false
  }
  if (viewMode.value === 'day' && expandedDay.value !== null) {
    return monthPlanLoading.value[dayMonthSelect.value] ?? false
  }
  return false
})

const activeDisplayPlans = computed(() => {
  if (hasCalendarSelection.value) return displayedFilteredPlans.value
  return planList.value
})

const isListLoading = computed(() => {
  if (hasCalendarSelection.value) return isFilteredListLoading.value
  return isLoading.value
})

const imageParams = computed(() => configStore.config?.image_params || '')

// 计划列表数据
const planList = ref<PlanList[]>([])
const page = ref(1)
const pageSize = ref(20)
const total = ref(0)
const isLoading = ref(false)
const isLoadingMore = ref(false)
const expandedPlans = ref<Set<number>>(new Set())
const statistics = ref<{
  total_plan?: number
  is_complete?: number
  have_money?: number
  need_money?: number
} | null>(null)

/** 接口未返回 statistics 时用列表汇总兜底，避免切到「统计」白屏 */
const buildStatisticsFromPlans = (plans: PlanList[]) => {
  let have_money = 0
  let need_money = 0
  let is_complete = 0
  for (const plan of plans) {
    have_money += Number(plan.have_money) || 0
    need_money += Number(plan.need_money) || 0
    if (Number(plan.is_complete) === 1) is_complete += 1
  }
  return {
    total_plan: total.value || plans.length,
    is_complete,
    have_money,
    need_money
  }
}

const displayStatistics = computed(() => {
  if (statistics.value) return statistics.value
  if (planList.value.length > 0 || total.value > 0) {
    return buildStatisticsFromPlans(planList.value)
  }
  return {
    total_plan: 0,
    is_complete: 0,
    have_money: 0,
    need_money: 0
  }
})

const remainMoney = computed(() => {
  const need = displayStatistics.value?.need_money || 0
  const have = displayStatistics.value?.have_money || 0
  return Math.max(0, need - have)
})

const pulseRows = computed(() => {
  const totalPlan = displayStatistics.value?.total_plan || 0
  const complete = displayStatistics.value?.is_complete || 0
  const have = displayStatistics.value?.have_money || 0
  const need = displayStatistics.value?.need_money || 0
  const remain = Math.max(0, need - have)
  const completeRate = totalPlan > 0 ? Math.min(100, Math.round((complete / totalPlan) * 100)) : 0
  const moneyRate = need > 0 ? Math.min(100, Math.round((have / need) * 100)) : 0
  const remainRate = need > 0 ? Math.min(100, Math.round((remain / need) * 100)) : 0
  const pending = Math.max(0, totalPlan - complete)
  const pendingRate = totalPlan > 0 ? Math.min(100, Math.round((pending / totalPlan) * 100)) : 0
  const toDec = (n: number) => `.${String(Math.min(99, Math.round(n))).padStart(2, '0')}`

  return [
    { label: t('plan.pulse_rate_complete'), percent: completeRate, display: toDec(completeRate) },
    { label: t('plan.pulse_rate_money'), percent: moneyRate, display: toDec(moneyRate) },
    { label: t('plan.pulse_rate_pending'), percent: pendingRate, display: toDec(pendingRate) },
    { label: t('plan.pulse_rate_remain'), percent: remainRate, display: toDec(remainRate) }
  ]
})

// 编辑相关
const editPlanData = ref<PlanList | null>(null)

// 删除相关
const deleteModal = ref(false)
const deleteId = ref<number | null>(null)
const deleteLoading = ref(false)

// 完成相关
const completeModal = ref(false)
const completeId = ref<number | null>(null)
const completeLoading = ref(false)

// 添加金额相关
const addLoading = ref(false)

// 关联服饰相关
const planForClothes = ref<PlanList | null>(null)
const linkClothesLoading = ref(false)

// 封面预览（完整 URL 列表）
const coverPreview = ref<string[]>([])
const coverLightboxVisible = ref(false)

// 订阅通知：邮件 email_notice；支持的 iOS 另有 App 推送 push_notice
const readMessageConfigBool = (key: string) => {
  const mc = userStore.user?.message_config
  if (mc && typeof mc === 'object') {
    return (mc as Record<string, boolean>)[key] === true
  }
  return false
}
const emailNotice = ref(readMessageConfigBool('email_notice'))
const pushNotice = ref(readMessageConfigBool('push_notice'))
const showEmailModal = ref(false)
const showPushTypeModal = ref(false)
const pickEmailPush = ref(true)
const pickAppPush = ref(true)
const pushTypeSaving = ref(false)
const notifySaving = ref(false)
const capabilityTick = ref(0)
/** 邮箱绑定成功后要应用的推送偏好（支持 iOS 多选时） */
const pendingPushPrefs = ref<{ email: boolean; app: boolean } | null>(null)

const supportsAppPush = computed(() => {
  void capabilityTick.value
  return canUseNativeTailNotify()
})
const notifyMasterOn = computed(() =>
  supportsAppPush.value
    ? emailNotice.value || pushNotice.value
    : emailNotice.value,
)

const mergeMessageConfig = (patch: Record<string, unknown>) => ({
  ...((userStore.user?.message_config as Record<string, unknown>) || {}),
  ...patch,
})

const syncNoticeFromUser = () => {
  emailNotice.value = readMessageConfigBool('email_notice')
  pushNotice.value = readMessageConfigBool('push_notice')
}

const setEmailNotice = async (value: boolean) => {
  await userStore.updateUserInfo({
    message_config: mergeMessageConfig({ email_notice: value }),
  })
  emailNotice.value = value
}

const patchLocalPushNotice = (enabled: boolean) => {
  const currentUser = userStore.user
  if (currentUser && typeof currentUser === 'object') {
    const mc = {
      ...((currentUser.message_config as Record<string, unknown>) || {}),
      push_notice: enabled,
    }
    ;(currentUser as { message_config?: Record<string, unknown> }).message_config = mc
  }
  pushNotice.value = enabled
}

const applyAppPush = async (enabled: boolean): Promise<TailNotifyStatus | null> => {
  if (!supportsAppPush.value) return null
  const result = await setTailNotify(enabled, { openSettingsIfDenied: enabled })
  const next = typeof result.enabled === 'boolean' ? result.enabled : enabled
  // 原生侧已落库并 refreshProfile；H5 userStore 需本地对齐，避免被旧 config 盖回
  patchLocalPushNotice(next)
  return result
}

const handleEmailOnlyToggle = async (value: boolean) => {
  if (value) {
    const currentUser = userStore.user
    if (!currentUser?.email) {
      showEmailModal.value = true
      return
    }
    try {
      notifySaving.value = true
      await setEmailNotice(true)
      toast.add({
        title: t('plan.subscribe_on'),
        icon: 'i-heroicons-check-circle',
        color: 'green',
      })
    } catch (error) {
      console.error('保存订阅状态失败:', error)
      syncNoticeFromUser()
      toast.add({
        title: t('plan.subscribe_save_failed'),
        description: error instanceof Error ? error.message : t('plan.unknown_error'),
        icon: 'i-heroicons-x-circle',
        color: 'red',
      })
    } finally {
      notifySaving.value = false
    }
    return
  }
  try {
    notifySaving.value = true
    await setEmailNotice(false)
    toast.add({
      title: t('plan.subscribe_off'),
      icon: 'i-heroicons-information-circle',
      color: 'gray',
    })
  } catch (error) {
    console.error('保存订阅状态失败:', error)
    syncNoticeFromUser()
    toast.add({
      title: t('plan.subscribe_save_failed'),
      description: error instanceof Error ? error.message : t('plan.unknown_error'),
      icon: 'i-heroicons-x-circle',
      color: 'red',
    })
  } finally {
    notifySaving.value = false
  }
}

/** 总开关：支持的 iOS 开→选方式；关→邮件+App 都关。其它端仍只走邮件 */
const handleNotifyMasterToggle = async (wantOn: boolean) => {
  if (notifySaving.value || pushTypeSaving.value) return
  if (!supportsAppPush.value) {
    await handleEmailOnlyToggle(wantOn)
    return
  }
  if (wantOn) {
    const noneOn = !emailNotice.value && !pushNotice.value
    pickEmailPush.value = noneOn ? true : emailNotice.value
    pickAppPush.value = noneOn ? true : pushNotice.value
    showPushTypeModal.value = true
    return
  }
  try {
    notifySaving.value = true
    if (emailNotice.value) await setEmailNotice(false)
    if (pushNotice.value) await applyAppPush(false)
    toast.add({
      title: t('plan.push_subscribe_off'),
      icon: 'i-heroicons-information-circle',
      color: 'gray',
    })
  } catch (error) {
    console.error('关闭推送失败:', error)
    syncNoticeFromUser()
    toast.add({
      title: t('plan.subscribe_save_failed'),
      description: error instanceof Error ? error.message : t('plan.unknown_error'),
      icon: 'i-heroicons-x-circle',
      color: 'red',
    })
  } finally {
    notifySaving.value = false
  }
}

const applyPushPrefs = async (prefs: { email: boolean; app: boolean }) => {
  if (prefs.email !== emailNotice.value) {
    await setEmailNotice(prefs.email)
  }
  if (prefs.app !== pushNotice.value) {
    const result = await applyAppPush(prefs.app)
    if (result?.code === 'system_denied') {
      toast.add({
        title: t('plan.push_app_denied'),
        description: t('plan.push_app_denied_hint'),
        icon: 'i-heroicons-exclamation-triangle',
        color: 'orange',
      })
      return
    }
  }
  toast.add({
    title: prefs.email || prefs.app ? t('plan.push_subscribe_on') : t('plan.push_subscribe_off'),
    icon: 'i-heroicons-check-circle',
    color: 'green',
  })
}

const confirmPushType = async () => {
  if (!pickEmailPush.value && !pickAppPush.value) {
    toast.add({
      title: t('plan.push_type_required'),
      icon: 'i-heroicons-exclamation-circle',
      color: 'red',
    })
    return
  }
  const prefs = { email: pickEmailPush.value, app: pickAppPush.value }
  if (prefs.email && !userStore.user?.email) {
    pendingPushPrefs.value = prefs
    showPushTypeModal.value = false
    showEmailModal.value = true
    return
  }
  try {
    pushTypeSaving.value = true
    await applyPushPrefs(prefs)
    showPushTypeModal.value = false
  } catch (error) {
    console.error('保存推送偏好失败:', error)
    syncNoticeFromUser()
    toast.add({
      title: t('plan.subscribe_save_failed'),
      description: error instanceof Error ? error.message : t('plan.unknown_error'),
      icon: 'i-heroicons-x-circle',
      color: 'red',
    })
  } finally {
    pushTypeSaving.value = false
  }
}

// 邮箱绑定成功回调
const handleEmailBindSuccess = async () => {
  try {
    const pending = pendingPushPrefs.value
    pendingPushPrefs.value = null
    if (pending) {
      notifySaving.value = true
      await applyPushPrefs({ ...pending, email: true })
      return
    }
    const currentUser = userStore.user
    if (currentUser?.email && !emailNotice.value) {
      await setEmailNotice(true)
      toast.add({
        title: t('plan.subscribe_on'),
        icon: 'i-heroicons-check-circle',
        color: 'green',
      })
    }
  } catch (error) {
    console.error('保存订阅状态失败:', error)
  } finally {
    notifySaving.value = false
  }
}

// 是否有更多数据
const hasMore = computed(() => {
  return planList.value.length < total.value
})

// 检查是否有子计划
const hasChildren = (item: PlanList): boolean => {
  return !!(item.plan_list && item.plan_list.length > 0)
}

// 检查是否展开
const isExpanded = (planId: number | undefined): boolean => {
  if (!planId) return false
  return expandedPlans.value.has(planId)
}

// 格式化日期
const formatDate = (date: Date | string | undefined): string => {
  if (!date) return ''
  try {
    return dayjs(date).format('YYYY-MM-DD')
  } catch {
    return String(date)
  }
}

// 格式化金额
const formatMoney = (money: number | undefined): string => {
  if (money === undefined || money === null) return '0'
  return Number(money).toLocaleString('zh-CN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2
  })
}

// 计算进度百分比
const getProgress = (item: PlanList): number => {
  const needMoney = item.need_money || 0
  const haveMoney = item.have_money || 0
  if (needMoney === 0) return 0
  const progress = (haveMoney / needMoney) * 100
  return Math.min(Math.max(Math.round(progress), 0), 100)
}

// 获取计划列表
const fetchPlanList = async (isLoadMore = false, force = false) => {
  if (!force && (isLoading.value || isLoadingMore.value)) return
  
  if (isLoadMore) {
    isLoadingMore.value = true
  } else {
    isLoading.value = true
    page.value = 1
  }
  
  try {
    const response = await getPlanList({
      page: page.value,
      pageSize: pageSize.value
    })
    
    // 只显示顶级计划（parent_id 为空或0的计划）
    const topLevelPlans = response.rows.filter((plan: PlanList) => !plan.parent_id || plan.parent_id === 0)

    const nextExpanded = isLoadMore ? new Set(expandedPlans.value) : new Set<number>()
    for (const plan of topLevelPlans) {
      if (plan.list_id && hasChildren(plan)) {
        nextExpanded.add(plan.list_id)
      }
    }
    expandedPlans.value = nextExpanded

    if (isLoadMore) {
      planList.value = [...planList.value, ...topLevelPlans]
    } else {
      planList.value = topLevelPlans
    }
    
    total.value = response.count
    page.value += 1
    
    // 尝试从响应中获取统计数据；没有则用列表兜底，保证「统计」tab 可渲染
    const responseWithStats = response as PaginationResponse<PlanList> & { statistics?: typeof statistics.value }
    if (responseWithStats.statistics) {
      statistics.value = responseWithStats.statistics
    } else if (!isLoadMore) {
      statistics.value = buildStatisticsFromPlans(topLevelPlans)
    }
  } catch (error) {
    console.error('获取计划列表失败:', error)
    toast.add({
      title: t('plan.fetch_list_failed'),
      icon: 'i-heroicons-exclamation-circle',
      color: 'red'
    })
  } finally {
    isLoading.value = false
    isLoadingMore.value = false
  }
}

// 加载更多
const loadMore = () => {
  if (hasMore.value && !isLoading.value && !isLoadingMore.value) {
    fetchPlanList(true)
  }
}

const emptyPeriodMoney = (): PeriodMoneySummary => ({
  total_money: 0,
  have_money: 0,
  unpaid_money: 0
})

const aggregatePlansMoney = (plans: PlanList[]): PeriodMoneySummary => {
  const summary = emptyPeriodMoney()
  for (const plan of plans) {
    const need = Number(plan.need_money) || 0
    const have = Number(plan.have_money) || 0
    summary.total_money += need
    summary.have_money += have
    if (plan.is_complete !== 1) {
      summary.unpaid_money += Math.max(need - have, 0)
    }
  }
  return summary
}

const selectedPeriodMoneySummary = computed((): PeriodMoneySummary | null => {
  if (!hasCalendarSelection.value) return null

  if (!isFilteredListLoading.value) {
    return aggregatePlansMoney(displayedFilteredPlans.value)
  }

  if (viewMode.value === 'month' && expandedMonth.value !== null) {
    const item = all12Months.value.find((m) => m.month === expandedMonth.value)
    if (item) {
      return {
        total_money: item.total_money,
        have_money: item.have_money,
        unpaid_money: item.unpaid_money
      }
    }
  }

  if (viewMode.value === 'day' && expandedDay.value !== null) {
    const item = allDaysInMonth.value.find((d) => d.day === expandedDay.value)
    if (item) {
      return {
        total_money: item.total_money,
        have_money: item.have_money,
        unpaid_money: item.unpaid_money
      }
    }
  }

  return emptyPeriodMoney()
})

const hasApiMoneyBreakdown = (items: PlanPeriodMoneyTotal[] | null | undefined) =>
  Array.isArray(items) && items.some((item) => item.have_money != null || item.unpaid_money != null)

const buildMonthTotals = (apiTotals: PlanPeriodMoneyTotal[] | null | undefined): PeriodMoneySummary[] => {
  const safeTotals = Array.isArray(apiTotals) ? apiTotals : []
  const apiMap = Object.fromEntries(safeTotals.map((item) => [item.month, item]))
  const useApiBreakdown = hasApiMoneyBreakdown(safeTotals)

  return Array.from({ length: 12 }, (_, index) => {
    const month = index + 1
    const api = apiMap[month]
    const aggregated = aggregatePlansMoney(monthPlanList.value[month] || [])

    return {
      month,
      total_money: api?.total_money ?? aggregated.total_money,
      have_money: useApiBreakdown && api?.have_money != null ? api.have_money : aggregated.have_money,
      unpaid_money: useApiBreakdown && api?.unpaid_money != null ? api.unpaid_money : aggregated.unpaid_money
    }
  })
}

const buildDayTotals = (
  apiTotals: PlanPeriodMoneyTotal[] | null | undefined,
  month: number,
  year: number
): PeriodMoneySummary[] => {
  const safeTotals = Array.isArray(apiTotals) ? apiTotals : []
  const apiMap = Object.fromEntries(safeTotals.map((item) => [item.day, item]))
  const useApiBreakdown = hasApiMoneyBreakdown(safeTotals)
  const dayMap: Record<number, PeriodMoneySummary> = {}

  for (const plan of monthPlanList.value[month] || []) {
    if (!plan.end_time) continue
    const end = dayjs(plan.end_time)
    if (end.year() !== year || end.month() + 1 !== month) continue

    const day = end.date()
    if (!dayMap[day]) dayMap[day] = emptyPeriodMoney()

    const need = Number(plan.need_money) || 0
    const have = Number(plan.have_money) || 0
    dayMap[day].total_money += need
    dayMap[day].have_money += have
    if (plan.is_complete !== 1) {
      dayMap[day].unpaid_money += Math.max(need - have, 0)
    }
  }

  const daysCount = new Date(year, month, 0).getDate()
  return Array.from({ length: daysCount }, (_, index) => {
    const day = index + 1
    const api = apiMap[day]
    const aggregated = dayMap[day] || emptyPeriodMoney()

    return {
      day,
      total_money: api?.total_money ?? aggregated.total_money,
      have_money: useApiBreakdown && api?.have_money != null ? api.have_money : aggregated.have_money,
      unpaid_money: useApiBreakdown && api?.unpaid_money != null ? api.unpaid_money : aggregated.unpaid_money
    }
  })
}

/** 将全年计划按 end_time 月份分组（缺月补空数组） */
const groupPlansByMonth = (list: PlanList[], year: number): Record<number, PlanList[]> => {
  const grouped: Record<number, PlanList[]> = {}
  for (let month = 1; month <= 12; month++) {
    grouped[month] = []
  }
  for (const plan of list) {
    if (!plan.end_time) continue
    const end = dayjs(plan.end_time)
    if (end.year() !== year) continue
    const month = end.month() + 1
    if (month < 1 || month > 12) continue
    grouped[month].push(plan)
  }
  return grouped
}

/** 一次按年拉取 12 个月计划，避免 byMonth 打 12 次 */
const ensureYearMonthPlansLoaded = async (force = false) => {
  const months = Array.from({ length: 12 }, (_, index) => index + 1)
  const allLoaded = months.every((month) => !!monthPlanList.value[month])
  if (!force && allLoaded) return

  for (const month of months) {
    if (force || !monthPlanList.value[month]) {
      monthPlanLoading.value[month] = true
    }
  }

  try {
    const list = await getPlanListByMonth({ year: yearSelect.value })
    const grouped = groupPlansByMonth(list, yearSelect.value)
    for (const month of months) {
      if (force || !monthPlanList.value[month]) {
        monthPlanList.value[month] = grouped[month] || []
      }
    }
  } catch (error) {
    console.error('获取年度计划失败:', error)
    for (const month of months) {
      if (force || !monthPlanList.value[month]) {
        monthPlanList.value[month] = []
      }
    }
    toast.add({ title: t('plan.fetch_year_plans_failed'), icon: 'i-heroicons-exclamation-circle', color: 'red' })
  } finally {
    for (const month of months) {
      monthPlanLoading.value[month] = false
    }
  }
}

// 按年汇总（多年度，统一接口 totalByYears）
const fetchYearsTotal = async () => {
  yearsTotalLoading.value = true
  try {
    const startYear = yearRangeStart.value
    const endYear = yearRangeStart.value + 5
    const apiTotals = await getPlanTotalByYears({
      start_year: startYear,
      end_year: endYear
    })
    const map: Record<number, PeriodMoneySummary> = {}
    for (let year = startYear; year <= endYear; year++) {
      map[year] = emptyPeriodMoney()
    }
    for (const item of apiTotals || []) {
      const year = Number(item.year)
      if (!Number.isFinite(year)) continue
      map[year] = {
        year,
        total_money: Number(item.total_money) || 0,
        have_money: Number(item.have_money) || 0,
        unpaid_money: Number(item.unpaid_money) || 0
      }
      if (
        map[year].total_money > 0
        && map[year].have_money === 0
        && map[year].unpaid_money === 0
      ) {
        map[year].unpaid_money = map[year].total_money
      }
    }
    yearsTotalsMap.value = map
  } catch (error) {
    console.error('获取年统计失败:', error)
    toast.add({
      title: t('plan.fetch_years_stats_failed'),
      description: t('plan.fetch_years_stats_hint'),
      icon: 'i-heroicons-exclamation-circle',
      color: 'red'
    })
    yearsTotalsMap.value = {}
  } finally {
    yearsTotalLoading.value = false
  }
}

// 按年汇总（月度）
const fetchYearTotal = async (options?: { preserveSelection?: boolean; forcePlans?: boolean }) => {
  monthTotalLoading.value = true
  try {
    if (!options?.preserveSelection) {
      expandedMonth.value = null
      monthPlanList.value = {}
    }

    const apiTotals = await getPlanTotalByYear({ year: yearSelect.value })
    const shouldReloadPlans = options?.forcePlans || !hasApiMoneyBreakdown(apiTotals)
    if (shouldReloadPlans) {
      await ensureYearMonthPlansLoaded(options?.forcePlans ?? !options?.preserveSelection)
    }
    monthTotals.value = buildMonthTotals(apiTotals)
  } catch (error) {
    console.error('获取年度汇总失败:', error)
    toast.add({ title: t('plan.fetch_year_total_failed'), icon: 'i-heroicons-exclamation-circle', color: 'red' })
  } finally {
    monthTotalLoading.value = false
  }
}

// 加载某月计划列表（日视图 / 展开单月仍按月请求）
const loadMonthPlans = async (month: number, force = false) => {
  if (!force && monthPlanList.value[month]) return
  monthPlanLoading.value[month] = true
  try {
    const list = await getPlanListByMonth({ year: yearSelect.value, month })
    monthPlanList.value[month] = list
  } catch (error) {
    console.error('获取月度计划失败:', error)
    monthPlanList.value[month] = []
    toast.add({ title: t('plan.fetch_month_plans_failed'), icon: 'i-heroicons-exclamation-circle', color: 'red' })
  } finally {
    monthPlanLoading.value[month] = false
  }
}

// 切换月份选中
const toggleMonthExpand = async (month: number) => {
  if (expandedMonth.value === month) {
    expandedMonth.value = null
    return
  }
  expandedMonth.value = month
  dayMonthSelect.value = month
  if (!monthPlanList.value[month]) {
    await loadMonthPlans(month)
  }
}

// 按日视图
const fetchDayTotal = async (options?: { preserveSelection?: boolean; forcePlans?: boolean }) => {
  dayTotalLoading.value = true
  try {
    const month = dayMonthSelect.value
    if (!options?.preserveSelection) {
      expandedDay.value = null
      delete monthPlanList.value[month]
    }

    const apiTotals = await getPlanTotalByDay({ year: yearSelect.value, month })
    const shouldReloadPlans = options?.forcePlans || !hasApiMoneyBreakdown(apiTotals)
    if (shouldReloadPlans) {
      await loadMonthPlans(month, options?.forcePlans ?? !options?.preserveSelection)
    }
    dayTotals.value = buildDayTotals(apiTotals, month, yearSelect.value)
  } catch (error) {
    console.error('获取日度汇总失败:', error)
    toast.add({ title: t('plan.fetch_day_total_failed'), icon: 'i-heroicons-exclamation-circle', color: 'red' })
  } finally {
    dayTotalLoading.value = false
  }
}

const toggleDayExpand = async (day: number) => {
  if (expandedDay.value === day) {
    expandedDay.value = null
    return
  }
  expandedDay.value = day
  const month = dayMonthSelect.value
  if (!monthPlanList.value[month]) {
    await loadMonthPlans(month)
  }
}

// 刷新当前选中的月份/日期计划列表
const refreshFilteredPlans = async () => {
  if (viewMode.value === 'month' && expandedMonth.value) {
    await loadMonthPlans(expandedMonth.value, true)
  } else if (viewMode.value === 'day' && expandedDay.value !== null) {
    await loadMonthPlans(dayMonthSelect.value, true)
  }
}

const mergePlanUpdate = (existing: PlanList, updated: PlanList): PlanList => ({
  ...existing,
  ...updated,
  plan_list: updated.plan_list ?? existing.plan_list,
  parent_plan: updated.parent_plan
    ? { ...existing.parent_plan, ...updated.parent_plan }
    : existing.parent_plan
})

const findPlanById = (plans: PlanList[], listId: number): PlanList | undefined => {
  for (const plan of plans) {
    if (plan.list_id === listId) return plan
    if (plan.plan_list?.length) {
      const found = findPlanById(plan.plan_list, listId)
      if (found) return found
    }
  }
  return undefined
}

const findPlanByIdInAll = (listId: number): PlanList | undefined => {
  const inMain = findPlanById(planList.value, listId)
  if (inMain) return inMain
  for (const plans of Object.values(monthPlanList.value)) {
    const found = plans.find((plan) => plan.list_id === listId)
    if (found) return found
  }
  return undefined
}

const findParentIdByChildId = (listId: number): number | undefined => {
  for (const plan of planList.value) {
    if (plan.plan_list?.some((child) => child.list_id === listId)) {
      return plan.list_id
    }
  }
  return undefined
}

const resolveParentId = (listId: number, updated?: PlanList): number | undefined => {
  if (updated?.parent_id && Number(updated.parent_id) > 0) return updated.parent_id
  if (updated?.parent_plan?.list_id) return updated.parent_plan.list_id

  const local = findPlanByIdInAll(listId)
  if (local?.parent_id && Number(local.parent_id) > 0) return local.parent_id
  if (local?.parent_plan?.list_id) return local.parent_plan.list_id

  return findParentIdByChildId(listId)
}

const isPlanComplete = (plan: PlanList) => Number(plan.is_complete) === 1

const getChildMoneyContribution = (child: PlanList) => {
  const need = Number(child.need_money) || 0
  const have = Number(child.have_money) || 0
  if (isPlanComplete(child)) {
    return { have: need > 0 ? need : have, need }
  }
  return { have, need }
}

const collectSiblingPlans = (parentId: number): PlanList[] => {
  const parent = findPlanById(planList.value, parentId)
  if (parent?.plan_list?.length) {
    return parent.plan_list
  }

  const siblings: PlanList[] = []
  for (const plans of Object.values(monthPlanList.value)) {
    for (const plan of plans) {
      if (plan.parent_id === parentId || plan.parent_plan?.list_id === parentId) {
        siblings.push(plan)
      }
    }
  }
  return siblings
}

const deriveParentSummary = (
  parent: PlanList,
  apiSummary?: ParentPlanSummary
): ParentPlanSummary & { is_complete?: number } => {
  const children = parent.plan_list?.length
    ? parent.plan_list
    : (parent.list_id ? collectSiblingPlans(parent.list_id) : [])
  let aggregatedHave = 0
  let aggregatedNeed = 0
  for (const child of children) {
    const contribution = getChildMoneyContribution(child)
    aggregatedHave += contribution.have
    aggregatedNeed += contribution.need
  }
  const allComplete = children.length > 0 && children.every(isPlanComplete)

  return {
    list_id: parent.list_id,
    plan_name: apiSummary?.plan_name ?? parent.plan_name ?? children[0]?.parent_plan?.plan_name,
    plan_cover: apiSummary?.plan_cover ?? parent.plan_cover ?? children[0]?.parent_plan?.plan_cover,
    end_time: apiSummary?.end_time ?? parent.end_time ?? children[0]?.parent_plan?.end_time,
    have_money: apiSummary?.have_money ?? aggregatedHave,
    need_money: apiSummary?.need_money ?? aggregatedNeed,
    is_complete: allComplete ? 1 : 0
  }
}

const deriveParentSummaryFromSiblings = (
  parentId: number,
  apiSummary?: ParentPlanSummary
): ParentPlanSummary & { is_complete?: number } => {
  const siblings = collectSiblingPlans(parentId)
  let aggregatedHave = 0
  let aggregatedNeed = 0
  for (const child of siblings) {
    const contribution = getChildMoneyContribution(child)
    aggregatedHave += contribution.have
    aggregatedNeed += contribution.need
  }
  const allComplete = siblings.length > 0 && siblings.every(isPlanComplete)
  const sampleParentPlan = siblings[0]?.parent_plan

  return {
    list_id: parentId,
    plan_name: apiSummary?.plan_name ?? sampleParentPlan?.plan_name,
    plan_cover: apiSummary?.plan_cover ?? sampleParentPlan?.plan_cover,
    end_time: apiSummary?.end_time ?? sampleParentPlan?.end_time,
    have_money: apiSummary?.have_money ?? aggregatedHave,
    need_money: apiSummary?.need_money ?? aggregatedNeed,
    is_complete: allComplete ? 1 : 0
  }
}

const applyParentSummaryToMonthLists = (
  parentId: number,
  summary: ParentPlanSummary & { is_complete?: number }
) => {
  const nextMonthPlanList: Record<number, PlanList[]> = {}
  for (const [monthKey, plans] of Object.entries(monthPlanList.value)) {
    nextMonthPlanList[Number(monthKey)] = plans.map((plan) => {
      if (plan.parent_id !== parentId && plan.parent_plan?.list_id !== parentId) return plan
      return {
        ...plan,
        parent_plan: {
          ...plan.parent_plan,
          ...summary,
          list_id: parentId
        }
      }
    })
  }
  monthPlanList.value = nextMonthPlanList
}

/** 子计划变更后，同步母计划金额与完成状态 */
const syncParentPlanState = (parentId: number, apiSummary?: ParentPlanSummary) => {
  const parentInList = findPlanById(planList.value, parentId)
  const summary = parentInList
    ? deriveParentSummary(parentInList, apiSummary)
    : deriveParentSummaryFromSiblings(parentId, apiSummary)

  if (parentInList) {
    applyPlanPatch(parentId, (parent) => ({
      ...parent,
      have_money: summary.have_money,
      need_money: summary.need_money,
      is_complete: summary.is_complete,
      plan_list: parent.plan_list
    }))
  }

  applyParentSummaryToMonthLists(parentId, summary)
}

const syncParentAfterChildMutation = (childId: number, updated?: PlanList) => {
  const parentId = resolveParentId(childId, updated)
  if (!parentId) return
  syncParentPlanState(parentId, updated?.parent_plan)
}

const patchPlanById = (
  plans: PlanList[],
  listId: number,
  updater: (plan: PlanList) => PlanList
): PlanList[] => {
  let changed = false
  const next = plans.map((plan) => {
    if (plan.list_id === listId) {
      changed = true
      return updater(plan)
    }
    if (plan.plan_list?.length) {
      const nextChildren = patchPlanById(plan.plan_list, listId, updater)
      if (nextChildren !== plan.plan_list) {
        changed = true
        return { ...plan, plan_list: nextChildren }
      }
    }
    return plan
  })
  return changed ? next : plans
}

const removePlanById = (plans: PlanList[], listId: number): PlanList[] => {
  const filtered = plans.filter((plan) => plan.list_id !== listId)
  if (filtered.length !== plans.length) return filtered

  let changed = false
  const next = plans.map((plan) => {
    if (!plan.plan_list?.length) return plan
    const nextChildren = removePlanById(plan.plan_list, listId)
    if (nextChildren !== plan.plan_list) {
      changed = true
      return { ...plan, plan_list: nextChildren }
    }
    return plan
  })
  return changed ? next : plans
}

/** 就地更新各列表中的计划项，避免整页重载 */
const applyPlanPatch = (listId: number, updater: (plan: PlanList) => PlanList) => {
  planList.value = patchPlanById(planList.value, listId, updater)

  const nextMonthPlanList: Record<number, PlanList[]> = { ...monthPlanList.value }
  for (const [monthKey, plans] of Object.entries(monthPlanList.value)) {
    nextMonthPlanList[Number(monthKey)] = patchPlanById(plans, listId, updater)
  }
  monthPlanList.value = nextMonthPlanList
}

/** 就地移除计划项 */
const applyPlanRemoval = (listId: number) => {
  const wasTopLevel = planList.value.some((plan) => plan.list_id === listId)
  planList.value = removePlanById(planList.value, listId)

  const nextMonthPlanList: Record<number, PlanList[]> = { ...monthPlanList.value }
  for (const [monthKey, plans] of Object.entries(monthPlanList.value)) {
    nextMonthPlanList[Number(monthKey)] = removePlanById(plans, listId)
  }
  monthPlanList.value = nextMonthPlanList

  if (wasTopLevel && total.value > 0) total.value -= 1
}

/** 静默刷新日历汇总，不触发 loading 态 */
const syncCalendarTotalsSilently = async () => {
  if (viewMode.value === 'all') return

  try {
    if (viewMode.value === 'month') {
      const apiTotals = await getPlanTotalByYear({ year: yearSelect.value })
      monthTotals.value = buildMonthTotals(apiTotals)
    } else if (viewMode.value === 'day') {
      const month = dayMonthSelect.value
      const apiTotals = await getPlanTotalByDay({ year: yearSelect.value, month })
      dayTotals.value = buildDayTotals(apiTotals, month, yearSelect.value)
    }
  } catch (error) {
    console.error('同步日历汇总失败:', error)
  }
}

const bumpStatistics = (patch: Partial<{ total_plan: number; is_complete: number; have_money: number; need_money: number }>) => {
  const base = statistics.value ?? displayStatistics.value
  statistics.value = {
    total_plan: patch.total_plan ?? base.total_plan,
    is_complete: patch.is_complete ?? base.is_complete,
    have_money: patch.have_money ?? base.have_money,
    need_money: patch.need_money ?? base.need_money
  }
}

// 操作后刷新日历汇总与列表（先汇总后列表，避免读到旧缓存）
const refreshAfterMutation = async () => {
  const preserveSelection = hasCalendarSelection.value

  if (viewMode.value === 'all') {
    await Promise.all([
      fetchPlanList(false, true),
      fetchYearsTotal()
    ])
    return
  }

  if (viewMode.value === 'month') {
    await fetchYearTotal({ preserveSelection, forcePlans: true })
  } else if (viewMode.value === 'day') {
    await fetchDayTotal({ preserveSelection, forcePlans: true })
  }

  if (!hasCalendarSelection.value) {
    await fetchPlanList(false, true)
  } else {
    await refreshFilteredPlans()
  }
}

// 切换视图，避免重复请求
const switchViewMode = (mode: 'all' | 'month' | 'day') => {
  if (viewMode.value === mode) return
  viewMode.value = mode

  const tasks: Promise<unknown>[] = []
  if (mode === 'month') {
    tasks.push(fetchYearTotal())
    if (!hasCalendarSelection.value && planList.value.length === 0) {
      tasks.push(fetchPlanList())
    }
  } else if (mode === 'day') {
    tasks.push(fetchDayTotal())
    if (!hasCalendarSelection.value && planList.value.length === 0) {
      tasks.push(fetchPlanList())
    }
  } else {
    tasks.push(fetchYearsTotal())
    // 统计页依赖列表汇总；强制拉一次，避免第一次切入白屏
    tasks.push(fetchPlanList(false, true))
  }

  if (tasks.length) void Promise.all(tasks)
}

// 切换展开/折叠
const toggleExpand = (planId: number | undefined) => {
  if (!planId) return
  const next = new Set(expandedPlans.value)
  if (next.has(planId)) next.delete(planId)
  else next.add(planId)
  expandedPlans.value = next
}

// 滚动到统计区域
const statisticsRef = ref<HTMLElement | null>(null)
const scrollToStatistics = () => {
  statisticsRef.value?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

async function ensurePlanEditor() {
  return waitForMountedRef({
    mounted: planEditorMounted,
    getRef: () => planAddEditRef.value,
    preload: loadPlanAddEdit,
  })
}

// 打开添加计划弹窗
const openAddPlan = async (event?: MouseEvent) => {
  editPlanData.value = null
  const editor = await ensurePlanEditor()
  await nextTick()
  editor.showModel(event)
}

// 编辑计划（先写入 planList 再打开弹窗，避免子组件读到旧 props）
const editPlan = async (item: PlanList) => {
  editPlanData.value = item
  const editor = await ensurePlanEditor()
  await nextTick()
  editor.showModel()
}

// 处理计划点击
const handlePlanClick = (item: PlanList) => {
  // 可以在这里添加跳转到计划详情页的逻辑
  console.log('点击计划:', item)
}

// 确认删除计划
const confirmDeletePlan = (id: number | undefined) => {
  if (!id) return
  deleteId.value = id
  deleteModal.value = true
}

// 执行删除
const handleDelete = async () => {
  if (!deleteId.value) return
  
  deleteLoading.value = true
  try {
    await deletePlanList({ list_id: deleteId.value })
    toast.add({
      title: t('plan.delete_success'),
      icon: 'i-heroicons-check-circle',
      color: 'green'
    })
    const removedId = deleteId.value
    deleteModal.value = false
    deleteId.value = null
    applyPlanRemoval(removedId)
    bumpStatistics({ total_plan: Math.max(0, (statistics.value?.total_plan || 1) - 1) })
    void syncCalendarTotalsSilently()
  } catch (error) {
    console.error('删除计划失败:', error)
    toast.add({
      title: t('plan.delete_failed'),
      icon: 'i-heroicons-exclamation-circle',
      color: 'red'
    })
  } finally {
    deleteLoading.value = false
  }
}

// 确认完成计划
const confirmCompletePlan = (id: number | undefined) => {
  if (!id) return
  completeId.value = id
  completeModal.value = true
}

// 执行完成
const handleComplete = async () => {
  if (!completeId.value) return
  
  completeLoading.value = true
  try {
    const updated = await planComplete({ list_id: completeId.value })
    toast.add({
      title: t('plan.complete_success'),
      icon: 'i-heroicons-check-circle',
      color: 'green'
    })
    const completedId = completeId.value
    completeModal.value = false
    completeId.value = null
    applyPlanPatch(completedId, (plan) => mergePlanUpdate(plan, { ...updated, is_complete: 1 }))
    syncParentAfterChildMutation(completedId, updated)
    bumpStatistics({ is_complete: (statistics.value?.is_complete || 0) + 1 })
    void syncCalendarTotalsSilently()
  } catch (error) {
    console.error('完成计划失败:', error)
    toast.add({
      title: t('plan.complete_failed'),
      icon: 'i-heroicons-exclamation-circle',
      color: 'red'
    })
  } finally {
    completeLoading.value = false
  }
}

// 添加/减少金额（money 为正加、为负减）
const addHaveMoney = async (id: number | undefined, money: number) => {
  if (!id || addLoading.value) return
  if (!money || money === 0) {
    toast.add({
      title: t('plan.invalid_amount'),
      icon: 'i-heroicons-exclamation-circle',
      color: 'orange'
    })
    return
  }

  addLoading.value = true
  try {
    const updated = await updatePlanMoney({ list_id: id, add_money: money })
    toast.add({
      title: money > 0 ? t('plan.add_money_success') : t('plan.reduce_money_success'),
      icon: 'i-heroicons-check-circle',
      color: 'green'
    })

    applyPlanPatch(id, (plan) => mergePlanUpdate(plan, updated))
    syncParentAfterChildMutation(id, updated)
    void syncCalendarTotalsSilently()
  } catch (error) {
    console.error('添加金额失败:', error)
    toast.add({
      title: t('plan.add_money_failed'),
      icon: 'i-heroicons-exclamation-circle',
      color: 'red'
    })
  } finally {
    addLoading.value = false
  }
}

// 显示封面预览（urls 为完整 URL 列表）
const showCover = (urls: string[] | string | undefined) => {
  const list = Array.isArray(urls) ? urls.filter(Boolean) : urls ? [urls] : []
  if (!list.length) return
  coverPreview.value = list
  coverLightboxVisible.value = true
}

// 跳转到衣物详情（Uni outerLink2 / 鸿蒙 Outlink / 浏览器新开）
const jumpToClothes = (clothes: WardrobeClothes | undefined) => {
  const clothesItem = clothes
  if (!clothesItem?.clothes_id) return

  const path = `/clothes/detail/${clothesItem.clothes_id}`
  const fullUrl = `https://lolitalibrary.com${path}`
  const isInUniApp =
    typeof window !== 'undefined' &&
    navigator.userAgent.includes('Html5Plus')

  if (isInUniApp && typeof uni !== 'undefined' && uni?.navigateTo) {
    uni.navigateTo({
      url: `/pages/common/outerLink2?url=${fullUrl}`,
      fail: () => console.warn('[plan] uni outer 服饰跳转失败', fullUrl),
    })
    return
  }
  if (port.value) {
    port.value.postMessage(
      JSON.stringify({
        type: 'jump',
        path: 'Outlink',
        params: { url: fullUrl },
      })
    )
    return
  }
  window.open(path, '_blank', 'noopener,noreferrer')
}

// 获取图片参数
const getImageParams = () => {
  return configStore.config?.image_params || ''
}

// 打开选择服饰弹框
const openClothesChoose = (item: PlanList) => {
  planForClothes.value = item
  wardrobeClothesChooseRef.value?.showModel()
}

/** 多选关联服饰到当前计划（跳过已关联） */
const handleClothesChooseMultiple = async (clothesList: WardrobeClothes[]) => {
  const plan = planForClothes.value
  if (!plan?.list_id || !clothesList.length || linkClothesLoading.value) return

  const existingIds = new Set(
    getWardrobeClothesList(plan)
      .map((c) => c.clothes_id)
      .filter((id): id is number => !!id)
  )
  const toLink = clothesList.filter(
    (c) => c.clothes_id && !existingIds.has(c.clothes_id)
  )
  if (!toLink.length) {
    toast.add({
      title: t('plan.link_already'),
      icon: 'i-heroicons-information-circle',
      color: 'orange'
    })
    return
  }

  linkClothesLoading.value = true
  let ok = 0
  let fail = 0
  try {
    for (const clothes of toLink) {
      try {
        await planListRelate({ list_id: plan.list_id!, clothes_id: clothes.clothes_id! })
        ok += 1
      } catch (error) {
        console.error('关联失败:', error)
        fail += 1
      }
    }
    if (ok > 0 && fail === 0) {
      toast.add({
        title: t('plan.link_success'),
        icon: 'i-heroicons-check-circle',
        color: 'green'
      })
    } else if (ok > 0 && fail > 0) {
      toast.add({
        title: t('plan.link_partial', { ok, fail }),
        icon: 'i-heroicons-exclamation-triangle',
        color: 'orange'
      })
    } else {
      toast.add({
        title: t('plan.link_failed'),
        icon: 'i-heroicons-exclamation-circle',
        color: 'red'
      })
    }
    planForClothes.value = null
    if (ok > 0) await refreshAfterMutation()
  } finally {
    linkClothesLoading.value = false
  }
}

/** plan_foreign.pk_type：服饰 */
const PK_TYPE_CLOTHES = 1

// 取消关联单件服饰（多关联时按件解除）
const handleUnlinkClothes = async (item: PlanList, clothes: WardrobeClothes) => {
  if (!item.list_id || !clothes?.clothes_id || linkClothesLoading.value) return
  linkClothesLoading.value = true
  try {
    await deletePlanForeign({
      list_id: item.list_id,
      pk_type: PK_TYPE_CLOTHES,
      pk_id: clothes.clothes_id,
    })
    toast.add({
      title: t('plan.unlink_success'),
      icon: 'i-heroicons-check-circle',
      color: 'green'
    })
    applyPlanPatch(item.list_id, (plan) => {
      const nextList = getWardrobeClothesList(plan).filter((c) => c.clothes_id !== clothes.clothes_id)
      return {
        ...plan,
        wardrobe_clothes_list: nextList,
        wardrobe_clothes: nextList[0],
        clothes_id: nextList[0]?.clothes_id,
      }
    })
  } catch (error) {
    console.error('取消关联失败:', error)
    toast.add({
      title: t('plan.unlink_failed'),
      icon: 'i-heroicons-exclamation-circle',
      color: 'red'
    })
  } finally {
    linkClothesLoading.value = false
  }
}

/** 获取计划全部关联服饰 */
const getWardrobeClothesList = (
  item: PlanList & { wardrobe_clothes?: WardrobeClothes | WardrobeClothes[]; wardrobe_clothes_list?: WardrobeClothes[] }
): WardrobeClothes[] => {
  if (Array.isArray(item.wardrobe_clothes_list) && item.wardrobe_clothes_list.length) {
    return item.wardrobe_clothes_list.filter((c) => !!c?.clothes_id)
  }
  if (item.wardrobe_clothes) {
    const clothes = Array.isArray(item.wardrobe_clothes) ? item.wardrobe_clothes : [item.wardrobe_clothes]
    return clothes.filter((c) => !!c?.clothes_id)
  }
  return []
}

// 获取关联衣物（兼容旧逻辑：取首件）
const getWardrobeClothes = (
  item: PlanList & { wardrobe_clothes?: WardrobeClothes | WardrobeClothes[]; wardrobe_clothes_list?: WardrobeClothes[] }
): WardrobeClothes | undefined => {
  return getWardrobeClothesList(item)[0]
}

// 计划封面图：优先 plan_cover 第一张，其次关联衣物图，最后默认图
const getPlanCoverSrc = (
  item: PlanList & { wardrobe_clothes?: WardrobeClothes | WardrobeClothes[]; wardrobe_clothes_list?: WardrobeClothes[] }
) => {
  const first = firstPlanCoverPath(item.plan_cover)
  if (first) return `${BASE_IMG}${first}${getImageParams()}`
  const clothes = getWardrobeClothes(item)
  if (clothes?.clothes_img) return `${BASE_IMG}${clothes.clothes_img}${getImageParams()}`
  return `${BASE_IMG}${PLAN_COVER_DEFAULT}`
}

// 计算时间差文本
const getTimeDifferenceText = (endTime: Date | string | undefined): string => {
  if (!endTime) return ''
  try {
    const end = dayjs(endTime)
    const now = dayjs()
    const diffDays = end.diff(now, 'day', true)
    
    if (diffDays > 0) {
      return t('plan.days_remaining', { n: diffDays.toFixed(1) })
    }
    return t('plan.already_started')
  } catch {
    return ''
  }
}

// 合并 edit + insert 连续触发，避免重复刷新
let planSuccessTimer: ReturnType<typeof setTimeout> | null = null
let pendingPlanAfterMutation: PlanList | null = null

/** 新增/更新后写入当前年份的月份缓存（不影响选中态） */
const upsertIntoMonthPlanList = (plan: PlanList) => {
  if (!plan.end_time || !plan.list_id) return
  const end = dayjs(plan.end_time)
  if (end.year() !== yearSelect.value) return
  const month = end.month() + 1
  const current = monthPlanList.value[month]
  if (!current) return

  const withParentMeta = (child: PlanList): PlanList => ({
    ...child,
    parent_id: plan.list_id,
    parent_plan: {
      list_id: plan.list_id,
      plan_name: plan.plan_name,
      plan_cover: plan.plan_cover,
      need_money: plan.need_money,
      have_money: plan.have_money,
      end_time: plan.end_time
    }
  })

  let next = [...current]
  if (plan.plan_list?.length) {
    // 按月接口只返回叶子：有子计划时写入/更新子项
    for (const child of plan.plan_list) {
      if (!child.list_id) continue
      const row = withParentMeta(child)
      const idx = next.findIndex((item) => item.list_id === child.list_id)
      if (idx >= 0) next[idx] = mergePlanUpdate(next[idx], row)
      else next = [row, ...next]
    }
    // 母计划本身不应出现在叶子列表
    next = next.filter((item) => item.list_id !== plan.list_id)
  } else {
    const idx = next.findIndex((item) => item.list_id === plan.list_id)
    if (idx >= 0) next[idx] = mergePlanUpdate(next[idx], plan)
    else next = [plan, ...next]
  }
  monthPlanList.value = { ...monthPlanList.value, [month]: next }
}

/** 新增/编辑成功后就地更新本地列表，不强制跳月份 */
const applyLocalPlanMutation = (plan: PlanList) => {
  if (!plan.list_id) return

  const existing = findPlanByIdInAll(plan.list_id)
  if (existing) {
    applyPlanPatch(plan.list_id, (item) => mergePlanUpdate(item, plan))
    if (plan.plan_list?.length) {
      for (const child of plan.plan_list) {
        if (!child.list_id) continue
        applyPlanPatch(child.list_id, (item) => mergePlanUpdate(item, child))
      }
    }
    syncParentAfterChildMutation(plan.list_id, plan)
    upsertIntoMonthPlanList(plan)
    return
  }

  // 新增顶级计划
  if (!plan.parent_id || Number(plan.parent_id) === 0) {
    planList.value = [plan, ...planList.value]
    total.value += 1
    bumpStatistics({
      total_plan: (statistics.value?.total_plan || 0) + 1,
      need_money: (statistics.value?.need_money || 0) + (Number(plan.need_money) || 0),
      have_money: (statistics.value?.have_money || 0) + (Number(plan.have_money) || 0)
    })
    if (plan.list_id && hasChildren(plan)) {
      const next = new Set(expandedPlans.value)
      next.add(plan.list_id)
      expandedPlans.value = next
    }
  }
  upsertIntoMonthPlanList(plan)
}

// 计划添加/编辑成功后的回调：就地更新 + 静默同步汇总，保留当前月份/日期选中
const handlePlanSuccess = (plan?: PlanList) => {
  editPlanData.value = null
  if (plan?.list_id) {
    pendingPlanAfterMutation = plan
  }

  if (planSuccessTimer) clearTimeout(planSuccessTimer)
  planSuccessTimer = setTimeout(async () => {
    planSuccessTimer = null
    const latestPlan = pendingPlanAfterMutation
    pendingPlanAfterMutation = null

    if (latestPlan?.list_id) {
      applyLocalPlanMutation(latestPlan)
    }

    // 不清空选中月份；仅静默刷新汇总，并刷新当前可见列表数据
    void syncCalendarTotalsSilently()
    if (hasCalendarSelection.value) {
      await refreshFilteredPlans()
    } else if (viewMode.value === 'all') {
      await fetchPlanList(false, true)
    } else {
      // 月/日视图未选中时展示的是主列表，后台对齐一次即可
      void fetchPlanList(false, true)
    }
  }, 0)
}

// 监听 user.message_config 变化，同步邮件 / App 推送状态
watch(
  () => userStore.user?.message_config,
  () => {
    syncNoticeFromUser()
  },
  { immediate: true, deep: true },
)

// 与收藏夹一致：跟 user_id 拉数；不在 setup 同步阶段打接口，避免刷新卡住进度条
let initInFlight = false
let hasMounted = false
const initPageData = async () => {
  if (!import.meta.client || initInFlight) return
  initInFlight = true
  try {
    await Promise.all([fetchYearTotal(), fetchPlanList(false, true)])
  } finally {
    initInFlight = false
  }
}

const tryInitPageData = (force = false) => {
  if (!import.meta.client || !hasMounted) return
  if (!userStore.user?.user_id) return
  const hasData = monthTotals.value.length > 0 || planList.value.length > 0
  if (!force && hasData) return
  void initPageData()
}

let unsubTailNotifyCapability: (() => void) | null = null

onMounted(() => {
  hasMounted = true
  ensureNativeTailNotifyListeners()
  capabilityTick.value = getNativeTailNotifyCapabilityTick()
  unsubTailNotifyCapability = subscribeNativeTailNotifyCapability(() => {
    capabilityTick.value = getNativeTailNotifyCapabilityTick()
  })
  void (async () => {
    // @ts-ignore - uni-webview-js 类型声明缺失
    uni = await import('@dcloudio/uni-webview-js').catch((err: unknown) => {
      console.error('Failed to load uni-webview-js:', err)
    })

    // 刷新时 layout 的 useAsyncData 常直接复用 SSR 的 null，不会再走 initialize
    if (!userStore.user?.user_id) {
      try {
        await userStore.initialize()
        if (userStore.token && !userStore.user?.user_id) {
          await userStore.fetchUserInfo()
        }
      } catch (error) {
        console.error('计划页初始化用户失败:', error)
      }
    }
    authBootstrapping.value = false
    await nextTick()
    tryInitPageData(true)
  })()
})

onUnmounted(() => {
  unsubTailNotifyCapability?.()
  unsubTailNotifyCapability = null
})

onActivated(() => {
  tryInitPageData(false)
})

/**
 * outerLink 打开时 token/用户信息可能晚于挂载；
 * 不用 immediate，避免 setup 阶段就发起重请求把刷新进度条卡死。
 */
watch(
  () => userStore.user?.user_id,
  (uid, prev) => {
    if (!hasMounted || !uid) return
    if (uid !== prev) void initPageData()
  }
)

// SEO 配置
useHead({
  title: () => t('plan.page_title'),
  meta: [
    {
      name: 'keywords',
      content: () => t('plan.meta_keywords')
    },
    {
      name: 'description',
      content: () => t('plan.meta_description')
    }
  ]
})
</script>

<style scoped>
.plan-page {
  color: var(--plan-ink, #4f3f43);
  background: color-mix(in srgb, var(--primary-color) 8%, #fff9fb);
}

.plan-page--themed {
  background: transparent;
}

.plan-ink {
  color: var(--plan-ink, #4f3f43);
}

.plan-muted {
  color: color-mix(in srgb, var(--plan-ink, #4f3f43) 58%, transparent);
}

.plan-surface {
  background: var(
    --plan-item-bg,
    color-mix(in srgb, var(--plan-surface, #fffbfc) 92%, var(--primary-color) 8%)
  );
}

.plan-toolbar {
  /* 对齐 iOS barSurface：比 item 再抬一点，半透明可读 */
  background: var(
    --plan-bar-bg,
    color-mix(in srgb, var(--plan-item-bg, #fff9fb) 82%, transparent)
  );
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
}

.plan-stats-section-title {
  font-family: 'Cormorant Garamond', 'Songti SC', Georgia, serif;
  font-size: 1.55rem;
  font-weight: 600;
  color: var(--plan-ink, #4f3f43);
  letter-spacing: 0.02em;
}

.plan-stats-metric,
.plan-stats-pulse,
.plan-stats-years {
  /* 与列表 item 同套抬升底，和大背景区分 */
  background: var(
    --plan-item-bg,
    color-mix(in srgb, var(--plan-surface, #fffbfc) 88%, var(--primary-color) 12%)
  );
  border: 1px solid color-mix(in srgb, var(--primary-color) 22%, transparent);
  border-radius: 1.35rem;
  box-shadow: 0 8px 22px color-mix(in srgb, var(--primary-color) 10%, transparent);
}

.plan-stats-metric {
  padding: 1rem 0.95rem 1.05rem;
  min-height: 8.2rem;
  display: flex;
  flex-direction: column;
}

.plan-stats-metric-icon {
  width: 1.85rem;
  height: 1.85rem;
  border-radius: 0.65rem;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--primary-color);
  background: color-mix(in srgb, var(--primary-color) 16%, white);
  margin-bottom: 0.65rem;
}

.plan-stats-metric-title {
  font-family: 'Cormorant Garamond', 'Songti SC', Georgia, serif;
  font-size: 1.2rem;
  font-weight: 600;
  color: var(--plan-ink, #4f3f43);
}

.plan-stats-metric-sub {
  font-size: 11px;
  color: color-mix(in srgb, var(--plan-ink, #4f3f43) 58%, transparent);
  margin-top: 0.15rem;
}

.plan-stats-metric-value {
  margin-top: auto;
  padding-top: 0.7rem;
  font-family: 'Cormorant Garamond', Georgia, serif;
  font-size: 1.05rem;
  font-weight: 600;
  color: var(--primary-color);
}

.plan-stats-pulse {
  padding: 1.1rem 1.15rem 1rem;
}

.plan-stats-pulse-row {
  display: grid;
  grid-template-columns: 4.5rem 1fr 2rem;
  align-items: center;
  gap: 0.65rem;
}

.plan-stats-pulse-label {
  font-size: 12px;
  color: color-mix(in srgb, var(--plan-ink, #4f3f43) 58%, transparent);
}

.plan-stats-pulse-track {
  height: 8px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--primary-color) 14%, transparent);
  overflow: hidden;
}

.plan-stats-pulse-fill {
  height: 100%;
  border-radius: 999px;
  background: var(--primary-color);
  transition: width 0.35s ease;
}

.plan-stats-pulse-value {
  font-family: 'Cormorant Garamond', Georgia, serif;
  font-size: 13px;
  text-align: right;
  color: var(--plan-ink, #4f3f43);
}

.plan-stats-pulse-foot {
  margin-top: 1.05rem;
  padding-top: 0.75rem;
  border-top: 1px solid color-mix(in srgb, var(--primary-color) 16%, transparent);
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.65rem;
  font-size: 11px;
  color: color-mix(in srgb, var(--plan-ink, #4f3f43) 58%, transparent);
}

.plan-stats-pulse-cross {
  font-size: 10px;
  opacity: 0.55;
  transform: rotate(45deg);
}

.plan-stats-years {
  padding: 1.05rem 1rem 1rem;
}

.plan-stats-year-cell {
  padding: 0.55rem 0.35rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.15rem;
  text-align: center;
  min-width: 0;
  border-radius: 0.95rem;
  border: 1px solid color-mix(in srgb, var(--primary-color) 18%, transparent);
  background: color-mix(in srgb, var(--plan-surface, #ffffff) 72%, transparent);
}

.plan-stats-year-have,
.plan-stats-year-unpaid {
  font-size: 9px;
  line-height: 1.2;
  font-variant-numeric: tabular-nums;
  width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: #c4b4b7;
}

.plan-stats-year-have.has-value {
  color: #6f9474;
}

.plan-stats-year-unpaid.has-value {
  color: #e05353;
}

.line-clamp-2 {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.line-clamp-1 {
  display: -webkit-box;
  -webkit-line-clamp: 1;
  line-clamp: 1;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

/* 月度列表 slot：grid-template-rows 实现高度动画，收起时下方块平滑上移 */
</style>
