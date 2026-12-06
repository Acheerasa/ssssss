# 课伴｜课程笔记学习助手

打开 [课伴网页](https://acheerasa.github.io/ssssss/) 即可使用。添加笔记后可在本机生成复习卡；也可连接 DeepSeek 生成摘要、重点和练习题。

## 包含的功能

- 课程笔记：自由填写课程、粘贴或导入文本、搜索、编辑、删除与备份。
- 复习卡片：本机生成卡片并按复习情况安排间隔。
- 专注与待办：计时、每日记录、课程待办和截止日期。
- 休闲小游戏：猜数字、石头剪刀布、反应力挑战、井字棋和打地鼠。
- 可选 DeepSeek：生成摘要、考点和练习题；需自行部署后端，可能产生费用。

## 怎么使用

1. 点“添加笔记”，填写笔记标题和课程名称。
2. 粘贴课堂笔记，点“整理并保存”。TXT/Markdown 文件也可以直接导入。
3. 打开“我的笔记”查看保存内容，或打开“复习卡片”翻卡自测。
4. 在“专注待办”中使用专注计时，添加作业和复习任务。记录保存在本机。
5. 从学习工具进入“学习小游戏”，用记忆卡玩快问快答或记忆配对，赢积分和徽章。
5. 如需 AI，在“连接 DeepSeek AI”中设置服务。没有 AI 服务时，普通文字笔记仍可在本机整理。

笔记默认保存在当前浏览器。换设备前请导出备份。使用 AI 时，所选笔记内容会发送到你部署的后端并转发给 DeepSeek。

## 学习小游戏

休闲小游戏包括猜数字、石头剪刀布、反应力挑战、井字棋和打地鼠，可在没有笔记和网络时游玩。石头剪刀布的局数和胜场、反应力个人最佳保存在当前浏览器。

## 专注计时与课程待办

专注计时可选 15、25 或 45 分钟，完成后记录当天专注次数和分钟数，并提供 5 分钟休息。课程待办可填写事项、课程与截止日期，支持完成和删除。两项数据保存在当前浏览器，不接 AI 服务。

## 接入 DeepSeek

GitHub Pages 是静态网页，不能安全保存 DeepSeek API Key。课伴通过 Cloudflare Worker 在服务器端保管密钥。需要 Cloudflare 账号、DeepSeek API Key 和电脑上的 Node.js。

1. 从 GitHub 仓库下载项目，打开终端进入 `keban/worker` 文件夹。
2. 运行 `npx wrangler login` 并登录 Cloudflare。
3. 分别设置服务器密钥：

```powershell
npx wrangler secret put DEEPSEEK_API_KEY
npx wrangler secret put APP_TOKEN
```

第一项按提示粘贴 DeepSeek API Key。第二项是你自己设置的访问码。可以用以下 PowerShell 命令生成随机访问码：

```powershell
[guid]::NewGuid().ToString('N') + [guid]::NewGuid().ToString('N')
```

两个密钥只输入 Cloudflare 提示框，不要放进网页、GitHub 文件或聊天消息。

4. 部署 Worker：`npx wrangler deploy`。记下命令显示的 Worker 地址，例如 `https://keban-ai.你的账号.workers.dev`。
5. 打开课伴网页，在“添加笔记”页面展开“连接 DeepSeek AI”，填写 Worker 地址和刚设置的 `APP_TOKEN`，点“测试连接”。显示成功后即可使用 AI 整理。

## 隐私与费用

- DeepSeek API Key 只保存在 Cloudflare Worker Secret 中。
- 只有点击 AI 整理时，当前笔记或文档才会上传至服务端。
- DeepSeek API 使用可能产生费用，生成内容请对照课程资料核实。
- 默认部署不启用跨设备云同步，避免额外配置。
- 文档解析支持 DeepSeek Files API 支持的格式；当前 Worker 限制 20 MB。

Worker 调用 `deepseek-flash` 模型，参见 [DeepSeek 文档](https://api-docs.deepseek.com/guides/document_parsing/) 与 [Chat Completions API](https://api-docs.deepseek.com/api/create-chat-completion/)。

