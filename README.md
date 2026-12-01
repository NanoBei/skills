# Skills

一组经过精简和重构的 AI agent skills，用于需求澄清、规格沉淀、项目文档、
原型验证、测试驱动开发、架构评审、交互式学习和搜索关键词研究。

这些 skills 可以独立使用，也可以根据任务需要自由组合。它们不是一套必须完整执行的固定工作流。

## Skills

| Skill | 用途 |
| --- | --- |
| [`grill-me`](./skills/grill-me/SKILL.md) | 发现隐含决定，完整澄清想法并确认共同理解。 |
| [`grill-me-docs`](./skills/grill-me-docs/SKILL.md) | 追问需求或技术方案直到达成共识，并把结论沉淀到项目文档。 |
| [`harness-creator`](./skills/harness-creator/SKILL.md) | 为仓库搭建 AI 协作 harness：AGENTS.md、README、PROGRESS 及 PRODUCT / ARCHITECTURE 文档模板。 |
| [`to-spec`](./skills/to-spec/SKILL.md) | 将当前已确认的功能讨论沉淀为可交接的任务规格。 |
| [`project-docs`](./skills/project-docs/SKILL.md) | 审计项目文档需求，并按确认范围补齐基础文档。 |
| [`prototype`](./skills/prototype/SKILL.md) | 用可丢弃原型验证交互、状态或设计方向。 |
| [`tdd`](./skills/tdd/SKILL.md) | 对规则明确的行为执行精简的红灯、绿灯、重构循环。 |
| [`architecture-review`](./skills/architecture-review/SKILL.md) | 输出有证据支撑的中文架构优化报告。 |
| [`teach`](./skills/teach/SKILL.md) | 通过结构化课程和学习记录交互式学习技术主题。 |
| [`google-keyword-intent-research`](./skills/google-keyword-intent-research/SKILL.md) | 拆解看不懂的谷歌搜索关键词，实时搜索验证并分析搜索意图。 |
| [`google-serp-urls`](./skills/google-serp-urls/SKILL.md) | 用 ego lite 在 Google 搜索关键词，抓第一页自然结果的 URL 并按排名输出。 |
| [`chatgpt-recommendation-check`](./skills/chatgpt-recommendation-check/SKILL.md) | 在 ego lite 批量向 ChatGPT 临时聊天提问，汇总搜索词、引用和推荐，验证网站是否被推荐。 |

## 安装

通过交互式安装器选择 skill、目标 agent 和安装范围：

```bash
npx skills@latest add NanoBei/skills
```

只查看可用的 skills：

```bash
npx skills@latest add NanoBei/skills --list
```

将全部 skills 全局安装到 Claude Code：

```bash
npx skills@latest add NanoBei/skills --skill '*' --agent claude-code --global
```

将全部 skills 全局安装到 Codex：

```bash
npx skills@latest add NanoBei/skills --skill '*' --agent codex --global
```

更新已安装的 skills：

```bash
npx skills@latest update
```

## 致谢

本仓库中的部分 skills 复制或改编自 [Matt Pocock's skills](https://github.com/mattpocock/skills)。
感谢 Matt Pocock 分享高质量的 skill 设计、工作流思想和原始实现。

原始内容依照 MIT License 使用。具体来源和改编关系见 [NOTICE.md](./NOTICE.md)。
