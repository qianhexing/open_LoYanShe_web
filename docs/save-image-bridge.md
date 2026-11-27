# 原生保存图片到相册：`saveImage`（iOS · Android）

给 **iOS / Android 原生** 与 H5 对齐用。  
通道与选图、`reloadHome`、Outlink **相同**：**`LoYanSheBridge`**。

| 壳 | Web | 原生 |
| --- | --- | --- |
| **iOS** | 已接（`utils/nativeSaveImage.ts`） | **待接**（按本文实现） |
| **Android** | 已接（同协议） | **待接**（按本文实现） |
| Uni Html5Plus | 走 `uni.downloadFile` + `saveImageToPhotosAlbum`，**不**走本桥 | — |

---

## 0. 为什么要接

H5 在 App WebView 里无法可靠触发「另存为」。分享图、预览图「保存到相册」需原生：

1. 下载 **本站 CDN** 上的 https 图片  
2. 写入系统相册  
3. 把结果回给 H5（成功 / 失败）

**安全（强制）**：只能保存 `lolitalibrary.com` 及其子域的 **https** 图。  
H5 会先校验；**原生必须再校验一遍**，防止被篡改的页面滥用相册写入能力。

---

## 1. 通道

| 方向 | iOS | Android |
| --- | --- | --- |
| H5 → Native | `webkit.messageHandlers.LoYanSheBridge.postMessage(JSON字符串)` | 同名：`webkit.messageHandlers.LoYanSheBridge` **或** `window.LoYanSheBridge.postMessage(JSON字符串)` |
| Native → H5 | 调用页内 `__loSendToH5(str)` / `__loOnNativeMessage(str)`（与现网 Outlink 下行一致） | 同左 |

识别壳：

- iOS：`client=ios` / `sessionStorage.ios_webview`
- Android：`client=android` / `sessionStorage.android_webview`

消息体均为 **JSON 字符串**：

```json
{ "type": "<事件名>", "params": { ... } }
```

---

## 2. 流程总览

```text
[H5]  type: saveImage
      params: { requestId, url }   // url 已是 https + 白名单域名
        ↓
[Native] 校验域名 / 协议 → 立刻 saveImageOpened
        ↓
[Native] 下载 url → 写入系统相册（申请权限）
        ↓
[Native] type: saveImageResult
      params: { requestId, ok: true|false, error? }
        ↓
[H5] 按 requestId resolve / reject → Toast「已保存到相册」或失败文案
```

**必须**：回包 `requestId` 与请求一致；失败也要回包，否则 H5 会等到约 45s 超时。

---

## 3. 能力声明（打开 Outlink / H5 后立刻发）

旧版 App **也有** `LoYanSheBridge`，但没有 `saveImage`。若 H5 只判断「有桥」就空等，会卡住。

因此 **新版必须声明能力**（与 `nativePicker` 可同条）：

```json
{
  "type": "setCapabilities",
  "params": {
    "saveImage": true,
    "nativePicker": true
  }
}
```

或单独：

```json
{ "type": "saveImageReady" }
```

| 等价声明 | 说明 |
| --- | --- |
| `setCapabilities.saveImage === true` | 推荐 |
| `setCapabilities.save_image` / `nativeSaveImage` | 兼容别名 |
| `{ "type": "saveImageReady" }` | 单独就绪事件 |
| URL `?nativeSaveImage=1` | 调试用 |

未声明时：H5 仍可能试发一次 `saveImage`；若约 **1.5s** 内收不到 `saveImageOpened` / `saveImageResult`，会标记本会话「不支持」并回退（浏览器下载 / 打开预览）。

---

## 4. 上行：`saveImage`（H5 → Native）

```json
{
  "type": "saveImage",
  "params": {
    "requestId": "saveimg-1730000000000-ab12cd",
    "url": "https://image.lolitalibrary.com/temp/xxxx.jpg"
  }
}
```

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `type` | `"saveImage"` | 是 | 固定 |
| `params.requestId` | string | 是 | **原样带回**所有下行 |
| `params.url` | string | 是 | 绝对地址，**https only** |

### 4.1 域名白名单（原生必做）

允许保存的 host（大小写不敏感）：

| 规则 | 示例 |
| --- | --- |
| `lolitalibrary.com` | `https://lolitalibrary.com/...` |
| `*.lolitalibrary.com` | `https://image.lolitalibrary.com/...`、`https://www.lolitalibrary.com/...` |

**一律拒绝**：

- `http://`（非 https）
- `data:` / `blob:` / `file:`
- 任意非上述域名（含裸 IP、其它 CDN 域名、`*.aliyuncs.com` 直链等）
- 空 url、无法解析的 url

伪代码：

```text
func isAllowedSaveImageUrl(url: String) -> Bool {
  guard let u = URL(string: url), u.scheme?.lowercased() == "https" else { return false }
  let host = (u.host ?? "").lowercased()
  return host == "lolitalibrary.com" || host.hasSuffix(".lolitalibrary.com")
}
```

校验失败时 **立刻** 回：

```json
{
  "type": "saveImageResult",
  "params": {
    "requestId": "与请求一致",
    "ok": false,
    "error": "域名非法"
  }
}
```

（域名非法时也可不发 `saveImageOpened`，但 **必须** 发 `saveImageResult`。）

### 4.2 建议处理步骤

1. 解析 JSON，确认 `type === "saveImage"`。  
2. 读取 `requestId`、`url`；缺字段 → `ok: false` + `error`。  
3. **白名单校验**（见上）。  
4. 立刻下行 `saveImageOpened`（取消 H5 短超时）。  
5. 申请相册权限（若尚未授权）。  
6. 下载 `url`（建议超时 30–40s，跟随系统网络）。  
7. 写入系统相册。  
8. 下行 `saveImageResult`。  
9. 未知字段忽略，勿因缺可选字段崩溃。

---

## 5. 下行：`saveImageOpened`（Native → H5，建议立刻发）

表示「已接手、开始处理」，用于取消 H5 对旧版 App 的 1.5s 探测超时。

```json
{
  "type": "saveImageOpened",
  "params": {
    "requestId": "saveimg-1730000000000-ab12cd"
  }
}
```

拉起权限弹窗 / 开始下载前发出即可，**不要**等保存完成再发。

---

## 6. 下行：`saveImageResult`（Native → H5）

### 成功

```json
{
  "type": "saveImageResult",
  "params": {
    "requestId": "saveimg-1730000000000-ab12cd",
    "ok": true
  }
}
```

### 失败

```json
{
  "type": "saveImageResult",
  "params": {
    "requestId": "saveimg-1730000000000-ab12cd",
    "ok": false,
    "error": "权限被拒绝"
  }
}
```

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `requestId` | string | 是 | 与上行一致 |
| `ok` | boolean | 建议 | `true` 成功 / `false` 失败 |
| `success` | boolean | 否 | 与 `ok` 等价，二选一即可 |
| `error` | string | 失败时建议 | 给用户看的简短原因 |
| `message` | string | 否 | 与 `error` 等价兜底 |

常见 `error` 文案建议：

| 场景 | error |
| --- | --- |
| 域名 / 协议非法 | `域名非法` |
| 用户拒相册权限 | `权限被拒绝` |
| 下载失败 / 超时 | `下载失败` |
| 写入相册失败 | `写入相册失败` |
| url 为空 | `图片地址为空` |

---

## 7. iOS 实现要点

| 项 | 建议 |
| --- | --- |
| 通道 | 现有 `LoYanSheBridge`（WKScriptMessageHandler）增加 `saveImage` 分支 |
| 下行 | 与 Outlink 相同：`evaluateJavaScript` 调 `__loSendToH5` / `__loOnNativeMessage` |
| 下载 | `URLSession` 下载到临时文件 |
| 写相册 | `PHPhotoLibrary` / `UIImageWriteToSavedPhotosAlbum`；Info.plist 需相册用途说明 |
| 权限 | 未授权先请求；拒绝则 `ok: false, error: "权限被拒绝"` |
| 主线程 | 写相册、回调 H5 注意线程 |

伪代码骨架：

```swift
// 收到 LoYanSheBridge 消息后
case "saveImage":
  let requestId = params["requestId"] as? String ?? ""
  let urlString = params["url"] as? String ?? ""
  postToH5(["type": "saveImageOpened", "params": ["requestId": requestId]])
  guard isAllowedSaveImageUrl(urlString) else {
    postToH5(["type": "saveImageResult", "params": [
      "requestId": requestId, "ok": false, "error": "域名非法"
    ]])
    return
  }
  downloadAndSaveToPhotoLibrary(urlString) { result in
    switch result {
    case .success:
      postToH5(["type": "saveImageResult", "params": ["requestId": requestId, "ok": true]])
    case .failure(let err):
      postToH5(["type": "saveImageResult", "params": [
        "requestId": requestId, "ok": false, "error": err.message
      ]])
    }
  }
```

---

## 8. Android 实现要点

| 项 | 建议 |
| --- | --- |
| 通道 | 现有 `LoYanSheBridge`（JavascriptInterface / webkit shim）增加 `saveImage` 分支 |
| 下行 | 与 Outlink 相同：注入调用 `__loSendToH5` / `__loOnNativeMessage` |
| 下载 | OkHttp / `DownloadManager` / `HttpURLConnection` 下载到 cache |
| 写相册 | MediaStore（Android 10+）写入 `Images`；注意分区存储 |
| 权限 | 按 targetSdk 申请；拒绝则 `ok: false` |
| 线程 | 下载在后台，回调 H5 切主线程 |

伪代码骨架：

```kotlin
when (type) {
  "saveImage" -> {
    val requestId = params.optString("requestId")
    val url = params.optString("url")
    postToH5(jsonOf("type" to "saveImageOpened", "params" to mapOf("requestId" to requestId)))
    if (!isAllowedSaveImageUrl(url)) {
      postToH5(saveResult(requestId, ok = false, error = "域名非法"))
      return
    }
    scope.launch {
      val result = downloadAndSaveToGallery(url)
      postToH5(saveResult(requestId, ok = result.isSuccess, error = result.errorOrNull()))
    }
  }
}
```

---

## 9. 时序与超时（H5 侧行为，原生需知）

| 阶段 | 时限 | 行为 |
| --- | --- | --- |
| 未声明能力时的探测 | ~1.5s | 无 `Opened`/`Result` → 视为旧版不支持，回退 |
| 已声明 / 已 `Opened` 后 | ~45s | 无 `Result` → H5 Toast「保存超时」 |
| 正常路径 | — | `Opened` 后尽快 `Result`（含权限弹窗等待时间） |

并发：同一时刻可能只有一个保存请求；仍应用 `requestId` 匹配，勿串单。

---

## 10. 联调清单

- [ ] Outlink 打开后发出 `setCapabilities.saveImage: true`  
- [ ] 合法 URL（`https://image.lolitalibrary.com/...`）→ 相册出现图片，H5 Toast 成功  
- [ ] 非法域名（如 `https://example.com/a.jpg`）→ `ok: false, error: 域名非法`，**不**写入相册  
- [ ] `http://` → 拒绝  
- [ ] 拒绝相册权限 → `ok: false`，H5 有失败提示  
- [ ] 断网 / 404 → `ok: false, error: 下载失败`  
- [ ] `requestId` 往返一致  
- [ ] 旧版包（无 handler）：H5 不永久卡住  

---

## 11. Web 侧索引

| 路径 | 职责 |
| --- | --- |
| `utils/nativeSaveImage.ts` | 白名单、上行、回包、`canUseNativeSaveImage` |
| `composables/useSaveNetworkImageToAlbum.ts` | 统一入口：uni / 原生桥 / 浏览器 |
| `utils/nativeShell.ts` | `LoYanSheBridge` 上下行 |
| `docs/save-image-bridge.md` | 本文 |
| 业务 | 分享图组件、`Qhx/PreviewImage`、年度总结海报等 |

H5 调用示例：

```ts
import { saveImageFromUrl } from '@/composables/useSaveNetworkImageToAlbum'

await saveImageFromUrl('https://image.lolitalibrary.com/temp/xxx.jpg')
```

---

## 12. 修订

| 日期 | 说明 |
| --- | --- |
| 2026-03-16 | 首版：H5 已接；iOS / Android 待接；强制 `*.lolitalibrary.com` https 白名单 |
