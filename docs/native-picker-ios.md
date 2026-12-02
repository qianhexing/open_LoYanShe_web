# iOS 原生选图对接（图片 / Live 实况 / 视频）

给 **iOS 原生** 对齐用。协议与 Android **一致**，通道同为 **`LoYanSheBridge`**。  
H5 总览：[native-picker-bridge.md](./native-picker-bridge.md)；必改清单：[native-picker-native-todo.md](./native-picker-native-todo.md)。

iOS 仓实现索引（对照用）：

| 模块 | 路径 |
| --- | --- |
| 宿主 UI（图片 / 视频 Tab） | `LoYanShe_iOS/Common/Media/NativeMediaPickerHost.swift` |
| Live 导出 | `LivePhotoExporter` / `LivePhotoPicker` |
| Outlink 分发 | `OutlinkView` → `openNativePicker` |
| 协议说明（iOS 仓） | `docs/webview-bridge.md` §5.6、`docs/live-photo-pick.md` |

---

## 0. 结论（当前「iOS 选不了实况」）

| 项 | 判断 |
| --- | --- |
| **责任方** | **iOS 原生**（导出 / 权限 / 静默降级），不是 H5 协议缺失 |
| H5 行为 | `allowLive: true` 时上行已带该字段；收到 `kind:live` 且含 `base64` + `videoBase64` 才会显示 LIVE 角标并成对上传 |
| 典型假象 | 用户选了 Live Photo，回包却是 `kind:image`（仅封面）→ H5 预览无 LIVE，看起来像「选不了实况」 |

**根因（对照 `NativeMediaPickerHost.exportImageOrLive`）**：

```text
allowLive == true
  └─ 有 assetIdentifier？
       ├─ 否 → 静默 exportStillImage → kind:image   ← 问题点 A
       └─ 是 → PHAsset.fetch → mediaSubtypes.photoLive？
              ├─ 否 / fetch 空 → 仍静默静图           ← 问题点 B（limited 相册尤甚）
              └─ 是 → LivePhotoExporter → kind:live
```

同仓 `LivePhotoPicker` 在 `assetIdentifier == nil` 时会 **抛错提示重试**；H5 路径却 **无声降级静图**，两端体验不一致。

---

## 1. Web 侧已具备的条件（iOS 无需改协议字段）

发帖 / 成就簿 / 衣柜封面等业务页已开 `allow-live`。H5 调用示例：

```json
{
  "type": "openNativePicker",
  "params": {
    "requestId": "pick-…",
    "selectionLimit": 9,
    "initialTab": "image",
    "allowLive": true,
    "maxLiveDurationSec": 8
  }
}
```

| 字段 | iOS 必须遵守 |
| --- | --- |
| `requestId` | 所有回包原样带回 |
| `selectionLimit` | 多选上限（建议夹在 1…20） |
| `initialTab` | `image` \| `video`；顶栏可切换 |
| `allowLive` | `false` → 仅静帧；`true` → 图片 Tab 可选 Live 并导出配对视频 |
| `maxLiveDurationSec` | Live / 短视频时长上限，超限勿入 `items`（或整次 `error`） |

H5 解析 Live（缺一不可，否则整条丢弃）：

- `kind: "live"`
- `base64`：封面 JPEG（**无** `data:` 前缀）
- `videoBase64`：配对视频（优先 mp4）

`remoteUpload` / `pendingId`：**仅 Android v4+**；iOS 继续 Base64 回包即可（Web 不会对 iOS 发 `remoteUpload: true`）。

---

## 2. 能力声明与时序（必做）

加载 Outlink / H5 可交互前下行：

```json
{ "type": "setCapabilities", "params": { "nativePicker": true, "nativePickerLive": true, "nativePickerVideo": true } }
```

> Web 目前只认 `nativePicker: true`（或 `nativePickerReady` / `?nativePicker=1` / `__loNativePicker`）。  
> `nativePickerLive` / `nativePickerVideo` 可继续下发，便于以后细粒度探测；**未声明 `nativePicker` 时 H5 不会发 `openNativePicker`**。

时序：

```text
1. Native → H5   setCapabilities { nativePicker: true }
2. 用户点选图
3. H5 → Native   openNativePicker { requestId, allowLive, … }
4. Native → H5   nativePickerOpened { requestId }     【立刻】
5. 用户选完 / 取消
6. Native → H5   nativePickerResult { requestId, … }  【取消也必须回】
```

---

## 3. PHPicker 配置要点

```swift
var config = PHPickerConfiguration(photoLibrary: .shared())
config.selectionLimit = request.selectionLimit
config.preferredAssetRepresentationMode = .current

switch tab {
case .image:
  if request.allowLive {
    config.filter = .any(of: [.images, .livePhotos])
  } else {
    config.filter = .images
  }
case .video:
  config.filter = .videos
}
```

| 注意 | 说明 |
| --- | --- |
| 必须带 `photoLibrary: .shared()` | 否则常拿不到 `assetIdentifier`，Live 无法配对导出 |
| `allowLive: false` | 不要导出 `kind:live`，也不要用 Live 专用 UI 误导用户 |
| 顶栏「图片 / 视频」 | H5 原生路径**不会**再弹「选短视频当实况」底部 sheet；短视频入口依赖原生 **视频 Tab** |
| UI 语言 | 跟随 `AppLanguage`（系统相册文案） |

---

## 4. Live 导出（必改行为）

### 4.1 成功回包（精确字段）

```json
{
  "kind": "live",
  "mime": "image/jpeg",
  "fileName": "live_<ts>.jpg",
  "base64": "<封面JPEG纯Base64>",
  "byteLength": 12345,
  "width": 1080,
  "height": 1440,
  "duration": 2.5,
  "videoMime": "video/mp4",
  "videoFileName": "live_<ts>.mp4",
  "videoBase64": "<配对视频纯Base64>",
  "videoByteLength": 67890,
  "assetLocalIdentifier": "可选"
}
```

H5 上传：`uploadPairedLiveToOSS(video, poster)` → `img_list` 只写 **mp4 相对路径**，封面同 basename `.jpg`。

### 4.2 禁止的静默降级（本次问题）

当用户在 `allowLive: true` 下选中 **Live Photo** 时，**不要**无声改成 `kind: "image"`。

| 情况 | 正确处理 |
| --- | --- |
| `result.assetIdentifier == nil` | 回 `error`（文案可参考 `LivePhotoPicker`：「无法获取相册资源标识，请允许访问相册后重试」），或跳过该项并提示；**禁止**静默静图 |
| `PHAsset.fetch` 为空（常见于 **limited** 相册未包含该资源） | 引导用户「扩大相册访问权限」或回 `error`；**禁止**静默静图冒充成功 |
| `mediaSubtypes` 不含 `.photoLive`（确为静帧） | 可回 `kind: "image"` |
| 配对视频时长 > `maxLiveDurationSec` | 抛时长错误 / 整次 `error`，不入选 |
| 导出失败 | `error` 字符串 + `items: []`（或跳过该项并汇总错误） |

建议实现伪代码：

```swift
func exportImageOrLive(_ result: PHPickerResult, allowLive: Bool, maxDuration: TimeInterval) async throws -> Payload {
  guard allowLive else { return try await exportStillImage(result) }

  guard let localId = result.assetIdentifier else {
    throw LivePhotoPickError.exportFailed("无法获取相册资源标识，请允许访问相册后重试")
  }

  let assets = PHAsset.fetchAssets(withLocalIdentifiers: [localId], options: nil)
  guard let asset = assets.firstObject else {
    throw LivePhotoPickError.exportFailed("相册中未找到该资源，请在系统设置中允许访问完整相册后重试")
  }

  if asset.mediaSubtypes.contains(.photoLive) {
    let pick = try await LivePhotoExporter.export(from: asset, assetLocalIdentifier: localId)
    if pick.duration > maxDuration + 0.05 {
      throw LivePhotoPickError.durationExceeded(pick.duration)
    }
    return try livePayload(from: pick)
  }

  return try await exportStillImage(result)
}
```

与 `LivePhotoPicker.exportOne` 对齐：H5 路径与原生「选取实况图」演示页行为一致。

### 4.3 权限

- Info.plist：`NSPhotoLibraryUsageDescription`
- 授权：`PHPhotoLibrary.requestAuthorization(for: .readWrite)`
- 拒绝 / 受限且无法读 Live：`nativePickerResult.error`，不要静默成功静图

建议在选 Live 失败时区分文案：

- 未授权 → 「需要相册权限」
- limited 且 fetch 空 → 「请允许访问完整相册后再选实况」

### 4.4 视频 Tab

`initialTab: "video"` 或用户切到视频：

- 导出 `kind: "video"`，建议带 `posterBase64`
- 时长 > `maxLiveDurationSec` 拦截
- H5 有封面时按实况成对上传

---

## 5. 完整回包示例

### 取消

```json
{
  "type": "nativePickerResult",
  "params": {
    "requestId": "pick-…",
    "cancelled": true,
    "items": []
  }
}
```

### 失败

```json
{
  "type": "nativePickerResult",
  "params": {
    "requestId": "pick-…",
    "cancelled": false,
    "error": "无法获取相册资源标识，请允许访问相册后重试",
    "items": []
  }
}
```

### 成功（含一张实况）

```json
{
  "type": "nativePickerResult",
  "params": {
    "requestId": "pick-…",
    "cancelled": false,
    "items": [
      {
        "kind": "image",
        "mime": "image/jpeg",
        "fileName": "a.jpg",
        "base64": "...."
      },
      {
        "kind": "live",
        "mime": "image/jpeg",
        "fileName": "live_b.jpg",
        "base64": "....",
        "videoMime": "video/mp4",
        "videoFileName": "live_b.mp4",
        "videoBase64": "....",
        "duration": 1.8
      }
    ]
  }
}
```

---

## 6. 与 Android / Web 差异速查

| 项 | iOS | Android |
| --- | --- | --- |
| Live 来源 | 系统 Live Photo（`PHAsset.photoLive`） | Motion Photo / 厂商动图 |
| 大文件 | Base64 回包 | 协议 v4：`pendingId` + `uploadNativePick` |
| 版本门 | Web **无** iOS 版本门槛 | Web 要求 `nativePickerVersion >= 2` |
| 短视频入口（原生壳内） | 顶栏「视频」Tab | 同协议 `initialTab: video` |

---

## 7. iOS 检查清单（发给客户端）

- [ ] Outlink 加载后 `setCapabilities.nativePicker=true`
- [ ] 处理 `openNativePicker`，立刻 `nativePickerOpened`
- [ ] 取消 / 失败 / 成功均回 `nativePickerResult`，`requestId` 一致
- [ ] `allowLive: true`：`filter = .any([.images, .livePhotos])`
- [ ] `PHPickerConfiguration(photoLibrary: .shared())`，保证有 `assetIdentifier`
- [ ] Live 成功必须 `kind:live` + 封面 + `videoBase64`
- [ ] **去掉**「选了 Live 却静默 `kind:image`」的降级；对齐 `LivePhotoPicker` 报错策略
- [ ] limited 相册 / 无 identifier：明确 `error`，引导开完整相册权限
- [ ] 时长 > `maxLiveDurationSec` 拦截
- [ ] `allowLive: false` 的业务位只出静帧

---

## 8. 验收

1. **完整相册权限** + 发帖页（`allowLive: true`）：选 1 张 Live → 回包 `kind:live` → H5 预览有 **LIVE** 角标 → 发布后可播。  
2. **limited 相册**且未包含该资源 / 无 identifier：应看到明确错误，**不能**假装成静图成功。  
3. 选静帧 → `kind:image`，行为正常。  
4. 切「视频」Tab，≤8s 短视频可进预览；超长拦截。  
5. 取消相册 → H5 可再次打开。  
6. 连续选两次 → `requestId` 不串单。  
7. 衣柜等 `allowLive: false` 位：无法导出 Live。

真机自查（Safari 远程调试 / 原生日志）：

```text
nativePickerResult.items[0].kind          // 期望 "live"
nativePickerResult.items[0].videoBase64   // 非空
```

若 `kind` 一直是 `image`，优先查 §4.2，而不是改 H5。

---

## 9. 相关文档

| 文档 | 内容 |
| --- | --- |
| [native-picker-bridge.md](./native-picker-bridge.md) | H5 协议总览 |
| [native-picker-android.md](./native-picker-android.md) | Android 对照 |
| [native-picker-native-todo.md](./native-picker-native-todo.md) | 两端必改清单 |
| iOS 仓 `docs/webview-bridge.md` §5.6 | 原生侧协议原文 |
| iOS 仓 `docs/live-photo-pick.md` | Live 选取 / OSS |

---

## 10. 修订

| 日期 | 说明 |
| --- | --- |
| 2026-12-02 | 首版：对照 `NativeMediaPickerHost` 确认 iOS Live 静默降级问题，整理对接与必改项 |
