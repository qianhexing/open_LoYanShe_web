# 待刷新 / 改链桥：`markPendingRefresh` · `navigateOutlink`（Web）

对齐 iOS 仓 [`docs/pending-refresh-bridge.md`](https://github.com/qianhexing/LoYanShe_iOS/blob/master/docs/pending-refresh-bridge.md)（约 f3c884e）。  
通道：`LoYanSheBridge`（与 `reloadHome` / Outlink / `saveImage` 相同）。

| 壳 | Web | 原生 |
| --- | --- | --- |
| **iOS** | 已接（`utils/nativeShell.ts`） | 已接 `markPendingRefresh` / `navigateOutlink` / `sendReload` |
| **Android** | 已接同协议（预留） | **待接**（按本文 type 实现即可） |
| 鸿蒙 | MessagePort 透传同 JSON | 可按需消费 |

---

## 0. 选型

| 场景 | Web 调用 | 行为 |
| --- | --- | --- |
| 列表/Tab 被二级外链盖住，关壳后才该刷 | `nativeMarkPendingRefresh` | 写入 pending；页可见时原生消费并刷 |
| 上一层同 URL 立刻拉数 | `navigateBackInShell({ reload: true })` → `BackAndReload` | pop + 上一层下行 `{type:reload}` |
| 立刻刷原生首页 feed | `nativeReloadHome` | 可与 mark `home` 并行 |
| 原生改当前壳 URL | 原生 `navigateOutlink`；H5 可用 `nativeNavigateOutlink`（预留） | 整页 load；可选 load 完后再 `{type:reload}` |
| 同 URL 只通知当前页 | 原生 `sendReload` / `navigateOutlink(notifyReload:)` | 下行 `{type:reload}` |

**推荐默认**

1. 发帖 / 删帖 / 删服饰 → **mark → back**（发帖/删帖可并行 `reloadHome`）。
2. 二级页改完、上一层仍是同一 H5 URL → **`BackAndReload`**。
3. 壳内换地址 → 原生整页 `load`；仅当约定要收到 `reload` 时 `notifyReload: true`。

---

## 1. H5 → Native

### 1.1 `markPendingRefresh`

```ts
import { nativeMarkPendingRefresh } from '@/utils/nativeShell'

nativeMarkPendingRefresh({ pages: ['home'], reset: true })   // 发帖
nativeMarkPendingRefresh({ pages: ['home'], reset: false })  // 删帖 / 拉黑回列表
nativeMarkPendingRefresh({ pages: ['wardrobe'] })            // 删服饰
```

载荷：

```json
{ "type": "markPendingRefresh", "params": { "pages": ["home", "wardrobe"], "reset": true } }
```

| 标识 | 含义 | iOS | Android |
| --- | --- | --- | --- |
| `home` | 原生首页 feed | 已接线 | 待接 |
| `wardrobe` | 衣柜 Tab 根 H5 | 已接线 | 待接 |
| `library` / `blacklist` | 预留 | 忽略消费 | 预留 |

### 1.2 `navigateOutlink`（H5 主动改链 · 预留）

```ts
import { nativeNavigateOutlink } from '@/utils/nativeShell'

// 换链（一般不必再 notifyReload）
nativeNavigateOutlink({ url: '/community/detail/1', fullLoad: true })

// 换链 + load 完后通知 H5
nativeNavigateOutlink({ url: '...', fullLoad: true, notifyReload: true })

// 不换链，只通知当前页拉数
nativeNavigateOutlink({ fullLoad: false, notifyReload: true })
```

```json
{
  "type": "navigateOutlink",
  "params": { "url": "https://lolitalibrary.com/...", "fullLoad": true, "notifyReload": false }
}
```

- **iOS**：改链主入口在 Swift `OutlinkBridge.navigateOutlink`；H5 发此 type 时旧版会忽略（未知 type）。
- **Android**：建议按同结构实现，与 iOS 行为对齐。

---

## 2. Native → H5

下行刷新统一为：

```json
{ "type": "reload" }
```

到达方式：

1. `__loSendToH5` / `__loOnNativeMessage`
2. `window` 事件 `loyanshe-native`
3. port shim `onmessage`（兼容旧页只挂了 `port.onmessage`）

Web 封装：

```ts
import { subscribeNativeReload } from '@/utils/nativeShell'

onMounted(() => {
  const stop = subscribeNativeReload(() => {
    // 拉列表
  })
  onUnmounted(stop)
})
```

**整页 `load` 且未开 `notifyReload`**：不会多发 `reload`，靠新文档首屏拉数即可。

---

## 3. 本仓已接线点

| 场景 | 文件 | 行为 |
| --- | --- | --- |
| 发帖成功 | `pages/community/post.vue` | mark `home` reset + `reloadHome` + back |
| 删帖成功 | `pages/community/detail/[id].vue` | mark `home` 保页 + `reloadHome` + back |
| 拉黑用户 | 同上 | mark `home` 保页 + `reloadHome` + back |
| 删服饰 | `pages/clothes/detail/[id].vue` | mark `wardrobe` + `BackAndReload` |
| 衣柜列表收 reload | `pages/wardrobe/detail/[id].vue` | `port.onmessage` + 桥下行转发 |

---

## 4. Android 实现清单（预留）

- [ ] `LoYanSheBridge` 分发 `markPendingRefresh` / `pendingRefresh`
- [ ] 进程内 Pending 集合；Tab/`onResume`/盖层关闭时 `consume` → 刷对应页
- [ ] `home`：刷原生首页 feed（`reset` 语义对齐 iOS）
- [ ] `wardrobe`：对衣柜 Tab 根 WebView 发 `{type:reload}`
- [ ] `navigateOutlink`：当前 Outlink `loadUrl`；`notifyReload` 在 `onPageFinished` 后再发 `reload`
- [ ] 同壳 URL / params 变化 → 整页 load（对齐 iOS `updateUIView`）

---

## 5. 修订

| 日期 | 说明 |
| --- | --- |
| 2026-11-27 | Web 接入 markPendingRefresh；下行 reload 转发 port shim；预留 navigateOutlink / Android |
