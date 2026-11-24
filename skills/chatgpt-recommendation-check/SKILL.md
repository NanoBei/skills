---
name: chatgpt-recommendation-check
description: "用户给出一批用户提问（通常约 10 个），要验证 ChatGPT 会不会推荐自己的网站、会怎么回答时使用。在 ego lite 新开 space，每题一个 ChatGPT 临时聊天标签页并发提问，抓取 ChatGPT 的搜索词、引用网页和标题、推荐链接，按「问题 + 回复总结」汇总，标签页保留供人检查。"
---

# ChatGPT 推荐验证

目标：看清 ChatGPT 面对真实用户提问时搜了什么、引用了谁、推荐了谁，以及用户的网站有没有出现。

## 输入
- **提问列表**（必需）：一行一个。
- **目标站点域名**（可选）：如 `example.com`。没给就问一句；用户不给也照常跑，只是不做命中判断。

## 步骤
脚本目录：本 skill 的 `scripts/`。浏览器自动化走 ego-browser，脚本已封装好，不要另写。

1. 把提问写入临时文件，一行一个：`$TMPDIR/chatgpt-check-<时间>.txt`。
2. 发送（每题一个临时聊天标签页，依次提交，不等回答）：
   ```bash
   scripts/ask.sh send <questions.txt>
   ```
   记下输出的 `taskSpaceId`；`ok:false` 的题记下错误。
3. 收集（轮询直到全部回答完，默认最多等 480 秒）。Bash 超时设到 600000：
   ```bash
   scripts/ask.sh collect <taskSpaceId> $TMPDIR/chatgpt-check-<时间>.json
   ```
   - 有 `streaming`：再跑一次 collect。
   - 有 `blocked` / `no_stream` / `no_hook`：多半是人机验证、未登录或限流。让用户去 ego lite 对应标签页处理，处理完再 collect；不要新开 space 绕过。
4. 保留标签页（必须单独一步，放在最后）：
   ```bash
   scripts/ask.sh keep <taskSpaceId>
   ```
5. 读 JSON 写汇总。

## JSON 字段
- `searched`：是否联网搜索。
- `queries`：ChatGPT 暴露出的搜索词。为空但 `searched=true` 表示它搜了但没暴露改写后的词（instant 模式常见，多半直接拿原问题搜），如实写「未暴露」，不要编。
- `cited`：回答里带引用角标的来源（url + 标题）。
- `linkedInAnswer`：回答正文里直接给出的推荐链接，通常就是「推荐了谁」。
- `searchResults`：搜索拿到的全部结果（url / 标题 / 域名），看过但不一定引用。
- `answer`：回答正文。

## 输出格式
每题一张卡片：

```
### Q<n>：<问题原文>
- 是否搜索：是 / 否
- 搜索词：…（或「已搜索，未暴露搜索词」）
- 推荐了谁：按回答顺序列站点名 + 域名，标出首推
- 引用来源：标题 — 域名（只列 cited）
- 搜索结果里出现过：域名列表（去重，不含已引用的）
- 回答要点：1～2 句
- 目标站点：首推 / 被推荐第 N 位 / 仅被引用 / 仅在搜索结果 / 未出现
```

最后一段汇总：
- 目标站点命中情况：几题出现、各在什么位置。
- 高频被推荐 / 被引用的站点（竞品），按出现次数排序。
- 引用来源的共性（测评文章、榜单、论坛、官网……），说明 ChatGPT 信谁。
- 给站长的一两条可执行建议（例如争取被哪类测评文章收录）。
- 提醒：标签页已保留在 ego lite 的 space `<taskSpaceId>`；JSON 路径。

## 注意
- 临时聊天页面提示仍可能使用记忆和自定义指令，结果带个人化偏差；需要时提醒用户可在 ChatGPT 设置里关掉记忆再测。
- 同一问题多次提问结果会变，单次结果只是样本。
- 脚本只读取页面自身收到的数据流，不调用 ChatGPT API、不读取 token。
- 页面改版导致失败时（找不到 `.ProseMirror`、字段全空），先用 ego-browser 快照看页面结构再修 `scripts/chatgpt.mjs`。
