---
title: codex harness源码解读
date: '2026-10-26 14:00:00'
legacyPath: 2026/10/26/AI/codexharness
sourcePath: AI/codexharness.md
categories:
  - AI
  - Agent Harness
tags:
  - AI
  - Agent
published: true
---

## 1. Harness是什么

### 1.1 Model、Harness与Host

- `Host`:宿主应用，例如`CLI`、桌面端、`VS Code`插件、我们的工单系统。主要负责 **界面、用户操作、业务数据、展示审批按钮**
- `Harness`(Codex开源运行时)
  - 负责：`Thread`、`Turn`、上下文、工具调整、审批、沙箱、持久化
- `Model`(模型)
  - 负责：理解输入、生成文本、选择工具、决定下一步
