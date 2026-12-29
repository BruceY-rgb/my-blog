---
title: Agent 的一轮执行与工具循环
date: 2026-12-29
legacyPath: notes/openintelligentui-agent-loop
topic: 智能体交互
published: true
---

从 [OpenIntelligentUI：从提问到交互答案](/my-blog/notes/openintelligentui/) 进入这篇。阅读时分清三个单位：**线程**是一段对话；**用户轮次**由一条新的用户消息标识；**模型步**是主模型的一次推理。同一线程里可以有多轮，同一轮里可以有多个模型步。Jev 选的是这一轮的呈现方式，而不是每一步该执行哪个工具。

## ① 先看装配：这里没有手写的 while 循环

打开 [main.py](https://github.com/CopilotKit/OpenIntelligentUI/blob/8391a94c1c3939c679e40ddd7bfc08a9ef690e70/apps/agent/main.py#L34-L76)。模块加载时，`create_deep_agent` 把模型、工具、中间件、技能后端、系统提示和检查点存储组合成一张 LangGraph 图；FastAPI 的 `/` 暴露这张图。**图在服务启动时构建，不是每来一个问题就重新创建。** 请求到来后，模型调用、工具结果回填、继续推理或结束的通用循环由框架执行。项目自己的决策主要在中间件和工具契约里。

## LangGraph 本体：状态、节点、边和检查点

这里有两张容易混淆的图：上一张架构图画的是浏览器、Next.js 和 Python 之间的请求路径；下面这张只画 **Python 进程内部编译出来的 Agent**。图直接来自桌面仓库 `main.agent.get_graph().draw_mermaid()`，并非按 README 猜测。虚线是允许的条件跳转，不代表每次都会经过。

```mermaid
---
config:
  flowchart:
    curve: linear
---
graph TD;
	__start__([<p>__start__</p>]):::first
	model(model)
	tools(tools)
	SkillsMiddleware\2ebefore_agent(SkillsMiddleware.before_agent)
	SummarizationMiddleware\2ebefore_model(SummarizationMiddleware.before_model)
	PatchToolCallsMiddleware\2ebefore_agent(PatchToolCallsMiddleware.before_agent)
	CopilotKitMiddleware\2ebefore_agent(CopilotKitMiddleware.before_agent)
	CopilotKitMiddleware\2eafter_model(CopilotKitMiddleware.after_model)
	CopilotKitMiddleware\2eafter_agent(CopilotKitMiddleware.after_agent)
	JevVisualizationMiddleware\2ebefore_agent(JevVisualizationMiddleware.before_agent)
	__end__([<p>__end__</p>]):::last
	CopilotKitMiddleware\2eafter_model -.-> CopilotKitMiddleware\2eafter_agent;
	CopilotKitMiddleware\2eafter_model -.-> SummarizationMiddleware\2ebefore_model;
	CopilotKitMiddleware\2eafter_model -.-> tools;
	CopilotKitMiddleware\2ebefore_agent --> JevVisualizationMiddleware\2ebefore_agent;
	JevVisualizationMiddleware\2ebefore_agent --> SummarizationMiddleware\2ebefore_model;
	PatchToolCallsMiddleware\2ebefore_agent --> CopilotKitMiddleware\2ebefore_agent;
	SkillsMiddleware\2ebefore_agent --> PatchToolCallsMiddleware\2ebefore_agent;
	SummarizationMiddleware\2ebefore_model --> model;
	__start__ --> SkillsMiddleware\2ebefore_agent;
	model --> CopilotKitMiddleware\2eafter_model;
	tools -.-> SummarizationMiddleware\2ebefore_model;
	CopilotKitMiddleware\2eafter_agent --> __end__;
	classDef default fill:#f2f0ff,line-height:1.2
	classDef first fill-opacity:0
	classDef last fill:#bfb6fc
```

**图是谁定义的？** 应用在 `main.py:36` 调 `create_deep_agent`；已安装的 `deepagents/graph.py:188` 调 LangChain 的 `create_agent`；`langchain/agents/factory.py` 将模型、工具和中间件钩子接成 StateGraph 并 `compile`。版本：Deep Agents 0.3.3、LangChain 1.2.0、LangGraph 1.0.7。三条渲染路径不是三条 LangGraph 边，Jev 把选择写进状态，在模型调用前据此过滤工具。

| 图的部件 | 这个项目中的具体含义 |
|---|---|
| State（共享状态） | `messages` 保存对话及工具消息，按消息 ID 合并；`visualization_turn` / `visualization_decision` 保存轮次和路由；还有 `files`、`todos`、`skills_metadata`、`copilotkit` 等通道。节点通常只返回需更新的字段。 |
| Node（执行节点） | `model` 产出 AIMessage；`tools` 运行后端工具。`before_agent`、`before_model`、`after_model`、`after_agent` 钩子也形成节点。`wrap_model_call` 是包裹模型调用的逻辑，不另占一格。 |
| Edge（控制流） | 实线指定顺序；条件边读取最新 AI 消息、工具结果和控制标志，决定运行工具、再问模型，或退出。Jev 不负责调度这个循环。 |
| Checkpointer（恢复位置） | `BoundedMemorySaver` 按内部 thread ID 保存图执行的检查点。下一次运行可以接续同一线程，但共享线程不意味着重跑同一条边，也不保存浏览器 DOM。 |

**沿图走一遍。** 入口依次经过 Skills、PatchToolCalls、CopilotKit、Jev 四个 `before_agent` 节点。进入模型步前经过 Summarization（检查是否需要压缩，不代表每次都摘要）。模型返回后经过 CopilotKit 的 `after_model`，再看三种情况：

1. **有未处理的后端调用**：条件边按待执行调用分派给 `tools`，结果写回状态，再经 `before_model` 回到 `model`，不绕回 Jev。例：`manage_todos` 返回 `Command(update=...)`，同时写入 `todos` 和携带 `tool_call_id` 的 `ToolMessage`。前者是业务状态，后者告诉模型哪次调用已完成。
2. **前端注册的 action**：CopilotKit 按本轮 `copilotkit.actions` 的名称识别前端调用，把它暂存到 `intercepted_tool_calls`，只留下后端调用给工具节点。退出前 `after_agent` 再按原消息 ID 恢复调用。这解释了为什么 Python 不会试图执行浏览器控件。不要据此把所有 UI 工具都归类为前端 action：以运行时实际注册方式为准。
3. **没有待执行工作**：普通文本回答不经过 `tools`，直接经 `after_agent` 到 END。另有一条直接返回模型前置节点的条件边，例如 AI 消息带调用、但这些调用已经有结果且还需继续推理时；它并非每轮固定多问一次模型。

**复现图，不调用模型：** 在桌面仓库的 `apps/agent` 下运行：

```bash
.venv/bin/python -c 'from main import agent; print(agent.get_graph().draw_mermaid())'
```

**检查理解：** 用户问“做表格”时，图会不会多出一个 `table` 节点？不会。编译好的拓扑不变；变化的是状态、可用工具和本轮实际经过的边。

## ② 消息怎样成为一次图运行？

- [Next.js POST 入口](https://github.com/CopilotKit/OpenIntelligentUI/blob/8391a94c1c3939c679e40ddd7bfc08a9ef690e70/apps/app/src/app/api/copilotkit/route.ts#L40-L77) 检查凭据头、按配置限流，再为**当前请求**构造 CopilotRuntime。[运行时配置](https://github.com/CopilotKit/OpenIntelligentUI/blob/8391a94c1c3939c679e40ddd7bfc08a9ef690e70/apps/app/src/lib/copilotkit-runtime-options.ts) 把默认 Agent 指向 Python HTTP 端点，打开 A2UI 工具注入与 `openGenerativeUI`。所以你在 Python 的 `tools=[...]` 列表里找不到所有 UI 工具。
- [Python 凭据与线程适配](https://github.com/CopilotKit/OpenIntelligentUI/blob/8391a94c1c3939c679e40ddd7bfc08a9ef690e70/apps/agent/src/credentials.py#L54-L97) 把访问者凭据放入请求上下文，移除敏感头，结束时还原上下文。`CredentialScopedAgent.run` 将客户端 thread ID 转为内部隔离 ID 再运行图，对外发事件时换回原 ID。**线程隔离不是给每个访问者复制一套 Agent。**

## ③ Jev 何时介入？它看到了什么？

[入口 `abefore_agent`](https://github.com/CopilotKit/OpenIntelligentUI/blob/8391a94c1c3939c679e40ddd7bfc08a9ef690e70/apps/agent/src/visualization_router.py#L214-L238) 在主模型行动前调用 [`routing_input`](https://github.com/CopilotKit/OpenIntelligentUI/blob/8391a94c1c3939c679e40ddd7bfc08a9ef690e70/apps/agent/src/visualization_router.py#L91-L113)。它寻找最新 human 消息，用消息 ID 标识本轮；没有 ID 时才用截至这条消息的历史计算哈希。若线程状态里已有相同 `visualization_turn` 和决定，就跳过分类。否则，只抽取最近四条非空 human/ai 文本，每条最多 6,000 字符；系统提示和原始工具消息不送给 Jev。

Jev 回答一个选择题。[校验与映射](https://github.com/CopilotKit/OpenIntelligentUI/blob/8391a94c1c3939c679e40ddd7bfc08a9ef690e70/apps/agent/src/visualization_router.py#L53-L75)检查选项、置信度与概率范围，再由代码把 `text → text`、`table → a2ui`、其他合法类型 `→ open_generative_ui`。结果记入 `visualization_decision`。例如选择 `calculator` 时，渲染器是从该值推导出来的，不是让模型再猜一次。超时、非法选项或提供方失败会报错，不伪装成路由成功。

## ④ 主模型每走一步，能用哪些工具？

[`routed_request`](https://github.com/CopilotKit/OpenIntelligentUI/blob/8391a94c1c3939c679e40ddd7bfc08a9ef690e70/apps/agent/src/visualization_router.py#L181-L211) 是关键：它不改写历史消息，而是**替换本次模型请求的工具列表和系统提示**。文字路径拿不到渲染工具；表格路径只留下可用的 A2UI 渲染工具；自定义 UI 路径保留 `generateSandboxedUi`。其他数据和状态工具不因为选了某个渲染器就消失。提示也随之变化：表格需提供列、等宽数据行和来源；地图另有底图和归属要求。若缺数据，模型可以澄清，不必硬画。

[模型适配](https://github.com/CopilotKit/OpenIntelligentUI/blob/8391a94c1c3939c679e40ddd7bfc08a9ef690e70/apps/agent/src/model.py)负责使用本请求的模型凭据；[兼容层](https://github.com/CopilotKit/OpenIntelligentUI/blob/8391a94c1c3939c679e40ddd7bfc08a9ef690e70/apps/agent/src/anthropic_compat.py)处理系统消息顺序等供应商格式差异。[技能后端](https://github.com/CopilotKit/OpenIntelligentUI/blob/8391a94c1c3939c679e40ddd7bfc08a9ef690e70/apps/agent/src/skill_backend.py)将三份随包指南挂在只读 `/skills/`，临时文件留在线程状态。这些指南教模型怎样实现复杂效果，不是三个依次运行的子 Agent。

## ⑤ 跟一次具体运行：做一个分账器

下面是依据代码契约推演的一条**可能路径**，不是线上调用日志。

| 时刻 | 谁执行什么 | 此时不发生什么 |
|---|---|---|
| 用户：「360 元、4 人、小费 10%，做个可调的分账器」 | 新消息触发分类；假设 Jev 选 `calculator`。主模型拿到该选择、工具及上下文。 | Jev 不负责算账，也不写 HTML。 |
| 主模型决定行动 | 可直接发出 `generateSandboxedUi` 调用。若任务需要先查数据，则先发后端工具调用，框架把结果作为工具消息交回主模型，再决定下一步。 | 不强制先调用 `plan_visualization`；分账所需数据已给齐，也不需要查询样例 CSV。 |
| 生成工具参数 | 先给高度、占位提示，再给 CSS、HTML、函数和执行表达式。运行时将生成进度转成 `open-generative-ui` 活动；[前端字段契约](https://github.com/CopilotKit/OpenIntelligentUI/blob/8391a94c1c3939c679e40ddd7bfc08a9ef690e70/apps/app/src/components/generative-ui/open-generative-ui/schema.ts)能看到 `cssComplete` 等完成标志。 | Python 不执行这段界面 JavaScript；浏览器也不是等整条聊天结束才开始显示。 |
| 渲染与收尾 | [renderer](https://github.com/CopilotKit/OpenIntelligentUI/blob/8391a94c1c3939c679e40ddd7bfc08a9ef690e70/apps/app/src/components/generative-ui/open-generative-ui/renderer.tsx)先占位、再渐进预览，最终在隔离 iframe 中运行界面。工具完成后，主模型可按需要说明结果或结束；[系统提示](https://github.com/CopilotKit/OpenIntelligentUI/blob/8391a94c1c3939c679e40ddd7bfc08a9ef690e70/apps/agent/src/prompt.py)明确 `UI generated` 表示已生成，不要重复搭建。 | 「一个工具调用完成」不等于「必须再渲染一次」。 |
| 用户把人数从 4 改为 6 | iframe 本地计算：`360 × 1.1 / 6 = 66` 元/人。不增加消息，不调用 Jev 或主模型。 | 后端不会自动知道人数变成 6。 |
| 用户点击「按现在的人数继续比较」 | 控件应显式提交含 6 人的文本。[宿主桥](https://github.com/CopilotKit/OpenIntelligentUI/blob/8391a94c1c3939c679e40ddd7bfc08a9ef690e70/apps/app/src/lib/sandbox/prompt-bridge.tsx)校验后，以新 UUID 添加 user 消息，调用 `runAgent`，并监听 `RUN_ERROR`。同一线程进入新一轮，Jev 重新判断形式。 | 不会把整个 iframe 状态上传，也不会就地改写上一个分账器。 |

## ⑥ 什么会记住，什么会丢？

线程的消息和路由决定可通过 LangGraph 检查点续用。[BoundedMemorySaver.put](https://github.com/CopilotKit/OpenIntelligentUI/blob/8391a94c1c3939c679e40ddd7bfc08a9ef690e70/apps/agent/src/bounded_memory_saver.py)最多保留 200 个线程：每次写入把该线程移到队尾，超额淘汰队首。它不是持久数据库；进程重启会丢失。浏览器控件状态、请求凭据和图检查点是三个不同的存放位置，不要把它们统称为「Agent 记忆」。

## 自己验证：同一线程为什么有时重路由、有时不会？

```bash
cd ~/Desktop/OpenIntelligentUI/apps/agent
uv run --frozen --group dev pytest -q tests/test_visualization_router.py
```

本次在提交 `8391a94` 实跑：**21 项通过**。最值得读的是[真实图＋替身模型的测试](https://github.com/CopilotKit/OpenIntelligentUI/blob/8391a94c1c3939c679e40ddd7bfc08a9ef690e70/apps/agent/tests/test_visualization_router.py)：第一次输入消息 `one`，分类调用数为 1；用同一线程和空消息继续运行，仍是 1；输入新消息 `two` 后变为 2。另一个断言检查真正绑定给模型的工具：自定义 UI 路径有 `generateSandboxedUi`，没有 `render_a2ui`。这验证了路由复用与工具过滤，**不代表已验证线上模型或浏览器渲染**。
