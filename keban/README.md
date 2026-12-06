# 课伴｜课程笔记学习助手

一个可安装到手机桌面的渐进式网页应用（PWA）。核心功能不依赖账号：笔记、课程和复习结果保存在当前浏览器；完成首次联网访问后，应用界面也可离线打开。发布时放在 `Acheerasa/ssssss` 仓库的 `keban/` 子目录中，不覆盖仓库现有文件。

## 当前功能

- 粘贴课程笔记，导入 `.txt` / `.md` 文本文件，或用 DeepSeek 解析 PDF、Word、PPT 和常见图片（当前 Worker 限制 20 MB）。
- 本机按段落生成复习卡；也可通过可选的 DeepSeek 服务生成摘要、考点、记忆卡和单选小测。
- 卡片翻面、标记掌握情况、学习进度记录。
- 间隔复习、笔记搜索、编辑、删除，以及 JSON 备份导入和导出。
- 可选的端到端加密云备份：在设备间手动上传与恢复。
- 手机适配、PWA 安装提示与离线页面缓存。

不配置 DeepSeek 服务时，PDF、Word、PPT 和图片不会被解析；可复制其中的文字使用本机整理。文件解析由 DeepSeek 处理，上传成功后按其规则计费。

## 发布网页到 GitHub Pages

1. 将本文件夹内容放在仓库的 `keban/` 子目录，保留仓库现有文件。
2. 在仓库根目录添加 `.nojekyll`，然后打开 **Settings → Pages**，选择 **Deploy from a branch**，分支选 `main`，目录选 `/(root)`，保存。
3. 发布网址为 `https://acheerasa.github.io/ssssss/keban/`。GitHub Pages 可能需要几分钟完成首次发布。
4. 手机浏览器打开该网址；iPhone 用 Safari 的“分享 → 添加到主屏幕”，Android 用 Chrome 菜单中的“安装应用”或“添加到主屏幕”。

详细说明见 [GitHub Pages 官方发布指南](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)。

## 可选：部署 DeepSeek AI 服务

GitHub Pages 只能托管静态网页，因此 DeepSeek API 密钥不能安全地放进 `index.html`。本项目提供 Cloudflare Worker 后端：Worker 使用服务端密钥调用 DeepSeek，网页只向 Worker 发送笔记内容和访问码。没有设置 Worker 时，“本机整理”仍然可用。

### 需要准备

- 一个 Cloudflare 账号。
- 一个 DeepSeek API Key。
- Node.js/npm，以及 Cloudflare Wrangler CLI 的登录授权。

### 部署步骤

1. 编辑 `worker/wrangler.jsonc`，把 `ALLOWED_ORIGIN` 设为 `https://acheerasa.github.io`（只填网站来源，不加仓库或子目录路径）。
2. 在终端进入 `worker` 目录，运行 `npx wrangler login` 完成 Cloudflare 登录。
3. 创建用于加密备份的 KV 空间：

   ```text
   npx wrangler kv namespace create KEBAN_SYNC
   ```

   将命令返回的 namespace ID 填进 `wrangler.jsonc` 中 `kv_namespaces` 的 `id`。

4. 分别添加服务端密钥：

   ```text
   npx wrangler secret put DEEPSEEK_API_KEY
   npx wrangler secret put APP_TOKEN
   ```

   按提示粘贴 DeepSeek API Key。`APP_TOKEN` 请自行生成一段长且随机的访问码；不要把 DeepSeek API Key 放进网页、GitHub 仓库或聊天消息。

5. 部署 Worker：`npx wrangler deploy`。命令会显示 Worker 地址，形如 `https://keban-ai.你的账号.workers.dev`。
6. 在课伴网页打开“导入笔记”，填入 Worker 地址和 `APP_TOKEN`，再点“DeepSeek AI 整理”。访问码只存于当前浏览器；可在浏览器本地数据中清除。
7. 在“复习计划”设置一个至少 16 位的随机同步密钥。其他设备输入同一密钥后，可以上传或恢复加密备份。恢复会覆盖当前设备的本地笔记，操作前先导出本机备份。

Worker 使用 DeepSeek 的 Chat Completions API 与 `deepseek-flash` 模型。接口和模型名称可查阅 [DeepSeek 官方 API 文档](https://api-docs.deepseek.com/api/create-chat-completion/)。Cloudflare 密钥通过 Wrangler Secret 保存，详情见 [Cloudflare 官方 Secret 文档](https://developers.cloudflare.com/workers/configuration/secrets/)。

### 隐私与数据

- 不接 AI 时，笔记只写入浏览器本地存储，不会发送到服务器。
- 接 DeepSeek 整理时，当前笔记正文会发送到你配置的 Cloudflare Worker，再转发至 DeepSeek。
- 解析 PDF、Word、PPT 或图片时，文件会经 Worker 上传至 DeepSeek，并设置一小时后过期；上传解析可能按页计费，图表解析还会消耗模型输入用量。
- 云同步需要手动上传/恢复。笔记在发送前由浏览器使用 AES-GCM 加密；Worker 仅收到派生的鉴权值和密文。同步密钥要自行保管，忘记后无法恢复云端内容。
- AI 生成内容可能有误，复习前请对照课程资料核对。
- 使用 DeepSeek API 与 Cloudflare KV 时，可能产生相应平台费用；请查看各自账号的用量与计费设置。

