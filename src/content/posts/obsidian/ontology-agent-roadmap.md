---
title: Ontology 自动生成 Agent 学习路线图
date: 2026-12-29
legacyPath: notes/ontology-agent-roadmap
topic: 本体研究
published: true
---

只读资料，保证不了准确性。准确性来自三件事：能验证的全部用数据验证，不能验证的用评测集度量，证据不足时拒答并交给人。这份路线图按这个思路安排：每个阶段都有必读资料、一个用公开数据集做的练习和一条过关标准。

## “保证准确”指什么

Ontology 里的内容分三类，能保证的程度不同。设计 agent 时最重要的一步，就是不把三类混在一起。

| 类别 | 例子 | 怎么保证 | 能承诺什么 |
| --- | --- | --- | --- |
| 结构事实 | 主键唯一、关系能连上、指标能编译 | 在全量数据上直接检查 | 对当前这批数据成立；数据变了要重查 |
| 语义判断 | 这张表代表“客户”、两列是同一概念 | 用标准答案集度量，低置信度时拒答 | 一个有误差范围的准确率，不是 100% |
| 业务决定 | “活跃客户”按 30 天还是 90 天算 | 由负责人确认，并记录依据 | 有人负责、可追溯；机器不能代答 |

检查通过不等于语义正确。两列数据完全重合，也可能只是碰巧都是 1 到 100 的编号。所以结构检查和语义判断要分别记录证据，不能合成一个分数。

## 全景：agent 的组成和对应阶段

*Diagram: 证据不足的内容交给人，不直接发布 (目标 agent 的组成和对应的学习阶段)*

+ 评测 · 阶段 6 · 用标准答案给下面每一步单独打分
+ 收集证据 · 数据表、业务文档、历史查询、看板定义
+ 推断结构 · 阶段 2 · 找出主键和关系的候选，用数据实测
+ 生成语义 · 阶段 3、4 · LLM 命名、归并概念，起草关系和指标
+ 验证与拒答 · 阶段 5 · 查唯一性和覆盖率，试跑指标和业务问题
+ 人工审阅 · 阶段 7 · 只看有歧义的和业务口径
+ 发布与更新 · 阶段 7 · 保留稳定 ID、版本、证据和人工决定
+ 基础 · 阶段 0、1：本体概念、数据粒度、关系基数、指标定义
+ 收集证据 → 推断结构 · 阶段 2
+ 推断结构 · 阶段 2 → 生成语义 · 阶段 3、4
+ 生成语义 · 阶段 3、4 → 验证与拒答 · 阶段 5
+ 验证与拒答 · 阶段 5 → 发布与更新 · 阶段 7: 证据充分
+ 验证与拒答 · 阶段 5 → 人工审阅 · 阶段 7: 证据不足
+ 人工审阅 · 阶段 7 → 生成语义 · 阶段 3、4: 退回修改
+ 人工审阅 · 阶段 7 → 发布与更新 · 阶段 7: 确认

主线从上到下走一遍，每一步都能单独学、单独测。

## 路线总览

按顺序走，没过关就不进下一阶段。表里的数字是建议的起步目标，不是行业标准；第一次跑出基线后再调整。

| 阶段 | 要回答的问题 | 产出 | 过关标准 |
| --- | --- | --- | --- |
| 0 本体基础 | 什么算一个好的 Ontology | 手工建的 Chinook 本体 | 10 个业务问题都能在模型里找到答案路径 |
| 1 数据建模与语义层 | 指标为什么会算错 | 一组“算错”和“算对”的 SQL | 能预测并解释每一次重复计数 |
| 2 结构推断 | 主键和关系怎么找 | 主外键推断程序 | 标为“已验证”的关系，精确率不低于 98% |
| 3 语义理解 | 表和列代表什么 | 概念识别与归并程序 | 比只看列名的基线明显更好 |
| 4 Agent 流程 | 怎么把前面的能力串起来 | 第一版端到端 agent | 中途失败能续跑，每个结论都有证据 |
| 5 验证与拒答 | 什么时候该说“不确定” | 验证门和置信度校准 | 自动通过的部分，错误率低于事先定好的上限 |
| 6 评测 | 怎么证明新版更好 | 可重复运行的评测集 | 能发现故意注入的错误 |
| 7 审阅与演进 | 数据变了怎么办 | 审阅和增量更新流程 | 更新后，人工决定一条不丢 |

## 阶段 0：本体基础

先学会手工建一个好的，才能判断机器建得对不对。Ontology 有两种常见含义：学术和 OntoBricks 用的是 OWL 这类形式化本体，Palantir 用的是“对象、链接、动作”的业务模型。两种都要懂，后面的资料会交替出现。

**必读**

- [ ] [Ontology Development 101](https://protege.stanford.edu/publications/ontology_development/ontology101-noy-mcguinness.html)：重点看第 1 步的“能力问题”，也就是先列出模型必须能回答的问题
- [ ] [Palantir 设计最佳实践](https://www.palantir.com/docs/foundry/ontology/ontology-best-practices)：按现实世界建模，不照搬源系统的表
- [ ] [Palantir 反模式](https://www.palantir.com/docs/foundry/ontology/ontology-anti-patterns)：8 种常见错误，以后可以改写成自动检查
- [ ] [OOPS! 缺陷目录](https://oops.linkeddata.es/catalogue.jsp)：41 种本体缺陷，带严重程度

**选读**：[OWL 2 入门](https://www.w3.org/TR/owl2-primer/)、[SHACL](https://www.w3.org/TR/shacl/)（用来写数据约束）、[Palantir 结构指南](https://www.palantir.com/docs/foundry/ontology/ontology-structural-guidance)

**练习**：给 [Chinook 数据库](https://github.com/lerocha/chinook-database)（一个音乐商店）手工建本体。先写 10 个业务问题，再定对象、主键、关系和指标，最后用反模式清单自查。

**过关**：10 个问题都能在模型里指出答案路径，并能说清每个对象“一行代表什么”。

## 阶段 1：数据建模与语义层

SQL 能跑通，数字也可能是错的。常见原因是粒度或关系基数搞错了。

**必读**

- [ ] [Kimball 维度建模技术](https://www.kimballgroup.com/data-warehouse-business-intelligence-resources/kimball-techniques/dimensional-modeling-techniques/)：重点看粒度、事实表和维度表、缓慢变化维
- [ ] [dbt 的连接规则](https://docs.getdbt.com/docs/build/join-logic)：哪些键类型之间允许连接，哪些会造成重复计数
- [ ] [dbt 指标定义](https://docs.getdbt.com/docs/build/metrics-overview)：简单、比率、累计、派生指标的区别
- [ ] [Databricks 指标视图的关系](https://docs.databricks.com/aws/en/uc-semantics/metric-views/relationships)：基数只是声明，系统不核对数据

**练习**：用 DuckDB 的 [TPC-DS 扩展](https://duckdb.org/docs/stable/core_extensions/tpcds)生成数据，故意写出三种错误：一对多连接后求和、两张事实表直接相连、对比率再求平均。然后逐个改对。

**过关**：看到一个连接，不跑 SQL 就能判断结果会不会放大，以及为什么。

## 阶段 2：结构推断

后面的步骤都建立在这一步上，关系错了，跨表指标就会错。近期几篇论文的做法相近：统计方法找候选，LLM 判断语义，确定性检查把关。

[DBAutoDoc](https://arxiv.org/html/2603.23050v1) 的消融实验很能说明问题。在去掉键声明的 AdventureWorks 上，单靠统计提出的外键，76 条里只有 15 条正确；LLM 提出的 84 条里有 75 条正确。但加上确定性流程后，整体 F1 又比只用 LLM 高 23 分。这些是作者自报的单一数据库结果。

**必读**

- [ ] [关系数据画像综述](https://hpi.de/oldsite/fileadmin/user_upload/fachgebiete/naumann/publications/2015/dataprofiling_main.pdf)：唯一列组合、函数依赖、包含依赖，是主外键推断的理论基础
- [ ] [Auto-BI](https://arxiv.org/abs/2306.12515)：先逐对预测连接，再从整张关系图做全局优化
- [ ] [DBAutoDoc](https://arxiv.org/abs/2603.23050)：从没有文档、没有键声明的数据库反推结构，[代码公开](https://github.com/MemberJunction/MJ/tree/next/packages/DBAutoDoc)
- [ ] [LLM-FK](https://arxiv.org/abs/2603.07278)：四个 agent 分工做剪枝、补充领域知识、推理和冲突消解；自报五个数据集 F1 超过 93%
- [ ] [dbxmetagen 外键预测源码](https://github.com/databricks-industry-solutions/dbxmetagen/blob/main/src/dbxmetagen/fk_prediction.py)：先读文件开头和 `_data_overlap_decision`，看怎样排除巧合重叠和镜像表

**选读**：[HoPF](https://link.springer.com/article/10.1007/s10844-019-00562-z)（主外键一起推断）、[Scalable Join Inference](https://arxiv.org/abs/2603.04176)（用查询历史持续修正）

**练习**：写一个主外键推断程序。

1. 用 DuckDB 生成 [TPC-H](https://duckdb.org/docs/stable/core_extensions/tpch) 和 TPC-DS，隐藏所有键信息，标准答案另存。
2. 按“精确画像 → 找唯一键 → 查包含关系 → 打分 → 全局去冲突”实现第一版，不用 LLM。
3. 加入 LLM 判断，对比前后的精确率和召回率。
4. 注入真实世界的脏数据：编码丢了前导零、主数据有重复键、两列编号只是碰巧重合。

**过关**：结果分“已验证、待确认、排除”三档。已验证一档精确率不低于 98%；脏数据造成的问题要进入待确认，不能悄悄通过。

## 阶段 3：语义理解

结构告诉你表怎么连，语义告诉你它们是什么。这一步 LLM 最有用，也最容易编造，所以每个判断都要指向具体的列、样本或文档原文。

**必读**

- [ ] [RIGOR](https://arxiv.org/abs/2506.01232)：沿外键逐表生成本体，每一小块都由裁判模型和确定性校验把关。它以外键为输入，所以要先过阶段 2
- [ ] [LLMs4OL 2025 综述](https://www.tib-op.org/ojs/index.php/ocp/article/view/2913)：LLM 做本体学习的共享任务，看清哪些子任务强、哪些弱
- [ ] [Magneto](https://arxiv.org/abs/2412.08194)：小模型先召回、大模型再排序，用来判断两列是不是同一个概念
- [ ] [Splink](https://moj-analytical-services.github.io/splink/)：重点看记录链接理论，解决“两条记录是不是同一个客户”

**选读**：[从业务问题生成本体](https://arxiv.org/abs/2503.05388)、[从企业文档生成本体](https://arxiv.org/abs/2602.01276)（严格匹配的 F1 很低，正好说明单靠文本有多难）

**练习**：在阶段 2 的结果上，为每张表生成业务名称、一行的含义、每列的角色和同义词，并合并重复概念。先做一个只看列名的基线，再逐步加入样本值、统计信息和文档，看每种证据各贡献多少。

**过关**：在同一份人工标注上明显超过基线；每个结论都附证据；没有证据时输出“未知”。

## 阶段 4：Agent 流程设计

固定的步骤用代码编排，只有需要判断的地方才交给模型。一次调用生成全部内容的做法，出错后既查不到原因，也没法局部重试。

**必读**

- [ ] [Building effective agents](https://www.anthropic.com/engineering/building-effective-agents)：重点看“编排者与执行者”“评估者与优化者”两种模式
- [ ] [Writing tools for agents](https://www.anthropic.com/engineering/writing-tools-for-agents)：工具怎么设计，模型才用得对
- [ ] [OntoBricks 分阶段生成](https://github.com/databrickslabs/ontobricks/blob/master/src/agents/agent_owl_generator/staged.py)：先识别实体并由人锁定，再依次补关系、属性和公理
- [ ] [OntoBricks 映射引擎](https://github.com/databrickslabs/ontobricks/blob/master/src/agents/agent_mapping_pge/engine.py)：规划、生成、评估三个角色，以及失败后退回哪一层
- [ ] [Fabric 本体 agent](https://learn.microsoft.com/en-us/fabric/iq/ontology/how-to-use-ontology-agent)：发现、起草、校验、应用四步，默认只读

**选读**：[Palantir AIP Architect](https://www.palantir.com/docs/foundry/solution-designer/aip-architect)、[Palantir AI FDE 模式](https://www.palantir.com/docs/foundry/ai-fde/modes-and-capabilities)、[Snowflake Autopilot](https://docs.snowflake.com/en/user-guide/views-semantic/autopilot)（从已有 SQL 和看板中取证据）

**练习**：把阶段 2 和 3 串成 agent。工具至少包括：看表结构、画像、测连接覆盖率、试跑指标、向人提问。每一步都存检查点。

**过关**：中途杀掉进程后能从断点继续；从任何一条关系或指标，都能查到它的证据和生成过程。

## 阶段 5：验证与拒答

准确性主要靠这一层守住。模型自己报的置信度不能直接用，要先拿标准答案校准，再决定哪些能自动通过。

**必读**

- [ ] [OntoBricks 确定性评估器](https://github.com/databrickslabs/ontobricks/blob/master/src/agents/agent_mapping_pge/evaluator/deterministic.py)：真跑 SQL，检查行数、ID 唯一性和悬空外键
- [ ] [OntoBricks 语义审查](https://github.com/databrickslabs/ontobricks/blob/master/src/agents/agent_mapping_pge/evaluator/critic.py)：结构检查通过后，再审有没有选错表或选错列
- [ ] [Can LLMs Express Their Uncertainty?](https://arxiv.org/abs/2306.13063)：模型口头报的置信度往往偏高，多次采样看一致性更可靠
- [ ] [神经网络校准](https://arxiv.org/abs/1706.04599)：什么叫“说 90% 就真有 90% 对”，以及怎么调
- [ ] [共形预测入门](https://arxiv.org/abs/2107.07511)：怎样给错误率定一个有统计依据的上限

**选读**：[Conformal Risk Control](https://arxiv.org/abs/2208.02814)、[会拒答的 Text-to-SQL](https://arxiv.org/abs/2501.10858)

**练习**：给阶段 4 的 agent 加验证门。结构检查不通过就拦下；语义判断按校准后的置信度分流；画出“通过比例”和“错误率”的关系曲线，用它来选阈值。

**过关**：先定好错误率上限，再在没用过的数据上证明没有超出。样本要够：连续 150 条全对，才能以约 95% 的把握说错误率低于 2%。校准结论只适用于和校准数据相似的新数据，换了行业要重新校准。

## 阶段 6：评测

没有评测集，就分不清改动是进步还是退步。评测要看最终结果，也要给每一步单独打分，否则不知道该修哪里。

**必读**

- [ ] [Demystifying evals for AI agents](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents)：从零建评测的 9 个步骤，以及三类评分方式怎么选
- [ ] [Genie One Accuracy](https://www.databricks.com/blog/genie-one-accuracy-why-curated-agents-need-governed-context)：重复提问、双裁判、置信区间、相似假表，评测设计可以直接借鉴
- [ ] [BEAVER](https://arxiv.org/abs/2409.02038)：真实企业数仓的难度。论文测的先进 agent 框架搭配 GPT-5.2，准确率只有 10.8%
- [ ] [Palantir 设计验证](https://www.palantir.com/docs/foundry/ontology/ontology-design-validation)：用建模时没考虑过的业务问题来检验

**选读**：[语义层配对评测](https://arxiv.org/abs/2604.25149)（加一份 4 KB 的手写说明，准确率提高 17 到 23 个百分点）、[AutoOntologyBench](https://arxiv.org/abs/2611.27734)

**练习**：建一套评测集，分四层打分。

| 层 | 指标 |
| --- | --- |
| 结构 | 主键、关系的精确率和召回率 |
| 语义 | 概念归并、列角色与人工标注的一致率 |
| 可用性 | 用生成的本体回答业务问题的正确率 |
| 可靠性 | 错误率、拒答率、多次运行的一致性、成本 |

公开数据库很可能出现在模型的训练数据里，所以要准备一份改过表名和列名的版本，单独报分。

**过关**：故意注入 10 个错误，比如错误的关系、放大的指标、混淆的概念，评测能全部发现并指出是哪一层。

## 阶段 7：审阅与演进

人的时间最贵，只该用在机器判断不了的地方。人做过的决定也必须长期有效，不能因为重新生成就丢掉。

**必读**

- [ ] [Palantir 审阅提案](https://www.palantir.com/docs/foundry/ontologies/review-ontology-proposals)：像代码合并请求一样，逐项批准或拒绝
- [ ] [VerbaOnto](https://arxiv.org/abs/2612.09365)：每个元素绑定原文引用，来源变了只重审受影响的部分
- [ ] [Unity Ontology 开源说明](https://github.com/unitycatalog/unitycatalog/blob/ontology/docs/usage/ontology.md)：自动学到的和人工认证的分成两层
- [ ] [Gold Isn’t Enough](https://community.databricks.com/t5/technical-blog/gold-isn-t-enough-building-the-context-layer-for-conversational/ba-p/175070)：同一个“流失率”有四种定义时怎么处理
- [ ] [dbxmetagen 的本体规则](https://github.com/databricks-industry-solutions/dbxmetagen/blob/main/.cursor/rules/ontology-patterns.mdc)：重新生成时怎样保住人工锁定的结果

**选读**：[Palantir 评估本体修改](https://www.palantir.com/docs/foundry/aip-evals/ontology-edits/)、[Databricks Unity Ontology 文档](https://docs.databricks.com/aws/en/unity-ontology/)

**练习**：对阶段 4 的结果做三次变更：新增一张表、改一个列名、改一条业务规则。只重算受影响的部分，并生成可审阅的差异。

**过关**：没受影响的对象 ID 不变；批准和拒绝的决定一条不丢；变更后评测自动重跑。

## 毕业项目：没见过的数据库

前面的练习都见过答案，只有陌生数据库才能证明你真的会了。从 [BIRD](https://bird-bench.github.io/) 里挑三个没用过的数据库，再加上 [AdventureWorks](https://learn.microsoft.com/en-us/sql/samples/adventureworks-install-configure)。隐藏键声明，改掉表名和列名，跑之前先冻结代码和阈值。

| 验收项 | 建议目标 |
| --- | --- |
| 自动通过的主键和关系 | 精确率不低于 98%，同时报告召回率 |
| 自动通过的指标 | 全部能执行，且没有重复计数 |
| 业务问题 | 每个库 30 题，比“只给表结构”的基线明显更好 |
| 不确定的内容 | 全部进入待确认，没有悄悄发布的 |
| 稳定性 | 同一输入跑 3 次，已验证的部分一致 |
| 更新 | 改动一张表后，人工决定不丢失 |

达标后可以说：在与测试库相似的数据上，自动通过的部分错误率有实测上限。换到新行业或数据质量差很多的客户，要先用一小批人工标注重新校准，再放开自动通过。

## 时间不够时的最短路径

先读这 7 份，再做阶段 2、5、6 的练习。练习不能省。

1. [Ontology Development 101](https://protege.stanford.edu/publications/ontology_development/ontology101-noy-mcguinness.html)：知道好的本体长什么样
2. [dbt 的连接规则](https://docs.getdbt.com/docs/build/join-logic)：知道数字为什么会错
3. [DBAutoDoc](https://arxiv.org/abs/2603.23050)：从无文档数据库推断结构
4. [RIGOR](https://arxiv.org/abs/2506.01232)：从表结构生成本体
5. [OntoBricks 映射引擎](https://github.com/databrickslabs/ontobricks/blob/master/src/agents/agent_mapping_pge/engine.py)：生成和评估怎么配合
6. [Can LLMs Express Their Uncertainty?](https://arxiv.org/abs/2306.13063)：为什么不能信模型自报的分数
7. [Demystifying evals for AI agents](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents)：怎么证明它真的准

## 使用这些资料时要注意

- **许可证**：OntoBricks 和 dbxmetagen 的许可证限定配合 Databricks 服务使用，DBAutoDoc 是 BUSL-1.1。学思路之前先确认条款，不要把代码搬进商业产品。
- **数字**：论文和厂商报告的准确率大多是自测，数据集也不同，不能直接互相比较。
- **公开程度**：Palantir 和 Databricks Unity Ontology 没有公开自动生成的算法，只能学设计规范、流程和治理。
- **核实范围**：多数网页资料读过正文；部分论文只读了摘要。数据画像综述、HoPF、Magneto、LLMs4OL 综述、dbt 指标定义、两篇共形预测论文和选读里的标准文档，只确认了链接能打开，没有读正文。
