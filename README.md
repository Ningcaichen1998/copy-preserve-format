# copy-preserve-format

油猴（Tampermonkey）脚本：**复制网页内容时完整保留原格式**，粘贴到 Word、飞书、钉钉、公众号编辑器等富文本环境后排版与网页一致；同时解除网站的禁止选中、复制劫持与右键限制。

## ✨ 功能特性

- **保留原格式复制**：拦截 `copy` 事件，将选中内容与**计算后的 CSS 样式**（颜色、字体、字号、行距、对齐、表格边框等）内联成 HTML 写入剪贴板，粘贴后所见即所得
- **解除禁止选中**：覆盖网站的 `user-select: none` 限制，文字随意选
- **解除复制劫持**：阻止网站在复制时篡改剪贴板（如强制追加"本文转载自……"）
- **解除右键限制**：恢复被屏蔽的右键菜单
- **安全回退**：输入框复制走浏览器默认行为；脚本处理异常时静默回退，不影响网页正常使用

## 🚀 安装

前置条件：浏览器已安装 [Tampermonkey](https://www.tampermonkey.net/) 扩展（Chrome / Edge / Firefox 均支持）。

**一键安装（推荐）：**

> ### [👉 点击安装脚本](https://github.com/Ningcaichen1998/copy-preserve-format/raw/main/copy-preserve-format.user.js)

Tampermonkey 会自动弹出安装确认页，点「安装」即可。此后可通过油猴面板自动更新。

**手动安装：** 打开油猴管理面板 →「添加新脚本」→ 粘贴 [`copy-preserve-format.user.js`](./copy-preserve-format.user.js) 的全部内容 → 保存。

## ⚙️ 配置

脚本顶部有三个开关，按需修改：

```js
const INLINE_STYLES = true;  // 内联样式（保留格式的核心）
const UNLOCK_SELECT = true;  // 解除禁止选中
const UNLOCK_COPY   = true;  // 解除复制劫持 / 右键限制
```

## 📝 使用说明

安装后无需任何操作，正常选中文字 → `Ctrl+C` → 粘贴即可：

| 粘贴目标 | 效果 |
| --- | --- |
| Word / WPS | 保留颜色、字体、表格、列表等排版 |
| 飞书 / 钉钉文档 | 保留主要样式 |
| 微信公众号编辑器 | 保留主要样式 |
| 纯文本编辑器（记事本等） | 自动退化为纯文本 |

## ⚠️ 注意事项

- 脚本默认排除了 Google Docs 等依赖自定义复制逻辑的在线文档。如某个网站受影响，在脚本头部添加 `@exclude` 规则即可
- 少数使用 Canvas 渲染或 iframe 隔离的网站（如部分文库）无法通过普通选区复制，不在本脚本支持范围内
- 粘贴到不同富文本编辑器的效果取决于目标编辑器对 HTML 的清洗策略，个别样式可能被目标端过滤

## 📄 License

MIT
