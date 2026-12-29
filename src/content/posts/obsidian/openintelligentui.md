---
title: OpenIntelligentUI：从提问到交互答案
date: 2026-12-29
legacyPath: notes/openintelligentui
topic: 智能体交互
published: true
---

如果你问「四个人吃饭怎么分账」，普通聊天会给出一个数字。OpenIntelligentUI 可以交付一个分账器：改变人数、小费或总金额，结果随之更新。**它生成的是本次对话的可操作答案，不是要部署和长期维护的独立应用。**



**深入 Agent：** [Agent 的一轮执行与工具循环](/my-blog/notes/openintelligentui-agent-loop/)（用分账器追踪一次完整请求）。

## 从四个演示看懂三种输出

| 演示 | 为什么选这种界面 | 读演示时注意 |
|---|---|---|
| 飞机姿态 | 拖动俯仰、横滚、偏航，直接观察各轴旋转；比读三个定义更直观 | 属于生成式交互图，不是飞行模拟引擎 |
| 套餐比较 | 核对精确数值用原生表格；追问「画成图」时再生成图表 | 两轮可走不同渲染路径，示例价格不代表实时报价 |
| 分账器 | 公式配上输入控件，可以反复试不同人数 | 调整数字在浏览器内计算，不必每次问模型 |
| 海岸行程 | Leaflet 地图把地点、照片和停靠顺序联系起来 | USGS 底图是真实地图，站间连线不是经核验的驾车路线 |

简单问题还有一种更简单的选择：**不画 UI，直接回复文字**。启动页的建议会真正发起 Agent 请求；发布视频展示的是可能效果，不是每次返回的固定模板。

## 顺着一次「表格 → 图表」追问读架构

1. **传输：把新问题送到后端。** 浏览器中的 CopilotKit 聊天组件提交消息。Next.js 的 `/api/copilotkit` 是运行时入口，通过 `LangGraphHttpAgent` 对接 FastAPI 上的 Python Deep Agent。AG-UI 承载运行事件，不负责决定画什么。
2. **路由：决定用什么形式回答。** `JevVisualizationMiddleware` 取最近至多四条用户／助手文本，让 Jev 返回受约束的可视化类型。程序从类型推导渲染器并过滤渲染工具。因此「表格」不会同时配上「画布渲染器」。决定随消息 ID 存入线程，同一轮工具续跑复用，下一条追问重新判断。
3. **生成：在选定范围内作答。** Deep Agent 组合主模型、提示词、技能和可用工具。Jev 选表格时，主模型给出行列等结构化数据，前端的 A2UI Table 负责展示；选图表时，主模型可以调用 `generateSandboxedUi` 生成定制界面。Jev 不写图表代码，主模型也不是任意挑选渲染器。
4. **显示：不等完整代码到齐才反馈。** 自定义 UI 按 `initialHeight → placeholderMessages → css → html → jsFunctions → jsExpressions` 流入运行时，转换成活动消息。浏览器先占位，CSS 就绪后逐步预览，最后初始化 Websandbox iframe。原生表格不需要走这套脚本执行流程。
5. **交互：区分本地操作与下一轮提问。** 改滑块只改变当前 iframe。若点「按这个人数继续比较」，界面需显式把人数放进 `sendPrompt({text})`，由宿主验证后再发起对话。旧分账器仍是独立产物；下一次生成不会跨 iframe 修改旧 DOM。

## 哪些设计值得借鉴？

- **固定结构用组件，自由布局才用代码。** 表格有表头、来源标记和行宽校验；图表、地图、模拟器需要更灵活的表达能力，才付出代码生成和隔离执行的复杂度。
- **界面状态不等于对话记忆。** iframe 无同源宿主访问权限；宿主只提供受校验的能力，如提交追问、打开 HTTPS 链接。后端检查点也是有界进程内存（最多 200 个线程），不应当作持久数据库。
- **会展示不等于有数据。** `query_data` 返回带来源的样例 CSV，并不按自然语言查询执行过滤。地图瓦片、照片、示例价格各有不同来源，需要分别判断。
- **MCP 是旁路，不是必经网关。** `apps/mcp` 可向其他宿主提供技能、提示模板及 HTML 拼装工具；返回 HTML 文本并不等于已经显示页面，隔离渲染仍由接入方负责。

## 源码阅读顺序与自测

以下链接固定到本次核对的提交 `8391a94`（2026-11-27 静态阅读，未运行在线模型）。

1. [Next.js 请求入口](https://github.com/CopilotKit/OpenIntelligentUI/blob/8391a94c1c3939c679e40ddd7bfc08a9ef690e70/apps/app/src/app/api/copilotkit/route.ts) → [Python Agent 组装](https://github.com/CopilotKit/OpenIntelligentUI/blob/8391a94c1c3939c679e40ddd7bfc08a9ef690e70/apps/agent/main.py)：找出 HTTP 适配层与 Agent 中间件的分界。
2. [Jev 路由](https://github.com/CopilotKit/OpenIntelligentUI/blob/8391a94c1c3939c679e40ddd7bfc08a9ef690e70/apps/agent/src/visualization_router.py)：先读 `routing_input`，再读 `routed_request`。自测：为什么同一轮工具继续执行不必重新选图？
3. [浏览器渲染器](https://github.com/CopilotKit/OpenIntelligentUI/tree/8391a94c1c3939c679e40ddd7bfc08a9ef690e70/apps/app/src/components/generative-ui/open-generative-ui) → [宿主桥](https://github.com/CopilotKit/OpenIntelligentUI/tree/8391a94c1c3939c679e40ddd7bfc08a9ef690e70/apps/app/src/lib/sandbox)：自测：怎样让下一轮模型知道滑块的最终值？为什么不自动同步所有控件？
4. [演示视频与本地启动](https://github.com/CopilotKit/OpenIntelligentUI/blob/8391a94c1c3939c679e40ddd7bfc08a9ef690e70/README.md#demo-scenes) · [架构说明](https://github.com/CopilotKit/OpenIntelligentUI/blob/8391a94c1c3939c679e40ddd7bfc08a9ef690e70/docs/architecture.md) · [路由契约](https://github.com/CopilotKit/OpenIntelligentUI/blob/8391a94c1c3939c679e40ddd7bfc08a9ef690e70/docs/visualization-routing.md)。复现可先按 README 启动并配置主模型与 Jev 两套凭据，再试「比较三个方案，用表格」→「改成柱状图」；观察是否新增一条答案，而不是覆盖前一张表。
