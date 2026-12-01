---
name: google-serp-urls
description: "用户给出一个关键词，要在 Google 搜索第一页看都有哪些网站、排第几位、指向首页还是内页时使用。在 ego lite 的 xiao 用户配置里用 Google 搜索该关键词，抓第一页自然结果的 URL，按排名顺序输出。"
---

# Google 第一页 URL 抓取

给出关键词，在 ego lite 的 `xiao` 用户配置里用 Google 搜该关键词，抓第一页自然结果的 URL，按排名顺序输出，首页和内页分开标。

## 步骤

1. 抓取（关键词没给就问一句）：
   ```bash
   scripts/serp.sh "<关键词>" "$TMPDIR/google-serp-<时间>.json"
   ```
2. 脚本 stdout 就是最终列表，**原样贴给用户**，不用再加工。

## 输出格式

```
1. https://medrare.io/  [首页] MedRare · The rarer the answer, the deeper you go
2. https://topgames.gg/medrare  [内页] MedRare | Play Now on Top Games
```

- `[首页]`＝路径为空或 `/`；`[内页]`＝具体页面。URL 原样输出，不把内页换成首页。
- 顺序就是 Google 排名顺序，不重排、不合并同域名的多个页面。
- `（推测）`＝跳转链接解析失败、按 Google 显示的网址重建的，URL 可能不准。

## 注意

- **固定用 `xiao` profile**（profileId `Profile 1`）：用户自己搜 Google 的浏览器，语言、地区、个性化、扩展都在这里，结果才和用户看到的一致。
- 搜索 URL 不加 `hl` / `gl` / `pws`，别覆盖 profile 自己的设置。
- 只取自然结果：广告已排除，AI 概览里的引用不算独立结果。
- stderr 是状态摘要：`blocked`＝Google 要人机验证，叫用户到 ego lite 里处理，不要绕过；`empty`＝页面没渲染出结果，重跑一次。
- 排名随时间、地点、个性化变化，是抓取当时的快照。
