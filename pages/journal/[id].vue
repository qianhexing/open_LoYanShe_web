<template>
  <div
    class="journal-page journal-book-page relative w-full overflow-x-hidden font-serif"
    :class="{
      'h-[100dvh] max-h-[100dvh] overflow-hidden': shellMode === 'shelf',
      'min-h-screen': shellMode !== 'shelf' && viewMode !== 'carousel',
    }"
    :style="journalPageStyle"
  >
    <!-- 默认：手账本书架（3:4 卡片切换；手账列表→全部列表，其余→轮播） -->
    <template v-if="shellMode === 'shelf'">
      <JournalBookShelf
        v-if="layoutReady && userId"
        v-model="shelfIndex"
        :books="journalBooks"
        :can-create="isOwnJournal"
        :status-bar-height="configStore.statusBarHeight"
        :custom-style="globalCustomStyle"
        @open="onOpenJournalBook"
        @create="openCreateJournalBook"
        @edit="openEditJournalBook"
        @delete="openDeleteJournalBook"
      />
      <JournalBookCreateModal
        v-model="createBookModal"
        :trigger-position="createBookModalPosition"
        :book="editingBook"
        @created="onJournalBookCreated"
        @updated="onJournalBookUpdated"
      />
      <QhxModal
        v-model="deleteBookModal"
        :trigger-position="deleteBookModalPosition"
        :bottom-inset="tabBarInsetPx"
        @close="closeDeleteJournalBook"
      >
        <div class="w-[320px] max-w-[90vw] rounded-[10px] border border-gray-200/50 bg-white p-6 shadow-lg dark:border-gray-700/50 dark:bg-gray-800">
          <h3 class="mb-2 text-base font-bold text-gray-800 dark:text-gray-100">删除手账本</h3>
          <p class="text-sm text-gray-600 dark:text-gray-300">
            确定删除「{{ pendingDeleteBook?.book_name }}」？删除后无法恢复（不影响「手账列表」里的条目）。
          </p>
          <div class="mt-6 flex justify-end gap-2">
            <button
              type="button"
              class="inline-flex items-center justify-center rounded-full border border-gray-200 bg-white px-4 py-1.5 text-xs font-medium text-gray-600 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-200"
              @click="closeDeleteJournalBook"
            >
              取消
            </button>
            <button
              type="button"
              class="inline-flex items-center justify-center rounded-full bg-red-500 px-4 py-1.5 text-xs font-medium text-white hover:bg-red-600"
              @click="confirmDeleteJournalBook"
            >
              确认删除
            </button>
          </div>
        </div>
      </QhxModal>
    </template>

    <!-- 列表壳层：仅进入手账本后、且非轮播时挂载 -->
    <template v-else-if="viewMode !== 'carousel'">
    <!-- 纯色页底（对齐 iOS 默认粉，无渐变）；有自定义主题时铺背景层 -->
    <div
      class="journal-paper-bg fixed inset-0 pointer-events-none z-0"
      aria-hidden="true"
      :style="listThemeRootStyle"
    >
      <div
        class="journal-paper-fill"
        :style="listPageBackgroundStyle.background ? listPageBackgroundStyle : undefined"
      />
      <div class="journal-paper-spine" />
      <div class="journal-paper-margin" />
    </div>

    <div class="relative z-[1]" :style="listThemeRootStyle">
    <div
      v-if="configStore.statusBarHeight > 0"
      class="shrink-0"
      :style="{ height: `${configStore.statusBarHeight}px` }"
      aria-hidden="true"
    />
    <!-- 关联场景含 AR 识别图：右上角入口（暂时隐藏，JOURNAL_AR_VISIBLE） -->
    <button
      v-if="JOURNAL_AR_VISIBLE && layoutReady && showJournalArButton"
      type="button"
      title="AR 识别图体验"
      class="journal-ar-fab fixed right-3 z-50 group"
      :style="{ top: journalArButtonTop }"
      @click="goJournalSceneAr"
    >
      <div class="journal-ar-fab-icon bg-[var(--seal-red,#faa2ae)]">
        <UIcon name="material-symbols:view-in-ar-rounded" class="text-sm text-white" />
      </div>
      <span class="journal-ar-fab-label">AR</span>
    </button>
    <div
      class="container journal-sheet mx-auto px-3 py-2 pb-20 max-w-4xl"
      :class="{ 'pr-16': JOURNAL_AR_VISIBLE && showJournalArButton }"
    >
    <!-- 功能栏：登录用户显示；自己手账可关联 / 写新帖 -->
    <div
      v-if="layoutReady && userStore.user"
      class="journal-neu-toolbar flex justify-between items-center sticky z-10 mb-4 rounded-2xl px-2 py-2"
      :style="{ top: `${10 + (configStore.statusBarHeight || 0)}px` }"
    >
      <div
        class="flex flex-wrap items-center gap-2"
        :class="needsNativeBackSlot ? 'pl-11' : ''"
      >
        <!-- 与轮播统一：左上叉号返回手账本 -->
        <button
          type="button"
          class="journal-list-exit-btn flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
          aria-label="返回手账本"
          title="返回手账本"
          @click="backToJournalShelf"
        >
          <UIcon name="i-heroicons-x-mark" class="h-5 w-5" />
        </button>
        <template v-if="isOwnJournal">
          <QhxJellyButton>
            <!-- 自定义本：先选「写帖/导入」；默认本：直接写帖 -->
            <div
              class="text-center px-1 cursor-pointer"
              @click="(e: MouseEvent) => onToolbarAddClick(e)"
            >
              <div
                class="journal-fab-add m-[5px] text-white rounded-full h-[30px] w-[30px] flex items-center justify-center bg-qhx-primary"
              >
                <UIcon name="i-heroicons-pencil-square" class="text-[18px] text-[#ffffff]" />
              </div>
              <div class="text-[10px] leading-tight text-[var(--ink-muted)]">新增</div>
            </div>
          </QhxJellyButton>
          <QhxJellyButton>
            <div
              class="text-center px-1 cursor-pointer"
              @click="(e: MouseEvent) => openLinkJournal(e)"
            >
              <div
                class="journal-fab-add m-[5px] text-white rounded-full h-[30px] w-[30px] flex items-center justify-center bg-qhx-primary"
              >
                <UIcon name="i-heroicons-link" class="text-[18px] text-[#ffffff]" />
              </div>
              <div class="text-[10px] leading-tight text-[var(--ink-muted)]">关联</div>
            </div>
          </QhxJellyButton>
        </template>
        <!-- 按月 / 按日 / 轮播切换 -->
        <div class="journal-tab-rail flex rounded-xl p-0.5 gap-0.5 flex-wrap">
          <button
            type="button"
            class="journal-tab-btn flex-1 min-w-[4.5rem] rounded-lg px-2 py-1.5 text-xs font-medium outline-none transition-all duration-200 focus-visible:ring-2 focus-visible:ring-qhx-primary/45"
            :class="
              viewMode === 'day'
                ? 'journal-tab-btn--active'
                : 'journal-tab-btn--idle active:scale-[0.99]'
            "
            @click="switchToDayView()"
          >
            按日
          </button>
          <button
            type="button"
            class="journal-tab-btn flex-1 min-w-[4.5rem] rounded-lg px-2 py-1.5 text-xs font-medium outline-none transition-all duration-200 focus-visible:ring-2 focus-visible:ring-qhx-primary/45"
            :class="
              viewMode === 'month'
                ? 'journal-tab-btn--active'
                : 'journal-tab-btn--idle active:scale-[0.99]'
            "
            @click="viewMode = 'month'; fetchYearMonthData()"
          >
            按月
          </button>
          <button
            type="button"
            class="journal-tab-btn journal-tab-btn--idle active:scale-[0.99] flex-1 min-w-[4.5rem] rounded-lg px-2 py-1.5 text-xs font-medium outline-none transition-all duration-200 focus-visible:ring-2 focus-visible:ring-qhx-primary/45"
            @click="switchToCarouselView()"
          >
            轮播
          </button>
        </div>
      </div>
      <div v-if="JOURNAL_AR_VISIBLE" class="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          class="journal-neu-icon-btn flex items-center justify-center rounded-xl p-1.5 text-[var(--ink-muted)]"
          title="AR 扫图"
          @click="goJournalArScan()"
        >
          <UIcon name="material-symbols:view-in-ar-rounded" class="w-4 h-4" />
        </button>
      </div>
    </div>

    <!-- 按月视图：12个月块，点击进入该月按日视图 -->
    <div v-if="layoutReady && userId && viewMode === 'month'" class="space-y-2">
      <!-- 年份切换 + 筛选 -->
      <div class="mb-3 px-1">
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-2">
            <button
              type="button"
              class="journal-neu-icon-btn w-8 h-8 flex items-center justify-center rounded-xl text-[var(--ink-muted)]"
              @click="yearSelect = yearSelect - 1; fetchYearMonthData()"
            >
              <UIcon name="i-heroicons-chevron-left" class="w-4 h-4" />
            </button>
            <span class="text-sm font-semibold text-[var(--ink-primary)] min-w-[60px] text-center">{{ yearSelect }}年</span>
            <button
              type="button"
              class="journal-neu-icon-btn w-8 h-8 flex items-center justify-center rounded-xl text-[var(--ink-muted)]"
              @click="yearSelect = yearSelect + 1; fetchYearMonthData()"
            >
              <UIcon name="i-heroicons-chevron-right" class="w-4 h-4" />
            </button>
          </div>
          <div class="flex items-center gap-1.5 shrink-0">
            <button
              v-if="filterTagOptions.length > 0"
              type="button"
              class="journal-neu-icon-btn flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs text-[var(--ink-muted)]"
              @click="openFilterModal($event)"
            >
              <UIcon name="i-heroicons-funnel" class="w-4 h-4" />
              <span>筛选</span>
              <span
                v-if="filterTags.length > 0"
                class="journal-neu-badge min-w-[16px] h-4 flex items-center justify-center rounded-full text-white text-[10px] font-semibold px-1 leading-none"
              >
                {{ filterTags.length }}
              </span>
            </button>
            <button
              type="button"
              class="journal-neu-icon-btn flex items-center justify-center rounded-xl p-1.5 text-[var(--ink-muted)] disabled:opacity-50"
              :title="journalShareGenerating ? '生成中' : '分享图'"
              :disabled="journalShareGenerating"
              @click="generateJournalShare()"
            >
              <UIcon
                :name="journalShareGenerating ? 'i-heroicons-arrow-path' : 'i-heroicons-photo-20-solid'"
                class="w-4 h-4"
                :class="{ 'animate-spin': journalShareGenerating }"
              />
            </button>
          </div>
        </div>
        <div
          v-if="filterTags.length > 0"
          class="flex flex-wrap items-center gap-2 mt-2"
        >
          <QhxJellyButton v-for="tag in filterTags" :key="`echo-month-${tag}`">
            <QhxTag
              :active="true"
              class="cursor-pointer"
              @click="toggleFilterTag(tag)"
            >
              {{ tag }}
            </QhxTag>
          </QhxJellyButton>
          <button
            type="button"
            class="text-xs text-[var(--accent-warm)] underline underline-offset-2"
            @click="clearFilterTags"
          >
            清除
          </button>
        </div>
      </div>
      <div
        v-if="monthViewLoading && !hasMonthViewCache"
        class="journal-neu-well text-center py-8 rounded-3xl text-sm text-[var(--ink-muted)]"
      >
        加载中...
      </div>
      <div v-else class="grid grid-cols-4 gap-2 relative">
        <div
          v-if="monthViewLoading"
          class="absolute inset-0 z-[1] rounded-3xl bg-[var(--paper-bg)]/40 dark:bg-[var(--paper-bg)]/40 pointer-events-none"
          aria-hidden="true"
        />
        <button
          v-for="m in all12Months"
          :key="m.month"
          type="button"
          class="journal-neu-tile relative aspect-[1/1] cursor-pointer overflow-hidden rounded-xl text-center min-w-0 min-h-[48px] transition-transform active:scale-[0.98]"
          @click="goToMonth(m.month)"
        >
          <img
            v-if="m.firstImage"
            :src="`${BASE_IMG}${m.firstImage}${getImageParams()}`"
            alt=""
            class="absolute inset-0 w-full h-full object-cover"
            loading="lazy"
          />
          <span
            class="absolute inset-0 flex flex-col items-center justify-center text-xs font-medium gap-0.5"
            :class="m.firstImage ? 'text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]' : 'text-gray-500 dark:text-gray-400'"
          >
            {{ m.month }}月
            <span v-if="m.count > 0" class="text-[10px] opacity-90">{{ m.count }}条</span>
          </span>
          <span
            v-if="m.count > 0"
            class="journal-neu-badge absolute top-[-2px] right-[-2px] min-w-[18px] h-[18px] flex items-center justify-center rounded-full text-white text-[10px] font-semibold px-1 leading-none z-[1]"
          >
            {{ m.count > 99 ? '99+' : m.count }}
          </span>
        </button>
      </div>
    </div>

    <!-- 按日视图：年月选择 + 每日网格 -->
    <div v-if="layoutReady && userId && viewMode === 'day'" class="space-y-2">
      <!-- 年月切换 + 筛选 -->
      <div class="mb-3 px-1">
        <div class="flex items-center justify-between gap-2 flex-wrap">
          <div class="flex items-center gap-2 flex-wrap">
            <div class="flex items-center gap-1">
              <button
                type="button"
                class="journal-neu-icon-btn w-8 h-8 flex items-center justify-center rounded-xl text-[var(--ink-muted)]"
                @click="prevYear"
              >
                <UIcon name="i-heroicons-chevron-left" class="w-4 h-4" />
              </button>
              <span class="text-sm font-semibold text-[var(--ink-primary)] min-w-[50px] text-center">
                {{ yearSelect }}年
              </span>
              <button
                type="button"
                class="journal-neu-icon-btn w-8 h-8 flex items-center justify-center rounded-xl text-[var(--ink-muted)]"
                @click="nextYear"
              >
                <UIcon name="i-heroicons-chevron-right" class="w-4 h-4" />
              </button>
            </div>
            <div class="flex items-center gap-1">
              <button
                type="button"
                class="journal-neu-icon-btn w-8 h-8 flex items-center justify-center rounded-xl text-[var(--ink-muted)]"
                @click="prevMonth"
              >
                <UIcon name="i-heroicons-chevron-left" class="w-4 h-4" />
              </button>
              <span class="text-sm font-semibold text-[var(--ink-primary)] min-w-[40px] text-center">
                {{ monthSelect }}月
              </span>
              <button
                type="button"
                class="journal-neu-icon-btn w-8 h-8 flex items-center justify-center rounded-xl text-[var(--ink-muted)]"
                @click="nextMonth"
              >
                <UIcon name="i-heroicons-chevron-right" class="w-4 h-4" />
              </button>
            </div>
          </div>
          <div class="flex items-center gap-1.5 shrink-0">
            <button
              v-if="filterTagOptions.length > 0"
              type="button"
              class="journal-neu-icon-btn flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs text-[var(--ink-muted)]"
              @click="openFilterModal($event)"
            >
              <UIcon name="i-heroicons-funnel" class="w-4 h-4" />
              <span>筛选</span>
              <span
                v-if="filterTags.length > 0"
                class="journal-neu-badge min-w-[16px] h-4 flex items-center justify-center rounded-full text-white text-[10px] font-semibold px-1 leading-none"
              >
                {{ filterTags.length }}
              </span>
            </button>
            <button
              type="button"
              class="journal-neu-icon-btn flex items-center justify-center rounded-xl p-1.5 text-[var(--ink-muted)] disabled:opacity-50"
              :title="journalShareGenerating ? '生成中' : '分享图'"
              :disabled="journalShareGenerating"
              @click="generateJournalShare()"
            >
              <UIcon
                :name="journalShareGenerating ? 'i-heroicons-arrow-path' : 'i-heroicons-photo-20-solid'"
                class="w-4 h-4"
                :class="{ 'animate-spin': journalShareGenerating }"
              />
            </button>
          </div>
        </div>
        <div
          v-if="filterTags.length > 0"
          class="flex flex-wrap items-center gap-2 mt-2"
        >
          <QhxJellyButton v-for="tag in filterTags" :key="`echo-day-${tag}`">
            <QhxTag
              :active="true"
              class="cursor-pointer"
              @click="toggleFilterTag(tag)"
            >
              {{ tag }}
            </QhxTag>
          </QhxJellyButton>
          <button
            type="button"
            class="text-xs text-[var(--accent-warm)] underline underline-offset-2"
            @click="clearFilterTags"
          >
            清除
          </button>
        </div>
      </div>

      <!-- 日块：4列网格，一排4个 -->
      <div
        v-if="dayCountLoading && !hasDayGridCache"
        class="journal-neu-well text-center py-8 rounded-3xl text-sm text-[var(--ink-muted)]"
      >
        加载中...
      </div>
      <div v-else class="space-y-2 relative">
        <div
          v-if="dayCountLoading"
          class="absolute inset-0 z-[1] rounded-3xl bg-[var(--paper-bg)]/40 dark:bg-[var(--paper-bg)]/40 pointer-events-none"
          aria-hidden="true"
        />
        <div class="grid grid-cols-7 gap-2">
          <div
            v-for="d in allDaysInMonth"
            :key="d.day"
            class="journal-neu-tile relative aspect-[1/1] cursor-pointer overflow-hidden rounded-xl text-center min-w-0 min-h-[48px] transition-all active:scale-[0.98]"
            :class="{
              'journal-neu-tile--active': expandedDay === d.day,
              'journal-neu-tile--today': d.isToday
            }"
            @click="toggleDaySelect(d.day)"
          >
            <!-- 图片铺满方格 -->
            <img
              v-if="d.firstImage"
              :src="`${BASE_IMG}${d.firstImage}${getImageParams()}`"
              alt=""
              class="absolute inset-0 w-full h-full object-cover"
              loading="lazy"
            />
            <!-- 日期悬浮叠在图片上（有图时白字+阴影，无图时灰字；今日加强） -->
            <span
              class="journal-day-label absolute inset-0 flex flex-col items-center justify-center text-xs gap-0.5"
              :class="[
                d.firstImage
                  ? 'text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]'
                  : d.isToday
                    ? 'text-[var(--seal-red)]'
                    : 'text-gray-500 dark:text-gray-400',
                d.isToday ? 'font-bold' : 'font-medium'
              ]"
            >
              <span>{{ d.day }}日</span>
              <span
                v-if="d.isToday"
                class="journal-today-mark"
                :class="d.firstImage ? 'journal-today-mark--on-image' : ''"
              >
                今
              </span>
            </span>
            <!-- 角标：右上角显示条数 -->
            <span
              v-if="d.count > 0"
              class="journal-neu-badge absolute top-[-2px] right-[-2px] min-w-[18px] h-[18px] flex items-center justify-center rounded-full text-white text-[10px] font-semibold px-1 leading-none z-[1]"
            >
              {{ d.count > 99 ? '99+' : d.count }}
            </span>
          </div>
        </div>
      </div>

      <!-- 下方列表：未选日期显示全部，选中日期只显示当日 -->
      <div class="mt-4 space-y-4 relative">
        <div
          v-if="showFullList && listModeLoading && !hasListCache"
          class="journal-neu-well text-center py-8 rounded-3xl text-sm text-[var(--ink-muted)]"
        >
          加载中...
        </div>
        <template v-else>
          <div
            v-if="showFullList && listModeLoading"
            class="absolute inset-x-0 top-0 h-1 z-[1] overflow-hidden rounded-full opacity-60 pointer-events-none"
            aria-hidden="true"
          >
            <div class="h-full w-1/3 bg-[var(--accent-warm)] animate-pulse rounded-full" />
          </div>
          <div
            v-if="!displayJournalGroups.some((g) => g.items.length > 0)"
            class="journal-neu-well text-center py-12 rounded-3xl text-sm text-[var(--ink-faint)]"
          >
            暂无记录
          </div>
          <div v-else class="space-y-5">
            <section
              v-for="group in displayJournalGroups"
              :key="group.dateKey"
              class="space-y-2"
            >
              <div
                v-if="group.items.length > 0"
                class="px-1 py-1 border-b border-[var(--border-light)]"
              >
                <h2 class="text-sm font-semibold text-[var(--ink-primary)]">
                  {{ group.title }}
                </h2>
              </div>
              <div class="space-y-3">
                <div
                  v-for="j in group.items"
                  :key="j.journal_id"
                  class="journal-neu-entry rounded-2xl overflow-hidden"
                  :class="{ 'journal-neu-entry--clickable': canJumpJournalItem(j) }"
                  @click="onJournalItemClick(j, $event)"
                >
                  <div class="journal-neu-entry-head flex items-center justify-between px-3 py-2">
                    <div class="text-xs text-[var(--ink-muted)]">
                      {{ getPkTypeLabel(j.pk_type) }}
                      <span v-if="j.create_time" class="ml-1">{{ formatTime(j.create_time) }}</span>
                    </div>
                    <button
                      v-if="isOwnJournal"
                      type="button"
                      class="journal-neu-icon-btn w-7 h-7 flex items-center justify-center rounded-lg shrink-0"
                      @click.stop="openJournalEntryMoreMenu(j, $event)"
                    >
                      <UIcon name="i-heroicons-ellipsis-vertical" class="w-4 h-4" />
                    </button>
                  </div>
                  <div class="p-3">
                    <CommentItem
                      v-if="j.pk_type === 0 && j.comment"
                      :item="j.comment"
                      :ui="'p-0'"
                      :need_bottom="false"
                    />
                    <p v-else-if="j.pk_type === 0" class="text-sm text-amber-600 dark:text-amber-400">关联已失效</p>
                    <CommunityItem
                      v-else-if="j.pk_type === 1 && j.community"
                      :item="j.community"
                      size="big"
                      :need-jump="false"
                      class="!m-0 !shadow-none border-0"
                    />
                    <p v-else-if="j.pk_type === 1" class="text-sm text-amber-600 dark:text-amber-400">关联已失效</p>
                    <div v-else-if="j.pk_type === 2 && j.wardrobe_clothes" class="flex gap-3">
                      <div class="journal-neu-thumb w-16 h-16 rounded-xl overflow-hidden flex-shrink-0">
                        <img
                          :src="`${BASE_IMG}${j.wardrobe_clothes.clothes_img || ''}${getImageParams()}`"
                          :alt="j.wardrobe_clothes.clothes_note"
                          class="w-full h-full object-cover"
                          loading="lazy"
                        />
                      </div>
                      <div class="flex-1 min-w-0">
                        <div class="text-sm font-medium text-[var(--ink-primary)] truncate">
                          {{ j.wardrobe_clothes.clothes_note || '暂无笔记' }}
                        </div>
                        <div v-if="j.wardrobe_clothes.wardrobe_status" class="text-xs text-[var(--ink-muted)] mt-0.5">
                          状态：{{ j.wardrobe_clothes.wardrobe_status }}
                        </div>
                        <div v-if="j.wardrobe_clothes.clothes_part" class="text-xs text-[var(--ink-muted)]">
                          部位：{{ j.wardrobe_clothes.clothes_part }}
                        </div>
                      </div>
                    </div>
                    <p v-else-if="j.pk_type === 2" class="text-sm text-amber-600 dark:text-amber-400">关联已失效</p>
                    <div v-else-if="j.pk_type === 3 && j.matching_list" class="flex gap-3">
                      <div
                        v-if="j.matching_list.cover"
                        class="journal-neu-thumb w-16 h-16 rounded-xl overflow-hidden flex-shrink-0"
                      >
                        <img
                          :src="`${BASE_IMG}${j.matching_list.cover}${getImageParams()}`"
                          :alt="j.matching_list.note || '搭配'"
                          class="w-full h-full object-cover"
                          loading="lazy"
                        />
                      </div>
                      <div class="flex-1 min-w-0">
                        <div class="text-sm font-medium text-[var(--ink-primary)] truncate">
                          {{ j.matching_list.note || '未命名搭配' }}
                        </div>
                        <div v-if="j.matching_list.main_style" class="text-xs text-[var(--ink-muted)] mt-0.5">
                          风格：{{ j.matching_list.main_style }}
                        </div>
                      </div>
                    </div>
                    <p v-else-if="j.pk_type === 3" class="text-sm text-amber-600 dark:text-amber-400">关联已失效</p>
                    <LibraryItem
                      v-else-if="j.pk_type === 4 && j.library"
                      :need-jump="false"
                      :size="'mini-list'"
                      :item="j.library"
                    />
                    <p v-else-if="j.pk_type === 4" class="text-sm text-amber-600 dark:text-amber-400">关联已失效</p>
                    <div v-else-if="j.pk_type === 5 && j.plan" class="flex gap-3">
                      <div
                        v-if="getPlanCoverSrc(j.plan)"
                        class="journal-neu-thumb w-16 h-16 rounded-xl overflow-hidden flex-shrink-0 bg-[var(--paper-dent)]"
                      >
                        <img
                          :src="getPlanCoverSrc(j.plan)"
                          :alt="j.plan.plan_name || '计划'"
                          class="w-full h-full object-cover"
                          loading="lazy"
                        />
                      </div>
                      <div class="flex-1 min-w-0">
                        <div class="text-sm font-medium text-[var(--ink-primary)] truncate">
                          {{ j.plan.plan_name || '未命名计划' }}
                        </div>
                        <div v-if="j.plan.plan_note" class="text-xs text-[var(--ink-muted)] mt-0.5 truncate">
                          {{ j.plan.plan_note }}
                        </div>
                        <div class="text-xs text-[var(--ink-muted)] mt-0.5">
                          ￥{{ formatPlanMoney(j.plan.have_money) }}/￥{{ formatPlanMoney(j.plan.need_money) }}
                        </div>
                        <div class="flex items-center gap-2 mt-1">
                          <div class="journal-neu-progress-track flex-1 rounded-full h-1.5 max-w-24">
                            <div class="bg-[var(--accent-warm)] h-1.5 rounded-full shadow-sm" :style="{ width: `${getPlanProgress(j.plan)}%` }" />
                          </div>
                          <span class="text-[10px] text-[var(--ink-muted)]">{{ Math.ceil(getPlanProgress(j.plan)) }}%</span>
                        </div>
                      </div>
                    </div>
                    <p v-else-if="j.pk_type === 5" class="text-sm text-amber-600 dark:text-amber-400">关联已失效</p>
                    <SceneItem
                      v-else-if="j.pk_type === 6 && j.sence"
                      :need-jump="false"
                      :size="'mini-list'"
                      :item="j.sence"
                      class="!m-0"
                    />
                    <p v-else-if="j.pk_type === 6" class="text-sm text-amber-600 dark:text-amber-400">关联已失效</p>
                    <p v-else class="text-sm text-[var(--ink-secondary)]">
                      {{ j.note || '无笔记' }}
                    </p>
                  </div>
                  <div
                    v-if="parseJournalTags(j.tags).length"
                    class="px-3 pb-2 flex flex-wrap gap-0.5"
                  >
                    <QhxTag v-for="tag in parseJournalTags(j.tags)" :key="tag">
                      {{ tag }}
                    </QhxTag>
                  </div>
                  <!-- 签到(pk_type=0)仅展示 CommentItem，不重复手账笔记 -->
                  <div
                    v-if="j.pk_type !== 0 && j.note && (j.community || j.comment || j.wardrobe_clothes || j.matching_list || j.library || j.plan || j.sence)"
                    class="px-3 pb-3 pt-0"
                  >
                    <div class="journal-neu-note text-xs text-[#7a5f6a] dark:text-[var(--ink-muted)] rounded-xl px-2 py-1.5">
                      <span class="font-medium text-amber-700 dark:text-amber-400"></span>
                      {{ j.note }}
                    </div>
                  </div>
                </div>
              </div>
            </section>
          </div>
        </template>
      </div>
    </div>

    <!-- 未登录或无效用户ID -->
    <div
      v-if="layoutReady && (!userStore.user || !userId)"
      class="journal-neu-well text-center py-12 rounded-3xl"
    >
      <div class="text-[var(--ink-muted)]">
        {{ !userStore.user ? '请先登录后使用手账功能' : '无效的手账页' }}
      </div>
    </div>
    </div><!-- /.journal-sheet -->

    <JournalCalendarShareImage
      ref="journalShareRef"
      :payload="journalSharePayload"
      panelless
    />

    <!-- 标签筛选弹窗 -->
    <QhxModal
      v-model="filterModalShow"
      :trigger-position="filterModalPosition"
      :bottom-inset="tabBarInsetPx"
      @close="filterModalShow = false"
    >
      <div
        class="journal-neu-type-pop journal-neu-filter-pop p-4 w-[95vw] max-w-sm rounded-2xl max-h-[70vh] overflow-y-auto"
        :style="filterModalPanelStyle"
      >
        <h3 class="text-sm font-bold mb-1 text-[var(--ink-primary)]">标签筛选</h3>
        <p class="text-xs text-[var(--ink-muted)] mb-3">
          选中任一标签即展示匹配记录（可多选）
        </p>
        <div v-if="filterTagOptions.length > 0" class="flex flex-wrap gap-2">
          <QhxJellyButton v-for="tag in filterTagOptions" :key="`filter-modal-${tag}`">
            <QhxTag
              :active="filterTags.includes(tag)"
              class="cursor-pointer"
              @click="toggleFilterTag(tag)"
            >
              {{ tag }}
            </QhxTag>
          </QhxJellyButton>
        </div>
        <p v-else class="text-xs text-[var(--ink-faint)] py-4 text-center">
          暂无可筛选标签
        </p>
        <div class="flex items-center justify-between gap-2 mt-4 pt-3 border-t border-[var(--border-light)]">
          <button
            type="button"
            class="text-xs text-[var(--accent-warm)] underline underline-offset-2 disabled:opacity-40"
            :disabled="filterTags.length === 0"
            @click="clearFilterTags"
          >
            清除全部
          </button>
          <UButton
            size="xs"
            color="primary"
            @click="filterModalShow = false"
          >
            完成
          </UButton>
        </div>
      </div>
    </QhxModal>
    </div><!-- /.relative z-[1] -->
    </template>

    <!-- 轮播模式：仅挂载全屏轮播（列表壳已销毁） -->
    <JournalCarouselMode
      v-if="shellMode === 'inside' && layoutReady && userId && viewMode === 'carousel'"
      :year="yearSelect"
      :month="monthSelect"
      :days="carouselDaysProp"
      :journals="carouselJournalsProp"
      :image-params="getImageParams()"
      :is-own-journal="isOwnJournal"
      :show-add="isOwnJournal && activeBookId > 0"
      :status-bar-height="configStore.statusBarHeight"
      :tab-bar-height="tabBarInsetPx"
      :loading="dayCountLoading"
      :custom-style="activeBookCustomStyle"
      @exit="onCarouselExit"
      @add="openBookAddMenu"
      @prev-month="prevMonth"
      @next-month="nextMonth"
      @item-click="(j) => jumpJournalLinkedDetail(j)"
      @more="openJournalEntryMoreMenu"
    />

    <!-- 手账本新增：写帖入库+入合集 / 从列表导入 -->
    <QhxModal
      v-model="bookAddModal"
      :trigger-position="bookAddPosition"
      :bottom-inset="tabBarInsetPx"
      @close="bookAddModal = false"
    >
      <div class="journal-neu-type-pop p-4 w-[220px] rounded-2xl">
        <h3 class="mb-3 text-sm font-bold text-[var(--ink-primary)]">新增到本手账本</h3>
        <button
          type="button"
          class="journal-neu-type-row group flex w-full items-center gap-3 rounded-xl p-3 text-left transition-transform active:scale-[0.99]"
          @click="onBookAddNewPost($event)"
        >
          <div
            class="flex h-8 w-8 items-center justify-center rounded-lg bg-qhx-primary text-white transition-transform group-hover:scale-110"
          >
            <UIcon name="i-heroicons-pencil-square" class="text-base" />
          </div>
          <div class="min-w-0 flex-1">
            <div class="text-sm font-medium text-[var(--ink-primary)]">新增帖子</div>
            <div class="text-xs text-[var(--ink-muted)]">写帖并加入本合集</div>
          </div>
        </button>
        <button
          type="button"
          class="journal-neu-type-row group mt-2 flex w-full items-center gap-3 rounded-xl p-3 text-left transition-transform active:scale-[0.99]"
          @click="openBookImportModal"
        >
          <div
            class="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500 text-white transition-transform group-hover:scale-110"
          >
            <UIcon name="i-heroicons-arrow-down-tray" class="text-base" />
          </div>
          <div class="min-w-0 flex-1">
            <div class="text-sm font-medium text-[var(--ink-primary)]">选择导入</div>
            <div class="text-xs text-[var(--ink-muted)]">从手账列表挑选</div>
          </div>
        </button>
      </div>
    </QhxModal>

    <QhxModal
      v-model="bookImportModal"
      :trigger-position="bookImportPosition"
      :bottom-inset="tabBarInsetPx"
      :close-on-backdrop="!bookImportSubmitting"
      @close="closeBookImportModal"
    >
      <div
        class="journal-neu-modal flex w-[95vw] max-w-md flex-col overflow-hidden rounded-2xl"
        :style="bookImportPanelStyle"
      >
        <div class="journal-neu-modal-head flex shrink-0 items-center justify-between px-5 py-3">
          <div class="min-w-0">
            <h3 class="text-base font-semibold text-[var(--ink-primary)]">从列表导入</h3>
            <p class="mt-0.5 text-[11px] text-[var(--ink-muted)]">
              将放入本内日期：{{ bookImportTargetDate }}
            </p>
          </div>
          <button
            type="button"
            class="journal-neu-icon-btn flex h-8 w-8 items-center justify-center rounded-full"
            :disabled="bookImportSubmitting"
            aria-label="关闭"
            @click="closeBookImportModal"
          >
            <UIcon name="i-heroicons-x-mark" class="text-lg text-[var(--ink-muted)]" />
          </button>
        </div>
        <!-- 类型多选：单行横滑，隐藏滚动条；默认随手记+帖子 -->
        <div class="shrink-0 border-b border-[var(--border-light)] px-3 py-2">
          <div
            class="journal-import-type-scroll flex gap-2 overflow-x-auto overscroll-x-contain"
            role="group"
            aria-label="按类型筛选"
          >
            <button
              v-for="opt in bookImportTypeOptions"
              :key="opt.value"
              type="button"
              class="shrink-0 rounded-full border px-3 py-1 text-xs font-medium transition-colors active:scale-[0.98]"
              :class="
                bookImportPkTypes.has(opt.value)
                  ? 'border-qhx-primary bg-qhx-primary text-white'
                  : 'border-gray-200 bg-white text-gray-600 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-200'
              "
              :aria-pressed="bookImportPkTypes.has(opt.value)"
              :disabled="bookImportLoading || bookImportSubmitting"
              @click="toggleBookImportPkType(opt.value)"
            >
              {{ opt.label }}
            </button>
          </div>
        </div>
        <div class="min-h-0 flex-1 overflow-y-auto px-3 py-2">
          <div
            v-if="bookImportLoading"
            class="py-10 text-center text-sm text-[var(--ink-muted)]"
          >
            加载中…
          </div>
          <div
            v-else-if="bookImportPkTypes.size === 0"
            class="py-10 text-center text-sm text-[var(--ink-muted)]"
          >
            请至少选择一种类型
          </div>
          <div
            v-else-if="bookImportCandidates.length === 0"
            class="py-10 text-center text-sm text-[var(--ink-muted)]"
          >
            暂无可导入的手账
          </div>
          <button
            v-for="j in bookImportCandidates"
            :key="j.journal_id"
            type="button"
            class="mb-2 flex w-full items-start gap-3 rounded-xl border border-[var(--border-light)] bg-[var(--paper-dent,#f5f5f5)] p-3 text-left transition-transform active:scale-[0.99]"
            :class="bookImportSelected.has(j.journal_id) ? 'ring-2 ring-qhx-primary' : ''"
            @click="toggleBookImportSelect(j.journal_id)"
          >
            <div
              class="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border"
              :class="
                bookImportSelected.has(j.journal_id)
                  ? 'border-qhx-primary bg-qhx-primary text-white'
                  : 'border-gray-300 bg-white dark:border-gray-600 dark:bg-gray-800'
              "
            >
              <UIcon
                v-if="bookImportSelected.has(j.journal_id)"
                name="i-heroicons-check"
                class="h-3.5 w-3.5"
              />
            </div>
            <div class="min-w-0 flex-1">
              <div class="flex items-center gap-2 text-xs text-[var(--ink-muted)]">
                <span>{{ j.journal_time?.slice(0, 10) }}</span>
                <span>{{ getPkTypeLabel(j.pk_type) }}</span>
              </div>
              <p class="mt-0.5 line-clamp-2 text-sm text-[var(--ink-primary)]">
                {{ journalImportPreview(j) }}
              </p>
            </div>
          </button>
        </div>
        <div class="journal-neu-modal-foot flex shrink-0 justify-end gap-2 px-5 py-3">
          <button
            type="button"
            class="inline-flex items-center justify-center rounded-full border border-gray-200 bg-white px-4 py-1.5 text-xs font-medium text-gray-600 disabled:opacity-50 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-200"
            :disabled="bookImportSubmitting"
            @click="closeBookImportModal"
          >
            取消
          </button>
          <button
            type="button"
            class="inline-flex items-center justify-center rounded-full bg-qhx-primary px-4 py-1.5 text-xs font-medium text-white hover:bg-qhx-primaryHover disabled:opacity-50"
            :disabled="bookImportSubmitting || bookImportSelected.size === 0"
            @click="confirmBookImport"
          >
            导入 {{ bookImportSelected.size > 0 ? `(${bookImportSelected.size})` : '' }}
          </button>
        </div>
      </div>
    </QhxModal>

    <!-- 发帖 / 随手记：列表与轮播共用挂载，避免进本轮播时弹层被卸载 -->
    <CommunityPostModal
      v-if="journalPostModalMounted"
      ref="journalPostModalRef"
      v-model="showJournalPostModal"
      modal-title="写新手账"
      :skip-summary-link="true"
      :success-redirect="false"
      :initial-is-open="2"
      @success="onJournalPostSuccess"
    />
    <CommunityCommentModal
      v-if="quickNoteModalMounted"
      ref="quickNoteModalRef"
      v-model="showQuickNoteModal"
      :adapt-tab-bar="false"
      @success="onQuickNoteSuccess"
    />
    <QhxFloatingButton
      v-if="layoutReady && isOwnJournal && (shellMode === 'shelf' || viewMode !== 'carousel')"
      initial-position="bottom-left"
      :bottom-offset="fabBottomOffset"
      :include-safe-area="fabIncludeSafeArea"
    >
      <button
        type="button"
        title="随手记"
        class="journal-quick-note-fab w-12 h-12 rounded-full bg-qhx-primary text-white flex items-center justify-center shadow-lg"
        @click="openQuickNote"
      >
        <UIcon name="i-heroicons-plus" class="text-2xl" />
      </button>
    </QhxFloatingButton>

    <!-- 轮播/列表共用：编辑删除等弹层（按需打开，不随列表 DOM 常驻渲染重内容） -->
    <!-- 添加/编辑手账弹窗（参考 ClothesAdd 使用 QhxModal） -->
    <QhxModal
      v-model="addEditModal"
      :trigger-position="addEditClickPosition"
      :bottom-inset="tabBarInsetPx"
      @close="addEditModal = false"
    >
      <div
        class="journal-neu-modal w-[95vw] max-w-md max-h-[90vh] rounded-2xl overflow-hidden flex flex-col"
        :style="modalPanelStyle"
      >
        <!-- 头部 -->
        <div class="journal-neu-modal-head flex items-center justify-between px-6 py-4 flex-shrink-0">
          <h3 class="text-lg font-semibold text-[var(--ink-primary)]">
            {{
              isEditingInJournalBook
                ? '修改本内日期'
                : editingJournal
                  ? '编辑手账'
                  : '关联手账'
            }}
          </h3>
          <button
            type="button"
            @click="addEditModal = false"
            class="journal-neu-icon-btn w-8 h-8 flex items-center justify-center rounded-full group"
          >
            <UIcon name="i-heroicons-x-mark" class="text-[var(--ink-muted)] group-hover:text-[var(--ink-primary)] transition-colors" />
          </button>
        </div>
        <!-- 内容区域 -->
        <div class="journal-neu-modal-body flex-1 overflow-y-auto p-6 space-y-4 scrollbar-thin scrollbar-thumb-[#c4b8c0] dark:scrollbar-thumb-[#5c4a55] scrollbar-track-transparent">
          <div>
            <label class="block text-sm font-medium mb-1 text-gray-700 dark:text-gray-300">
              {{ isEditingInJournalBook ? '本内日期' : '日期' }}
            </label>
            <QhxDateTimePicker
              v-if="journalDateEditable"
              v-model="form.journal_time"
              placeholder="选择日期"
              mode="date"
              format="YYYY-MM-DD"
              :enable-time-picker="false"
              class="w-full"
            />
            <template v-else>
              <div
                class="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-800/80 text-gray-800 dark:text-gray-200 text-sm"
              >
                {{ form.journal_time }}
              </div>
              <p class="mt-1 text-xs text-gray-500 dark:text-gray-400">
                新增默认为今日；切换到「按日」后可选择其它日期。
              </p>
            </template>
            <p
              v-if="isEditingInJournalBook"
              class="mt-1 text-xs text-gray-500 dark:text-gray-400"
            >
              仅改本手账本内的展示日期，不影响手账列表原日期。
            </p>
          </div>
          <template v-if="!isEditingInJournalBook">
          <div>
            <label class="block text-sm font-medium mb-1 text-gray-700 dark:text-gray-300">
              类型
            </label>
            <!-- 计划类型编辑时不可切换 -->
            <div
              v-if="form.pk_type === 5"
              class="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700/50 text-gray-600 dark:text-gray-400"
            >
              计划（不可更改）
            </div>
            <div
              v-else
              class="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-200 cursor-pointer flex items-center justify-between"
              @click="openTypeModal"
            >
              <span class="text-gray-500 dark:text-gray-400">
                {{ form.pk_type ? pkTypeLabel : '请选择类型' }}
              </span>
              <UIcon name="i-heroicons-chevron-down" class="w-4 h-4 text-gray-400" />
            </div>
          </div>
          <div v-if="form.pk_type && form.pk_type !== 5" class="space-y-1">
            <label class="block text-sm font-medium mb-1 text-gray-700 dark:text-gray-300">
              选择{{ getPkTypeChooseLabel(form.pk_type) }}
            </label>
            <!-- 已选帖子：使用 CommunityItem 风格回显 -->
            <div
              v-if="form.pk_type === 1 && selectedCommunity"
              class="rounded-xl border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700/50 overflow-hidden"
            >
              <CommunityItem
                :item="selectedCommunity"
                size="big"
                :need-jump="true"
                class="!m-0 !shadow-none"
              />
              <div class="px-3 py-2 border-t border-gray-200 dark:border-gray-600 flex justify-end">
                <UButton size="xs" color="gray" variant="ghost" @click="openChooseModal">
                  更换
                </UButton>
              </div>
            </div>
            <!-- 已选服饰：使用服饰卡片回显 -->
            <div
              v-else-if="form.pk_type === 2 && selectedClothes"
              class="rounded-xl border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700/50 p-3"
            >
              <div class="flex gap-3">
                <div class="w-16 h-16 rounded-lg overflow-hidden flex-shrink-0">
                  <img
                    :src="`${BASE_IMG}${selectedClothes.clothes_img || ''}${getImageParams()}`"
                    :alt="selectedClothes.clothes_note"
                    class="w-full h-full object-cover"
                  />
                </div>
                <div class="flex-1 min-w-0">
                  <div class="text-sm font-medium text-gray-800 dark:text-gray-200">
                    {{ selectedClothes.clothes_note || '暂无笔记' }}
                  </div>
                  <div v-if="selectedClothes.wardrobe_status" class="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                    状态：{{ selectedClothes.wardrobe_status }}
                  </div>
                  <div v-if="selectedClothes.clothes_part" class="text-xs text-gray-500 dark:text-gray-400">
                    部位：{{ selectedClothes.clothes_part }}
                  </div>
                </div>
              </div>
              <div class="mt-2 flex justify-end">
                <UButton size="xs" color="gray" variant="ghost" @click="openChooseModal">
                  更换
                </UButton>
              </div>
            </div>
            <!-- 已选搭配：使用搭配卡片回显 -->
            <div
              v-else-if="form.pk_type === 3 && selectedMatching"
              class="rounded-xl border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700/50 p-3"
            >
              <div class="flex gap-3">
                <div
                  v-if="selectedMatching.cover"
                  class="w-16 h-16 rounded-lg overflow-hidden flex-shrink-0"
                >
                  <img
                    :src="`${BASE_IMG}${selectedMatching.cover}${getImageParams()}`"
                    :alt="selectedMatching.note || '搭配图片'"
                    class="w-full h-full object-cover"
                  />
                </div>
                <div class="flex-1 min-w-0">
                  <div class="text-sm font-medium text-gray-800 dark:text-gray-200">
                    {{ selectedMatching.note || '未命名搭配' }}
                  </div>
                  <div v-if="selectedMatching.main_style" class="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                    风格：{{ selectedMatching.main_style }}
                  </div>
                </div>
              </div>
              <div class="mt-2 flex justify-end">
                <UButton size="xs" color="gray" variant="ghost" @click="openChooseModal">
                  更换
                </UButton>
              </div>
            </div>
            <!-- 已选图鉴：使用 LibraryItem 回显 -->
            <div
              v-else-if="form.pk_type === 4 && selectedLibrary"
              class="rounded-xl border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700/50 p-3"
            >
              <LibraryItem :need-jump="false" :size="'mini-list'" :item="selectedLibrary" />
              <div class="mt-2 flex justify-end">
                <UButton size="xs" color="gray" variant="ghost" @click="openChooseModal">
                  更换
                </UButton>
              </div>
            </div>
            <!-- 已选3D场景：使用 SceneItem 回显 -->
            <div
              v-else-if="form.pk_type === 6 && selectedScene"
              class="rounded-xl border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700/50 p-3"
            >
              <SceneItem :need-jump="false" :size="'mini-list'" :item="selectedScene" />
              <div class="mt-2 flex justify-end">
                <UButton size="xs" color="gray" variant="ghost" @click="openChooseModal">
                  更换
                </UButton>
              </div>
            </div>
            <!-- 未选择：显示选择按钮 -->
            <div
              v-else
              class="w-full px-3 py-2 rounded-lg border border-dashed border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 cursor-pointer flex items-center justify-between hover:border-qhx-primary transition-colors"
              @click="openChooseModal"
            >
              <span class="text-gray-500 dark:text-gray-400">
                点击选择{{ getPkTypeChooseLabel(form.pk_type) }}
              </span>
              <UIcon name="i-heroicons-chevron-right" class="w-4 h-4 text-gray-400" />
            </div>
          </div>
          <!-- 计划类型：只读展示，不可切换 -->
          <div v-if="form.pk_type === 5 && editingJournal?.plan" class="space-y-1">
            <label class="block text-sm font-medium mb-1 text-gray-700 dark:text-gray-300">
              关联计划
            </label>
            <div class="rounded-xl border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700/50 p-3">
              <div class="flex gap-3">
                <div
                  v-if="getPlanCoverSrc(editingJournal.plan)"
                  class="w-16 h-16 rounded-lg overflow-hidden flex-shrink-0 bg-gray-100 dark:bg-gray-600"
                >
                  <img
                    :src="getPlanCoverSrc(editingJournal.plan)"
                    :alt="editingJournal.plan.plan_name || '计划'"
                    class="w-full h-full object-cover"
                  />
                </div>
                <div class="flex-1 min-w-0">
                  <div class="text-sm font-medium text-gray-800 dark:text-gray-200">
                    {{ editingJournal.plan.plan_name || '未命名计划' }}
                  </div>
                  <div v-if="editingJournal.plan.plan_note" class="text-xs text-gray-500 dark:text-gray-400 mt-0.5 truncate">
                    {{ editingJournal.plan.plan_note }}
                  </div>
                  <div class="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                    ￥{{ formatPlanMoney(editingJournal.plan.have_money) }}/￥{{ formatPlanMoney(editingJournal.plan.need_money) }}
                  </div>
                </div>
              </div>
              <p class="text-xs text-gray-400 dark:text-gray-500 mt-2">计划类型不可更换</p>
            </div>
          </div>
          <div>
            <label class="block text-sm font-medium mb-1 text-gray-700 dark:text-gray-300">
              标签
            </label>
            <div v-if="visibleTagOptions.length > 0" class="flex flex-wrap gap-2 mb-2">
              <QhxJellyButton v-for="tag in visibleTagOptions" :key="tag">
                <QhxTag
                  :active="isJournalTagSelected(tag)"
                  class="cursor-pointer"
                  @click="toggleJournalTag(tag)"
                >
                  <div class="flex items-center gap-1">
                    <QhxJellyButton
                      v-if="isConfigCustomTag(tag)"
                      class="cursor-pointer flex items-center text-white rounded-full w-[18px] h-[18px] justify-center bg-qhx-primary shrink-0"
                      @click.stop="openDeleteTagConfirm(tag, $event)"
                    >
                      <UIcon name="ant-design:close-outlined" class="text-[14px] text-[#ffffff]" />
                    </QhxJellyButton>
                    <span>{{ tag }}</span>
                  </div>
                </QhxTag>
              </QhxJellyButton>
            </div>
            <customInput ref="tagInputRef" @insert="addJournalTag" />
            <button
              type="button"
              class="journal-neu-icon-btn mt-2 rounded-lg px-3 py-1.5 text-xs text-[var(--ink-muted)]"
              @click="openTagInput($event)"
            >
              添加自定义标签
            </button>
          </div>
          <div>
            <label class="block text-sm font-medium mb-1 text-gray-700 dark:text-gray-300">
              笔记内容
            </label>
            <UTextarea
              v-model="form.note"
              :rows="3"
              placeholder="今日搭配记录、心情笔记..."
              class="w-full"
            />
          </div>
          </template>
        </div>
        <!-- 底部按钮：有 tabbar 时由 Modal bottomInset 抬高；无 tabbar 仍保留安全区 -->
        <div
          class="journal-neu-modal-foot flex-shrink-0 px-6 pt-4 flex gap-2 justify-end"
          :style="{
            paddingBottom:
              tabBarInsetPx > 0
                ? '1rem'
                : 'max(1rem, env(safe-area-inset-bottom, 0px))',
          }"
        >
          <UButton color="gray" variant="outline" @click="addEditModal = false">
            取消
          </UButton>
          <UButton
            color="primary"
            :loading="addEditLoading"
            @click="handleAddEditSubmit"
          >
            {{ editingJournal ? '保存' : '添加' }}
          </UButton>
        </div>
      </div>
    </QhxModal>

    <!-- 类型选择弹框（关联表单选类型后打开对应选择器） -->
    <QhxModal
      v-model="typeModalShow"
      :trigger-position="typeModalPosition"
      :bottom-inset="tabBarInsetPx"
      @close="typeModalShow = false"
    >
      <div class="journal-neu-type-pop w-[220px] rounded-2xl p-4">
        <h3 class="mb-3 text-sm font-bold text-[var(--ink-primary)]">选择类型</h3>

        <button
          type="button"
          class="journal-neu-type-row group flex w-full items-center gap-3 rounded-xl p-3 text-left transition-transform active:scale-[0.99]"
          @click="selectTypeAndOpenChooser(1)"
        >
          <div
            class="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500 transition-transform group-hover:scale-110 dark:bg-amber-600"
          >
            <UIcon name="material-symbols:article-rounded" class="text-base text-white" />
          </div>
          <div class="flex-1">
            <div class="text-sm font-medium text-[var(--ink-primary)]">帖子</div>
            <div class="text-xs text-[var(--ink-muted)]">添加帖子记录</div>
          </div>
        </button>

        <button
          type="button"
          class="journal-neu-type-row group mt-2 flex w-full items-center gap-3 rounded-xl p-3 text-left transition-transform active:scale-[0.99]"
          @click="selectTypeAndOpenChooser(2)"
        >
          <div
            class="flex h-8 w-8 items-center justify-center rounded-lg bg-purple-500 transition-transform group-hover:scale-110 dark:bg-purple-600"
          >
            <UIcon name="material-symbols:checkroom-rounded" class="text-base text-white" />
          </div>
          <div class="flex-1">
            <div class="text-sm font-medium text-[var(--ink-primary)]">服饰</div>
            <div class="text-xs text-[var(--ink-muted)]">添加服饰记录</div>
          </div>
        </button>

        <button
          type="button"
          class="journal-neu-type-row group mt-2 flex w-full items-center gap-3 rounded-xl p-3 text-left transition-transform active:scale-[0.99]"
          @click="selectTypeAndOpenChooser(3)"
        >
          <div
            class="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-500 transition-transform group-hover:scale-110 dark:bg-rose-600"
          >
            <UIcon name="material-symbols:style-rounded" class="text-base text-white" />
          </div>
          <div class="flex-1">
            <div class="text-sm font-medium text-[var(--ink-primary)]">搭配</div>
            <div class="text-xs text-[var(--ink-muted)]">添加搭配记录</div>
          </div>
        </button>

        <button
          type="button"
          class="journal-neu-type-row group mt-2 flex w-full items-center gap-3 rounded-xl p-3 text-left transition-transform active:scale-[0.99]"
          @click="selectTypeAndOpenChooser(4)"
        >
          <div
            class="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-500 transition-transform group-hover:scale-110 dark:bg-blue-600"
          >
            <UIcon name="material-symbols:menu-book-rounded" class="text-base text-white" />
          </div>
          <div class="flex-1">
            <div class="text-sm font-medium text-[var(--ink-primary)]">图鉴</div>
            <div class="text-xs text-[var(--ink-muted)]">添加图鉴记录</div>
          </div>
        </button>

        <button
          v-if="canSelectSceneType"
          type="button"
          class="journal-neu-type-row group mt-2 flex w-full items-center gap-3 rounded-xl p-3 text-left transition-transform active:scale-[0.99]"
          @click="selectTypeAndOpenChooser(6)"
        >
          <div
            class="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500 transition-transform group-hover:scale-110 dark:bg-emerald-600"
          >
            <UIcon name="material-symbols:view-in-ar-rounded" class="text-base text-white" />
          </div>
          <div class="flex-1">
            <div class="text-sm font-medium text-[var(--ink-primary)]">3D场景</div>
            <div class="text-xs text-[var(--ink-muted)]">添加3D场景记录</div>
          </div>
        </button>
      </div>
    </QhxModal>

    <!-- 手账条目更多（编辑 / 删除） -->
    <QhxModal
      v-model="journalEntryMoreModal"
      :trigger-position="journalEntryMorePosition"
      :bottom-inset="tabBarInsetPx"
      @close="closeJournalEntryMoreMenu"
    >
      <div class="journal-neu-type-pop p-4 w-[200px] rounded-2xl">
        <h3 class="text-sm font-bold mb-3 text-[var(--ink-primary)]">更多选项</h3>

        <button
          v-if="deleteInCustomBook"
          type="button"
          class="journal-neu-type-row w-full flex items-center gap-3 p-3 rounded-xl text-left group transition-transform active:scale-[0.99]"
          @click="onJournalEntryMoreEditBookDate($event)"
        >
          <div
            class="w-8 h-8 bg-amber-500 dark:bg-amber-600 rounded-lg flex items-center justify-center group-hover:scale-110 transition-transform"
          >
            <UIcon name="i-heroicons-calendar-days" class="text-base text-white" />
          </div>
          <div class="flex-1 min-w-0">
            <div class="text-sm font-medium text-[var(--ink-primary)]">改日期</div>
            <div class="text-xs text-[var(--ink-muted)]">修改本内展示日期</div>
          </div>
        </button>

        <button
          v-if="pendingMoreJournal?.pk_type !== 0"
          type="button"
          class="journal-neu-type-row mt-2 w-full flex items-center gap-3 p-3 rounded-xl text-left group transition-transform active:scale-[0.99]"
          @click="onJournalEntryMoreEditOriginal($event)"
        >
          <div
            class="w-8 h-8 bg-sky-500 dark:bg-sky-600 rounded-lg flex items-center justify-center group-hover:scale-110 transition-transform"
          >
            <UIcon name="i-heroicons-pencil-square" class="text-base text-white" />
          </div>
          <div class="flex-1 min-w-0">
            <div class="text-sm font-medium text-[var(--ink-primary)]">
              {{ deleteInCustomBook ? '编辑原手账' : '编辑' }}
            </div>
            <div class="text-xs text-[var(--ink-muted)]">
              {{ deleteInCustomBook ? '修改手账列表中的记录' : '修改手账记录' }}
            </div>
          </div>
        </button>

        <button
          type="button"
          class="journal-neu-type-row w-full flex items-center gap-3 p-3 rounded-xl text-left group transition-transform active:scale-[0.99]"
          :class="{
            'mt-2':
              deleteInCustomBook || pendingMoreJournal?.pk_type !== 0,
          }"
          @click="onJournalEntryMoreDelete($event)"
        >
          <div
            class="w-8 h-8 bg-red-500 dark:bg-red-600 rounded-lg flex items-center justify-center group-hover:scale-110 transition-transform"
          >
            <UIcon name="i-heroicons-trash" class="text-base text-white" />
          </div>
          <div class="min-w-0 flex-1">
            <div class="text-sm font-medium text-[var(--ink-primary)]">
              {{ deleteInCustomBook ? '移除' : '删除' }}
            </div>
            <div class="text-xs text-[var(--ink-muted)]">
              {{ deleteInCustomBook ? '从本手账本移出' : '移除此条手账' }}
            </div>
          </div>
        </button>
      </div>
    </QhxModal>

    <!-- 帖子选择 -->
    <CommunityChoose
      ref="communityChooseRef"
      :only-mine="true"
      @choose="onCommunityChoose"
    />
    <!-- 服饰选择 -->
    <WardrobeClothesChoose ref="wardrobeClothesChooseRef" @choose="onClothesChoose" />
    <!-- 搭配选择 -->
    <MatchingChoose
      ref="matchingChooseRef"
      :filter-list="matchingFilterList"
      @choose="onMatchingChoose"
    />
    <!-- 图鉴选择 -->
    <LibraryChoose
      ref="libraryChooseRef"
      :multiple="false"
      @choose="onLibraryChoose"
    />
    <!-- 3D场景选择 -->
    <SceneChoose ref="sceneChooseRef" @choose="onSceneChoose" />

    <!-- 删除自定义标签确认 -->
    <QhxModal
      v-model="deleteTagModal"
      :trigger-position="deleteTagModalPosition"
      :bottom-inset="tabBarInsetPx"
      @close="closeDeleteTagConfirm"
    >
      <div
        class="w-[320px] max-w-[90vw] rounded-[10px] border border-gray-200/50 bg-white p-6 shadow-lg dark:border-gray-700/50 dark:bg-gray-800"
      >
        <h3 class="mb-2 text-base font-bold text-gray-800 dark:text-gray-100">删除标签</h3>
        <p class="text-sm text-gray-600 dark:text-gray-300">
          确定删除标签「{{ pendingDeleteTag }}」？将从你的标签库中移除，已选手账中的该标签也会被取消选中。
        </p>
        <div class="mt-6 flex justify-end gap-2">
          <button
            type="button"
            class="inline-flex items-center justify-center rounded-full border border-gray-200 bg-white px-4 py-1.5 text-xs font-medium text-gray-600 disabled:opacity-50 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-200"
            :disabled="deleteTagLoading"
            @click.stop="closeDeleteTagConfirm"
          >
            取消
          </button>
          <button
            type="button"
            class="inline-flex items-center justify-center rounded-full bg-red-500 px-4 py-1.5 text-xs font-medium text-white hover:bg-red-600 disabled:opacity-50"
            :disabled="deleteTagLoading"
            @click.stop="confirmDeleteJournalTag"
          >
            {{ deleteTagLoading ? '删除中…' : '确认删除' }}
          </button>
        </div>
      </div>
    </QhxModal>

    <!-- 删除手账条目确认：自定义本内默认仅移出本；勾选才删列表 -->
    <QhxModal
      v-model="deleteModal"
      :trigger-position="deleteModalPosition"
      :bottom-inset="tabBarInsetPx"
      :close-on-backdrop="!deleteLoading"
      @close="closeDeleteConfirm"
    >
      <div
        class="w-[320px] max-w-[90vw] rounded-[10px] border border-gray-200/50 bg-white p-6 shadow-lg dark:border-gray-700/50 dark:bg-gray-800"
      >
        <h3 class="mb-2 text-base font-bold text-gray-800 dark:text-gray-100">
          {{ deleteInCustomBook ? '从手账本移除' : '删除手账' }}
        </h3>
        <p class="text-sm text-gray-600 dark:text-gray-300">
          <template v-if="deleteInCustomBook">
            确定将这条记录从当前手账本移除？默认不会删除「手账列表」里的原条目。
          </template>
          <template v-else>确定要删除该手账记录吗？删除后无法恢复。</template>
        </p>
        <label
          v-if="deleteInCustomBook"
          class="mt-4 flex cursor-pointer items-start gap-2.5 select-none"
        >
          <input
            v-model="deleteAlsoFromList"
            type="checkbox"
            class="mt-0.5 h-4 w-4 shrink-0 rounded border-gray-300 text-qhx-primary focus:ring-qhx-primary/40"
            :disabled="deleteLoading"
          >
          <span class="text-sm leading-snug text-gray-700 dark:text-gray-200">
            同时在手账列表中删除
            <span class="mt-0.5 block text-xs text-gray-500 dark:text-gray-400">
              勾选后会彻底删除该条手账，无法恢复
            </span>
          </span>
        </label>
        <div class="mt-6 flex justify-end gap-2">
          <button
            type="button"
            class="inline-flex items-center justify-center rounded-full border border-gray-200 bg-white px-4 py-1.5 text-xs font-medium text-gray-600 disabled:opacity-50 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-200"
            :disabled="deleteLoading"
            @click="closeDeleteConfirm"
          >
            取消
          </button>
          <button
            type="button"
            class="inline-flex items-center justify-center rounded-full bg-red-500 px-4 py-1.5 text-xs font-medium text-white hover:bg-red-600 disabled:opacity-50"
            :disabled="deleteLoading"
            @click="handleDelete"
          >
            {{
              deleteLoading
                ? '处理中…'
                : deleteInCustomBook && !deleteAlsoFromList
                  ? '确认移除'
                  : '确认删除'
            }}
          </button>
        </div>
      </div>
    </QhxModal>
  </div>
</template>

<script setup lang="ts">
import { ref, inject, computed, watch, nextTick, defineAsyncComponent } from 'vue'
import { waitForMountedRef } from '@/composables/useWaitMountedRef'
import {
  journalList,
  journalListByDate,
  journalCompListByDate,
  journalCompCarousel,
  journalInsert,
  journalUpdate,
  journalDelete,
  type JournalCompCarouselDay,
} from '@/api/journal'
import {
  getCompDetailList,
  insertCompDetailArray,
  updateCompDetail,
} from '@/api/compilations'
import type { Journal, User, Scene, Comment } from '@/types/api'
import { getUserSpace } from '@/api/user'
import type { JournalCalendarSharePayload } from '@/utils/journalShareCanvas'
import type { Community, Library, PlanList } from '@/types/api'
import type { WardrobeClothes } from '@/types/api'
import { useUserStore } from '@/stores/user'
import dayjs from 'dayjs'
import type CommunityCommentModalType from '@/components/community/CommentModal.vue'
import QhxFloatingButton from '@/components/Qhx/FloatingButton.vue'
import { getCommunityDetail } from '@/api/community'
import { getClothesDetail } from '@/api/wardrobe'
import { getMatchingDetail } from '@/api/matching_list'
import { getLibraryDetail } from '@/api/library'
import { getSceneId } from '@/api/scene'
import type { MatchingListItem } from '@/api/matching_list'
import { BASE_IMG } from '@/utils/ipConfig'
import { firstCommunityDisplayPath } from '@/utils/communityLiveMedia'
import { firstPlanCoverPath } from '@/utils/planCover'
import {
  hasSceneArTarget,
  pickArTargetFromSceneJson
} from '@/utils/ar/sceneArTarget'
import { useConfigStore } from '@/stores/config'
import { needsNativeBackSlot as checkNativeBackSlot } from '@/utils/nativeShell'
import {
  openLibraryWebPath,
  openLibraryDetailTab,
  openCommunityDetailTab,
} from '@/composables/useLibraryDetailNavigation'
import {
  JOURNAL_SIGN_IN_FILTER_TAG,
  JOURNAL_DEFAULT_TAGS,
  JOURNAL_TAGS_CONFIG_KEY,
  getJournalCustomTagsFromUser,
  mergeJournalTagOptions,
  isJournalDefaultTag
} from '@/composables/useJournalTagConfig'
import {
  useJournalBooks,
  type JournalBook,
} from '@/composables/useJournalBooks'
import {
  buildJournalThemeTokenStyle,
  useCommunityDetailTheme,
} from '@/composables/useCommunityDetailTheme'
import { resolveUserGlobalCustomStyle } from '@/utils/communityCustomStyle'

const JournalCalendarShareImage = defineAsyncComponent(
  () => import('@/components/journal/JournalCalendarShareImage.vue'),
)
const JournalCarouselMode = defineAsyncComponent(
  () => import('@/components/journal/JournalCarouselMode.vue'),
)
const JournalBookShelf = defineAsyncComponent(
  () => import('@/components/journal/JournalBookShelf.vue'),
)
const JournalBookCreateModal = defineAsyncComponent(
  () => import('@/components/journal/JournalBookCreateModal.vue'),
)
const CommunityChoose = defineAsyncComponent(
  () => import('@/components/community/CommunityChoose.vue'),
)
const CommentItem = defineAsyncComponent(
  () => import('@/components/comment/CommentItem.vue'),
)
const CommunityItem = defineAsyncComponent(
  () => import('@/components/community/CommunityItem.vue'),
)
const loadCommunityCommentModal = () => import('@/components/community/CommentModal.vue')
const CommunityCommentModal = defineAsyncComponent(loadCommunityCommentModal)
const WardrobeClothesChoose = defineAsyncComponent(
  () => import('@/components/Wardrobe/WardrobeClothesChoose.vue'),
)
const MatchingChoose = defineAsyncComponent(
  () => import('@/components/matching/MatchingChoose.vue'),
)
const LibraryChoose = defineAsyncComponent(
  () => import('@/components/library/LibraryChoose.vue'),
)
const LibraryItem = defineAsyncComponent(
  () => import('@/components/library/LibraryItem.vue'),
)
const SceneChoose = defineAsyncComponent(
  () => import('@/components/scene/SceneChoose.vue'),
)
const SceneItem = defineAsyncComponent(
  () => import('@/components/scene/SceneItem.vue'),
)
const customInput = defineAsyncComponent(
  () => import('@/components/Clothes/customInput.vue'),
)
const loadCommunityPostModal = () => import('@/components/community/CommunityPostModal.vue')
const CommunityPostModal = defineAsyncComponent(loadCommunityPostModal)

definePageMeta({
  ssr: false
})

const route = useRoute()
const layoutReady = inject('layoutReady') as Ref<boolean>
const userStore = useUserStore()
const configStore = useConfigStore()
const toast = useToast()

/** iOS Tab 内嵌：底部留白（query.tabbar → configStore），避免内容/弹框被原生栏挡住 */
const tabBarInsetPx = computed(() => {
  const n = Number(configStore.tabBarHeight || 0)
  return Number.isFinite(n) && n > 0 ? n : 0
})

/**
 * iOS / Android Outlink 有原生返回时工具栏 `pl-11` 让开。
 * 有底部高度说明在 Tab 里，原生不会叠返回键，不必再占位。
 */
const needsNativeBackSlot = computed(
  () => checkNativeBackSlot() && tabBarInsetPx.value <= 0,
)
const modalPanelStyle = computed(() =>
  tabBarInsetPx.value > 0
    ? { maxHeight: `calc(90dvh - ${tabBarInsetPx.value}px)` }
    : undefined,
)
const filterModalPanelStyle = computed(() =>
  tabBarInsetPx.value > 0
    ? { maxHeight: `calc(70dvh - ${tabBarInsetPx.value}px)` }
    : undefined,
)
/** 导入弹层：固定高度，减去 Tab 栏 / 底部安全区，避免随内容伸缩又贴底 */
const bookImportPanelStyle = computed(() => {
  const inset = tabBarInsetPx.value
  const bottom =
    inset > 0
      ? `${inset}px`
      : 'env(safe-area-inset-bottom, 0px)'
  const h = `calc(80dvh - ${bottom})`
  return {
    height: h,
    maxHeight: h,
  }
})
/**
 * 随手记 FAB 底部抬高：
 * - Tab 内嵌：tabBarHeight 已含安全区，勿再叠 env(safe-area)
 * - 无 Tab：交给 FloatingButton 默认叠加 safe-area
 */
const fabBottomOffset = computed(() => 16 + tabBarInsetPx.value)
const fabIncludeSafeArea = computed(() => tabBarInsetPx.value <= 0)
const journalPageStyle = computed(() =>
  tabBarInsetPx.value > 0
    ? {
        paddingBottom: `${tabBarInsetPx.value}px`,
        '--journal-tabbar-inset': `${tabBarInsetPx.value}px`,
      }
    : undefined,
)

const getImageParams = () => configStore.config?.image_params || ''

const port = computed(() => configStore.getPort())

function canJumpJournalItem(j: Journal): boolean {
  // 签到/手账(0)、计划(5) 不跳转；其余有关联实体才可进详情
  if (j.pk_type === 1) return !!j.community?.community_id
  if (j.pk_type === 2) return !!j.wardrobe_clothes?.clothes_id
  if (j.pk_type === 3) return !!j.matching_list?.matching_id
  if (j.pk_type === 4) return !!j.library?.library_id
  if (j.pk_type === 6) return !!j.sence?.sence_id
  return false
}

function openCommunityDetail(communityId: number) {
  if (!import.meta.client) return
  openCommunityDetailTab(communityId)
}

/** 跳转关联详情（轮播「查看详情」直接调用；列表点击需避开按钮） */
function jumpJournalLinkedDetail(j: Journal) {
  if (!canJumpJournalItem(j)) return

  if (j.pk_type === 1 && j.community?.community_id) {
    openCommunityDetail(j.community.community_id)
  } else if (j.pk_type === 2 && j.wardrobe_clothes?.clothes_id) {
    openLibraryWebPath(`/clothes/detail/${j.wardrobe_clothes.clothes_id}`)
  } else if (j.pk_type === 3 && j.matching_list?.matching_id) {
    openLibraryWebPath(`/matching/detail/${j.matching_list.matching_id}`)
  } else if (j.pk_type === 4 && j.library?.library_id) {
    openLibraryDetailTab(j.library.library_id)
  } else if (j.pk_type === 6 && j.sence?.sence_id) {
    openLibraryWebPath(`/scene/detail/${j.sence.sence_id}`)
  }
}

function onJournalItemClick(j: Journal, event: MouseEvent) {
  const target = event.target as HTMLElement
  if (target.closest('button, a, [role="button"]')) return
  jumpJournalLinkedDetail(j)
}

// [id] 为用户 ID
const userId = computed(() => {
  const id = route.params.id as string
  const num = Number(id)
  return Number.isNaN(num) ? null : num
})

const isOwnJournal = computed(
  () => userId.value !== null && userId.value === userStore.user?.user_id
)

const now = new Date()
const yearSelect = ref(now.getFullYear())
const monthSelect = ref(now.getMonth() + 1)
const dayCountLoading = ref(false)
/** 是否已有日网格缓存（用于静默刷新时不闪白屏） */
const hasDayGridCache = computed(() => Object.keys(journalMapByDay.value).length > 0)
/**
 * 壳层：shelf=手账本卡片切换（默认）；inside=已进入某本
 * 视图：按月 | 按日(列表) | 轮播
 */
const shellMode = ref<'shelf' | 'inside'>('shelf')
const viewMode = ref<'month' | 'day' | 'carousel'>('day')
const activeBookId = ref(0)
const shelfIndex = ref(0)
const createBookModal = ref(false)
const createBookModalPosition = ref({ x: 0, y: 0 })
const editingBook = ref<JournalBook | null>(null)
const deleteBookModal = ref(false)
const deleteBookModalPosition = ref({ x: 0, y: 0 })
const pendingDeleteBook = ref<JournalBook | null>(null)

const {
  books: journalBooks,
  createBook,
  updateBook,
  removeBook,
  linkJournalToBook,
  unlinkJournalFromBook,
} = useJournalBooks(userId)

const activeBook = computed(() =>
  journalBooks.value.find((b) => b.book_id === activeBookId.value) ?? journalBooks.value[0],
)

function onOpenJournalBook(book: JournalBook) {
  activeBookId.value = book.book_id
  shellMode.value = 'inside'
  if (book.is_default || book.book_id === 0) {
    switchToDayView()
  } else {
    switchToCarouselView()
  }
}

function backToJournalShelf() {
  shellMode.value = 'shelf'
  viewMode.value = 'day'
  expandedDay.value = null
}

function openCreateJournalBook(event: MouseEvent) {
  editingBook.value = null
  createBookModalPosition.value = { x: event.clientX, y: event.clientY }
  createBookModal.value = true
}

function openEditJournalBook(book: JournalBook, event: MouseEvent) {
  editingBook.value = book
  createBookModalPosition.value = { x: event.clientX, y: event.clientY }
  createBookModal.value = true
}

function openDeleteJournalBook(book: JournalBook) {
  if (book.is_default || book.book_id <= 0) return
  pendingDeleteBook.value = book
  deleteBookModalPosition.value = {
    x: typeof window !== 'undefined' ? window.innerWidth / 2 : 0,
    y: typeof window !== 'undefined' ? window.innerHeight / 2 : 0,
  }
  deleteBookModal.value = true
}

function closeDeleteJournalBook() {
  deleteBookModal.value = false
  pendingDeleteBook.value = null
}

async function confirmDeleteJournalBook() {
  const book = pendingDeleteBook.value
  if (!book || book.book_id <= 0) {
    closeDeleteJournalBook()
    return
  }
  try {
    await removeBook(book.book_id)
    if (shelfIndex.value >= journalBooks.value.length) {
      shelfIndex.value = Math.max(0, journalBooks.value.length - 1)
    }
    toast.add({
      title: '已删除手账本',
      description: book.book_name,
      color: 'green',
      icon: 'i-heroicons-check-circle',
    })
    closeDeleteJournalBook()
  } catch (e) {
    toast.add({
      title: '删除失败',
      description: e instanceof Error ? e.message : '请稍后重试',
      color: 'red',
      icon: 'i-heroicons-exclamation-circle',
    })
  }
}

async function onJournalBookCreated(payload: {
  book_name: string
  book_cover: string
  book_desc: string
  custom_style?: Record<string, unknown> | null
}) {
  try {
    const book = await createBook(payload)
    toast.add({
      title: '手账本已创建',
      description: book.book_name,
      color: 'green',
      icon: 'i-heroicons-check-circle',
    })
    const idx = journalBooks.value.findIndex((b) => b.book_id === book.book_id)
    if (idx >= 0) shelfIndex.value = idx
  } catch (e) {
    toast.add({
      title: '创建失败',
      description: e instanceof Error ? e.message : '请稍后重试',
      color: 'red',
      icon: 'i-heroicons-exclamation-circle',
    })
  }
}

async function onJournalBookUpdated(payload: {
  book_id: number
  book_name: string
  book_cover: string
  book_desc: string
  custom_style?: Record<string, unknown> | null
}) {
  try {
    await updateBook(payload.book_id, {
      book_name: payload.book_name,
      book_cover: payload.book_cover,
      book_desc: payload.book_desc,
      custom_style: payload.custom_style,
    })
    editingBook.value = null
    toast.add({
      title: '手账本已更新',
      description: payload.book_name,
      color: 'green',
      icon: 'i-heroicons-check-circle',
    })
  } catch (e) {
    toast.add({
      title: '保存失败',
      description: e instanceof Error ? e.message : '请稍后重试',
      color: 'red',
      icon: 'i-heroicons-exclamation-circle',
    })
  }
}

/** 自定义本内新增条目后挂到当前合集（pk_type=2，library_id=journal_id） */
async function linkJournalToActiveBook(journalId: number) {
  if (shellMode.value !== 'inside') return
  const bookId = activeBookId.value
  if (!bookId || bookId <= 0 || !journalId) return
  try {
    await linkJournalToBook(bookId, journalId)
  } catch (e) {
    console.warn('[journal] /comp/detail/insert 失败', e)
    toast.add({
      title: '已写入手账，但加入当前手账本失败',
      description: e instanceof Error ? e.message : '请稍后重试',
      icon: 'i-heroicons-exclamation-triangle',
      color: 'orange',
    })
  }
}

watch(createBookModal, (open) => {
  if (!open) editingBook.value = null
})

function onCarouselExit() {
  // 从书架进入的非主手账：退出回到书架；列表内切轮播则回按日
  if (activeBook.value && !activeBook.value.is_default && activeBook.value.book_id !== 0) {
    backToJournalShelf()
    return
  }
  switchToDayView()
}
const monthViewLoading = ref(false)
const hasMonthViewCache = computed(() => Object.keys(monthViewData.value).length > 0)
/** 列表模式：聚合拉取的手账（按 journal_time 分组展示） */
const listModeLoading = ref(false)
const hasListCache = computed(() => listModeJournals.value.length > 0)
const listModeJournals = ref<Journal[]>([])
/** 按月视图：12个月的数据 { month, count, firstImage } */
const monthViewData = ref<Record<number, { count: number; firstImage: string | null }>>({})
/** 按日期(日)分组的手账数据，切换月份时预分组，切换日时直接取用 */
const journalMapByDay = ref<Record<number, Journal[]>>({})
/** 按月视图：各月原始手账列表（供标签筛选重算 count/封面） */
const monthJournalsByMonth = ref<Record<number, Journal[]>>({})
const expandedDay = ref<number | null>(null)
/** 标签筛选（OR：命中任一选中标签即展示） */
const filterTags = ref<string[]>([])

function parseJournalTags(tags?: string | null): string[] {
  if (!tags) return []
  return tags.split(',').map((t) => t.trim()).filter(Boolean)
}

function journalMatchesTagFilter(j: Journal): boolean {
  if (filterTags.value.length === 0) return true
  const tags = parseJournalTags(j.tags)
  return filterTags.value.some((ft) => {
    if (ft === JOURNAL_SIGN_IN_FILTER_TAG) {
      return j.pk_type === 0 || tags.includes(ft)
    }
    return tags.includes(ft)
  })
}

function filterJournalList(list: Journal[]): Journal[] {
  if (filterTags.value.length === 0) return list
  return list.filter(journalMatchesTagFilter)
}

function toggleFilterTag(tag: string) {
  const idx = filterTags.value.indexOf(tag)
  if (idx === -1) filterTags.value.push(tag)
  else filterTags.value.splice(idx, 1)
}

function clearFilterTags() {
  filterTags.value = []
}

const filterModalShow = ref(false)
const filterModalPosition = ref({ x: 0, y: 0 })
const journalShareRef = ref<{
  generateAndUpload: () => Promise<void>
} | null>(null)
const journalShareGenerating = ref(false)
const journalOwnerProfile = ref<User | null>(null)

/** 手账主人全局主题（message_config.custom_style）；书架与默认「手账列表」共用 */
const globalCustomStyle = computed(() => {
  const mc = isOwnJournal.value
    ? userStore.user?.message_config
    : journalOwnerProfile.value?.message_config
  return resolveUserGlobalCustomStyle(mc ?? null)
})

/**
 * 主题来源：
 * - 自定义手账本 → 本内 custom_style
 * - 默认「手账列表」→ 用户全局主题
 */
const activeBookCustomStyle = computed(() => {
  const book = activeBook.value
  if (!book) return null
  if (book.is_default || book.book_id <= 0) return globalCustomStyle.value
  return book.custom_style ?? null
})

const listThemeEntity = computed(() =>
  activeBookCustomStyle.value
    ? { custom_style: activeBookCustomStyle.value }
    : null,
)
const {
  customStyle: listResolvedTheme,
  pageBackgroundStyle: listPageBackgroundStyleRaw,
} = useCommunityDetailTheme(listThemeEntity)
const listThemeRootStyle = computed(() =>
  buildJournalThemeTokenStyle(listResolvedTheme.value),
)
/** 仅有字色/按钮色时不盖白底，避免冲掉默认纸色 */
const listPageBackgroundStyle = computed(() => {
  const t = listResolvedTheme.value
  if (!t?.backColor && !t?.backgroundPath) return {}
  return listPageBackgroundStyleRaw.value
})

const journalDisplayName = computed(() => {
  if (isOwnJournal.value) {
    return userStore.user?.user_name?.trim() || '我的手账'
  }
  return journalOwnerProfile.value?.user_name?.trim() || '手账'
})

const journalSharePayload = computed((): JournalCalendarSharePayload | null => {
  if (shellMode.value !== 'inside' || !userId.value || viewMode.value !== 'day') return null
  const days = allDaysInMonth.value.map((d) => ({
    day: d.day,
    count: d.count,
    firstImage: d.firstImage
  }))
  const totalCount = days.reduce((sum, d) => sum + d.count, 0)
  return {
    userName: journalDisplayName.value,
    year: yearSelect.value,
    month: monthSelect.value,
    tags: [...filterTags.value],
    totalCount,
    days
  }
})

function openFilterModal(event: MouseEvent) {
  filterModalPosition.value = { x: event.clientX, y: event.clientY }
  filterModalShow.value = true
}

async function generateJournalShare() {
  if (journalShareGenerating.value) return
  if (viewMode.value !== 'day') {
    toast.add({
      title: '请切换到「按日」视图后生成分享图',
      icon: 'i-heroicons-information-circle',
      color: 'amber'
    })
    return
  }
  journalShareGenerating.value = true
  try {
    await nextTick()
    await journalShareRef.value?.generateAndUpload()
  } finally {
    journalShareGenerating.value = false
  }
}

async function loadJournalOwnerProfile() {
  const uid = userId.value
  if (!uid) {
    journalOwnerProfile.value = null
    return
  }
  if (isOwnJournal.value) {
    journalOwnerProfile.value = userStore.user
    return
  }
  try {
    journalOwnerProfile.value = await getUserSpace({ user_id: uid })
  } catch {
    journalOwnerProfile.value = null
  }
}

const daysInCurrentMonth = computed(
  () => new Date(yearSelect.value, monthSelect.value, 0).getDate()
)

/** 从单条手账中提取第一张图片路径：community=img_list(逗号分割，Live→jpg)，comment=mount_img，wardrobe_clothes=clothes_img */
function getFirstImageFromJournal(j: Journal): string | null {
  if (j.pk_type === 1 && j.community?.img_list) {
    return firstCommunityDisplayPath(j.community.img_list)
  }
  if (j.pk_type === 0 && j.comment?.mount_img) {
    const first = j.comment.mount_img.split(',')[0]?.trim()
    return first || null
  }
  if (j.pk_type === 2 && j.wardrobe_clothes?.clothes_img) {
    return j.wardrobe_clothes.clothes_img.trim() || null
  }
  if (j.pk_type === 3 && j.matching_list?.cover) {
    return j.matching_list.cover.trim() || null
  }
  if (j.pk_type === 4 && j.library?.cover) {
    return j.library.cover.trim() || null
  }
  if (j.pk_type === 5 && j.plan) {
    const first = firstPlanCoverPath(j.plan.plan_cover || j.plan.parent_plan?.plan_cover)
    if (first) return first
    if (j.plan.wardrobe_clothes?.clothes_img) return j.plan.wardrobe_clothes.clothes_img.trim()
    return null
  }
  if (j.pk_type === 6 && j.sence?.sence_cover) {
    return j.sence.sence_cover.trim() || null
  }
  return null
}

const allDaysInMonth = computed(() => {
  // 书架壳层不派生日网格，避免未进本就扫整月封面
  if (shellMode.value !== 'inside') return []
  const map = journalMapByDay.value
  const today = dayjs()
  const isCurrentMonth =
    yearSelect.value === today.year() && monthSelect.value === today.month() + 1
  const todayDay = today.date()
  return Array.from({ length: daysInCurrentMonth.value }, (_, i) => {
    const day = i + 1
    const list = filterJournalList(map[day] ?? [])
    let firstImage: string | null = null
    for (const j of list) {
      firstImage = getFirstImageFromJournal(j)
      if (firstImage) break
    }
    return {
      day,
      count: list.length,
      firstImage,
      isToday: isCurrentMonth && day === todayDay
    }
  })
})

/** 列表模式：YYYY-MM-DD → 当日记录（日期降序，日内按创建时间降序）；轮播/书架跳过 */
const journalGroupsByDay = computed(() => {
  if (shellMode.value !== 'inside' || viewMode.value === 'carousel') return []
  const map = new Map<string, Journal[]>()
  for (const j of filterJournalList(listModeJournals.value)) {
    const key = dateKeyFromJournalTime(j.journal_time)
    if (!key) continue
    const arr = map.get(key)
    if (arr) arr.push(j)
    else map.set(key, [j])
  }
  const keys = [...map.keys()].sort((a, b) => b.localeCompare(a))
  return keys.map((dateKey) => {
    const items = (map.get(dateKey) ?? []).slice().sort((a, b) => {
      const ta = a.create_time ? dayjs(a.create_time).valueOf() : 0
      const tb = b.create_time ? dayjs(b.create_time).valueOf() : 0
      return tb - ta
    })
    return {
      dateKey,
      title: dayjs(dateKey).format('YYYY年M月D日'),
      items
    }
  })
})

/** 未选日期显示全量列表，选中日期只显示当日 */
const showFullList = computed(() => expandedDay.value === null)

const displayJournalGroups = computed(() => {
  if (shellMode.value !== 'inside' || viewMode.value === 'carousel') return []
  if (expandedDay.value !== null) {
    const items = filterJournalList(journalMapByDay.value[expandedDay.value] ?? []).slice().sort((a, b) => {
      const ta = a.create_time ? dayjs(a.create_time).valueOf() : 0
      const tb = b.create_time ? dayjs(b.create_time).valueOf() : 0
      return tb - ta
    })
    const dateKey = dayjs(
      `${yearSelect.value}-${String(monthSelect.value).padStart(2, '0')}-${String(expandedDay.value).padStart(2, '0')}`
    ).format('YYYY-MM-DD')
    return [{
      dateKey,
      title: `${yearSelect.value}年${monthSelect.value}月${expandedDay.value}日`,
      items
    }]
  }
  return journalGroupsByDay.value
})

/** 手账关联场景是否含 AR 识别图（右上角入口） */
const sceneArStatusMap = ref<Record<number, boolean>>({})
let sceneArProbeToken = 0

function resolveSceneIdFromJournal(j: Journal): number | null {
  if (j.pk_type !== 6) return null
  const sid = j.sence?.sence_id ?? j.pk_id
  return sid > 0 ? sid : null
}

function collectLoadedSceneJournals(): Journal[] {
  const list: Journal[] = []
  for (const dayList of Object.values(journalMapByDay.value)) {
    for (const j of dayList) {
      if (resolveSceneIdFromJournal(j)) list.push(j)
    }
  }
  for (const j of listModeJournals.value) {
    if (resolveSceneIdFromJournal(j)) list.push(j)
  }
  for (const monthList of Object.values(monthJournalsByMonth.value)) {
    for (const j of monthList) {
      if (resolveSceneIdFromJournal(j)) list.push(j)
    }
  }
  return list
}

function readArFromSceneJson(json: unknown): boolean | null {
  if (json == null) return null
  return hasSceneArTarget(pickArTargetFromSceneJson(json))
}

async function probeLinkedSceneArTargets() {
  const token = ++sceneArProbeToken
  const journals = collectLoadedSceneJournals()
  const pendingIds = new Set<number>()

  for (const j of journals) {
    const sid = resolveSceneIdFromJournal(j)
    if (!sid) continue
    if (sid in sceneArStatusMap.value) continue
    const fromNested = readArFromSceneJson(j.sence?.json_data)
    if (fromNested != null) {
      sceneArStatusMap.value = { ...sceneArStatusMap.value, [sid]: fromNested }
      continue
    }
    pendingIds.add(sid)
  }

  if (pendingIds.size === 0) return

  await Promise.all(
    [...pendingIds].map(async (sid) => {
      try {
        const scene = await getSceneId({ sence_id: sid })
        if (token !== sceneArProbeToken) return
        const hasAr = hasSceneArTarget(pickArTargetFromSceneJson(scene.json_data))
        sceneArStatusMap.value = { ...sceneArStatusMap.value, [sid]: hasAr }
      } catch {
        if (token !== sceneArProbeToken) return
        sceneArStatusMap.value = { ...sceneArStatusMap.value, [sid]: false }
      }
    })
  )
}

watch(
  [journalMapByDay, listModeJournals, monthJournalsByMonth, shellMode],
  () => {
    if (shellMode.value !== 'inside') return
    void probeLinkedSceneArTargets()
  },
  { deep: true, immediate: true }
)

const journalArSceneId = computed(() => {
  const status = sceneArStatusMap.value
  const preferLists: Journal[][] = [
    ...displayJournalGroups.value.map((g) => g.items),
    ...Object.values(journalMapByDay.value),
    listModeJournals.value,
    ...Object.values(monthJournalsByMonth.value)
  ]
  for (const items of preferLists) {
    for (const j of items) {
      const sid = resolveSceneIdFromJournal(j)
      if (sid && status[sid]) return sid
    }
  }
  return null
})

const showJournalArButton = computed(() => journalArSceneId.value != null)

const journalArButtonTop = computed(() => {
  const bar = configStore.statusBarHeight || 0
  return `calc(0.75rem + max(env(safe-area-inset-top, 0px), ${bar}px))`
})

function goJournalSceneAr() {
  const sid = journalArSceneId.value
  if (!sid) return
  openLibraryWebPath(`/scene/detail/ar/${sid}`)
}

function goJournalArScan() {
  openLibraryWebPath('/ar/scan')
}

/** 按月视图：12个月块，无数据补 0（受标签筛选影响） */
const all12Months = computed(() => {
  const raw = monthJournalsByMonth.value
  return Array.from({ length: 12 }, (_, i) => {
    const month = i + 1
    const list = filterJournalList(raw[month] ?? [])
    let firstImage: string | null = null
    for (const j of list) {
      firstImage = getFirstImageFromJournal(j)
      if (firstImage) break
    }
    return {
      month,
      count: list.length,
      firstImage
    }
  })
})

// 弹窗
const addEditModal = ref(false)
const addEditClickPosition = ref({ x: 0, y: 0 })
const addEditLoading = ref(false)
const editingJournal = ref<Journal | null>(null)
const deleteModal = ref(false)
const deleteModalPosition = ref({ x: 0, y: 0 })
const deleteId = ref<number | null>(null)
const deleteLoading = ref(false)
/** 自定义手账本内：是否同时调用 journalDelete 从列表彻底删除 */
const deleteAlsoFromList = ref(false)
const deleteInCustomBook = computed(
  () => shellMode.value === 'inside' && activeBookId.value > 0,
)
/** 手账本内「改日期」模式：只改 comp_list.update_time；「编辑原手账」为 false */
const editingBookDateOnly = ref(false)
const isEditingInJournalBook = computed(
  () =>
    !!editingJournal.value &&
    deleteInCustomBook.value &&
    editingBookDateOnly.value,
)
const journalEntryMoreModal = ref(false)
const journalEntryMorePosition = ref({ x: 0, y: 0 })
const pendingMoreJournal = ref<Journal | null>(null)
const journalPostModalMounted = ref(false)
const journalPostModalRef = ref<InstanceType<typeof CommunityPostModal> | null>(null)
const showJournalPostModal = ref(false)
const quickNoteModalMounted = ref(false)
const quickNoteModalRef = ref<InstanceType<typeof CommunityCommentModalType> | null>(null)
const showQuickNoteModal = ref(false)

/** 新增时在「按日」下可选日期；编辑时任意视图均可改日期 */
const journalDateEditable = computed(
  () =>
    viewMode.value === 'day' ||
    editingJournal.value !== null ||
    isEditingInJournalBook.value,
)

const form = ref<{
  journal_time: string
  pk_type: number
  pk_id: number
  note: string
  tags: string[]
}>({
  journal_time: '',
  pk_type: 0,
  pk_id: 0,
  note: '',
  tags: []
})

const tagInputRef = ref<InstanceType<typeof customInput>>()
/** 当前用户 message_config.journal_tags 中的自定义标签 */
const savedCustomJournalTags = ref<string[]>([])
const deleteTagModal = ref(false)
const deleteTagModalPosition = ref({ x: 0, y: 0 })
const pendingDeleteTag = ref<string | null>(null)
const deleteTagLoading = ref(false)

const journalTagOptions = computed(() => {
  if (isOwnJournal.value) {
    return mergeJournalTagOptions(JOURNAL_DEFAULT_TAGS, savedCustomJournalTags.value)
  }
  const extras = new Set<string>()
  for (const j of listModeJournals.value) {
    for (const t of parseJournalTags(j.tags)) {
      if (!isJournalDefaultTag(t)) extras.add(t)
    }
  }
  return mergeJournalTagOptions(JOURNAL_DEFAULT_TAGS, [...extras])
})

/** 筛选栏可选标签（与编辑弹窗快捷项一致） */
const filterTagOptions = journalTagOptions

/** 预设 + 当前表单内自定义标签，统一展示与切换 */
const visibleTagOptions = computed(() => {
  const options = [...journalTagOptions.value]
  for (const tag of form.value.tags) {
    if (!options.includes(tag)) options.push(tag)
  }
  return options
})

function serializeJournalTags(tags: string[]): string {
  return tags.map((t) => t.trim()).filter(Boolean).join(',')
}

function openTagInput(e: MouseEvent) {
  tagInputRef.value?.showModel(e)
}

function syncJournalTagsFromUser() {
  if (!isOwnJournal.value) {
    savedCustomJournalTags.value = []
    return
  }
  savedCustomJournalTags.value = getJournalCustomTagsFromUser(userStore.user)
}

async function saveJournalTagsConfig(tags: string[]) {
  if (!isOwnJournal.value) return
  const customOnly = tags.filter((t) => !isJournalDefaultTag(t))
  savedCustomJournalTags.value = customOnly
  try {
    await userStore.updateUserInfo({
      message_config: {
        [JOURNAL_TAGS_CONFIG_KEY]: customOnly
      }
    })
  } catch (error) {
    console.error('保存手账标签配置失败:', error)
  }
}

function ensureCustomTagInConfig(tag: string) {
  if (!isOwnJournal.value || isJournalDefaultTag(tag)) return
  if (savedCustomJournalTags.value.includes(tag)) return
  void saveJournalTagsConfig([...savedCustomJournalTags.value, tag])
}

function addJournalTag(tag: string) {
  const trimmed = tag.trim()
  if (!trimmed) return
  if (!form.value.tags.includes(trimmed)) {
    form.value.tags.push(trimmed)
  }
  ensureCustomTagInConfig(trimmed)
}

function toggleJournalTag(tag: string) {
  const idx = form.value.tags.indexOf(tag)
  if (idx === -1) {
    form.value.tags.push(tag)
  } else {
    form.value.tags.splice(idx, 1)
  }
}

function isJournalTagSelected(tag: string) {
  return form.value.tags.includes(tag)
}

/** 配置中保存的自定义标签（显示 × 删除入口） */
function isConfigCustomTag(tag: string) {
  return savedCustomJournalTags.value.includes(tag)
}

function openDeleteTagConfirm(tag: string, event: MouseEvent) {
  if (!isOwnJournal.value || !isConfigCustomTag(tag)) return
  pendingDeleteTag.value = tag
  deleteTagModalPosition.value = { x: event.clientX, y: event.clientY }
  deleteTagModal.value = true
}

function closeDeleteTagConfirm() {
  deleteTagModal.value = false
  pendingDeleteTag.value = null
}

async function confirmDeleteJournalTag() {
  const tag = pendingDeleteTag.value
  if (!tag || !isOwnJournal.value) return
  deleteTagLoading.value = true
  try {
    const formIdx = form.value.tags.indexOf(tag)
    if (formIdx !== -1) form.value.tags.splice(formIdx, 1)
    const filterIdx = filterTags.value.indexOf(tag)
    if (filterIdx !== -1) filterTags.value.splice(filterIdx, 1)
    await saveJournalTagsConfig(savedCustomJournalTags.value.filter((t) => t !== tag))
    closeDeleteTagConfirm()
  } catch (error) {
    console.error('删除手账标签失败:', error)
  } finally {
    deleteTagLoading.value = false
  }
}

const pkTypeOptions = [
  { label: '帖子', value: 1 },
  { label: '服饰', value: 2 },
  { label: '搭配', value: 3 },
  { label: '图鉴', value: 4 },
  { label: '计划', value: 5 },
  { label: '3D场景', value: 6 }
]

/** 临时关闭：新建不可选 3D 场景；已有 pk_type=6 仍可编辑/展示 */
const JOURNAL_SCENE_TYPE_CREATABLE = false
const canSelectSceneType = computed(
  () => JOURNAL_SCENE_TYPE_CREATABLE || editingJournal.value?.pk_type === 6,
)

/** 临时关闭：手账页 AR 入口（工具栏扫图 + 右上角识别图） */
const JOURNAL_AR_VISIBLE = false

// 类型选择弹框
const typeModalShow = ref(false)
const typeModalPosition = ref({ x: 0, y: 0 })
const communityChooseRef = ref<{ showModel: (e?: MouseEvent) => void } | null>(null)
const wardrobeClothesChooseRef = ref<{ showModel: (e?: MouseEvent) => void } | null>(null)
const matchingChooseRef = ref<{ showModel: (e?: MouseEvent) => void } | null>(null)
const libraryChooseRef = ref<{ showModel: (e?: MouseEvent) => void } | null>(null)
const sceneChooseRef = ref<{ showModel: (e?: MouseEvent) => void } | null>(null)
const selectedCommunity = ref<Community | null>(null)
const selectedClothes = ref<WardrobeClothes | null>(null)
const selectedMatching = ref<MatchingListItem | null>(null)
const selectedLibrary = ref<Library | null>(null)
const selectedScene = ref<Scene | null>(null)

const matchingFilterList = computed(() => {
  const uid = userStore.user?.user_id
  if (!uid) return []
  return [{ field: 'user_id', op: 'eq', value: uid }]
})

const pkTypeLabel = computed(() =>
  pkTypeOptions.find((o) => o.value === form.value.pk_type)?.label || ''
)

function openTypeModal(e?: MouseEvent) {
  if (e) {
    typeModalPosition.value = { x: e.clientX, y: e.clientY }
  } else {
    typeModalPosition.value = { x: window.innerWidth / 2, y: window.innerHeight / 2 }
  }
  typeModalShow.value = true
}

/** 选择类型后直接打开对应选择器 */
function selectTypeAndOpenChooser(value: number) {
  if (value === 6 && !canSelectSceneType.value) return
  form.value = { ...form.value, pk_type: value, pk_id: 0 }
  selectedCommunity.value = null
  selectedClothes.value = null
  selectedMatching.value = null
  selectedLibrary.value = null
  selectedScene.value = null
  typeModalShow.value = false
  nextTick(() => {
    if (value === 1) {
      communityChooseRef.value?.showModel()
    } else if (value === 2) {
      wardrobeClothesChooseRef.value?.showModel()
    } else if (value === 3) {
      matchingChooseRef.value?.showModel()
    } else if (value === 4) {
      libraryChooseRef.value?.showModel()
    } else if (value === 6) {
      sceneChooseRef.value?.showModel()
    }
  })
}

function openChooseModal() {
  if (form.value.pk_type === 1) {
    communityChooseRef.value?.showModel()
  } else if (form.value.pk_type === 2) {
    wardrobeClothesChooseRef.value?.showModel()
  } else if (form.value.pk_type === 3) {
    matchingChooseRef.value?.showModel()
  } else if (form.value.pk_type === 4) {
    libraryChooseRef.value?.showModel()
  } else if (form.value.pk_type === 6 && canSelectSceneType.value) {
    sceneChooseRef.value?.showModel()
  }
}

function onCommunityChoose(item: Community) {
  const id = item.community_id ?? 0
  form.value = { ...form.value, pk_type: 1, pk_id: id }
  selectedCommunity.value = item
}

function onClothesChoose(item: WardrobeClothes) {
  const id = item.clothes_id ?? 0
  form.value = { ...form.value, pk_type: 2, pk_id: id }
  selectedClothes.value = item
}

function onMatchingChoose(item: MatchingListItem) {
  const id = item.matching_id ?? 0
  form.value = { ...form.value, pk_type: 3, pk_id: id }
  selectedMatching.value = item
}

function onLibraryChoose(list: Library[]) {
  const item = list[0]
  if (!item) return
  const id = item.library_id ?? 0
  form.value = { ...form.value, pk_type: 4, pk_id: id }
  selectedLibrary.value = item
}

function onSceneChoose(list: Scene[]) {
  const item = list[0]
  if (!item) return
  const id = item.sence_id ?? 0
  form.value = { ...form.value, pk_type: 6, pk_id: id }
  selectedScene.value = item
}

function getPkTypeChooseLabel(pkType: number): string {
  const labels: Record<number, string> = {
    1: '帖子',
    2: '服饰',
    3: '搭配',
    4: '图鉴',
    6: '3D场景'
  }
  return labels[pkType] ?? '关联项'
}

/** 无封面时返回空字符串，调用方勿展示封面位 */
function getPlanCoverSrc(plan: PlanList): string {
  const first = firstPlanCoverPath(plan.plan_cover || plan.parent_plan?.plan_cover)
  if (first) return `${BASE_IMG}${first}${getImageParams()}`
  const clothesImg = plan.wardrobe_clothes?.clothes_img
  if (clothesImg?.trim()) return `${BASE_IMG}${clothesImg.trim()}${getImageParams()}`
  return ''
}

function formatPlanMoney(money: number | undefined): string {
  if (money === undefined || money === null) return '0'
  return Number(money).toLocaleString('zh-CN', { minimumFractionDigits: 0, maximumFractionDigits: 2 })
}

function getPlanProgress(plan: PlanList): number {
  const needMoney = plan.need_money || 0
  const haveMoney = plan.have_money || 0
  if (needMoney === 0) return 0
  const progress = (haveMoney / needMoney) * 100
  return Math.min(Math.max(Math.round(progress), 0), 100)
}

function getPkTypeLabel(pkType: number): string {
  const labels: Record<number, string> = {
    0: '随手记',
    1: '帖子',
    2: '服饰',
    3: '搭配',
    4: '图鉴',
    5: '计划',
    6: '3D场景'
  }
  return labels[pkType] ?? '其他'
}

/** 去除 HTML 标签，取纯文本 */

function formatTime(iso: string): string {
  try {
    return dayjs(iso).format('HH:mm')
  } catch {
    return ''
  }
}

/** 自定义本轮播：服务端 `/journal/comp/carousel` 直出 */
const compCarouselPayload = ref<{
  journals: Journal[]
  days: JournalCompCarouselDay[]
} | null>(null)

function applyJournalsToDayMap(list: Journal[]) {
  const map: Record<number, Journal[]> = {}
  for (const j of list) {
    const day = dayFromJournalTime(j.journal_time)
    if (day) {
      if (!map[day]) map[day] = []
      map[day].push(j)
    }
  }
  journalMapByDay.value = map
}

/** 切换月份时请求一次当月所有数据，按 journal_time 日期分组便于快速切换日获取数据 */
async function fetchMonthData(options?: { silent?: boolean }) {
  const uid = userId.value
  if (!uid) {
    journalMapByDay.value = {}
    compCarouselPayload.value = null
    return
  }
  const silent = options?.silent ?? false
  if (!silent || !hasDayGridCache.value) {
    dayCountLoading.value = true
  }
  try {
    const year = String(yearSelect.value)
    const month = String(monthSelect.value)
    const bookId = activeBookId.value

    if (bookId > 0) {
      // 自定义手账本：专用合集查询，不走 listByDate
      if (viewMode.value === 'carousel') {
        const payload = await journalCompCarousel({
          comp_id: bookId,
          year,
          month,
          user_id: uid,
        })
        compCarouselPayload.value = {
          journals: payload.journals ?? [],
          days: payload.days ?? [],
        }
        applyJournalsToDayMap(payload.journals ?? [])
      } else {
        const list = await journalCompListByDate({
          comp_id: bookId,
          year,
          month,
          user_id: uid,
        })
        compCarouselPayload.value = null
        applyJournalsToDayMap(list)
      }
    } else {
      const list = await journalListByDate({
        year,
        month,
        user_id: uid,
      })
      compCarouselPayload.value = null
      applyJournalsToDayMap(list)
    }
  } catch (error) {
    console.error('获取当月手账失败:', error)
    toast.add({
      title: '获取当月手账失败',
      icon: 'i-heroicons-exclamation-circle',
      color: 'red'
    })
    journalMapByDay.value = {}
    compCarouselPayload.value = null
  } finally {
    dayCountLoading.value = false
  }
}

/** 按月视图：拉取当年12个月的数据（仅默认「手账列表」） */
async function fetchYearMonthData(options?: { silent?: boolean }) {
  const uid = userId.value
  if (!uid || activeBookId.value > 0) {
    monthViewData.value = {}
    monthJournalsByMonth.value = {}
    return
  }
  const silent = options?.silent ?? false
  if (!silent || !hasMonthViewCache.value) {
    monthViewLoading.value = true
  }
  try {
    const year = yearSelect.value
    const results = await Promise.all(
      Array.from({ length: 12 }, (_, i) =>
        journalListByDate({
          year: String(year),
          month: String(i + 1),
          user_id: uid
        })
      )
    )
    const data: Record<number, { count: number; firstImage: string | null }> = {}
    const byMonth: Record<number, Journal[]> = {}
    results.forEach((list, i) => {
      const month = i + 1
      byMonth[month] = list
      let firstImage: string | null = null
      for (const j of list) {
        firstImage = getFirstImageFromJournal(j)
        if (firstImage) break
      }
      data[month] = { count: list.length, firstImage }
    })
    monthJournalsByMonth.value = byMonth
    monthViewData.value = data
  } catch (error) {
    console.error('获取年度手账失败:', error)
    toast.add({
      title: '获取年度手账失败',
      icon: 'i-heroicons-exclamation-circle',
      color: 'red'
    })
    monthViewData.value = {}
    monthJournalsByMonth.value = {}
  } finally {
    monthViewLoading.value = false
  }
}

/** 列表模式：走 `/journal/list`，分页拉全量后在本地按日分组 */
const LIST_PAGE_SIZE = 40
const LIST_MAX_PAGES = 500

async function fetchListModeData(options?: { silent?: boolean }) {
  const uid = userId.value
  // 列表时间线仅默认本；自定义本走 book/detail
  if (!uid || activeBookId.value > 0) {
    listModeJournals.value = []
    return
  }
  const silent = options?.silent ?? false
  if (!silent || !hasListCache.value) {
    listModeLoading.value = true
  }
  try {
    const merged: Journal[] = []
    let page = 1
    while (page <= LIST_MAX_PAGES) {
      const { rows, count } = await journalList({
        user_id: uid,
        page,
        pageSize: LIST_PAGE_SIZE
      })
      merged.push(...rows)
      if (merged.length >= count || rows.length === 0) break
      page++
    }
    listModeJournals.value = merged
  } catch (error) {
    console.error('获取手账列表失败:', error)
    toast.add({
      title: '获取手账列表失败',
      icon: 'i-heroicons-exclamation-circle',
      color: 'red'
    })
    listModeJournals.value = []
  } finally {
    listModeLoading.value = false
  }
}

/** 按月视图中点击某月：切换到按日视图并选中该月 */
function goToMonth(month: number) {
  monthSelect.value = month
  expandedDay.value = null
  viewMode.value = 'day'
  fetchMonthData()
  fetchListModeData()
}

function switchToDayView() {
  viewMode.value = 'day'
  expandedDay.value = null
  fetchMonthData()
  fetchListModeData()
}

function switchToCarouselView() {
  viewMode.value = 'carousel'
  expandedDay.value = null
  fetchMonthData()
}

/** 轮播：当月扁平列表（日正序；日内 create_time 正序；默认本本地拼） */
const carouselMonthJournals = computed(() => {
  if (shellMode.value !== 'inside' || viewMode.value !== 'carousel') return []
  const map = journalMapByDay.value
  const list: Journal[] = []
  for (const day of Object.keys(map).map(Number).sort((a, b) => a - b)) {
    const dayList = filterJournalList(map[day] ?? []).slice().sort((a, b) => {
      const ta = a.create_time ? dayjs(a.create_time).valueOf() : 0
      const tb = b.create_time ? dayjs(b.create_time).valueOf() : 0
      return ta - tb
    })
    list.push(...dayList)
  }
  return list
})

const carouselDaysProp = computed(() =>
  compCarouselPayload.value?.days?.length
    ? compCarouselPayload.value.days
    : allDaysInMonth.value,
)

const carouselJournalsProp = computed(() =>
  compCarouselPayload.value?.journals
    ? compCarouselPayload.value.journals
    : carouselMonthJournals.value,
)

/** 根据当前视图模式刷新数据（增删改后调用） */
async function refreshCurrentView(options?: { silent?: boolean }) {
  const silent = options?.silent ?? false
  if (viewMode.value === 'month') {
    await fetchYearMonthData({ silent })
  } else if (viewMode.value === 'carousel') {
    await fetchMonthData({ silent })
  } else {
    await Promise.all([
      fetchMonthData({ silent }),
      fetchListModeData({ silent })
    ])
  }
}

function journalInCurrentMonthView(journalTime: string): boolean {
  const d = dayjs(journalTime.slice(0, 10))
  return d.isValid()
    && d.year() === yearSelect.value
    && d.month() + 1 === monthSelect.value
}

function journalMonthFromTime(journalTime: string): number | null {
  const d = dayjs(journalTime.slice(0, 10))
  if (!d.isValid() || d.year() !== yearSelect.value) return null
  return d.month() + 1
}

function buildPatchedJournalFromForm(apiJournal: Journal, base: Journal | null): Journal {
  const merged: Journal = {
    ...(base ?? apiJournal),
    ...apiJournal,
    journal_time: form.value.journal_time?.slice(0, 10) || apiJournal.journal_time,
    pk_type: form.value.pk_type,
    pk_id: form.value.pk_id,
    note: form.value.note,
    tags: serializeJournalTags(form.value.tags)
  }
  merged.community = undefined
  merged.wardrobe_clothes = undefined
  merged.matching_list = undefined
  merged.library = undefined
  merged.comment = undefined
  merged.plan = undefined
  merged.sence = undefined

  const pkType = form.value.pk_type
  if (pkType === 1 && selectedCommunity.value) merged.community = selectedCommunity.value
  else if (pkType === 2 && selectedClothes.value) merged.wardrobe_clothes = selectedClothes.value
  else if (pkType === 3 && selectedMatching.value) merged.matching_list = selectedMatching.value
  else if (pkType === 4 && selectedLibrary.value) merged.library = selectedLibrary.value
  else if (pkType === 5 && base?.plan) merged.plan = base.plan
  else if (pkType === 6 && selectedScene.value) merged.sence = selectedScene.value

  return merged
}

function upsertJournalInLocal(journal: Journal, previous: Journal | null) {
  const list = [...listModeJournals.value]
  const listIdx = list.findIndex((j) => j.journal_id === journal.journal_id)
  if (listIdx === -1) list.unshift(journal)
  else list[listIdx] = journal
  listModeJournals.value = list

  const map = { ...journalMapByDay.value }
  if (previous && journalInCurrentMonthView(previous.journal_time)) {
    const prevDay = dayFromJournalTime(previous.journal_time)
    if (prevDay && map[prevDay]) {
      const filtered = map[prevDay].filter((j) => j.journal_id !== journal.journal_id)
      if (filtered.length) map[prevDay] = filtered
      else delete map[prevDay]
    }
  }
  if (journalInCurrentMonthView(journal.journal_time)) {
    const day = dayFromJournalTime(journal.journal_time)
    if (day) {
      const arr = [...(map[day] ?? [])]
      const dayIdx = arr.findIndex((j) => j.journal_id === journal.journal_id)
      if (dayIdx === -1) arr.push(journal)
      else arr[dayIdx] = journal
      map[day] = arr
    }
  }
  journalMapByDay.value = map

  const byMonth = { ...monthJournalsByMonth.value }
  if (previous) {
    const prevMonth = journalMonthFromTime(previous.journal_time)
    if (prevMonth && byMonth[prevMonth]) {
      byMonth[prevMonth] = byMonth[prevMonth].filter((j) => j.journal_id !== journal.journal_id)
    }
  }
  const nextMonth = journalMonthFromTime(journal.journal_time)
  if (nextMonth) {
    const arr = [...(byMonth[nextMonth] ?? [])]
    const monthIdx = arr.findIndex((j) => j.journal_id === journal.journal_id)
    if (monthIdx === -1) arr.push(journal)
    else arr[monthIdx] = journal
    byMonth[nextMonth] = arr
  }
  monthJournalsByMonth.value = byMonth
}

function removeJournalFromLocal(journalId: number) {
  const target = listModeJournals.value.find((j) => j.journal_id === journalId)
  listModeJournals.value = listModeJournals.value.filter((j) => j.journal_id !== journalId)
  if (!target) return

  const map = { ...journalMapByDay.value }
  if (journalInCurrentMonthView(target.journal_time)) {
    const day = dayFromJournalTime(target.journal_time)
    if (day && map[day]) {
      const filtered = map[day].filter((j) => j.journal_id !== journalId)
      if (filtered.length) map[day] = filtered
      else delete map[day]
    }
  }
  journalMapByDay.value = map

  const byMonth = { ...monthJournalsByMonth.value }
  const month = journalMonthFromTime(target.journal_time)
  if (month && byMonth[month]) {
    byMonth[month] = byMonth[month].filter((j) => j.journal_id !== journalId)
  }
  monthJournalsByMonth.value = byMonth
}

/** 从 journal_time 解析日历日期键 YYYY-MM-DD（用于列表分组） */
function dateKeyFromJournalTime(journalTime: string): string | null {
  if (!journalTime) return null
  const slice = journalTime.slice(0, 10)
  const d = dayjs(slice)
  return d.isValid() ? slice : null
}

/** 从 journal_time (YYYY-MM-DD 或 YYYY-MM-DDTHH:mm:ss) 解析日 */
function dayFromJournalTime(journalTime: string): number | null {
  if (!journalTime) return null
  const parts = journalTime.split(/[-T\s]/)
  const day = Number.parseInt(parts[2], 10)
  return Number.isNaN(day) ? null : day
}

function toggleDaySelect(day: number) {
  expandedDay.value = expandedDay.value === day ? null : day
}

function prevYear() {
  yearSelect.value -= 1
  expandedDay.value = null
  fetchMonthData()
}

function nextYear() {
  yearSelect.value += 1
  expandedDay.value = null
  fetchMonthData()
}

function prevMonth() {
  if (monthSelect.value <= 1) {
    yearSelect.value -= 1
    monthSelect.value = 12
  } else {
    monthSelect.value -= 1
  }
  expandedDay.value = null
  fetchMonthData()
}

function nextMonth() {
  if (monthSelect.value >= 12) {
    yearSelect.value += 1
    monthSelect.value = 1
  } else {
    monthSelect.value += 1
  }
  expandedDay.value = null
  fetchMonthData()
}

// 进入手账本后再拉月/列表；书架壳层跳过，避免首屏空耗（进本由 switchTo* 拉数）
watch(
  [() => userId.value, layoutReady],
  ([uid, ready]) => {
    if (!ready || !uid || shellMode.value !== 'inside') return
    const now = new Date()
    yearSelect.value = now.getFullYear()
    monthSelect.value = now.getMonth() + 1
    if (viewMode.value === 'month') {
      fetchYearMonthData()
    } else if (viewMode.value === 'carousel') {
      fetchMonthData()
    } else {
      fetchMonthData()
      fetchListModeData()
    }
  },
  { immediate: true }
)

watch(
  [userId, isOwnJournal, () => userStore.user?.user_name],
  () => {
    void loadJournalOwnerProfile()
  },
  { immediate: true }
)

watch(filterTags, () => {
  if (expandedDay.value === null) return
  const items = filterJournalList(journalMapByDay.value[expandedDay.value] ?? [])
  if (items.length === 0) expandedDay.value = null
})

watch(
  isOwnJournal,
  async (own) => {
    if (!own) {
      savedCustomJournalTags.value = []
      return
    }
    syncJournalTagsFromUser()
    if (userStore.token) {
      try {
        await userStore.fetchUserInfo()
        syncJournalTagsFromUser()
      } catch {
        // 忽略，沿用本地缓存
      }
    }
  },
  { immediate: true }
)

watch(
  () => userStore.user?.message_config,
  () => syncJournalTagsFromUser(),
  { deep: true }
)

function setAddEditClickPosition(event?: MouseEvent) {
  if (event) {
    addEditClickPosition.value = { x: event.clientX, y: event.clientY }
  } else {
    addEditClickPosition.value = { x: window.innerWidth / 2, y: window.innerHeight / 2 }
  }
}

/** 新增/导入默认日期：选中日优先；未选日时落在当前查看月（当月用今天，其它月用 1 号） */
function resolveJournalInsertDate(): string {
  const y = yearSelect.value
  const m = monthSelect.value
  if (viewMode.value === 'day' && expandedDay.value != null) {
    return `${y}-${String(m).padStart(2, '0')}-${String(expandedDay.value).padStart(2, '0')}`
  }
  const now = dayjs()
  if (y === now.year() && m === now.month() + 1) {
    return now.format('YYYY-MM-DD')
  }
  return `${y}-${String(m).padStart(2, '0')}-01`
}

function openLinkJournal(event?: MouseEvent) {
  setAddEditClickPosition(event)
  editingJournal.value = null
  editingBookDateOnly.value = false
  selectedCommunity.value = null
  selectedClothes.value = null
  selectedMatching.value = null
  selectedLibrary.value = null
  selectedScene.value = null
  form.value = {
    journal_time: resolveJournalInsertDate(),
    pk_type: 0,
    pk_id: 0,
    note: '',
    tags: [],
  }
  addEditModal.value = true
}

/** 手账本新增菜单 */
const bookAddModal = ref(false)
const bookAddPosition = ref({ x: 0, y: 0 })
const bookImportModal = ref(false)
const bookImportPosition = ref({ x: 0, y: 0 })
const bookImportLoading = ref(false)
const bookImportSubmitting = ref(false)
const bookImportCandidates = ref<Journal[]>([])
const bookImportSelected = ref<Set<number>>(new Set())
/** 导入类型多选；默认随手记(0)+帖子(1) */
const BOOK_IMPORT_DEFAULT_PK_TYPES = [0, 1] as const
const bookImportTypeOptions = [
  { label: '随手记', value: 0 },
  { label: '帖子', value: 1 },
  { label: '服饰', value: 2 },
  { label: '搭配', value: 3 },
  { label: '图鉴', value: 4 },
  { label: '计划', value: 5 },
  { label: '3D场景', value: 6 },
] as const
const bookImportPkTypes = ref<Set<number>>(new Set(BOOK_IMPORT_DEFAULT_PK_TYPES))

function onToolbarAddClick(event: MouseEvent) {
  if (activeBookId.value > 0) {
    openBookAddMenu(event)
    return
  }
  void goNewJournalPost(event)
}

function openBookAddMenu(event?: MouseEvent) {
  if (!isOwnJournal.value || activeBookId.value <= 0) return
  if (event) {
    bookAddPosition.value = { x: event.clientX, y: event.clientY }
  } else {
    bookAddPosition.value = {
      x: typeof window !== 'undefined' ? window.innerWidth / 2 : 0,
      y: typeof window !== 'undefined' ? window.innerHeight / 2 : 0,
    }
  }
  bookAddModal.value = true
}

function onBookAddNewPost(event: MouseEvent) {
  bookAddModal.value = false
  void goNewJournalPost(event)
}

function toggleBookImportPkType(pkType: number) {
  const next = new Set(bookImportPkTypes.value)
  if (next.has(pkType)) next.delete(pkType)
  else next.add(pkType)
  bookImportPkTypes.value = next
  bookImportSelected.value = new Set()
  void loadBookImportCandidates()
}

function journalImportPreview(j: Journal): string {
  if (j.pk_type === 1 && j.community?.title) return String(j.community.title)
  if (j.pk_type === 0 && j.comment?.comment_content) {
    return String(j.comment.comment_content).replace(/<[^>]+>/g, '').trim() || '随手记'
  }
  if (j.note?.trim()) return j.note.trim()
  if (j.pk_type === 2 && j.wardrobe_clothes?.clothes_note) {
    return String(j.wardrobe_clothes.clothes_note)
  }
  if (j.pk_type === 3 && j.matching_list?.note) return String(j.matching_list.note)
  if (j.pk_type === 4 && j.library?.name) return String(j.library.name)
  if (j.pk_type === 5 && j.plan?.plan_name) return String(j.plan.plan_name)
  if (j.pk_type === 6 && j.sence?.sence_desc) return String(j.sence.sence_desc)
  return getPkTypeLabel(j.pk_type)
}

function toggleBookImportSelect(journalId: number) {
  const next = new Set(bookImportSelected.value)
  if (next.has(journalId)) next.delete(journalId)
  else next.add(journalId)
  bookImportSelected.value = next
}

async function fetchJournalIdsAlreadyInBook(compId: number): Promise<Set<number>> {
  const ids = new Set<number>()
  let page = 1
  while (page <= 50) {
    const res = await getCompDetailList({
      comp_id: compId,
      page,
      pageSize: 100,
    })
    const rows = (res?.rows ?? []) as Array<{ library_id?: number; journal?: { journal_id?: number } }>
    for (const row of rows) {
      const jid = Number(row.journal?.journal_id ?? row.library_id)
      if (Number.isFinite(jid) && jid > 0) ids.add(jid)
    }
    if (!rows.length || rows.length < 100) break
    if ((res?.count ?? 0) > 0 && ids.size >= Number(res.count)) break
    page += 1
  }
  return ids
}

let bookImportLoadSeq = 0

async function loadBookImportCandidates() {
  const bookId = activeBookId.value
  if (!bookId || bookId <= 0) return
  const seq = ++bookImportLoadSeq
  const pkTypes = [...bookImportPkTypes.value].sort((a, b) => a - b)
  if (pkTypes.length === 0) {
    bookImportCandidates.value = []
    bookImportLoading.value = false
    return
  }
  bookImportLoading.value = true
  try {
    const uid = userId.value
    if (!uid) return
    const inBook = await fetchJournalIdsAlreadyInBook(bookId)
    if (seq !== bookImportLoadSeq) return
    const merged: Journal[] = []
    let page = 1
    while (page <= LIST_MAX_PAGES) {
      const { rows, count } = await journalList({
        user_id: uid,
        page,
        pageSize: LIST_PAGE_SIZE,
        pk_types: pkTypes,
      })
      if (seq !== bookImportLoadSeq) return
      const batch = rows ?? []
      for (const j of batch) {
        if (j?.journal_id && !inBook.has(j.journal_id)) merged.push(j)
      }
      if (!batch.length || page * LIST_PAGE_SIZE >= count) {
        break
      }
      page += 1
    }
    if (seq !== bookImportLoadSeq) return
    bookImportCandidates.value = merged
  } catch (e) {
    if (seq !== bookImportLoadSeq) return
    console.error(e)
    toast.add({
      title: '加载手账列表失败',
      icon: 'i-heroicons-exclamation-circle',
      color: 'red',
    })
    bookImportCandidates.value = []
  } finally {
    if (seq === bookImportLoadSeq) bookImportLoading.value = false
  }
}

async function openBookImportModal() {
  bookAddModal.value = false
  const bookId = activeBookId.value
  if (!bookId || bookId <= 0) return
  bookImportPosition.value = { ...bookAddPosition.value }
  bookImportPkTypes.value = new Set(BOOK_IMPORT_DEFAULT_PK_TYPES)
  bookImportSelected.value = new Set()
  bookImportCandidates.value = []
  bookImportModal.value = true
  await loadBookImportCandidates()
}

function closeBookImportModal() {
  if (bookImportSubmitting.value) return
  bookImportModal.value = false
  bookImportCandidates.value = []
  bookImportSelected.value = new Set()
  bookImportPkTypes.value = new Set(BOOK_IMPORT_DEFAULT_PK_TYPES)
}

/** 导入写入 comp_list.update_time 的本内日期（与新增手账一致：选中日优先） */
const bookImportTargetDate = computed(() => resolveJournalInsertDate())

async function confirmBookImport() {
  const bookId = activeBookId.value
  const ids = [...bookImportSelected.value]
  if (!bookId || bookId <= 0 || ids.length === 0) return
  const update_time = resolveJournalInsertDate()
  bookImportSubmitting.value = true
  try {
    await insertCompDetailArray({
      comp_id: bookId,
      library_id: ids,
      update_time,
    })
    toast.add({
      title: `已导入 ${ids.length} 条到 ${update_time}`,
      icon: 'i-heroicons-check-circle',
      color: 'green',
    })
    bookImportModal.value = false
    bookImportCandidates.value = []
    bookImportSelected.value = new Set()
    void refreshCurrentView({ silent: true })
  } catch (e) {
    console.error(e)
    toast.add({
      title: '导入失败',
      description: e instanceof Error ? e.message : '请稍后重试',
      icon: 'i-heroicons-exclamation-circle',
      color: 'red',
    })
  } finally {
    bookImportSubmitting.value = false
  }
}

async function goNewJournalPost(event?: MouseEvent) {
  if (!userStore.user) {
    toast.add({
      title: '请先登录',
      icon: 'i-heroicons-exclamation-circle',
      color: 'orange'
    })
    return
  }
  if (!isOwnJournal.value) return
  const modal = await waitForMountedRef({
    mounted: journalPostModalMounted,
    getRef: () => journalPostModalRef.value,
    preload: loadCommunityPostModal,
  })
  modal.open(event)
}

/** 随手记：打开评论弹窗（不可关联），成功后以 pk_type=0 写入手账 */
async function openQuickNote() {
  if (!userStore.user) {
    toast.add({
      title: '请先登录',
      icon: 'i-heroicons-exclamation-circle',
      color: 'orange'
    })
    return
  }
  if (!isOwnJournal.value) return
  showQuickNoteModal.value = true
  const modal = await waitForMountedRef({
    mounted: quickNoteModalMounted,
    getRef: () => quickNoteModalRef.value,
    preload: loadCommunityCommentModal,
  })
  modal.showModel({
    id: 0,
    type: 'journal',
    title: '随手记'
  })
}

async function onQuickNoteSuccess(comment: Comment) {
  const commentId = comment.comment_id
  if (!commentId || !isOwnJournal.value) return
  try {
    const created = await journalInsert({
      journal_time: resolveJournalInsertDate(),
      pk_type: 0,
      pk_id: commentId
    })
    if (created?.journal_id) {
      await linkJournalToActiveBook(created.journal_id)
    }
    toast.add({
      title: '已写入手账',
      icon: 'i-heroicons-check-circle',
      color: 'green'
    })
    void refreshCurrentView({ silent: true })
  } catch (error: unknown) {
    console.error('随手记写入手账失败:', error)
    const msg = error instanceof Error ? error.message : '请稍后重试'
    toast.add({
      title: '内容已发布，但写入手账失败',
      description: msg,
      icon: 'i-heroicons-exclamation-triangle',
      color: 'orange'
    })
  }
}

async function onJournalPostSuccess(community: Community) {
  const communityId = community.community_id
  if (!communityId || !isOwnJournal.value) return
  try {
    const created = await journalInsert({
      journal_time: resolveJournalInsertDate(),
      pk_type: 1,
      pk_id: communityId
    })
    if (created?.journal_id) {
      await linkJournalToActiveBook(created.journal_id)
    }
    toast.add({
      title: '已写入手账',
      icon: 'i-heroicons-check-circle',
      color: 'green'
    })
    void refreshCurrentView({ silent: true })
  } catch (error: unknown) {
    console.error('写入手账失败:', error)
    const msg = error instanceof Error ? error.message : '请稍后在关联中手动添加'
    toast.add({
      title: '帖子已发布，但写入手账失败',
      description: msg,
      icon: 'i-heroicons-exclamation-triangle',
      color: 'orange'
    })
  }
}

async function editJournal(
  item: Journal,
  event?: MouseEvent,
  options?: { bookDateOnly?: boolean },
) {
  const bookDateOnly = !!(options?.bookDateOnly && deleteInCustomBook.value)
  // 随手记：仅本内改日期可进；编辑原手账仍不可
  if (item.pk_type === 0 && !bookDateOnly) return
  setAddEditClickPosition(event)
  editingBookDateOnly.value = bookDateOnly
  editingJournal.value = item
  selectedCommunity.value = null
  selectedClothes.value = null
  selectedMatching.value = null
  selectedLibrary.value = null
  selectedScene.value = null
  const rawTime = bookDateOnly
    ? item.journal_time
    : (item.origin_journal_time || item.journal_time)
  form.value = {
    journal_time: String(rawTime || '').slice(0, 10),
    pk_type: item.pk_type,
    pk_id: item.pk_id,
    note: item.note || '',
    tags: parseJournalTags(item.tags)
  }
  addEditModal.value = true
  // 仅改本内日期时不必拉关联详情
  if (bookDateOnly) return
  // 回显：根据类型请求详情
  if (item.pk_type === 1 && item.pk_id) {
    try {
      selectedCommunity.value = await getCommunityDetail({
        community_id: item.pk_id
      })
    } catch {
      // 忽略
    }
  } else if (item.pk_type === 2 && item.pk_id) {
    try {
      selectedClothes.value = await getClothesDetail({
        clothes_id: item.pk_id
      })
    } catch {
      // 忽略
    }
  } else if (item.pk_type === 3 && item.pk_id) {
    try {
      selectedMatching.value = await getMatchingDetail({
        matching_id: item.pk_id
      })
    } catch {
      // 忽略
    }
  } else if (item.pk_type === 4 && item.pk_id) {
    try {
      const res = await getLibraryDetail({
        library_id: item.pk_id
      })
      selectedLibrary.value = res?.library ?? null
    } catch {
      // 忽略
    }
  } else if (item.pk_type === 6) {
    if (item.sence) {
      selectedScene.value = item.sence
    } else if (item.pk_id) {
      try {
        selectedScene.value = await getSceneId({ sence_id: item.pk_id })
      } catch {
        // 忽略
      }
    }
  }
}

async function handleAddEditSubmit() {
  const uid = userStore.user?.user_id
  if (!uid || !isOwnJournal.value) {
    toast.add({
      title: '请先登录',
      icon: 'i-heroicons-exclamation-circle',
      color: 'orange'
    })
    return
  }

  if (!form.value.journal_time) {
    toast.add({
      title: '请选择日期',
      icon: 'i-heroicons-exclamation-circle',
      color: 'orange'
    })
    return
  }

  const journalTime = form.value.journal_time?.slice(0, 10) || form.value.journal_time
  const previous = editingJournal.value

  // 手账本「改日期」：只更新 comp_list.update_time
  if (previous && editingBookDateOnly.value) {
    const bookId = activeBookId.value
    if (!bookId || bookId <= 0) return
    addEditLoading.value = true
    try {
      await updateCompDetail({
        comp_id: bookId,
        library_id: previous.journal_id,
        update_time: journalTime,
      })
      const patched: Journal = {
        ...previous,
        journal_time: journalTime,
      }
      upsertJournalInLocal(patched, previous)
      toast.add({
        title: '本内日期已更新',
        icon: 'i-heroicons-check-circle',
        color: 'green',
      })
      addEditModal.value = false
      editingJournal.value = null
      editingBookDateOnly.value = false
      void refreshCurrentView({ silent: true })
    } catch (error) {
      console.error('更新本内日期失败:', error)
    } finally {
      addEditLoading.value = false
    }
    return
  }

  if (!form.value.pk_type || !form.value.pk_id) {
    toast.add({
      title: canSelectSceneType.value
        ? '请选择类型并选择关联的帖子、服饰、搭配、图鉴或3D场景'
        : '请选择类型并选择关联的帖子、服饰、搭配或图鉴',
      icon: 'i-heroicons-exclamation-circle',
      color: 'orange'
    })
    return
  }

  const tags = serializeJournalTags(form.value.tags)

  addEditLoading.value = true
  try {
    let apiJournal: Journal
    if (previous) {
      apiJournal = await journalUpdate({
        journal_id: previous.journal_id,
        journal_time: journalTime,
        pk_type: form.value.pk_type,
        pk_id: form.value.pk_id,
        note: form.value.note,
        tags
      })
      toast.add({
        title: '修改成功',
        icon: 'i-heroicons-check-circle',
        color: 'green'
      })
    } else {
      apiJournal = await journalInsert({
        journal_time: journalTime,
        pk_type: form.value.pk_type,
        pk_id: form.value.pk_id,
        note: form.value.note,
        tags
      })
      if (apiJournal?.journal_id) {
        await linkJournalToActiveBook(apiJournal.journal_id)
      }
      toast.add({
        title: '添加成功',
        icon: 'i-heroicons-check-circle',
        color: 'green'
      })
    }
    const patched = buildPatchedJournalFromForm(apiJournal, previous)
    upsertJournalInLocal(patched, previous)
    addEditModal.value = false
    editingJournal.value = null
    editingBookDateOnly.value = false
    void refreshCurrentView({ silent: true })
  } catch (error) {
    console.error('操作失败:', error)
  } finally {
    addEditLoading.value = false
  }
}

function confirmDelete(id: number, event?: MouseEvent) {
  deleteId.value = id
  deleteAlsoFromList.value = false
  if (event) {
    deleteModalPosition.value = { x: event.clientX, y: event.clientY }
  } else {
    deleteModalPosition.value = {
      x: typeof window !== 'undefined' ? window.innerWidth / 2 : 0,
      y: typeof window !== 'undefined' ? window.innerHeight / 2 : 0,
    }
  }
  deleteModal.value = true
}

function closeDeleteConfirm() {
  if (deleteLoading.value) return
  deleteModal.value = false
  deleteId.value = null
  deleteAlsoFromList.value = false
}

function openJournalEntryMoreMenu(j: Journal, e: MouseEvent) {
  pendingMoreJournal.value = j
  journalEntryMorePosition.value = { x: e.clientX + 50, y: e.clientY }
  journalEntryMoreModal.value = true
}

function closeJournalEntryMoreMenu() {
  journalEntryMoreModal.value = false
  pendingMoreJournal.value = null
}

function onJournalEntryMoreEditBookDate(e: MouseEvent) {
  const item = pendingMoreJournal.value
  journalEntryMoreModal.value = false
  pendingMoreJournal.value = null
  if (item) void editJournal(item, e, { bookDateOnly: true })
}

function onJournalEntryMoreEditOriginal(e: MouseEvent) {
  const item = pendingMoreJournal.value
  journalEntryMoreModal.value = false
  pendingMoreJournal.value = null
  if (item) void editJournal(item, e, { bookDateOnly: false })
}

function onJournalEntryMoreDelete(e: MouseEvent) {
  const item = pendingMoreJournal.value
  journalEntryMoreModal.value = false
  pendingMoreJournal.value = null
  if (item) confirmDelete(item.journal_id, e)
}

async function handleDelete() {
  if (!deleteId.value) return
  const removedId = deleteId.value
  const bookId = activeBookId.value
  const inBook = deleteInCustomBook.value
  const alsoDeleteJournal = !inBook || deleteAlsoFromList.value
  deleteLoading.value = true
  try {
    if (inBook) {
      await unlinkJournalFromBook(bookId, removedId)
    }
    if (alsoDeleteJournal) {
      await journalDelete({ journal_id: removedId })
    }
    toast.add({
      title: alsoDeleteJournal ? '删除成功' : '已从手账本移除',
      icon: 'i-heroicons-check-circle',
      color: 'green',
    })
    deleteModal.value = false
    deleteId.value = null
    deleteAlsoFromList.value = false
    removeJournalFromLocal(removedId)
    void refreshCurrentView({ silent: true })
  } catch (error) {
    console.error('删除失败:', error)
    toast.add({
      title: '操作失败',
      description: error instanceof Error ? error.message : '请稍后重试',
      icon: 'i-heroicons-exclamation-circle',
      color: 'red',
    })
  } finally {
    deleteLoading.value = false
  }
}

useHead({
  title: '手账',
  meta: [
    { name: 'keywords', content: '手账,Lo研社,每日记录' },
    { name: 'description', content: '记录每日搭配与生活' }
  ]
})
</script>

<style scoped>
.line-clamp-2 {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

/* iOS AppTheme / ThemeConfig.default：甜粉页底 + 主色 #FAA2AE */
.journal-book-page {
  --paper-bg: #fff0f3;
  --paper-sheet: #ffffff;
  --paper-raised: #fff8fa;
  --paper-dent: #f5f5f5;
  --ink-primary: #333333;
  --ink-secondary: #5c5c5c;
  --ink-muted: #999999;
  --ink-faint: #a0a0a0;
  --border-paper: rgba(250, 162, 174, 0.28);
  --border-light: rgba(250, 162, 174, 0.14);
  --shadow-paper: 0 1px 0 rgba(255, 255, 255, 0.9), 0 8px 28px rgba(250, 162, 174, 0.14);
  --shadow-soft: 0 2px 8px rgba(0, 0, 0, 0.06);
  --seal-red: #faa2ae;
  --accent-warm: #f56c6c;
  --accent-soft: #fbb8c1;
  color: var(--ink-primary);
}

.dark .journal-book-page {
  --paper-bg: #2a1f22;
  --paper-sheet: #2c2c2e;
  --paper-raised: #3a3a3c;
  --paper-dent: #1c1c1e;
  --ink-primary: rgba(255, 255, 255, 0.96);
  --ink-secondary: rgba(255, 255, 255, 0.82);
  --ink-muted: #c7c7cc;
  --ink-faint: rgba(255, 255, 255, 0.62);
  --border-paper: rgba(250, 162, 174, 0.22);
  --border-light: rgba(250, 162, 174, 0.12);
  --shadow-paper: 0 1px 0 rgba(255, 255, 255, 0.04), 0 8px 32px rgba(0, 0, 0, 0.35);
  --shadow-soft: 0 2px 8px rgba(0, 0, 0, 0.28);
  --seal-red: #faa2ae;
  --accent-warm: #f56c6c;
  --accent-soft: #fbb8c1;
}

.journal-paper-fill {
  position: absolute;
  inset: 0;
  background: var(--paper-bg);
}

.journal-paper-spine {
  position: absolute;
  top: 0;
  left: 0;
  width: min(48px, 8vw);
  height: 100%;
  background: rgba(250, 162, 174, 0.1);
}

.dark .journal-paper-spine {
  background: rgba(0, 0, 0, 0.22);
}

.journal-paper-margin {
  position: absolute;
  top: 0;
  left: min(52px, 9vw);
  width: 1px;
  height: 100%;
  background: rgba(250, 162, 174, 0.28);
}

.dark .journal-paper-margin {
  background: rgba(250, 162, 174, 0.18);
}

.journal-sheet {
  position: relative;
}

@media (min-width: 480px) {
  .journal-sheet {
    padding-left: 3.25rem;
  }
}

.journal-neu-tile,
.journal-neu-entry,
.journal-neu-well {
  border-radius: 0.375rem;
}

.journal-neu-toolbar {
  background: rgba(255, 255, 255, 0.86);
  backdrop-filter: blur(8px);
  border: 1px solid var(--border-light);
  box-shadow: var(--shadow-soft);
}

.dark .journal-neu-toolbar {
  background: rgba(44, 44, 46, 0.9);
}

/* 与轮播顶栏叉号同款 */
.journal-list-exit-btn {
  border: 1px solid var(--border-light);
  background: var(--paper-sheet, #fff);
  color: var(--ink-muted);
  box-shadow: var(--shadow-soft);
}
.journal-list-exit-btn:active {
  background: var(--paper-dent, #f5f5f5);
}

.journal-tab-rail {
  background: var(--paper-dent);
  border: 1px solid var(--border-light);
}

.journal-tab-btn {
  border: none;
  background: transparent;
  color: var(--ink-muted);
}

.journal-tab-btn--idle:hover {
  color: var(--ink-secondary);
}

.journal-tab-btn--active {
  font-weight: 600;
  color: var(--ink-primary);
  background: var(--paper-sheet);
  box-shadow: var(--shadow-soft);
  border: 1px solid var(--border-paper);
}

.journal-neu-icon-btn {
  border: 1px solid var(--border-paper);
  background: var(--paper-sheet);
  color: var(--ink-muted);
  box-shadow: none;
}

.journal-neu-icon-btn:hover {
  color: var(--ink-secondary);
  border-color: rgba(250, 162, 174, 0.45);
}

.journal-neu-icon-btn:active {
  background: var(--paper-dent);
}

.journal-fab-add {
  box-shadow: 0 2px 8px rgba(250, 162, 174, 0.35);
}

.journal-neu-well {
  background: var(--paper-dent);
  border: 1px dashed var(--border-paper);
  box-shadow: none;
  color: var(--ink-muted);
}

.journal-neu-tile {
  background: var(--paper-sheet);
  border: 1px solid var(--border-paper);
  box-shadow: var(--shadow-soft);
}

.journal-neu-tile:hover {
  border-color: rgba(250, 162, 174, 0.5);
}

.journal-neu-tile--active {
  border: 2px solid var(--seal-red);
  outline: 2px solid rgba(250, 162, 174, 0.45);
  outline-offset: 1px;
  box-shadow: var(--shadow-soft);
  z-index: 2;
}

.dark .journal-neu-tile--active {
  outline-color: rgba(250, 162, 174, 0.4);
}

/* 今日：甜粉描边 + 轻粉底，与选中态区分（纯色，无渐变） */
.journal-neu-tile--today {
  border: 2px solid var(--seal-red);
  box-shadow:
    0 0 0 2px rgba(250, 162, 174, 0.28),
    var(--shadow-soft);
  z-index: 1;
  background: #fff5f7;
}

.dark .journal-neu-tile--today {
  box-shadow:
    0 0 0 2px rgba(250, 162, 174, 0.32),
    var(--shadow-soft);
  background: rgba(250, 162, 174, 0.12);
}

.journal-neu-tile--today.journal-neu-tile--active {
  border-color: var(--seal-red);
  outline-color: rgba(250, 162, 174, 0.5);
  z-index: 2;
}

.dark .journal-neu-tile--today.journal-neu-tile--active {
  outline-color: rgba(250, 162, 174, 0.45);
}

.journal-today-mark {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 1rem;
  height: 0.875rem;
  padding: 0 0.2rem;
  border-radius: 9999px;
  font-size: 0.5625rem;
  font-weight: 700;
  line-height: 1;
  letter-spacing: 0.04em;
  color: #fff;
  background: var(--seal-red);
  box-shadow: 0 1px 2px rgba(250, 162, 174, 0.4);
}

.journal-today-mark--on-image {
  box-shadow:
    0 1px 2px rgba(0, 0, 0, 0.45),
    0 0 0 1px rgba(255, 255, 255, 0.35);
}

.journal-neu-badge {
  background: var(--seal-red);
  box-shadow: 0 1px 3px rgba(250, 162, 174, 0.35);
}

.journal-neu-panel {
  background: var(--paper-sheet);
  border: 1px solid var(--border-paper);
  box-shadow: var(--shadow-paper);
}

.journal-neu-panel-head {
  background: var(--paper-dent);
  border-bottom: 1px solid var(--border-light);
  box-shadow: none;
}

.journal-neu-panel-body {
  background: var(--paper-sheet);
}

.journal-neu-entry {
  background: var(--paper-sheet);
  border: 1px solid var(--border-paper);
  box-shadow: var(--shadow-soft);
}

.journal-neu-entry--clickable {
  cursor: pointer;
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
}

.journal-neu-entry--clickable:hover {
  border-color: rgba(250, 162, 174, 0.5);
  box-shadow: 0 3px 12px rgba(250, 162, 174, 0.18);
}

.journal-neu-entry-head {
  background: var(--paper-dent);
  border-bottom: 1px solid var(--border-light);
  box-shadow: none;
}

.journal-neu-thumb {
  border: 1px solid var(--border-light);
  box-shadow: none;
}

.journal-neu-progress-track {
  background: var(--paper-dent);
  border: 1px solid var(--border-light);
  box-shadow: none;
}

.journal-neu-note {
  background: var(--paper-dent);
  border-left: 2px solid var(--accent-warm);
  box-shadow: none;
}

.journal-neu-modal {
  --paper-sheet: #ffffff;
  --paper-dent: #f5f5f5;
  --border-paper: rgba(250, 162, 174, 0.28);
  --border-light: rgba(250, 162, 174, 0.14);
  --shadow-paper: 0 1px 0 rgba(255, 255, 255, 0.9), 0 12px 40px rgba(250, 162, 174, 0.16);
  background-color: var(--paper-sheet);
  border: 1px solid var(--border-paper);
  box-shadow: var(--shadow-paper);
}

.dark .journal-neu-modal {
  --paper-sheet: #2c2c2e;
  --paper-dent: #1c1c1e;
  --border-paper: rgba(250, 162, 174, 0.22);
  --border-light: rgba(250, 162, 174, 0.12);
  --shadow-paper: 0 12px 40px rgba(0, 0, 0, 0.45);
  background-color: var(--paper-sheet);
}

.journal-neu-modal-head {
  background: var(--paper-dent);
  border-bottom: 1px solid var(--border-light);
  box-shadow: none;
}

.journal-import-type-scroll {
  -ms-overflow-style: none;
  scrollbar-width: none;
}
.journal-import-type-scroll::-webkit-scrollbar {
  display: none;
  width: 0;
  height: 0;
}

.journal-neu-modal-body {
  background: var(--paper-sheet);
}

.journal-neu-modal-foot {
  background: var(--paper-dent);
  border-top: 1px solid var(--border-light);
  box-shadow: none;
}

.journal-neu-type-pop {
  --paper-sheet: #ffffff;
  --paper-dent: #f5f5f5;
  --border-paper: rgba(250, 162, 174, 0.28);
  --border-light: rgba(250, 162, 174, 0.14);
  --shadow-paper: 0 8px 28px rgba(250, 162, 174, 0.16);
  background: var(--paper-sheet);
  border: 1px solid var(--border-paper);
  box-shadow: var(--shadow-paper);
}

.dark .journal-neu-type-pop {
  --paper-sheet: #2c2c2e;
  --paper-dent: #1c1c1e;
  --border-paper: rgba(250, 162, 174, 0.22);
  --border-light: rgba(250, 162, 174, 0.12);
  --shadow-paper: 0 8px 28px rgba(0, 0, 0, 0.4);
  background: var(--paper-sheet);
}

.journal-neu-type-row {
  background: var(--paper-dent);
  border: 1px solid var(--border-light);
  box-shadow: none;
}

.journal-neu-type-row:hover {
  border-color: var(--border-paper);
  background: var(--paper-sheet);
}

.journal-ar-fab {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  border-radius: 9999px;
  padding: 0.35rem 0.7rem 0.35rem 0.35rem;
  border: 1px solid rgba(250, 162, 174, 0.35);
  background: color-mix(in srgb, #ffffff 88%, transparent);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  box-shadow:
    4px 4px 12px rgba(250, 162, 174, 0.18),
    -2px -2px 8px rgba(255, 255, 255, 0.7),
    inset 0 1px 0 rgba(255, 255, 255, 0.55);
  transition: transform 0.18s ease, box-shadow 0.2s ease, border-color 0.2s ease;
}

.dark .journal-ar-fab {
  border-color: rgba(250, 162, 174, 0.22);
  background: color-mix(in srgb, #2c2c2e 82%, transparent);
  box-shadow:
    4px 4px 14px rgba(0, 0, 0, 0.35),
    inset 0 1px 0 rgba(255, 255, 255, 0.06);
}

.journal-ar-fab:hover {
  transform: translateY(-1px);
  border-color: rgba(250, 162, 174, 0.55);
}

.journal-ar-fab:active {
  transform: scale(0.98);
}

.journal-quick-note-fab {
  border: 1px solid rgba(250, 162, 174, 0.35);
  box-shadow:
    4px 4px 12px rgba(250, 162, 174, 0.28),
    -2px -2px 8px rgba(255, 255, 255, 0.65);
  transition: transform 0.18s ease, box-shadow 0.2s ease;
}

.journal-quick-note-fab:hover {
  transform: translateY(-1px);
}

.journal-quick-note-fab:active {
  transform: scale(0.96);
}

.journal-ar-fab-icon {
  display: flex;
  height: 1.75rem;
  width: 1.75rem;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  border-radius: 9999px;
}

.journal-ar-fab-label {
  font-size: 0.75rem;
  font-weight: 600;
  letter-spacing: 0.04em;
  color: #6d28d9;
}

.dark .journal-ar-fab-label {
  color: #c4b5fd;
}
</style>
