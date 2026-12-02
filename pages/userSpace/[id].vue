<template>
  <div
    ref="pageRoot"
    class="min-h-screen bg-[#fff8f8] dark:bg-[#1a1a1a] relative overflow-hidden font-serif"
  >
    <!-- 动态背景（带视差层） -->
    <div ref="bgLayer" class="fixed inset-0 pointer-events-none z-0 will-change-transform">
      <div class="absolute top-0 left-0 w-full h-full bg-[url('https://lolitalibrary.com/assets/img/pattern-dot.png')] opacity-[0.03] dark:opacity-[0.05]"></div>
      <div class="absolute -top-[20%] -right-[10%] w-[800px] h-[800px] bg-gradient-to-br from-pink-200/30 to-purple-200/30 dark:from-pink-900/20 dark:to-purple-900/20 rounded-full blur-3xl animate-blob"></div>
      <div class="absolute top-[40%] -left-[10%] w-[600px] h-[600px] bg-gradient-to-tr from-blue-200/20 to-pink-200/20 dark:from-blue-900/10 dark:to-pink-900/10 rounded-full blur-3xl animate-blob animation-delay-2000"></div>
      <div class="absolute -bottom-[20%] right-[20%] w-[700px] h-[700px] bg-gradient-to-t from-purple-200/20 to-pink-200/30 dark:from-purple-900/10 dark:to-pink-900/10 rounded-full blur-3xl animate-blob animation-delay-4000"></div>
    </div>

    <!-- 加载状态 -->
    <template v-if="loading">
      <div class="relative z-10 flex flex-col items-center justify-center min-h-screen">
        <div class="relative">
          <div class="w-16 h-16 border-4 border-pink-100 rounded-full"></div>
          <div class="absolute top-0 left-0 w-16 h-16 border-4 border-pink-400 rounded-full border-t-transparent animate-spin"></div>
        </div>
        <p class="mt-4 text-pink-400 dark:text-pink-300 tracking-widest text-sm uppercase">{{ $t('common.loading') }}</p>
      </div>
    </template>

    <template v-else-if="userInfo && isSpaceContentUnavailable">
      <div class="relative z-10 pb-32">
        <div class="max-w-4xl mx-auto px-2 md:px-8 pt-2">
          <div
            v-if="configStore.statusBarHeight > 0"
            :style="{ height: `${configStore.statusBarHeight}px` }"
          />
          <div
            class="rounded-3xl border border-white/60 bg-white/70 px-4 py-6 shadow-xl backdrop-blur-xl dark:border-gray-700/70 dark:bg-gray-800/70"
          >
            <div class="mb-2 flex items-center gap-3 px-2">
              <UserFace :user="userInfo" size="mini" class="scale-125" />
              <div class="min-w-0 text-left">
                <div class="truncate text-base font-semibold text-gray-800 dark:text-gray-100">
                  {{ userInfo.user_name || t('user.userSpace.no_nickname') }}
                </div>
              </div>
            </div>
            <PrivacyUnavailablePanel
              :can-restore="canRestoreSpaceView"
              :restoring="spaceRestoreLoading"
              @restore="restoreSpacePrivacyView"
            />
          </div>
        </div>
      </div>
    </template>

    <template v-else-if="userInfo">
      <div class="relative z-10 pb-32">
        <div class="max-w-4xl mx-auto px-2 md:px-8 pt-2 flex flex-col gap-3">
          <div
            v-if="configStore.statusBarHeight > 0"
            :style="{ height: `${configStore.statusBarHeight}px` }"
          />

          <!-- ===== Hero 个人信息卡 ===== -->
          <section
            ref="heroRef"
            class="hero-card relative rounded-3xl overflow-visible shadow-xl border border-white/60 dark:border-gray-700/70 bg-white/55 dark:bg-gray-800/55 backdrop-blur-xl"
          >
            <!-- 顶部 Banner：有徽章时展示徽章物理动画，否则渐变装饰 -->
            <div
              class="hero-banner relative w-full overflow-hidden rounded-t-3xl"
              :class="hasDisplayBadges ? 'h-[120px] md:h-[150px]' : 'h-[96px] md:h-[120px]'"
            >
              <template v-if="hasDisplayBadges">
                <div class="absolute inset-0 hero-banner-bg">
                  <AchievementBadgePhysics
                    :key="displayBadgesKey"
                    :badges="displayBadges"
                    :badge-size="40"
                    :spawn-interval="400"
                    motion-preset="wallBounce"
                  />
                </div>
              </template>
              <template v-else>
                <div class="absolute inset-0 bg-gradient-to-br from-pink-300/70 via-rose-200/60 to-purple-300/70 dark:from-pink-800/40 dark:via-rose-900/30 dark:to-purple-800/40"></div>
                <div class="absolute inset-0 bg-[url('https://lolitalibrary.com/assets/img/pattern-dot.png')] opacity-[0.08]"></div>
                <span class="hero-spark absolute left-[12%] top-[28%] text-2xl select-none">✨</span>
                <span class="hero-spark absolute right-[16%] top-[20%] text-xl select-none">🎀</span>
                <span class="hero-spark absolute right-[34%] bottom-[18%] text-lg select-none">💗</span>
              </template>

              <!-- 渐隐遮罩，保证头像/文字可读 -->
              <div class="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-white/70 dark:from-gray-800/70 to-transparent pointer-events-none"></div>

              <!-- 配置徽章按钮 -->
              <button
                v-if="isCurrentUser"
                type="button"
                class="absolute top-3 right-3 z-20 flex items-center gap-1.5 rounded-full pl-2 pr-3 py-1.5 bg-white/85 dark:bg-gray-800/85 shadow-md border border-gray-200/60 dark:border-gray-600/60 text-pink-500 hover:bg-pink-50 dark:hover:bg-gray-700/85 transition-colors backdrop-blur-sm"
                @click="openDecoConfig"
              >
                <UIcon name="i-heroicons-cog-6-tooth" class="w-5 h-5 flex-shrink-0" />
                <span class="text-sm font-medium">{{ $t('user.userSpace.config_badge') }}</span>
              </button>
            </div>

            <!-- 卡片主体 -->
            <div class="relative px-4 md:px-7 pb-5">
              <!-- 头像（叠在 banner 上） -->
              <div class="flex items-end justify-between gap-3 -mt-10 md:-mt-12 mb-3">
                <button
                  type="button"
                  class="hero-avatar relative z-10 flex-shrink-0 cursor-zoom-in"
                  :aria-label="$t('user.userSpace.preview_avatar')"
                  @click="openAvatarPreview"
                >
                  <div class="hero-avatar__shell relative flex items-center justify-center">
                    <UserFace :user="userInfo" size="mini" class="scale-[2] md:scale-[2.4]" />
                  </div>
                  <span
                    v-if="userInfo.level"
                    class="absolute -bottom-1 -right-1 z-20 px-2 py-0.5 rounded-full text-[10px] font-bold text-white bg-qhx-primary shadow"
                  >
                    Lv.{{ userInfo.level }}
                  </span>
                </button>

                <!-- 操作区 -->
                <div
                  v-if="showUserSpaceHeaderActions"
                  class="flex items-center gap-2 pb-1"
                >
                  <div v-if="!isCurrentUser && spaceUserId">
                    <UserCollectBtn
                      variant="follow"
                      :pk_type="PK_TYPE_USER_COLLECT"
                      :pk_id="spaceUserId"
                      :collect_count="userInfo.collect_count ?? 0"
                      :is_collect="userCollectIsCollect"
                      :need_judge="true"
                    />
                  </div>
                  <button
                    v-if="userSpaceMoreMenuItems.length"
                    type="button"
                    class="flex items-center gap-1 rounded-full px-3 py-1.5 text-sm bg-white/70 dark:bg-gray-700/70 hover:bg-pink-100 dark:hover:bg-gray-600 transition-colors text-gray-800 dark:text-gray-100 shadow-sm border border-white/60 dark:border-gray-600/60"
                    @click="openUserSpaceMoreMenu"
                  >
                    <UIcon name="i-heroicons-ellipsis-vertical" class="w-4 h-4 text-pink-500 dark:text-pink-400" />
                    <span>{{ $t('common.more') }}</span>
                  </button>
                </div>
              </div>

              <!-- 昵称 + 身份 -->
              <div class="hero-headline">
                <div class="flex items-center gap-2 min-w-0 flex-wrap">
                  <h1 class="text-xl md:text-2xl font-bold text-gray-800 dark:text-gray-100 truncate max-w-full">
                    {{ userInfo.user_name || $t('user.userSpace.no_nickname') }}
                  </h1>
                  <QhxTag
                    :active="isFormalResident"
                    class="text-xs flex-shrink-0 whitespace-nowrap"
                  >
                    {{ isFormalResident ? $t('user.userSpace.resident_formal') : $t('user.userSpace.resident_temp') }}
                  </QhxTag>
                </div>
                <p
                  v-if="spaceUserId"
                  class="text-xs text-gray-400 dark:text-gray-500 tabular-nums tracking-wide mt-0.5"
                >
                  ID: {{ spaceUserId }}
                </p>
                <p
                  v-if="formerNamesLabel"
                  class="text-xs text-gray-400 dark:text-gray-500 mt-0.5 break-words"
                >
                  {{ formerNamesLabel }}
                </p>

                <!-- 签名 -->
                <div v-if="userInfo.signature" class="signature-preview mt-1.5">
                  <div
                    class="text-gray-600 dark:text-gray-300 text-sm line-clamp-2 cursor-pointer hover:bg-white/30 dark:hover:bg-gray-700/30 rounded px-1 -mx-1 py-0.5 transition-colors"
                    @click="showSignatureModal = true"
                  >
                    <SafeRichText :nodes="signatureNodes" />
                  </div>
                </div>
                <p v-else class="text-gray-400 dark:text-gray-500 text-xs mt-1.5">
                  {{ $t('user.userSpace.no_signature') }}
                </p>
              </div>

              <!-- 风格标签 + 地区 -->
              <div
                v-if="userInfo.main_style?.length || (userInfo.show_area && (userInfo.province || userInfo.city)) || isCurrentUser"
                class="flex flex-wrap items-center gap-2 mt-3"
              >
                <QhxTag
                  v-for="(style, idx) in userInfo.main_style || []"
                  :key="idx"
                  class="hero-tag text-xs"
                ># {{ getStyleLabel(style) }}</QhxTag>
                <span
                  v-if="userInfo.show_area && (userInfo.province || userInfo.city)"
                  class="hero-tag text-xs text-gray-500 dark:text-gray-400 inline-flex items-center gap-0.5"
                >📍 {{ [userInfo.province, userInfo.city].filter(Boolean).join(' ') }}</span>
                <span
                  v-else-if="isCurrentUser && !userInfo.main_style?.length"
                  class="hero-tag text-xs text-gray-400 dark:text-gray-500"
                >{{ $t('user.userSpace.style_area_unset') }}</span>
              </div>

              <!-- 数据统计 -->
              <div class="mt-4 grid gap-2" :class="spaceStats.length >= 4 ? 'grid-cols-4' : 'grid-cols-3'">
                <div
                  v-for="stat in spaceStats"
                  :key="stat.key"
                  class="stat-item flex flex-col items-center justify-center rounded-2xl py-2.5 px-1 bg-white/45 dark:bg-gray-700/40 border border-white/50 dark:border-gray-600/40"
                >
                  <span class="text-base md:text-lg font-bold text-pink-600 dark:text-pink-300 tabular-nums">
                    {{ formatStat(displayedStats[stat.key] ?? 0) }}
                  </span>
                  <span class="text-[11px] md:text-xs text-gray-500 dark:text-gray-400 mt-0.5">{{ stat.label }}</span>
                </div>
              </div>

              <!-- 功能栏：快捷入口，仅横向滚动；纵向交给页面，避免按钮被裁切 -->
              <div class="hero-action-bar mt-3 -mx-1 px-1">
                <div class="hero-action-bar__scroll flex items-center gap-2">
                  <button
                    type="button"
                    class="hero-action-bar__item modal-capsule-btn modal-capsule-btn--sm shrink-0"
                    @click="openCareerStatsModal"
                  >
                    <UIcon name="i-heroicons-chart-bar-square" class="h-3.5 w-3.5 shrink-0" />
                    <span>{{ $t('user.userSpace.career_stats') }}</span>
                  </button>
                  <button
                    v-if="!isCurrentUser && spaceUserId"
                    type="button"
                    class="hero-action-bar__item modal-capsule-btn modal-capsule-btn--sm shrink-0"
                    @click="openWardrobeCompareModal"
                  >
                    <UIcon name="i-heroicons-arrows-right-left-20-solid" class="h-3.5 w-3.5 shrink-0" />
                    <span>{{ $t('user.userSpace.wardrobe_compare') }}</span>
                  </button>
                  <button
                    v-if="spaceUserId && spaceSenceId"
                    type="button"
                    class="hero-action-bar__item modal-capsule-btn modal-capsule-btn--sm shrink-0"
                    @click="visitUserNest"
                  >
                    <UIcon name="i-heroicons-home-modern" class="h-3.5 w-3.5 shrink-0" />
                    <span>{{ $t('user.userSpace.visit_nest') }}</span>
                  </button>
                  <button
                    v-if="isCurrentUser && spaceUserId"
                    type="button"
                    data-hero-action="wardrobe-qr"
                    class="hero-action-bar__item modal-capsule-btn modal-capsule-btn--sm shrink-0"
                    @click="showWardrobeAddressQrcode"
                  >
                    <UIcon name="material-symbols:qr-code-2" class="h-3.5 w-3.5 shrink-0" />
                    <span>{{ $t('user.userSpace.wardrobe_qr') }}</span>
                  </button>
                </div>
              </div>
            </div>
          </section>

          <!-- ===== Tab 区 ===== -->
          <div class="space-tabs mt-2">
            <QhxTabs :tabs="spaceTabs" :need_swipe="false" class="bg-transparent">
              <QhxTabPanel :index="0">
                <template #default="{ isActive }">
                  <!-- 帖子列表（对齐 iOS CommunityPostCard） -->
                  <div v-show="isActive" ref="postsListRef" class="space-tab-panel mt-3 space-y-2.5 px-0.5">
                    <div v-if="postsLoading" class="flex justify-center py-12">
                      <div class="w-8 h-8 border-2 border-pink-200 border-t-pink-500 rounded-full animate-spin"></div>
                    </div>
                    <div v-else-if="postList.length > 0" class="space-y-2.5">
                      <div
                        v-for="post in postList"
                        :key="post.community_id"
                        class="post-reveal"
                      >
                        <SpacePostCard :item="post" :hide-user="true" />
                      </div>
                      <div v-if="hasMorePosts" class="flex justify-center py-4">
                        <button
                          @click="loadMorePosts"
                          :disabled="postsLoadingMore"
                          class="px-6 py-2 rounded-full bg-pink-100 dark:bg-gray-700 text-pink-600 dark:text-pink-300 text-sm font-medium hover:bg-pink-200 dark:hover:bg-gray-600 transition-colors disabled:opacity-50"
                        >
                          {{ postsLoadingMore ? $t('common.loading') : $t('user.userSpace.load_more') }}
                        </button>
                      </div>
                    </div>
                    <div v-else class="text-center py-16 text-gray-500 dark:text-gray-400">
                      <div class="text-5xl mb-4">📝</div>
                      <p>{{ $t('user.userSpace.empty_posts') }}</p>
                    </div>
                  </div>
                </template>
              </QhxTabPanel>
              <QhxTabPanel :index="1">
                <template #default="{ isActive }">
                  <!-- 衣柜列表 -->
                  <div v-show="isActive" class="space-tab-panel mt-3">
                    <QhxWaterList
                      v-if="layoutReady && isActive"
                      :fetch-data="async (page, pageSize) => {
                        const userId = spaceUserId
                        if (!userId) {
                          return { rows: [], count: 0 }
                        }
                        try {
                          const res = await getWardrobeList({
                            user_id: userId,
                            page,
                            pageSize,
                          })
                          const rows = (res.rows ?? []).map((w) => ({ ...w, user_id: w.user_id ?? userId }))
                          return { rows, count: res.count ?? 0 }
                        } catch (error) {
                          console.error('获取衣柜列表失败:', error)
                          toast.add({
                            title: t('user.userSpace.fetch_wardrobe_failed'),
                            description: getErrorMessage(error),
                            icon: 'i-heroicons-x-circle',
                            color: 'red',
                          })
                          return { rows: [], count: 0 }
                        }
                      }"
                      :columns="4"
                      :item-key="1"
                      :columns_768="2"
                      :enable-waterfall="true"
                      :enable-load-more="true"
                    >
                      <template #default="{ item, debouncedApplyLayout }">
                        <div class="px-1.5 pb-3">
                          <SpaceWardrobeCard
                            :item="item"
                            :locked="!isCurrentUser && (item.is_private === 1 || !!item.password)"
                            @image-load="debouncedApplyLayout"
                            @open-locked="openWardrobePasswordModal(item, $event)"
                          />
                        </div>
                      </template>
                      <template #empty>
                        <div class="text-center py-16 text-gray-500 dark:text-gray-400">
                          <div class="text-5xl mb-4">👗</div>
                          <p>{{ $t('user.userSpace.empty_wardrobe') }}</p>
                        </div>
                      </template>
                    </QhxWaterList>
                  </div>
                </template>
              </QhxTabPanel>
              <QhxTabPanel v-if="showAchieveTab" :index="2">
                <template #default="{ isActive }">
                  <div v-show="isActive" ref="achieveListRef" class="space-tab-panel mt-3 space-y-2.5 px-0.5">
                    <div v-if="achievementStatsLoading" class="flex justify-center py-8">
                      <div class="w-8 h-8 border-2 border-pink-200 border-t-pink-500 rounded-full animate-spin" />
                    </div>
                    <div
                      v-else-if="achievementStats"
                      class="rounded-[20px] border border-black/[0.06] bg-white p-4 shadow-[0_2px_8px_rgba(0,0,0,0.06)] dark:border-white/10 dark:bg-[#2c2c2e] dark:shadow-[0_2px_8px_rgba(0,0,0,0.35)]"
                    >
                      <div class="mb-3 flex items-center gap-2 text-sm font-semibold text-black/80 dark:text-white/95">
                        <span>✨</span>
                        {{ $t('user.userSpace.achieve_progress') }}
                      </div>
                      <div class="grid grid-cols-2 gap-3 text-center">
                        <div>
                          <div class="text-lg font-bold text-[#faa2ae]">
                            {{ achievementStats.points }}
                          </div>
                          <div class="text-xs text-black/45 dark:text-white/55">{{ $t('user.userSpace.achieve_points') }}</div>
                        </div>
                        <div>
                          <div class="text-lg font-bold text-black/80 dark:text-white/95">
                            {{ achievementStats.achieved_count }}<span class="text-black/30 dark:text-white/40">/</span>{{ achievementStats.total_count }}
                          </div>
                          <div class="text-xs text-black/45 dark:text-white/55">{{ $t('user.userSpace.achieve_earned') }}</div>
                        </div>
                        <div class="col-span-2">
                          <div class="h-2 overflow-hidden rounded-full bg-black/[0.06] dark:bg-white/10">
                            <div
                              ref="achieveProgressBar"
                              class="h-full rounded-full bg-[#faa2ae]"
                              :style="{ width: `${achievementStats.progress}%` }"
                            />
                          </div>
                          <div class="mt-1 text-center text-xs text-black/45 dark:text-white/55">
                            {{ $t('user.userSpace.achieve_percent_done', { n: achievementStats.progress }) }}
                          </div>
                        </div>
                      </div>
                    </div>
                    <div v-if="achieveAlbumsLoading" class="flex justify-center py-12">
                      <div class="w-8 h-8 border-2 border-pink-200 border-t-pink-500 rounded-full animate-spin" />
                    </div>
                    <div v-else-if="achieveAlbumList.length > 0" class="grid grid-cols-2 gap-2.5 md:grid-cols-3">
                      <div
                        v-for="item in achieveAlbumList"
                        :key="item.album_id"
                        class="album-reveal cursor-pointer overflow-hidden rounded-[20px] border border-black/[0.06] bg-white shadow-[0_2px_8px_rgba(0,0,0,0.06)] transition-transform duration-300 hover:-translate-y-0.5 dark:border-white/10 dark:bg-[#2c2c2e] dark:shadow-[0_2px_8px_rgba(0,0,0,0.35)]"
                        @click="goUserSpaceAlbumDetail(item)"
                      >
                        <img
                          :src="`${BASE_IMG}${item.album_cover || 'static/plan_cover/default.jpg'}`"
                          :alt="item.album_title"
                          class="aspect-[4/3] w-full object-cover"
                          loading="lazy"
                        />
                        <div class="truncate px-3 py-2.5 text-[13px] font-semibold text-black/80 dark:text-white/95">
                          {{ item.album_title }}
                        </div>
                      </div>
                    </div>
                    <div v-if="hasMoreAchieveAlbums && !achieveAlbumsLoading" class="flex justify-center py-4">
                      <button
                        type="button"
                        :disabled="achieveAlbumsLoadingMore"
                        class="px-6 py-2 rounded-full bg-pink-100 dark:bg-gray-700 text-pink-600 dark:text-pink-300 text-sm font-medium hover:bg-pink-200 dark:hover:bg-gray-600 transition-colors disabled:opacity-50"
                        @click="loadMoreAchieveAlbums"
                      >
                        {{ achieveAlbumsLoadingMore ? $t('common.loading') : $t('user.userSpace.load_more') }}
                      </button>
                    </div>
                    <div
                      v-if="!achieveAlbumsLoading && achieveAlbumList.length === 0"
                      class="text-center py-16 text-gray-500 dark:text-gray-400"
                    >
                      <div class="text-5xl mb-4">🏆</div>
                      <p>{{ $t('user.userSpace.empty_achieve_albums') }}</p>
                    </div>
                  </div>
                </template>
              </QhxTabPanel>
            </QhxTabs>
          </div>
        </div>
      </div>
    </template>

    <template v-else-if="!loading && !userInfo">
      <div class="relative z-10 flex flex-col items-center justify-center min-h-screen p-4 text-center">
        <div class="bg-white/80 dark:bg-gray-800/80 backdrop-blur-md p-8 rounded-[2rem] shadow-xl border border-white/50 dark:border-gray-700 max-w-md w-full">
          <div class="text-6xl mb-6">😕</div>
          <h2 class="text-2xl font-bold text-gray-800 dark:text-gray-100 mb-4">{{ $t('user.userSpace.user_not_found') }}</h2>
          <p class="text-gray-600 dark:text-gray-300 mb-8">{{ $t('user.userSpace.user_not_found_desc') }}</p>
          <button
            @click="router.back()"
            class="px-8 py-3 bg-pink-500 hover:bg-pink-600 text-white rounded-full font-bold transition-colors shadow-lg shadow-pink-500/30"
          >
            {{ $t('common.back') }}
          </button>
        </div>
      </div>
    </template>

    <!-- 配置徽章弹窗 -->
    <AchievementDecoConfigModal
      v-if="isCurrentUser"
      v-model="decoConfigModalOpen"
      :trigger-position="decoModalPosition"
      :initial-selected-ids="decoInitialSelectedIds"
      @saved="onDecoSaved"
    />

    <!-- 签名完整内容弹窗 -->
    <QhxModal v-model="showSignatureModal" @close="showSignatureModal = false">
      <div class="w-[95vw] max-w-md max-h-[70vh] bg-white dark:bg-gray-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col backdrop-blur-xl border border-gray-200/50 dark:border-gray-700/50">
        <!-- 头部 -->
        <div class="flex items-center justify-between px-5 py-4 border-b border-gray-200 dark:border-gray-700 bg-gradient-to-r from-pink-50 to-purple-50 dark:from-gray-800 dark:to-gray-800 flex-shrink-0">
          <h3 class="text-lg font-semibold text-gray-800 dark:text-gray-100 flex items-center gap-2">
            <span class="text-pink-500">✍️</span>
            {{ $t('user.userSpace.signature_title') }}
          </h3>
          <button
            type="button"
            @click="showSignatureModal = false"
            class="w-8 h-8 flex items-center justify-center rounded-full hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
          >
            <UIcon name="i-heroicons-x-mark" class="w-5 h-5 text-gray-500 dark:text-gray-400" />
          </button>
        </div>
        <!-- 内容区 -->
        <div class="flex-1 overflow-y-auto p-5">
          <div v-if="signatureNodes.length" class="text-gray-600 dark:text-gray-300 text-sm leading-relaxed">
            <SafeRichText :nodes="signatureNodes" />
          </div>
          <p v-else class="text-gray-400 dark:text-gray-500 text-sm">{{ $t('user.userSpace.no_signature_short') }}</p>

          <!-- 标签与地区完整展示：分两行 -->
          <div v-if="userInfo && (userInfo.main_style?.length || (userInfo.show_area && (userInfo.province || userInfo.city)) || (isCurrentUser && !(userInfo.show_area && (userInfo.province || userInfo.city))))" class="mt-4 pt-4 border-t border-gray-200 dark:border-gray-700 space-y-2">
            <!-- 主风格标签 -->
            <div v-if="userInfo.main_style?.length" class="flex flex-wrap gap-2">
              <QhxTag v-for="(style, idx) in userInfo.main_style" :key="idx" class="text-xs"># {{ getStyleLabel(style) }}</QhxTag>
            </div>
            <!-- 位置 -->
            <div v-if="(userInfo.show_area && (userInfo.province || userInfo.city)) || (isCurrentUser && !(userInfo.show_area && (userInfo.province || userInfo.city)))" class="text-xs text-gray-500 dark:text-gray-400">
              <span v-if="userInfo.show_area && (userInfo.province || userInfo.city)">📍 {{ [userInfo.province, userInfo.city].filter(Boolean).join(' ') }}</span>
              <span v-else-if="isCurrentUser">{{ $t('user.userSpace.not_set') }}</span>
            </div>
          </div>
        </div>
      </div>
    </QhxModal>

    <!-- 隐私衣柜密码弹窗 -->
    <QhxModal
      v-model="showWardrobePasswordModal"
      :trigger-position="wardrobePasswordModalPosition"
      @close="onWardrobePasswordModalClose"
    >
      <div class="p-6 w-[400px] bg-white dark:bg-gray-800 rounded-[10px] max-h-[50vh] overflow-y-auto">
        <h3 class="text-base font-bold mb-4 text-gray-800 dark:text-gray-200">{{ $t('user.userSpace.wardrobe_password_title') }}</h3>
        <p v-if="pendingWardrobe" class="text-sm text-gray-500 dark:text-gray-400 mb-3">
          {{ pendingWardrobe.wardrobe_name }}
        </p>
        <UInput
          v-model="wardrobePassword"
          type="password"
          :placeholder="$t('user.userSpace.wardrobe_password_placeholder')"
          class="flex-1 focus:ring-0 mb-4"
          :ui="{
            base: 'focus:ring-2 focus:ring-qhx-primary focus:border-qhx-primary',
            rounded: 'rounded-[10px]',
            padding: { xs: 'px-4 py-2' },
            color: {
              white: {
                outline: 'bg-gray-50 dark:bg-gray-800 ring-1 ring-gray-300 dark:ring-gray-600 focus:ring-2 focus:ring-qhx-primary'
              }
            }
          }"
          @keyup.enter="confirmWardrobePassword"
        />
        <UButton
          type="button"
          block
          class="bg-qhx-primary text-qhx-inverted hover:bg-qhx-primaryHover"
          :loading="wardrobePasswordChecking"
          :disabled="!wardrobePassword.trim()"
          @click="confirmWardrobePassword"
        >
          {{ $t('common.confirm') }}
        </UButton>
      </div>
    </QhxModal>

    <!-- 生涯统计弹窗 -->
    <QhxModal v-model="showCareerStatsModal" @close="showCareerStatsModal = false">
      <div class="w-[95vw] max-w-lg max-h-[88vh] bg-white dark:bg-gray-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col border border-gray-200/50 dark:border-gray-700/50">
        <div class="flex items-center justify-between px-5 py-4 border-b border-gray-200 dark:border-gray-700 bg-gradient-to-r from-pink-50 to-purple-50 dark:from-gray-800 dark:to-gray-800 flex-shrink-0">
          <h3 class="text-lg font-semibold text-gray-800 dark:text-gray-100 flex items-center gap-2">
            <span class="text-pink-500">📊</span>
            {{ $t('user.userSpace.career_stats_title') }}
          </h3>
          <button
            type="button"
            class="w-8 h-8 flex items-center justify-center rounded-full hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
            @click="showCareerStatsModal = false"
          >
            <UIcon name="i-heroicons-x-mark" class="w-5 h-5 text-gray-500 dark:text-gray-400" />
          </button>
        </div>

        <div class="career-stats-body flex-1 overflow-y-auto px-5 py-5 sm:px-6">
          <div v-if="careerStatsLoading" class="career-stats-loading flex flex-col items-center justify-center py-20">
            <div class="career-stats-loading-dots" aria-hidden="true">
              <span /><span /><span />
            </div>
            <p class="mt-4 text-sm text-[#8a6f7d] dark:text-pink-300/80">{{ $t('user.userSpace.career_loading') }}</p>
          </div>

          <template v-else-if="careerStats">
            <div class="career-stats-intro mb-5">
              <div v-if="userInfo" class="career-stats-intro__avatar-wrap mx-auto mb-3">
                <div class="career-stats-intro__avatar-inner">
                  <UserFace :user="userInfo" size="mini" class="scale-[1.55]" />
                </div>
                <span
                  v-if="userInfo.level"
                  class="career-stats-intro__level"
                >
                  Lv.{{ userInfo.level }}
                </span>
              </div>
              <p class="text-center text-sm text-[#8a6f7d] dark:text-pink-300/75">
                <span class="font-semibold text-[#5e3a4b] dark:text-pink-200">{{ userInfo?.user_name || $t('user.userSpace.career_default_name') }}</span>
                {{ $t('user.userSpace.career_footprint') }}
              </p>
              <div class="career-stats-intro__line mx-auto mt-2.5" aria-hidden="true" />
            </div>

            <div class="career-stats-hero relative mb-5 overflow-hidden rounded-2xl p-5 text-center">
              <div class="career-stats-hero__glow career-stats-hero__glow--left" aria-hidden="true" />
              <div class="career-stats-hero__glow career-stats-hero__glow--right" aria-hidden="true" />
              <span class="career-stats-hero__spark career-stats-hero__spark--1" aria-hidden="true">✨</span>
              <span class="career-stats-hero__spark career-stats-hero__spark--2" aria-hidden="true">🎀</span>
              <div class="relative z-10">
                <div class="mb-1 inline-flex items-center gap-1 rounded-full bg-white/50 px-2.5 py-0.5 text-[11px] font-medium text-[#9d6080] dark:bg-pink-950/40 dark:text-pink-300/90">
                  <span aria-hidden="true">🌸</span>
                  {{ $t('user.userSpace.career_days_label') }}
                </div>
                <div class="career-stats-hero__value tabular-nums">
                  {{ formatCareerNumber(careerStats.days_in_lolita) }}
                  <span class="text-lg font-semibold text-[#927084] dark:text-pink-400/80">{{ $t('user.userSpace.career_day_unit') }}</span>
                </div>
              </div>
            </div>

            <div class="space-y-3.5">
              <div
                v-for="(group, groupIndex) in careerStatGroups"
                :key="group.title"
                class="career-stats-group"
                :style="{ animationDelay: `${groupIndex * 0.07}s` }"
              >
                <div class="career-stats-group__head">
                  <span class="career-stats-group__icon" aria-hidden="true">{{ group.icon }}</span>
                  <span>{{ group.title }}</span>
                </div>
                <div class="grid grid-cols-2 gap-2">
                  <div
                    v-for="item in group.items"
                    :key="item.key"
                    class="career-stats-metric"
                  >
                    <div class="career-stats-metric__value tabular-nums">
                      {{ item.display }}
                    </div>
                    <div class="career-stats-metric__label">{{ item.label }}</div>
                  </div>
                </div>
              </div>

              <div class="career-stats-achievement">
                <div class="mb-3 flex items-center justify-between gap-2">
                  <span class="flex items-center gap-1.5 text-sm font-semibold text-[#4a2f3d] dark:text-pink-50">
                    <span class="text-base" aria-hidden="true">🏆</span>
                    {{ $t('user.userSpace.achieve_progress') }}
                  </span>
                  <span class="shrink-0 rounded-full bg-white/60 px-2 py-0.5 text-[11px] text-[#8a6f7d] dark:bg-pink-950/35 dark:text-pink-300/85">
                    {{ careerStats.achievement_count }}/{{ careerStats.achievement_total }} · {{ careerStats.achievement_points }} {{ $t('user.userSpace.career_points_suffix') }}
                  </span>
                </div>
                <div class="career-stats-progress-track">
                  <div
                    class="career-stats-progress-fill"
                    :style="{ width: `${Math.min(100, careerStats.achievement_progress ?? 0)}%` }"
                  />
                </div>
                <div class="mt-2 text-center text-xs font-medium text-[#9d6080] dark:text-pink-300/80">
                  {{ $t('user.userSpace.achieve_percent_done', { n: careerStats.achievement_progress ?? 0 }) }}
                </div>
              </div>
            </div>
          </template>

          <div v-else class="career-stats-empty flex flex-col items-center justify-center py-16 text-center">
            <div class="career-stats-empty__icon mb-3 text-4xl" aria-hidden="true">📭</div>
            <p class="text-sm font-medium text-[#8a6f7d] dark:text-pink-300/80">{{ $t('user.userSpace.career_empty') }}</p>
            <p class="mt-1 text-xs text-[#b09aa8] dark:text-pink-400/50">{{ $t('user.userSpace.career_empty_sub') }}</p>
          </div>
        </div>

        <div
          v-if="careerStats && !careerStatsLoading"
          class="career-stats-footer flex-shrink-0"
        >
          <CareerStatisticsShareImage :payload="careerSharePayload" fixed-footer />
        </div>
      </div>
    </QhxModal>

    <WardrobeCompareModal
      v-if="spaceUserId"
      v-model="showWardrobeCompareModal"
      :owner-user-id="spaceUserId"
    />

    <!-- 更多选项（与衣柜详情页 QhxModal 样式一致） -->
    <QhxModal v-model="showUserSpaceMoreMenu" :trigger-position="userSpaceMoreMenuPosition">
      <div class="p-4 w-[200px] bg-white dark:bg-gray-800 rounded-[10px] shadow-lg">
        <h3 class="text-sm font-bold mb-3 text-gray-800 dark:text-gray-200">{{ $t('user.userSpace.more_options') }}</h3>

        <button
          v-for="(item, index) in userSpaceMoreMenuItems"
          :key="item.key"
          type="button"
          class="w-full flex items-center gap-3 p-3 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors text-left group"
          :class="index > 0 ? 'mt-2' : ''"
          @click="onUserSpaceMoreItemClick(item, $event)"
        >
          <div
            class="w-8 h-8 rounded-lg flex items-center justify-center group-hover:scale-110 transition-transform"
            :class="item.iconBgClass"
          >
            <UIcon :name="item.icon" class="text-base text-white" />
          </div>
          <div class="flex-1 min-w-0">
            <div class="text-sm font-medium text-gray-800 dark:text-gray-200">{{ item.label }}</div>
            <div class="text-xs text-gray-500 dark:text-gray-400">{{ item.desc }}</div>
          </div>
        </button>
      </div>
    </QhxModal>

    <QhxModal
      v-model="spaceRestrictModalOpen"
      :trigger-position="userSpaceMoreMenuPosition"
      :close-on-backdrop="false"
    >
      <div class="p-6 w-[400px] max-md:w-[90vw] bg-white dark:bg-gray-800 rounded-xl shadow-lg">
        <h3 class="text-lg font-semibold text-gray-900 dark:text-white mb-4">
          {{ t('privacy.restrict_confirm_title') }}
        </h3>
        <p class="text-gray-600 dark:text-gray-300 mb-6">
          {{ t('privacy.restrict_confirm') }}
        </p>
        <div class="flex gap-3 justify-end">
          <button
            type="button"
            class="inline-flex items-center justify-center rounded-full border border-gray-200 bg-white px-4 py-1.5 text-xs font-medium text-gray-600 disabled:opacity-50 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-200"
            :disabled="spaceRestrictLoading"
            @click="spaceRestrictModalOpen = false"
          >
            {{ t('common.cancel') }}
          </button>
          <button
            type="button"
            class="inline-flex items-center justify-center rounded-full bg-red-500 px-4 py-1.5 text-xs font-medium text-white hover:bg-red-600 disabled:opacity-50"
            :disabled="spaceRestrictLoading"
            @click="handleSpaceRestrict"
          >
            {{ spaceRestrictLoading ? t('common.loading') : t('privacy.restrict_view') }}
          </button>
        </div>
      </div>
    </QhxModal>

    <SceneChoose ref="sceneChooseRef" @choose="onNestSceneChosen" />

    <!-- 衣柜地址二维码（pk_type=1 无限制网页 → /wardrobe/detail/{userId}） -->
    <QrcodeList ref="qrcodeListRef" />

    <QhxImageLightbox
      :visible="avatarPreviewVisible"
      :imgs="avatarPreviewImgs"
      :index="0"
      @hide="avatarPreviewVisible = false"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted, onUnmounted, computed, watch, inject, nextTick, defineAsyncComponent, type Ref } from 'vue'
import {
  getUserSpace,
  getUserDecoBadges,
  getUserCareerStats,
  adminUpgradeUserFormalResident,
  changeUserInfo,
  type UserDecoBadgeItem,
  type UserCareerStats,
} from '@/api/user'
import CareerStatisticsShareImage from '@/components/user/CareerStatisticsShareImage.vue'
import WardrobeCompareModal from '@/components/Wardrobe/WardrobeCompareModal.vue'
import type { CareerSharePayload } from '@/components/user/CareerStatisticsShareImage.vue'
import { getCommunityList } from '@/api/community'
import { getAlbumList, getAlbumAchievementStats, type AlbumAchievementStats } from '@/api/album'
import { getWardrobeList, checkWadrobePassword } from '@/api/wardrobe'
import { parseRichText } from '@/utils/public'
import { formatFormerNamesLabel } from '@/utils/userName'
import SafeRichText from '@/components/SafeRichText.vue'
import QhxModal from '@/components/Qhx/Modal.vue'
import QhxImageLightbox from '@/components/Qhx/ImageLightbox.vue'
import type QrcodeListType from '@/components/qrcode/QrcodeList.vue'
import { BASE_IMG } from '@/utils/ipConfig'
import { useUserStore } from '@/stores/user'
import type { User, Community, UserDeco, Wardrobe, Album, Scene } from '@/types/api'
import SpacePostCard from '@/components/userSpace/SpacePostCard.vue'
import SpaceWardrobeCard from '@/components/userSpace/SpaceWardrobeCard.vue'
import UserCollectBtn from '@/components/user/CollectBtn.vue'
import SceneChoose from '@/components/scene/SceneChoose.vue'
import {
  openAlbumDetail,
  openLibraryWebPath,
  openWardrobeDetail,
} from '@/composables/useLibraryDetailNavigation'
import { insertBlack, isBlack, BlackPkType } from '@/api/black_list'
import { ReportPkType } from '@/api/report'
import { showToast } from '@/utils/qhxToast'
import {
  nativeMarkPendingRefresh,
  nativeReloadHome,
} from '@/utils/nativeShell'

const QrcodeList = defineAsyncComponent(() => import('@/components/qrcode/QrcodeList.vue'))
const PrivacyUnavailablePanel = defineAsyncComponent(
  () => import('@/components/privacy/PrivacyUnavailablePanel.vue'),
)

/** 收藏/关注用户：与后端 collect 表 pk_type 约定为 0 */
const PK_TYPE_USER_COLLECT = 0

/** 将 UserDecoBadgeItem 转为 UserDeco */
function badgeToUserDeco(item: UserDecoBadgeItem): UserDeco {
  const cover = item.cover || item.url || 'static/plan_cover/default.jpg'
  const name = item.title ?? `徽章${item.deco_id}`
  return {
    deco_id: item.deco_id,
    pk_type: 1,
    pk_id: item.deco_id,
    foreign: { cover, name },
  }
}

// 用户空间徽章数据
const userBadges = ref<UserDecoBadgeItem[]>([])
const userBadgesLoading = ref(false)
const displayBadgeStr = ref('')

const fetchUserBadges = async () => {
  const userId = spaceUserId.value
  if (!userId) {
    userBadges.value = []
    displayBadgeStr.value = ''
    return
  }
  userBadgesLoading.value = true
  try {
    const res = await getUserDecoBadges({ user_id: userId })
    userBadges.value = res.rows ?? []
    displayBadgeStr.value = res.display_badge ?? ''
  } catch (e) {
    console.error('获取用户徽章失败:', e)
    userBadges.value = []
    displayBadgeStr.value = ''
  } finally {
    userBadgesLoading.value = false
  }
}

// 展示的徽章：从用户数据中取 is_displayed=1 的，转为 UserDeco
const displayBadges = computed<UserDeco[]>(() => {
  const list = userBadges.value
  const displayed = list.filter((d) => d.is_displayed === 1)
  return displayed.map(badgeToUserDeco)
})

const hasDisplayBadges = computed(() => displayBadges.value.length > 0)
const displayBadgesKey = computed(() => displayBadgeStr.value || (displayBadges.value.length ? displayBadges.value.map((b) => b.deco_id).join(',') : 'empty'))
const badgesLoaded = computed(() => !userBadgesLoading.value)

const route = useRoute()
const router = useRouter()
const userStore = useUserStore()
const toast = useToast()
const { t } = useI18n()
const configStore = useConfigStore()
import { loadGsap } from '@/utils/gsapLazy'
type GsapApi = Awaited<ReturnType<typeof loadGsap>>['gsap']
type ScrollTriggerApi = Awaited<ReturnType<typeof loadGsap>>['ScrollTrigger']
let $gsap: GsapApi | null = null
let $ScrollTrigger: ScrollTriggerApi | null = null
const loading = ref(true)
const userInfo = ref<(User & {
  signature?: string
  main_style?: Array<{ label: string; value: number }>
  province?: string
  city?: string
  area?: string
  show_area?: number | boolean
  is_achieve?: number | boolean
  collect_count?: number
  is_collect?: number | boolean
  sence_id?: number
}) | null>(null)

const spaceSenceId = computed(() => {
  const sid = userInfo.value?.sence_id
  return sid != null && sid > 0 ? sid : null
})

const formerNamesLabel = computed(() =>
  formatFormerNamesLabel(userInfo.value?.former_name)
)

// 个人签名富文本节点
const signatureNodes = computed(() => {
  const sig = userInfo.value?.signature
  if (!sig) return []
  try {
    return parseRichText((sig || '').replace(/\n/g, '<br>'))
  } catch {
    return []
  }
})

// 签名弹窗
const showSignatureModal = ref(false)
const openSignatureModal = () => {
  if (userInfo.value?.signature) showSignatureModal.value = true
}

// 判断是否是当前用户
const isCurrentUser = computed(() => {
  const userId = route.params.id ? Number.parseInt(route.params.id as string) : null
  const currentUserId = userStore.user?.user_id
  return userId && currentUserId && userId === currentUserId
})

/** 个人空间标题栏：他人页显示关注；本人或管理员菜单显示「更多」 */
const showUserSpaceHeaderActions = computed(
  () =>
    Boolean(
      (!isCurrentUser.value && spaceUserId.value) ||
        userSpaceMoreMenuItems.value.length,
    ),
)

/** 用户空间接口若返回 is_collect（0/1），供收藏按钮初始态；need_judge 仍会拉取最新状态 */
const userCollectIsCollect = computed(() => {
  const v = userInfo.value?.is_collect
  return v === true || v === 1
})

/** 与后端约定：拥有此项权限才可执行「升级为正式居民」 */
const USER_SPACE_PERM_UPGRADE_FORMAL = 'admin:user:upgrade'

const spaceUserNeedsFormalUpgrade = computed(() => {
  const level = userInfo.value?.access_level ?? 0
  return level < 1
})

/** 与升级菜单同一判定：access_level >= 1 为正式居民 */
const isFormalResident = computed(() => !spaceUserNeedsFormalUpgrade.value)

function isUserAchieveVisible(v: unknown): boolean {
  return v === 1 || v === true
}

/** 用户资料「展示成就簿」开启时，个人空间显示成就 Tab */
const showAchieveTab = computed(() => isUserAchieveVisible(userInfo.value?.is_achieve))

const spaceTabs = computed((): string[] =>
  showAchieveTab.value
    ? [t('user.userSpace.tab_posts'), t('user.userSpace.tab_wardrobe'), t('user.userSpace.tab_achieve')]
    : [t('user.userSpace.tab_posts'), t('user.userSpace.tab_wardrobe')],
)

type UserSpaceMoreMenuItem = {
  key: string
  label: string
  desc: string
  icon: string
  /** Tailwind gradient 色向，与 `bg-gradient-to-br` 组合 */
  iconBgClass: string
  run: (e?: MouseEvent) => void
}

const showUserSpaceMoreMenu = ref(false)
const userSpaceMoreMenuPosition = ref({ x: 0, y: 0 })

const openUserSpaceMoreMenu = (e: MouseEvent) => {
  userSpaceMoreMenuPosition.value = {
    x: e.clientX + 50,
    y: e.clientY,
  }
  showUserSpaceMoreMenu.value = true
}

const isSpaceContentUnavailable = computed(() =>
  Boolean(userInfo.value?.content_unavailable),
)
const canRestoreSpaceView = computed(
  () =>
    isSpaceContentUnavailable.value &&
    (userInfo.value?.is_black === true || userInfo.value?.is_black === 1),
)
const spaceRestrictModalOpen = ref(false)
const spaceRestrictLoading = ref(false)
const spaceRestoreLoading = ref(false)

/** 个人空间右上角「更多」：本人编辑等；他人含限制查看；管理员可升级正式居民 */
const userSpaceMoreMenuItems = computed((): UserSpaceMoreMenuItem[] => {
  if (!userInfo.value) return []
  const uid = spaceUserId.value
  if (!uid) return []

  const items: UserSpaceMoreMenuItem[] = []

  if (isCurrentUser.value) {
    if (!hasDisplayBadges.value) {
      items.push({
        key: 'deco',
        label: t('user.userSpace.menu_config_badge'),
        desc: t('user.userSpace.menu_config_badge_desc'),
        icon: 'i-heroicons-cog-6-tooth',
        iconBgClass: 'bg-violet-500',
        run: (e) => openDecoConfig(e),
      })
    }
    items.push({
      key: 'edit',
      label: t('user.userSpace.menu_edit'),
      desc: t('user.userSpace.menu_edit_desc'),
      icon: 'i-heroicons-pencil-square',
      iconBgClass: 'bg-amber-500',
      run: () => handleEdit(),
    })
    items.push({
      key: 'setNest',
      label: t('user.userSpace.menu_set_nest'),
      desc: spaceSenceId.value ? t('user.userSpace.menu_set_nest_desc_change') : t('user.userSpace.menu_set_nest_desc_pick'),
      icon: 'i-heroicons-home-modern',
      iconBgClass: 'bg-rose-500',
      run: (e) => openNestSceneChoose(e),
    })
  } else if (userStore.token && !isSpaceContentUnavailable.value) {
    items.push({
      key: 'restrict',
      label: t('privacy.restrict_view'),
      desc: t('privacy.restrict_view_desc'),
      icon: 'i-heroicons-eye-slash',
      iconBgClass: 'bg-red-500',
      run: () => {
        spaceRestrictModalOpen.value = true
      },
    })
  }

  if (
    userStore.hasPermi(USER_SPACE_PERM_UPGRADE_FORMAL) &&
    spaceUserNeedsFormalUpgrade.value
  ) {
    items.push({
      key: 'upgradeFormal',
      label: t('user.userSpace.menu_upgrade_formal'),
      desc: t('user.userSpace.menu_upgrade_formal_desc'),
      icon: 'i-heroicons-arrow-trending-up',
      iconBgClass: 'bg-sky-500',
      run: () => void handleUpgradeFormalResident(),
    })
  }

  return items
})

async function handleSpaceRestrict() {
  const uid = spaceUserId.value
  if (!uid || !userStore.token) {
    showToast({ title: t('common.please_login'), color: 'red' })
    void navigateTo('/login')
    return
  }
  if (spaceRestrictLoading.value) return
  spaceRestrictLoading.value = true
  try {
    const already = await isBlack({ balck_user: uid, pk_type: BlackPkType.User })
    if (!already) {
      await insertBlack({
        balck_user: uid,
        pk_type: BlackPkType.User,
        from_pk_type: ReportPkType.Community,
        from_pk_id: uid,
      })
    }
    showToast({ title: t('privacy.restrict_success'), color: 'green' })
    spaceRestrictModalOpen.value = false
    nativeMarkPendingRefresh({ pages: ['home'], reset: false })
    nativeReloadHome({ reset: false })
    await loadUserInfo()
  } catch (err) {
    console.error('限制查看失败:', err)
    showToast({ title: t('report.block_failed'), color: 'red' })
  } finally {
    spaceRestrictLoading.value = false
  }
}

async function restoreSpacePrivacyView() {
  const uid = spaceUserId.value
  if (!uid || spaceRestoreLoading.value) return
  spaceRestoreLoading.value = true
  try {
    await insertBlack({ balck_user: uid, pk_type: BlackPkType.User })
    showToast({ title: t('privacy.restore_success'), color: 'green' })
    await loadUserInfo()
  } catch (err) {
    console.error('恢复查看失败:', err)
    showToast({ title: t('report.block_failed'), color: 'red' })
  } finally {
    spaceRestoreLoading.value = false
  }
}

const onUserSpaceMoreItemClick = (item: UserSpaceMoreMenuItem, e: MouseEvent) => {
  showUserSpaceMoreMenu.value = false
  item.run(e)
}

const upgradeFormalLoading = ref(false)

const handleUpgradeFormalResident = async () => {
  const uid = spaceUserId.value
  if (!uid || upgradeFormalLoading.value) return
  if (typeof window !== 'undefined' && !window.confirm(t('user.userSpace.upgrade_confirm'))) return
  upgradeFormalLoading.value = true
  try {
    await adminUpgradeUserFormalResident({ user_id: uid })
    toast.add({
      title: t('user.userSpace.upgrade_success'),
      icon: 'i-heroicons-check-circle',
      color: 'green',
    })
    await loadUserInfo()
    if (isCurrentUser.value) {
      await userStore.fetchUserInfo()
    }
  } catch (error) {
    console.error('升级正式居民失败:', error)
    toast.add({
      title: t('user.userSpace.operation_failed'),
      description: getErrorMessage(error),
      icon: 'i-heroicons-x-circle',
      color: 'red',
    })
  } finally {
    upgradeFormalLoading.value = false
  }
}

const formatImg = (url: string) => {
  if (!url) return ''
  return `${BASE_IMG}${url.replace(BASE_IMG, '')}`
}

const avatarPreviewVisible = ref(false)
const avatarPreviewSrc = computed(() => {
  const face = userInfo.value?.user_face?.trim()
  if (!face) return ''
  return formatImg(face)
})
const avatarPreviewImgs = computed(() =>
  avatarPreviewSrc.value
    ? [{ src: avatarPreviewSrc.value, alt: userInfo.value?.user_name || t('user.userSpace.preview_avatar') }]
    : [],
)
const openAvatarPreview = () => {
  if (!avatarPreviewSrc.value) return
  avatarPreviewVisible.value = true
}

// 主风格标签展示：支持 { label, value } 或 string
const getStyleLabel = (s: unknown) =>
  typeof s === 'object' && s && 'label' in s ? (s as { label: string }).label : String(s ?? '')

// 编辑按钮点击事件
const handleEdit = () => {
  router.push('/user/edit')
}

// 配置徽章弹窗
const decoConfigModalOpen = ref(false)
const decoModalPosition = ref({ x: 0, y: 0 })
const decoInitialSelectedIds = computed(() =>
  displayBadgeStr.value
    ? displayBadgeStr.value.split(',').map((s) => Number(s.trim())).filter((n) => !Number.isNaN(n))
    : []
)
const openDecoConfig = (e?: MouseEvent) => {
  if (e) decoModalPosition.value = { x: e.clientX, y: e.clientY }
  else if (typeof window !== 'undefined') decoModalPosition.value = { x: window.innerWidth / 2, y: window.innerHeight / 2 }
  decoConfigModalOpen.value = true
}
const onDecoSaved = () => fetchUserBadges()

// 隐私衣柜密码弹窗
const showWardrobePasswordModal = ref(false)
const wardrobePassword = ref('')
const pendingWardrobe = ref<Wardrobe | null>(null)
const wardrobePasswordModalPosition = ref({ x: 0, y: 0 })
const wardrobePasswordChecking = ref(false)

const openWardrobePasswordModal = (wardrobe: Wardrobe, e: MouseEvent) => {
  if (!wardrobe?.wardrobe_id || !wardrobe?.user_id) return
  pendingWardrobe.value = wardrobe
  wardrobePassword.value = ''
  wardrobePasswordModalPosition.value = { x: e.clientX, y: e.clientY }
  showWardrobePasswordModal.value = true
}

const onWardrobePasswordModalClose = () => {
  wardrobePassword.value = ''
  pendingWardrobe.value = null
}

const confirmWardrobePassword = async () => {
  const w = pendingWardrobe.value
  const pwd = wardrobePassword.value.trim()
  if (!w?.wardrobe_id || !w?.user_id || !pwd) return

  wardrobePasswordChecking.value = true
  try {
    const ok = await checkWadrobePassword({
      wardrobe_id: w.wardrobe_id,
      password: pwd,
    })
    if (ok) {
      showWardrobePasswordModal.value = false
      onWardrobePasswordModalClose()
      openWardrobeDetail({
        userId: w.user_id,
        wardrobeId: w.wardrobe_id,
        password: pwd,
      })
    } else {
      toast.add({
        title: t('user.userSpace.password_wrong'),
        description: t('user.userSpace.password_wrong_desc'),
        icon: 'i-heroicons-x-circle',
        color: 'red',
      })
    }
  } catch (error) {
    console.error('校验衣柜密码失败:', error)
    toast.add({
      title: t('user.userSpace.verify_failed'),
      description: getErrorMessage(error),
      icon: 'i-heroicons-x-circle',
      color: 'red',
    })
  } finally {
    wardrobePasswordChecking.value = false
  }
}

// 加载用户信息
const loadUserInfo = async () => {
  try {
    loading.value = true
    heroIntroPlayed = false

    const userId = route.params.id ? Number.parseInt(route.params.id as string) : null

    if (!userId || Number.isNaN(userId)) {
      toast.add({
        title: t('user.userSpace.param_error'),
        description: t('user.userSpace.param_missing_user_id'),
        icon: 'i-heroicons-x-circle',
        color: 'red'
      })
      loading.value = false
      return
    }

    // 入场动画前尽量就绪登录态，避免「衣柜二维码」等 v-if 按钮晚挂载错过 stagger
    if (userStore.token && !userStore.user) {
      try {
        await userStore.fetchUserInfo()
      } catch {
        // 未登录或拉取失败时仍继续展示空间
      }
    }

    const data = await getUserSpace({ user_id: userId })
    userInfo.value = data as typeof userInfo.value
  } catch (error) {
    console.error('获取用户信息失败:', error)
    toast.add({
      title: t('user.userSpace.fetch_user_failed'),
      description: getErrorMessage(error),
      icon: 'i-heroicons-x-circle',
      color: 'red'
    })
    userInfo.value = null
  } finally {
    loading.value = false
    if (userInfo.value) {
      await nextTick()
      await nextTick()
      playHeroIntro()
    }
  }
}

// 错误处理函数
const getErrorMessage = (error: unknown): string => {
  if (error instanceof Error) return error.message
  if (typeof error === 'string') return error
  if (error && typeof error === 'object') {
    const maybeObj = error as Record<string, unknown>
    if (typeof maybeObj.message === 'string') return maybeObj.message
  }
  return t('user.userSpace.retry_later')
}

// 帖子列表相关
const postList = ref<Community[]>([])
const postsLoading = ref(false)
const postsLoadingMore = ref(false)
const postsPage = ref(1)
const postsPageSize = 10
const postsTotal = ref(0)

const spaceUserId = computed(() => {
  const id = route.params.id ? Number.parseInt(route.params.id as string) : null
  return id && !Number.isNaN(id) ? id : null
})

const hasMorePosts = computed(() => postList.value.length < postsTotal.value)

// 衣柜数量（用于统计展示，轻量请求获取 count）
const wardrobeCount = ref(0)
const fetchWardrobeCount = async () => {
  const uid = spaceUserId.value
  if (!uid) {
    wardrobeCount.value = 0
    return
  }
  try {
    const res = await getWardrobeList({ user_id: uid, page: 1, pageSize: 1 })
    wardrobeCount.value = res.count ?? 0
  } catch (e) {
    console.error('获取衣柜数量失败:', e)
    wardrobeCount.value = 0
  }
}

/** 衣柜地址二维码：pk_type=1 无限制网页；code_content 为衣柜详情链接；分享图取前三个衣柜封面+名称 */
const WARDROBE_ADDRESS_QR_PK_TYPE = 1 as const
const WARDROBE_ADDRESS_SITE_ORIGIN = 'https://lolitalibrary.com'
const qrcodeListRef = ref<InstanceType<typeof QrcodeListType> | null>(null)

const showWardrobeAddressQrcode = async () => {
  const uid = spaceUserId.value
  if (!uid || !isCurrentUser.value) return

  let wardrobes: Wardrobe[] = []
  try {
    const res = await getWardrobeList({ user_id: uid, page: 1, pageSize: 3 })
    wardrobes = res.rows ?? []
  } catch {
    // 分享图衣柜信息可选，失败时仍可打开二维码列表
  }

  // 与衣柜页一致：主信息用首个衣柜；预览格放入前三个衣柜封面 + 名称
  const previewItems = wardrobes.slice(0, 3).map((w) => ({
    image: w.wardrobe_cover?.trim() || 'static/plan_cover/default.jpg',
    label: w.wardrobe_name?.trim() || '衣柜',
  }))

  qrcodeListRef.value?.open({
    pk_id: uid,
    pk_type: WARDROBE_ADDRESS_QR_PK_TYPE,
    code_content: `${WARDROBE_ADDRESS_SITE_ORIGIN}/wardrobe/detail/${uid}`,
    wardrobe: wardrobes[0] ?? null,
    userName: userInfo.value?.user_name,
    userFace: userInfo.value?.user_face ?? null,
    previewItems,
  })
}

const achievementStats = ref<AlbumAchievementStats | null>(null)
const achievementStatsLoading = ref(false)
const achieveAlbumList = ref<Album[]>([])
const achieveAlbumsLoading = ref(false)
const achieveAlbumsLoadingMore = ref(false)
const achieveAlbumPage = ref(1)
const achieveAlbumPageSize = 10
const achieveAlbumTotal = ref(0)

const hasMoreAchieveAlbums = computed(
  () => achieveAlbumList.value.length < achieveAlbumTotal.value,
)

const resetAchievementTab = () => {
  achievementStats.value = null
  achievementStatsLoading.value = false
  achieveAlbumList.value = []
  achieveAlbumsLoading.value = false
  achieveAlbumsLoadingMore.value = false
  achieveAlbumPage.value = 1
  achieveAlbumTotal.value = 0
}

const loadAchievementStats = async () => {
  const uid = spaceUserId.value
  if (!uid) return
  achievementStatsLoading.value = true
  try {
    achievementStats.value = await getAlbumAchievementStats({ user_id: uid })
  } catch (e) {
    console.error('获取成就统计失败:', e)
    achievementStats.value = null
  } finally {
    achievementStatsLoading.value = false
  }
}

const loadAchieveAlbums = async (isLoadMore = false) => {
  const uid = spaceUserId.value
  if (!uid) return
  if (isLoadMore) {
    if (achieveAlbumsLoadingMore.value || achieveAlbumList.value.length >= achieveAlbumTotal.value) return
    achieveAlbumsLoadingMore.value = true
  } else {
    achieveAlbumsLoading.value = true
    achieveAlbumPage.value = 1
    achieveAlbumList.value = []
  }
  try {
    const res = await getAlbumList({
      page: achieveAlbumPage.value,
      pageSize: achieveAlbumPageSize,
      parent_id: 0,
      user_id: uid,
    })
    achieveAlbumTotal.value = res.count ?? 0
    const rows = res.rows ?? []
    if (isLoadMore) {
      achieveAlbumList.value.push(...rows)
    } else {
      achieveAlbumList.value = rows
    }
  } catch (error) {
    console.error('获取成就相册列表失败:', error)
    toast.add({
      title: t('user.userSpace.fetch_achieve_album_failed'),
      description: getErrorMessage(error),
      icon: 'i-heroicons-x-circle',
      color: 'red',
    })
    if (!isLoadMore) {
      achieveAlbumList.value = []
      achieveAlbumTotal.value = 0
    }
  } finally {
    achieveAlbumsLoading.value = false
    achieveAlbumsLoadingMore.value = false
  }
}

const loadMoreAchieveAlbums = async () => {
  if (!hasMoreAchieveAlbums.value || achieveAlbumsLoadingMore.value) return
  achieveAlbumPage.value += 1
  await loadAchieveAlbums(true)
}

const goUserSpaceAlbumDetail = (album: Album) => {
  if (!album.album_id) return
  openAlbumDetail({
    albumId: album.album_id,
    userId: spaceUserId.value ?? undefined,
  })
}

// 加载帖子列表
const loadPosts = async (isLoadMore = false) => {
  const userId = spaceUserId.value
  if (!userId) return

  if (isLoadMore) {
    if (postsLoadingMore.value || !hasMorePosts.value) return
    postsLoadingMore.value = true
  } else {
    postsLoading.value = true
    postsPage.value = 1
    postList.value = []
  }

  try {
    const res = await getCommunityList({
      user_id: userId,
      page: postsPage.value,
      pageSize: postsPageSize,
    })
    postsTotal.value = res.count ?? 0
    const rows = res.rows ?? []
    if (isLoadMore) {
      postList.value.push(...rows)
    } else {
      postList.value = rows
    }
  } catch (error) {
    console.error('获取帖子列表失败:', error)
    toast.add({
      title: t('user.userSpace.fetch_posts_failed'),
      description: getErrorMessage(error),
      icon: 'i-heroicons-x-circle',
      color: 'red',
    })
  } finally {
    postsLoading.value = false
    postsLoadingMore.value = false
  }
}

// 加载更多帖子
const loadMorePosts = async () => {
  postsPage.value += 1
  await loadPosts(true)
}

// 用户信息加载完成后加载帖子和徽章（衣柜由 QhxWaterList 按需加载）
watch(userInfo, (info) => {
  if (info?.user_id && !info.content_unavailable) {
    loadPosts()
    fetchUserBadges()
    fetchWardrobeCount()
    if (isUserAchieveVisible(info.is_achieve)) {
      void loadAchievementStats()
      void loadAchieveAlbums(false)
    } else {
      resetAchievementTab()
    }
  } else {
    postList.value = []
    postsTotal.value = 0
    userBadges.value = []
    displayBadgeStr.value = ''
    wardrobeCount.value = 0
    resetAchievementTab()
  }
}, { immediate: true })

/* ============================================================
 * 统计数据 + GSAP 动画
 * ========================================================== */

const spaceStats = computed(() => {
  const list: Array<{ key: string; label: string; value: number }> = [
    { key: 'posts', label: t('user.userSpace.stat_posts'), value: postsTotal.value },
    { key: 'wardrobe', label: t('user.userSpace.stat_wardrobe'), value: wardrobeCount.value },
  ]
  if (showAchieveTab.value) {
    list.push({ key: 'points', label: t('user.userSpace.stat_points'), value: achievementStats.value?.points ?? 0 })
  }
  list.push({ key: 'fans', label: t('user.userSpace.stat_fans'), value: userInfo.value?.collect_count ?? 0 })
  return list
})

const displayedStats = reactive<Record<string, number>>({})

const formatStat = (n: number): string => {
  if (n >= 10000) return `${(n / 10000).toFixed(n % 10000 === 0 ? 0 : 1)}w`
  return n.toLocaleString('zh-CN')
}

const formatCareerNumber = (num: number | null | undefined): string => {
  if (num == null || Number.isNaN(num)) return '0'
  return num.toLocaleString('zh-CN')
}

const formatCareerMoney = (num: number | null | undefined): string => {
  if (num == null || Number.isNaN(num)) return '0'
  return num.toLocaleString('zh-CN', { maximumFractionDigits: 0 })
}

const showCareerStatsModal = ref(false)
const showWardrobeCompareModal = ref(false)
const careerStats = ref<UserCareerStats | null>(null)
const careerStatsLoading = ref(false)

const openWardrobeCompareModal = () => {
  if (userStore.user?.user_id == null) {
    toast.add({ title: t('user.userSpace.login_to_compare'), color: 'amber' })
    return
  }
  showWardrobeCompareModal.value = true
}

const sceneChooseRef = ref<InstanceType<typeof SceneChoose> | null>(null)
const nestSceneChoosePosition = ref({ x: 0, y: 0 })
const nestSceneUpdating = ref(false)

const openNestSceneChoose = (e?: MouseEvent) => {
  if (typeof window !== 'undefined' && e) {
    nestSceneChoosePosition.value = { x: e.clientX, y: e.clientY }
  } else if (typeof window !== 'undefined') {
    nestSceneChoosePosition.value = {
      x: window.innerWidth / 2,
      y: window.innerHeight / 2,
    }
  }
  nextTick(() => {
    sceneChooseRef.value?.showModel(
      e ??
        ({
          clientX: nestSceneChoosePosition.value.x,
          clientY: nestSceneChoosePosition.value.y,
        } as MouseEvent),
    )
  })
}

const onNestSceneChosen = async (list: Scene[]) => {
  const selected = list[0]
  if (!selected?.sence_id || nestSceneUpdating.value) return
  nestSceneUpdating.value = true
  try {
    await changeUserInfo({ sence_id: selected.sence_id })
    if (userInfo.value) {
      userInfo.value = { ...userInfo.value, sence_id: selected.sence_id }
    }
    if (isCurrentUser.value) {
      await userStore.fetchUserInfo()
    }
    toast.add({
      title: t('user.userSpace.nest_set_success'),
      icon: 'i-heroicons-check-circle',
      color: 'green',
    })
  } catch (error) {
    console.error('设置小窝失败:', error)
    toast.add({
      title: t('user.userSpace.nest_set_failed'),
      description: getErrorMessage(error),
      icon: 'i-heroicons-x-circle',
      color: 'red',
    })
  } finally {
    nestSceneUpdating.value = false
  }
}

const visitUserNest = () => {
  const sid = spaceSenceId.value
  if (!sid) return
  openLibraryWebPath(`/scene/detail/${sid}`)
}

const openCareerStatsModal = async () => {
  const uid = spaceUserId.value
  if (!uid) return
  showCareerStatsModal.value = true
  careerStatsLoading.value = true
  careerStats.value = null
  try {
    careerStats.value = await getUserCareerStats({ user_id: uid })
  } catch (error) {
    console.error('获取生涯统计失败:', error)
    toast.add({
      title: t('user.userSpace.fetch_career_failed'),
      description: getErrorMessage(error),
      icon: 'i-heroicons-x-circle',
      color: 'red',
    })
    showCareerStatsModal.value = false
  } finally {
    careerStatsLoading.value = false
  }
}

type CareerStatItem = { key: string; label: string; display: string }

const careerStatGroups = computed(() => {
  const s = careerStats.value
  if (!s) return []
  return [
    {
      title: t('user.userSpace.career_group_collect'),
      icon: '👗',
      items: [
        { key: 'wardrobe', label: t('user.userSpace.career_label_wardrobe'), display: formatCareerNumber(s.wardrobe_count) },
        { key: 'clothes', label: t('user.userSpace.career_label_clothes'), display: formatCareerNumber(s.clothes_count) },
        { key: 'wear', label: t('user.userSpace.career_label_wear'), display: formatCareerNumber(s.total_wear_times) },
        { key: 'spending', label: t('user.userSpace.career_label_spending'), display: `¥${formatCareerMoney(s.total_spending)}` },
      ] as CareerStatItem[],
    },
    {
      title: t('user.userSpace.career_group_create'),
      icon: '✨',
      items: [
        { key: 'community', label: t('user.userSpace.career_label_post'), display: formatCareerNumber(s.community_count) },
        { key: 'journal', label: t('user.userSpace.career_label_journal'), display: formatCareerNumber(s.journal_count) },
        { key: 'matching', label: t('user.userSpace.career_label_matching'), display: formatCareerNumber(s.matching_count) },
        { key: 'achievement', label: t('user.userSpace.career_label_achievement'), display: formatCareerNumber(s.achievement_count) },
      ] as CareerStatItem[],
    },
    {
      title: t('user.userSpace.career_group_library'),
      icon: '📚',
      items: [
        { key: 'library_contribute', label: t('user.userSpace.career_label_library_add'), display: formatCareerNumber(s.library_contribute_count) },
        { key: 'library_correction', label: t('user.userSpace.career_label_library_fix'), display: formatCareerNumber(s.library_correction_count) },
      ] as CareerStatItem[],
    },
  ]
})

const careerSharePayload = computed((): CareerSharePayload | null => {
  const s = careerStats.value
  const info = userInfo.value
  const name = info?.user_name?.trim() || t('user.userSpace.career_default_name')
  if (!s) return null

  const showArea = info?.show_area === true || info?.show_area === 1
  const location =
    showArea && (info?.province || info?.city)
      ? [info.province, info.city].filter(Boolean).join(' ')
      : undefined

  return {
    userName: name,
    userFace: info?.user_face || 'static/plan_cover/default.jpg',
    avatarFrame: info?.avatar?.avatar_frame,
    userId: spaceUserId.value ?? undefined,
    level: info?.level,
    tags: (info?.main_style || []).map(getStyleLabel).filter(Boolean),
    location,
    daysInLolita: s.days_in_lolita ?? 0,
    totalSpending: formatCareerMoney(s.total_spending),
    achievementProgress: Math.min(100, s.achievement_progress ?? 0),
    achievementSummary: `${s.achievement_count}/${s.achievement_total} · ${formatCareerNumber(s.achievement_points)} ${t('user.userSpace.career_points_suffix')}`,
    metricGroups: [
      {
        title: t('user.userSpace.career_group_collect'),
        icon: '👗',
        items: [
          { label: t('user.userSpace.career_label_wardrobe'), value: formatCareerNumber(s.wardrobe_count), emoji: '👗' },
          { label: t('user.userSpace.career_label_clothes'), value: formatCareerNumber(s.clothes_count), emoji: '🎀' },
          { label: t('user.userSpace.career_label_wear_short'), value: formatCareerNumber(s.total_wear_times), emoji: '💫' },
        ],
      },
      {
        title: t('user.userSpace.career_group_create'),
        icon: '✨',
        items: [
          { label: t('user.userSpace.career_label_post'), value: formatCareerNumber(s.community_count), emoji: '📝' },
          { label: t('user.userSpace.career_label_journal'), value: formatCareerNumber(s.journal_count), emoji: '📔' },
          { label: t('user.userSpace.career_label_matching'), value: formatCareerNumber(s.matching_count), emoji: '✨' },
        ],
      },
      {
        title: t('user.userSpace.career_group_library'),
        icon: '📚',
        items: [
          { label: t('user.userSpace.career_label_library_add'), value: formatCareerNumber(s.library_contribute_count), emoji: '📚' },
          { label: t('user.userSpace.career_label_library_fix'), value: formatCareerNumber(s.library_correction_count), emoji: '🔧' },
        ],
      },
    ],
  }
})

const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

// DOM 引用
const pageRoot = ref<HTMLElement | null>(null)
const bgLayer = ref<HTMLElement | null>(null)
const heroRef = ref<HTMLElement | null>(null)
const postsListRef = ref<HTMLElement | null>(null)
const achieveListRef = ref<HTMLElement | null>(null)
const achieveProgressBar = ref<HTMLElement | null>(null)

let heroIntroPlayed = false
let parallaxTween: gsap.core.Tween | null = null
const revealTriggers: any[] = []

// 数字滚动动画：值变化时平滑增长
const animateStats = () => {
  const stats = spaceStats.value
  if (!$gsap || prefersReducedMotion()) {
    for (const s of stats) displayedStats[s.key] = s.value
    return
  }
  for (const s of stats) {
    const from = displayedStats[s.key] ?? 0
    if (from === s.value) {
      displayedStats[s.key] = s.value
      continue
    }
    const obj = { v: from }
    $gsap.to(obj, {
      v: s.value,
      duration: 1.1,
      ease: 'power2.out',
      onUpdate: () => {
        displayedStats[s.key] = Math.round(obj.v)
      },
    })
  }
}

watch(
  spaceStats,
  () => {
    nextTick(animateStats)
  },
  { deep: true },
)

/** 标记并播放功能栏按钮入场（与 Hero stagger 参数一致；晚挂载按钮可补播） */
const animateHeroActionItems = (els: Element[]) => {
  const items = els.filter((el) => !el.hasAttribute('data-hero-action-animated')) as HTMLElement[]
  if (!items.length) return
  for (const el of items) el.setAttribute('data-hero-action-animated', '1')
  if (!$gsap) return
  if (prefersReducedMotion()) {
    $gsap.set(items, { autoAlpha: 1, y: 0 })
    return
  }
  $gsap.from(items, {
    y: 10,
    autoAlpha: 0,
    stagger: 0.04,
    duration: 0.35,
    ease: 'power3.out',
  })
}

const collectHeroActionItems = () => {
  if (!heroRef.value) return [] as HTMLElement[]
  return Array.from(heroRef.value.querySelectorAll('.hero-action-bar__item')) as HTMLElement[]
}

// Hero 入场动画（仅首屏播放一次）
const playHeroIntro = () => {
  if (heroIntroPlayed) {
    setupParallax()
    // 首屏已播过时，补播晚出现的功能栏按钮（如衣柜二维码）
    animateHeroActionItems(collectHeroActionItems())
    return
  }
  if (!$gsap || !heroRef.value) {
    heroIntroPlayed = true
    return
  }
  heroIntroPlayed = true

  if (prefersReducedMotion()) {
    animateHeroActionItems(collectHeroActionItems())
    setupParallax()
    return
  }

  const actionItems = collectHeroActionItems()
  for (const el of actionItems) el.setAttribute('data-hero-action-animated', '1')

  const scope = pageRoot.value || undefined
  $gsap.context(() => {
    const tl = $gsap.timeline({ defaults: { ease: 'power3.out' } })
    tl.from(heroRef.value, { y: 36, autoAlpha: 0, duration: 0.65 })
      .from('.hero-banner', { autoAlpha: 0, scale: 1.05, duration: 0.7 }, '<')
      .from('.hero-avatar', { scale: 0.5, autoAlpha: 0, duration: 0.65, ease: 'back.out(1.7)' }, '-=0.5')
      .from('.hero-headline > *', { y: 14, autoAlpha: 0, stagger: 0.05, duration: 0.42 }, '-=0.38')
      .from('.hero-tag', { y: 10, autoAlpha: 0, stagger: 0.04, duration: 0.35 }, '-=0.32')
      .from('.stat-item', { y: 12, autoAlpha: 0, stagger: 0.05, duration: 0.38 }, '-=0.36')
      .from(actionItems, { y: 10, autoAlpha: 0, stagger: 0.04, duration: 0.35 }, '-=0.38')
      .from('.space-tabs', { y: 12, autoAlpha: 0, duration: 0.4 }, '-=0.38')
      .from('.space-tab-panel', { y: 10, autoAlpha: 0, duration: 0.38 }, '-=0.4')
  }, scope)

  setupParallax()
}

// 登录态 / 小窝等条件晚就绪时，补播功能栏入场动画
watch(
  [isCurrentUser, spaceSenceId],
  async () => {
    if (!heroIntroPlayed || !heroRef.value) return
    await nextTick()
    animateHeroActionItems(collectHeroActionItems())
  },
)

// 背景视差（仅桌面端且未开启减弱动效时）
const setupParallax = () => {
  if (!$gsap || !$ScrollTrigger || !bgLayer.value || !pageRoot.value) return
  if (prefersReducedMotion()) return
  if (typeof window === 'undefined' || window.innerWidth < 768) return
  if (parallaxTween) return
  parallaxTween = $gsap.to(bgLayer.value, {
    yPercent: 10,
    ease: 'none',
    scrollTrigger: {
      trigger: pageRoot.value,
      start: 'top top',
      end: 'bottom top',
      scrub: true,
    },
  })
}

// 列表渐显：首屏可见项与 Hero 同步入场，其余滚动触发
const revealItems = (root: HTMLElement | null, selector: string) => {
  if (!$gsap || !root) return
  const els = Array.from(
    root.querySelectorAll(`${selector}:not([data-revealed])`),
  ) as HTMLElement[]
  if (!els.length) return
  for (const el of els) el.setAttribute('data-revealed', '1')

  if (prefersReducedMotion()) {
    $gsap.set(els, { autoAlpha: 1, y: 0 })
    return
  }

  const viewportH = typeof window !== 'undefined' ? window.innerHeight : 0
  const inView: HTMLElement[] = []
  const belowFold: HTMLElement[] = []
  for (const el of els) {
    if (viewportH && el.getBoundingClientRect().top < viewportH - 24) {
      inView.push(el)
    } else {
      belowFold.push(el)
    }
  }

  if (inView.length) {
    $gsap.fromTo(
      inView,
      { autoAlpha: 0, y: 12 },
      {
        autoAlpha: 1,
        y: 0,
        duration: 0.38,
        stagger: 0.05,
        ease: 'power3.out',
        overwrite: true,
      },
    )
  }

  if (!belowFold.length || !$ScrollTrigger) return
  $gsap.set(belowFold, { autoAlpha: 0, y: 24 })
  const triggers = $ScrollTrigger.batch(belowFold, {
    start: 'top bottom-=40',
    once: true,
    onEnter: (batch: Element[]) => {
      $gsap.to(batch, {
        autoAlpha: 1,
        y: 0,
        duration: 0.42,
        stagger: 0.05,
        ease: 'power3.out',
        overwrite: true,
      })
    },
  })
  if (Array.isArray(triggers)) revealTriggers.push(...triggers)
}

// 帖子变化后触发渐显
watch(
  () => postList.value.length,
  () => {
    nextTick(() => {
      revealItems(postsListRef.value, '.post-reveal')
      $ScrollTrigger?.refresh()
    })
  },
)

// 成就相册变化后触发渐显
watch(
  () => achieveAlbumList.value.length,
  () => {
    nextTick(() => {
      revealItems(achieveListRef.value, '.album-reveal')
      $ScrollTrigger?.refresh()
    })
  },
)

onMounted(async () => {
  try {
    const mods = await loadGsap()
    $gsap = mods.gsap
    $ScrollTrigger = mods.ScrollTrigger
  } catch {
    $gsap = null
    $ScrollTrigger = null
  }
  if (layoutReady.value) {
    loadUserInfo()
  }
})
const layoutReady = inject('layoutReady') as Ref<boolean>
watch(layoutReady, (newVal) => {
  if (newVal) {
    loadUserInfo()
  }
})
// 监听路由参数变化，当 id 改变时重新加载数据
watch(() => route.params.id, () => {
  loadUserInfo()
})

onUnmounted(() => {
  parallaxTween?.scrollTrigger?.kill()
  parallaxTween?.kill()
  parallaxTween = null
  for (const t of revealTriggers) t?.kill?.()
  revealTriggers.length = 0
})

useHead({
  title: computed(() => {
    if (userInfo.value?.user_name) {
      return t('user.userSpace.page_title', { name: userInfo.value.user_name })
    }
    return t('user.userSpace.page_title_default')
  }),
})
</script>

<style scoped>
@keyframes blob {
  0% { transform: translate(0px, 0px) scale(1); }
  33% { transform: translate(30px, -50px) scale(1.1); }
  66% { transform: translate(-20px, 20px) scale(0.9); }
  100% { transform: translate(0px, 0px) scale(1); }
}
.animate-blob {
  animation: blob 7s infinite;
}
.animation-delay-2000 {
  animation-delay: 2s;
}
.animation-delay-4000 {
  animation-delay: 4s;
}

/* Hero 卡片 */
.hero-card {
  isolation: isolate;
}

.hero-avatar__shell {
  width: 5rem;
  height: 5rem;
  overflow: visible;
}

@media (min-width: 768px) {
  .hero-avatar__shell {
    width: 6rem;
    height: 6rem;
  }
}

.hero-avatar__shell::after {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: 9999px;
  /* 仅投影，去掉白边描边，避免压在头像框边缘 */
  box-shadow:
    0 10px 15px -3px rgba(0, 0, 0, 0.1),
    0 4px 6px -4px rgba(0, 0, 0, 0.1);
  pointer-events: none;
  z-index: 1;
}

.dark .hero-avatar__shell::after {
  box-shadow:
    0 10px 15px -3px rgba(0, 0, 0, 0.35),
    0 4px 6px -4px rgba(0, 0, 0, 0.25);
}

/* 徽章 banner 背景：与卡片主题统一 */
.hero-banner-bg {
  background: linear-gradient(180deg, rgba(255, 248, 248, 0.95) 0%, rgba(254, 242, 242, 0.85) 50%, rgba(255, 250, 250, 0.95) 100%);
}
.dark .hero-banner-bg {
  background: linear-gradient(180deg, rgba(30, 30, 30, 0.95) 0%, rgba(40, 35, 40, 0.85) 50%, rgba(35, 30, 35, 0.95) 100%);
}

/* banner 装饰 emoji 漂浮 */
.hero-spark {
  animation: floatSpark 4s ease-in-out infinite;
}
.hero-spark:nth-child(4) { animation-delay: 0.8s; }
.hero-spark:nth-child(5) { animation-delay: 1.6s; }
@keyframes floatSpark {
  0%, 100% { transform: translateY(0) rotate(0deg); }
  50% { transform: translateY(-8px) rotate(6deg); }
}

/* 签名预览 */
.signature-preview {
  min-height: 1.5rem;
}

/* Hero 功能栏：仅横向滚动；overflow-y 显式 hidden，避免手机端纵向微滚裁切按钮 */
.hero-action-bar__scroll {
  overflow-x: auto;
  overflow-y: hidden;
  overscroll-behavior-x: contain;
  overscroll-behavior-y: none;
  -webkit-overflow-scrolling: touch;
  scrollbar-width: none;
  -ms-overflow-style: none;
  /* 上下留白：阴影 / active:scale 不被裁切 */
  padding-block: 0.5rem;
}

.hero-action-bar__scroll::-webkit-scrollbar {
  display: none;
  width: 0;
  height: 0;
}

/* 胶囊按钮（对齐衣服详情 / 时间管道等页） */
.modal-capsule-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.375rem;
  padding: 0.5rem 1.35rem;
  border-radius: 9999px;
  border: 1.5px solid color-mix(in srgb, var(--primary-color, #ff9eb5) 58%, transparent);
  background: linear-gradient(
    145deg,
    color-mix(in srgb, var(--primary-color, #ff9eb5) 90%, #fff) 0%,
    color-mix(in srgb, var(--primary-color, #ff9eb5) 68%, #f472b6) 100%
  );
  color: #fff;
  font-size: 0.8125rem;
  font-weight: 600;
  letter-spacing: 0.04em;
  line-height: 1.25;
  white-space: nowrap;
  cursor: pointer;
  backdrop-filter: blur(6px);
  -webkit-backdrop-filter: blur(6px);
  box-shadow:
    inset 0 1px 0 rgb(255 255 255 / 0.38),
    0 2px 8px color-mix(in srgb, var(--primary-color, #ff9eb5) 22%, transparent);
  transition:
    transform 0.16s ease,
    box-shadow 0.2s ease,
    filter 0.2s ease,
    border-color 0.2s ease;
}

.modal-capsule-btn:hover:not(:disabled) {
  filter: brightness(1.04);
  box-shadow:
    inset 0 1px 0 rgb(255 255 255 / 0.4),
    0 4px 14px color-mix(in srgb, var(--primary-color, #ff9eb5) 34%, transparent);
}

.modal-capsule-btn:active:not(:disabled) {
  transform: scale(0.97);
}

.modal-capsule-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
  box-shadow: none;
}

.dark .modal-capsule-btn {
  border-color: color-mix(in srgb, var(--primary-color, #ff9eb5) 55%, rgb(255 255 255 / 0.15));
  background: linear-gradient(
    135deg,
    color-mix(in srgb, var(--primary-color, #ff9eb5) 75%, #831843) 0%,
    color-mix(in srgb, var(--primary-color, #ff9eb5) 58%, #4c0519) 100%
  );
  color: #fce7f3;
}

.modal-capsule-btn--sm {
  padding: 0.28rem 0.85rem;
  font-size: 0.75rem;
  letter-spacing: 0.02em;
}

/* Tab 面板最低高度，避免切换时内容区高度骤变 */
.space-tabs :deep(.panels-container) {
  min-height: min(56vh, 520px);
}

.space-tabs :deep(.panels-container > *) {
  min-height: inherit;
}

.space-tab-panel {
  min-height: min(56vh, 520px);
}

@media (prefers-reduced-motion: reduce) {
  .animate-blob,
  .hero-spark,
  .career-stats-group,
  .career-stats-hero__spark,
  .career-stats-loading-dots span {
    animation: none !important;
  }
}

/* {{ $t('user.userSpace.career_stats_title') }}弹窗内容区 */
.career-stats-body {
  background: linear-gradient(180deg, rgba(255, 250, 252, 0.6) 0%, rgba(255, 255, 255, 0) 28%);
}

.dark .career-stats-body {
  background: linear-gradient(180deg, rgba(45, 35, 42, 0.45) 0%, rgba(31, 41, 55, 0) 28%);
}

.career-stats-intro__avatar-wrap {
  position: relative;
  width: 4.75rem;
  height: 4.75rem;
  overflow: visible;
}

.career-stats-intro__avatar-inner {
  position: relative;
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: visible;
  border-radius: 999px;
  background: transparent;
}

.career-stats-intro__avatar-inner::after {
  content: '';
  position: absolute;
  inset: 0.35rem;
  border-radius: 999px;
  box-shadow:
    0 0 0 2px rgba(236, 72, 153, 0.28),
    0 8px 20px rgba(236, 72, 153, 0.18);
  pointer-events: none;
  z-index: 1;
}

.dark .career-stats-intro__avatar-inner::after {
  box-shadow:
    0 0 0 2px rgba(244, 114, 182, 0.22),
    0 8px 22px rgba(0, 0, 0, 0.32);
}

.career-stats-intro__level {
  position: absolute;
  right: -0.35rem;
  bottom: -0.2rem;
  z-index: 10;
  padding: 0.125rem 0.45rem;
  border-radius: 999px;
  font-size: 0.625rem;
  font-weight: 700;
  color: #fff;
  background: var(--primary-color, #FF9EB5);
  box-shadow: 0 2px 8px color-mix(in srgb, var(--primary-color, #FF9EB5) 35%, transparent);
}

.career-stats-intro__line {
  width: 3rem;
  height: 2px;
  border-radius: 999px;
  background: linear-gradient(90deg, transparent, rgba(236, 72, 153, 0.55), transparent);
}

.career-stats-hero {
  border: 1px solid rgba(236, 72, 153, 0.22);
  background: linear-gradient(135deg, rgba(252, 231, 243, 0.95) 0%, rgba(237, 233, 254, 0.9) 55%, rgba(255, 241, 242, 0.92) 100%);
  box-shadow:
    0 8px 24px rgba(236, 72, 153, 0.1),
    inset 0 1px 0 rgba(255, 255, 255, 0.75);
}

.dark .career-stats-hero {
  border-color: rgba(244, 114, 182, 0.2);
  background: linear-gradient(135deg, rgba(80, 30, 55, 0.55) 0%, rgba(55, 35, 70, 0.5) 55%, rgba(70, 35, 50, 0.45) 100%);
  box-shadow:
    0 8px 28px rgba(0, 0, 0, 0.28),
    inset 0 1px 0 rgba(255, 200, 220, 0.06);
}

.career-stats-hero__glow {
  position: absolute;
  border-radius: 999px;
  filter: blur(28px);
  pointer-events: none;
}

.career-stats-hero__glow--left {
  top: -1.5rem;
  left: -1rem;
  width: 6rem;
  height: 6rem;
  background: rgba(244, 114, 182, 0.35);
}

.career-stats-hero__glow--right {
  right: -0.75rem;
  bottom: -1.25rem;
  width: 5rem;
  height: 5rem;
  background: rgba(167, 139, 250, 0.32);
}

.career-stats-hero__spark {
  position: absolute;
  font-size: 0.95rem;
  opacity: 0.75;
  pointer-events: none;
  animation: floatSpark 4.5s ease-in-out infinite;
}

.career-stats-hero__spark--1 {
  top: 0.65rem;
  right: 1.1rem;
}

.career-stats-hero__spark--2 {
  bottom: 0.75rem;
  left: 1rem;
  animation-delay: 1.2s;
}

.career-stats-hero__value {
  font-size: 2.25rem;
  font-weight: 800;
  line-height: 1.15;
  background: linear-gradient(135deg, #db2777 0%, #9333ea 55%, #ff9eb5 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}

.dark .career-stats-hero__value {
  background: linear-gradient(135deg, #f9a8d4 0%, #d8b4fe 55%, #fbcfe8 100%);
  -webkit-background-clip: text;
  background-clip: text;
}

.career-stats-group {
  --neu-raised: #f5eef2;
  --neu-shadow-d: rgba(150, 110, 130, 0.18);
  --neu-shadow-l: rgba(255, 252, 254, 0.92);
  padding: 0.875rem;
  border-radius: 1rem;
  border: 1px solid rgba(236, 72, 153, 0.12);
  background: var(--neu-raised);
  box-shadow:
    6px 6px 16px var(--neu-shadow-d),
    -5px -5px 14px var(--neu-shadow-l),
    inset 1px 1px 0 rgba(255, 255, 255, 0.55);
  animation: career-stat-in 0.42s ease-out backwards;
}

.dark .career-stats-group {
  --neu-raised: #2a2229;
  --neu-shadow-d: rgba(0, 0, 0, 0.42);
  --neu-shadow-l: rgba(100, 70, 90, 0.08);
  border-color: rgba(244, 114, 182, 0.14);
  box-shadow:
    5px 5px 14px var(--neu-shadow-d),
    -4px -4px 12px var(--neu-shadow-l),
    inset 1px 1px 0 rgba(255, 210, 230, 0.04);
}

.career-stats-group__head {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  margin-bottom: 0.625rem;
  font-size: 0.75rem;
  font-weight: 600;
  color: #9d6080;
}

.dark .career-stats-group__head {
  color: rgba(251, 207, 232, 0.92);
}

.career-stats-group__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 1.35rem;
  height: 1.35rem;
  border-radius: 0.45rem;
  font-size: 0.8rem;
  background: rgba(255, 255, 255, 0.65);
  box-shadow: 0 2px 6px rgba(236, 72, 153, 0.12);
}

.dark .career-stats-group__icon {
  background: rgba(60, 40, 52, 0.65);
}

.career-stats-metric {
  padding: 0.625rem 0.75rem;
  border-radius: 0.75rem;
  text-align: center;
  background: rgba(255, 255, 255, 0.72);
  border: 1px solid rgba(255, 255, 255, 0.85);
  transition: transform 0.2s ease, box-shadow 0.2s ease;
}

.dark .career-stats-metric {
  background: rgba(35, 28, 34, 0.72);
  border-color: rgba(244, 114, 182, 0.08);
}

.career-stats-metric:hover {
  transform: translateY(-1px);
  box-shadow: 0 4px 12px rgba(236, 72, 153, 0.1);
}

.career-stats-metric__value {
  font-size: 1rem;
  font-weight: 700;
  color: #4a2f3d;
}

.dark .career-stats-metric__value {
  color: rgba(253, 242, 248, 0.95);
}

.career-stats-metric__label {
  margin-top: 0.125rem;
  font-size: 0.6875rem;
  color: #8a6f7d;
}

.dark .career-stats-metric__label {
  color: rgba(251, 207, 232, 0.65);
}

.career-stats-achievement {
  --neu-raised: #f5eef2;
  --neu-shadow-d: rgba(150, 110, 130, 0.18);
  --neu-shadow-l: rgba(255, 252, 254, 0.92);
  padding: 1rem;
  border-radius: 1rem;
  border: 1px solid rgba(236, 72, 153, 0.12);
  background: var(--neu-raised);
  box-shadow:
    6px 6px 16px var(--neu-shadow-d),
    -5px -5px 14px var(--neu-shadow-l),
    inset 1px 1px 0 rgba(255, 255, 255, 0.55);
  animation: career-stat-in 0.42s ease-out 0.14s backwards;
}

.dark .career-stats-achievement {
  --neu-raised: #2a2229;
  --neu-shadow-d: rgba(0, 0, 0, 0.42);
  --neu-shadow-l: rgba(100, 70, 90, 0.08);
  border-color: rgba(244, 114, 182, 0.14);
  box-shadow:
    5px 5px 14px var(--neu-shadow-d),
    -4px -4px 12px var(--neu-shadow-l),
    inset 1px 1px 0 rgba(255, 210, 230, 0.04);
}

.career-stats-progress-track {
  height: 0.625rem;
  overflow: hidden;
  border-radius: 999px;
  background: rgba(214, 170, 190, 0.35);
  box-shadow: inset 0 2px 4px rgba(130, 95, 115, 0.12);
}

.dark .career-stats-progress-track {
  background: rgba(60, 40, 52, 0.75);
  box-shadow: inset 0 2px 5px rgba(0, 0, 0, 0.28);
}

.career-stats-progress-fill {
  height: 100%;
  border-radius: 999px;
  background: var(--primary-color, #FF9EB5);
  transition: width 0.55s cubic-bezier(0.4, 0, 0.2, 1);
}

.career-stats-footer {
  border-top: 1px dashed rgba(236, 72, 153, 0.22);
  background: linear-gradient(180deg, rgba(255, 250, 252, 0.98) 0%, rgba(255, 255, 255, 1) 100%);
  padding-bottom: env(safe-area-inset-bottom, 0px);
}

.dark .career-stats-footer {
  border-top-color: rgba(244, 114, 182, 0.18);
  background: linear-gradient(180deg, rgba(45, 35, 42, 0.98) 0%, rgb(31 41 55) 100%);
}

.career-stats-loading-dots {
  display: flex;
  align-items: center;
  gap: 0.4rem;
}

.career-stats-loading-dots span {
  width: 0.45rem;
  height: 0.45rem;
  border-radius: 999px;
  background: #ff9eb5;
  opacity: 0.85;
  animation: career-dot-bounce 0.75s ease-in-out infinite alternate;
}

.career-stats-loading-dots span:nth-child(2) {
  animation-delay: 0.12s;
}

.career-stats-loading-dots span:nth-child(3) {
  animation-delay: 0.24s;
}

.career-stats-empty__icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 4.5rem;
  height: 4.5rem;
  border-radius: 1.25rem;
  background: rgba(252, 231, 243, 0.55);
  box-shadow: inset 0 2px 8px rgba(236, 72, 153, 0.08);
}

.dark .career-stats-empty__icon {
  background: rgba(60, 40, 52, 0.55);
}

@keyframes career-stat-in {
  from {
    opacity: 0;
    transform: translateY(8px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@keyframes career-dot-bounce {
  to {
    transform: translateY(-5px);
    opacity: 0.45;
  }
}

</style>
