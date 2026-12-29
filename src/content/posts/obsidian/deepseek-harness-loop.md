---
title: DeepSeek Harness 从按下回车到首次模型调用
date: 2026-12-29
legacyPath: notes/deepseek-harness-loop
topic: DeepSeek Harness
published: true
tags:
  - Agent/Harness
  - DeepSeek
cover: media/a85ba949116928f236a56b99.png
---

在输入框敲下「帮我找出测试失败的原因」后，怎么知道 Agent 走到了哪一步？先看 Session 里的三条事件。

| 看到什么 | 能确定什么 | 还不能确定什么 |
| --- | --- | --- |
| `agent/inbox/spliced` 记录了这次追加 | 消息已进入收件箱 | 有没有新的循环启动 |
| `turn/start` | 一个回合已开始 | 这一轮会不会调用模型 |
| `step/start` | 这一步通过了准入检查 | 模型请求能否成功完成 |

**消息现在在哪里？谁负责处理它？下一步还有没有可能取消？** 带着这三个问题读，就能把 `send()`、`wakeDriver()` 和 `turn()` 串起来。



> **阅读范围**
> 依据纳米 AI《DeepSeek Harness 设计与实现》前 3 篇展示的源码。主文件是 `packages/core/agent-loop/src/agent.ts`，本篇追到调用 `step(decision)` 之前。图中绿色表示正常执行，橙色常用于改道、提前退出或取消。

## 01 按下回车后，谁接收消息？

[原文 · 01 从输入框到 followup()](https://namiai.tech/deepseek-harness/loop-01-followup/)

**打开会话**时，Host 已经通过 `ctx.agents.create()` 或 `resume()` 准备好一个 `ReactLoopAgent`。它可以处于 `idle`，此时实例存在，推理循环尚未运行。

**发送消息**时，Web Client 把 `sessionId` 和 `UserMessage` 通过 Web RPC 交给本地 Node.js Host。Host 用 `ctx.agents.get(sessionId)` 找到已有实例，调用 `agent.followup(input)`。反方向的 Session-follow 流负责把状态和输出送回界面。

![](media/a85ba949116928f236a56b99.png)

### 怎么选 followup、steer 和 inject？

假设 Agent 正在排查测试失败，接下来又收到一条输入。选入口时，先判断它应该在哪个边界生效。

| 输入意图 | 入口 | 默认投递位置 | 请求唤醒 |
| --- | --- | --- | --- |
| 「查完之后，再写一份修复建议」 | `followup()` | `next-turn`，下一回合 | 是 |
| 「先别改文件，只分析日志」 | `steer()` | `next-step`，当前回合的下一步 | 是 |
| 后台补充一段构建日志，供后续使用 | `inject()` | `next-step` | 否 |

这些例子描述调用方的意图。普通对话框发送默认走 `followup()`，框架不会按句意自动选择这三个 API。

![](media/495b9fac75a4fa1ae43fcd8f.png)

> **图里的 followup() 绕过了「Wake driver?」，它还会唤醒吗？**
> 会请求唤醒。菱形用来区分同一回合内的 `steer()` 和 `inject()`。`followup()` 已经把第三个参数固定为 `true`。调用顺序是 **`followup()` → `send()` → 收件箱写入成功 → `wakeDriver()`**。能否启动新循环还要看实例状态。

## 02 已经有循环在跑，还要唤醒吗？

[原文 · 02 从 send() 到 kick()](https://namiai.tech/deepseek-harness/loop-02-wake-driver/)

### send() 先把消息放到正确的队列

`send(message, target, wakeup)` 先确定最终投递位置，再用 `inbox.splice()` 把消息追加到队尾。Session 同步记录 `agent/inbox/spliced` 事件，内存队列随之更新。到这里，即使 `wakeup` 为 `false`，消息也已经入队。

![](media/e378572e16221e46faf42e0b.png)

**为什么取消时要改道？** 假设刚按下停止，旧回合正在清理，这时又收到一条 `steer()`。按默认规则，它要等旧回合的下一步，但那一步可能永远不会发生。

当输入要求唤醒、阶段非 `idle`、当前阶段的信号又已取消时，`wakingAfterAbort` 才为真。此时把消息改投 `next-turn`，并把这个标志传给 `wakeDriver()`。`inject()` 的 `wakeup` 为假，不会触发这次改道。

### wakeDriver() 决定谁获得运行权

同一个 Agent 实例只允许一个驱动循环运行。先检查实例是否已销毁，再看当前阶段。

| 收到唤醒请求时 | 处理方式 |
| --- | --- |
| `lifetimeSignal.aborted` | 实例生命周期已结束，直接返回 |
| `idle` | 同步切换到 `running`，随后异步启动 `kick()` |
| 正常 `running` | 直接返回，已有循环会在合适的边界检查队列 |
| `maintenance` 或取消收尾时收到唤醒请求 | 若原因不是 `disposed`，设置 `wakeRequested = true`，留给收尾逻辑处理 |

![](media/861133a0c7569079dff25c7f.png)

这里的顺序很重要。先同步占用运行权，紧接着到达的第二条消息就能看到 `running`。它仍可入队，但不会再开一个循环同时改写同一份 Session。

启动时创建的 `AbortController` 负责本次运行的取消。`activityDone` 保存本次工作的完成 Promise，供 `whenIdle()` 等待。`withInitiator()` 标记异步调用的发起者，Web RPC 无需等待整轮推理结束。

### kick() 怎样防止收尾时漏掉新消息？

`kick()` 反复执行 `while (await this.turn()) {}`。返回 `true` 就再跑一轮，返回 `false` 或抛出异常都会进入收尾逻辑。

![](media/9b3f12bdef038145262f235c.png)

回到刚才的 `steer()`。改投下一回合只解决了「消息放在哪里」，还需要有人重新启动循环。旧循环进入 `finally` 时，如果阶段仍为 `running`，就先保存回合号和唤醒标志，切回 `idle`，再检查两个条件。

- `wakeRequested` 表示收尾时有人请求再次唤醒。
- `inbox.hasPending` 表示此刻确实还有消息等待处理。

两者都为真，才再次调用 `wakeDriver()`。这样既避免新旧循环重叠，也避免队列已经清空时空跑。

## 03 回合已经开始，为什么可能一次模型都没调？

[原文 · 03 turn() 的前半段](https://namiai.tech/deepseek-harness/loop-03-turn-head/)

**Turn 是一整个回合，Step 是回合内的一次执行步骤。** 一个回合可以包含多个步骤，也可能在第一步开始前就结束。

1. **建立回合边界。** `turn()` 确认处于 `running`，检查取消信号，计算新回合号。先写 `turn/start`，成功后再更新 `phase.turn`，初始目标为 `next-turn`。
2. **准备候选步骤。** 每次进入步循环先检查取消信号，再计算 `step = phase.step + 1`。首步此时的候选值是 1，`phase.step` 仍是 0。
3. **等待准入结果。** `preStep()` 认领消息，锁定模型配置，组装工具集和系统提示词，让 `agent/pre-step` 插件处理提案，最后交回 `decision`。

![](media/75658ded5b7c5917deff8b8f.png)

看首步能否开始，按顺序读这三条路径。

| 结果 | 事件与资源处理 |
| --- | --- |
| 插件返回 `reject` | 回合记为 `blocked`。`preStep()` 已释放 `toolSet` |
| 返回 `enter`，但首步消息为空 | 回合记为 `completed`。内层 `finally` 释放 `decision.toolSet` |
| 通过检查且未取消 | 写入 `step/start`，更新 `phase.step`，进入 `step(decision)` |

前两条路径都返回 `false`，外层 `finally` 写入 `turn/end`。因此，日志里只有回合开始和结束、没有步骤开始，可能是正常的提前退出。

> **为什么图中还单独画了 break？**
> 如果已经有 `turnEnds` 且消息为空，就退出步循环并保留已有结束原因。首步时 `turnEnds` 初始为 `null`，所以还要继续判断「首步且为空」，两处逻辑不能合并。

## 补充 为什么要反复检查取消信号？

`wakeup` 是一次投递是否请求唤醒的布尔值。`wakeRequested` 记录收尾后是否需要再尝试唤醒。**`phase.abort.signal` 才是本次运行读取的取消信号**，它和负责整个实例生命周期的 `lifetimeSignal` 作用范围不同。

调用 `abort(reason)` 后，信号会保持已取消状态。代码运行到 [signal.throwIfAborted()](https://developer.mozilla.org/zh-CN/docs/Web/API/AbortSignal/throwIfAborted) 时，如果已经取消就抛出 `signal.reason`，否则继续执行。下一次从空闲状态启动时会创建新的控制器。

![](media/0329a17ac9eb837f2086fb7f.png)

- **写入 `turn/start` 前**，避免为已取消的运行开启新回合。
- **每轮 `preStep()` 前**，避免继续认领消息、准备工具。第一次看起来离上一处很近，但后续每一步还会回到这里。
- **准入通过、写入 `step/start` 前**，检查等待期间有没有新的取消请求。之前检查通过，只说明当时未取消。

### 在 await preStep() 期间点击停止

![](media/6cad8fc93665a3e50ed5972d.png)

沿图的上下两行读。Agent 已经通过第二处检查，正在等待插件。此时用户点击停止，控制器收到取消请求。假设 `preStep()` 仍正常返回 `enter`，消息也非空，第三处检查就会抛出取消原因，转入清理，本步不会写入 `step/start` 或调用模型。

> **写自己的 Agent 时**
> 检查点能够拦住后续工作。要让正在等待的操作也能尽早结束，还要把信号传给支持取消的 API，例如 [`fetch(url, { signal })`](https://developer.mozilla.org/en-US/docs/Web/API/AbortSignal)。仅在 `await` 后检查，通常要等这次操作结束才能响应。

## 复习时先想一想

> **连续两次普通发送，会创建两个并行的 kick() 吗？**
> 同一实例不会。两条消息各自入队，第一次同步占用运行权后，第二次唤醒看到正常的 `running` 就返回。

> **看到 turn/start 和 turn/end，却没有 step/start，先查什么？**
> 先看回合结束原因，再查插件是否拒绝、首步消息是否被移除或改写为空，以及正式开始前是否收到了取消信号。

> **按下停止后立刻发来一条 steer()，如何避免它被遗留？**
> 在旧阶段已取消且尚未退出时，`send()` 把消息改投下一回合。若不是永久销毁，记录延迟唤醒请求。收尾切回空闲后，有请求且仍有待处理消息，才重新启动。

### 下一篇要追的问题

`preStep()` 在哪一刻认领消息？如果插件改写消息或拒绝提案，哪些内容已经进了 Session，哪些资源需要释放？
