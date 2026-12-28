---
title: Agentic AI
date: '2026-10-10 14:00:00'
cover: 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcT54na2FTSBY4zsVmosQ1SRVjGXEgdf7GjHoL7PuOgX5ttEUtvt986HDI8&s=10'
categories:
  - AI
  - Agentic AI
  - Introduction
tags:
  - AI
  - Agent
published: true
legacyPath: 2026/10/10/AI/AgenticAI
sourcePath: AI/AgenticAI.md
---

## 1. Introduction to Agentic Workflows

- `Agentic AI workflow`：a process where an LLM-based app execuets multiple steps to complete a task

!!! example

![essay-writing example](image.png)

!!!

> agentic AI最核心的思想就是 **将复杂的任务分解为更小的步骤** 

### 1.1 Degrees of autonomy

![less auto vs more auto](image-1.png)

- Less autonomous
  - All steps predetermined
  - All tool use hard coded
  - Autonomy is **in text generation**
- Semi autonomous
  - Agent can make some decisions, choose tools
  - All tools predefined
- Highly autonomous
  - Agent makes many decisions
  - Can creatge new tools on the fly

> - 红色：用户输入
> - 灰色：LLM行为
> - 绿色：工具调用

### 1.2 Benefits of Agentic AI

- Much better performance
- Faster than humans because of parallelization
- Modular: can add or update tools, swap out models

### 1.3 Agentic AI applications

![invoice processing workflow](image-2.png)

> 将PDF转化为text是为了将对象转化成格式化形式文件(markdown)也可以，最大限度方便agent读取 

![respond to customer email](image-3.png)
![customer service agent](image-4.png)

这两个例子本身是更加`challenging`的，因为执行步骤是事先是未知的(`required steps not known ahead of time`)。LLM base application必须自行决定这些步骤，以便适当地解决问题

**What tasks is agentic AI suited to?**

![agentic AI suited to](image-5.png)

### 1.4 Task decomposition: Identifying the steps in a workflow

*Take writing an essay for example*

- write an essay on topix X —— **LLM output**
  - If we want to find something deeper, we'll find that LLM output only has
    - surface level
    - covers obvious facts
- Still not good enough: **a little bit disjointed**

![better workflow for writing essays](image-6.png)

- Further decompose

![further decompose](image-7.png)

![recap](image-8.png)
![responding to customer email](image-9.png)

![what building blocks do you have](image-10.png)

- **将复杂任务拆分成多个简单的子步骤，每一个子步骤交给LLM或者外部工具执行**，这是Agent工作流最基础手段
  - **分步拆解任务+按需调用工具**可以显著提升可靠性与输出质量

### 1.5 Evaluating Agentic AI(evals)

**Look for low-quality outputs**

- 首先运行agent，观察并识别低质量的输出
  - 例如：客服agent在回复客户的时候总是不恰当地提交竞争对手
- 核心思想：**先发现具体问题，然后再针对问题建立评估机制**

**Add an evaluation to track the error**

对于发现的错误，可以建立自动化评估指标


- `Objective Evals`
  - 适用于有明确判断标准的错误
  - 可以直接使用代码检测，无需LLM
  - 例如：检测回复是否包含竞争对手名称，出现就计数+1

```python
if competitor in response:
  num_competitor_mentions += 1
```

**Using LLM as a judge**

- `Subjective Evals`
  - 适用于难以通过代码判断的输出质量问题
  - 使用另一个LLM队Agent的输出进行评价
  - 例如：让LLM对生成的研究报告进行1~5分的评级

![LLM as a judge](image-11.png)

!!! warning

LLM的直接评分不一定可靠

!!!

- Agentic AI的两种评估层级
  - `End-to-end Evals`:评估Agent整个工作流的最终输出质量
  - `Component-Level Evals`:评估Agent工作流中某个具体组件或者步骤的表现
- `Error Analysis`
  - 通过检查`Trace`，定位错误发生的环节
  - 分析中间步骤的输出，找出导致最终结果不佳的原因
  - 根据错误的原因，有针对性地优化Agent

### 1.6 Agentic design patterns

#### 1. Reflection

通过对已有的输出进行检查、反馈和修改，持续提高结果质量

- `Self-Reflection`：LLM检查并改进自己生成的内容

![self-reflection](image-12.png)

- `Multi-Agent Reflection`：不同Agent分别负责生成和评审

![multi-agent reflection](image-13.png)

**核心流程**：生成→反思/评审→修改→重新评估

#### 2. Tool Use

Agent通过调用外部工具，突破LLM自身的能力限制

| 工具类别              | 典型工具                                | 用途                     |
| --------------------- | --------------------------------------- | ------------------------ |
| Analysis              | Code Execution、Wolfram Alpha           | 代码执行、数学计算       |
| Information Gathering | Web Search、Wikipedia、Database         | 信息检索、数据库查询     |
| Productivity          | Email、Calendar、Messaging              | 邮件、日程和消息管理     |
| Images                | Image Generation、Image Captioning、OCR | 图像生成、理解和文字识别 |

**核心思想**：LLM负责推理和决策，外部工具负责执行特定操作

#### 3. Planning

`Agent`将复杂任务拆解为多个步骤，并按照合理的顺序调用工具完成任务

!!! example

根据参考人物姿势生成图片，并用语音描述

![根据参考人物姿势生成图片，并用语音描述](image-14.png)

!!!

- 将复杂任务分解为多个子任务
- 确定子任务之间的依赖关系和执行顺序
- 为每一个子任务选择合适的工具

#### 4. Multi-Agent Collaboration

多个具有不同职责的Agent通过写作完成任务

- 不同Agent可以承担不同角色，例如生成、评审、分析等
- Agent之间可以交流信息、提出质疑并改进结果
- `Multi-agent Debate`:多个Agent通过讨论和相互质疑，提高推理质量

## 2. Reflection Design Pattern

### 2.1 Reflection to improve outputs of a task

- `Reflection`:对初始输出进行检查，发现问题并改进结果
  - 类似人类写邮件：先完成初稿，再检查日期是否明确、是否存在拼写错误、是否遗漏署名等
  - 核心流程：生成初稿→检查问题→修改完善

![人类的反思过程](image-15.png)

**Reflection to Improve Code**

通过LLM对初始代码进行检查和优化

![利用反思改进代码](image-16.png)

> 这里的反思依旧还是硬编码的

- 两个LLM可以是同一个模型，也可以是不同模型(例如使用推理模型进行代码审查)

**Reflection with External Feedback**

不仅依赖LLM自身的判断，还可以利用外部工具提供的反馈进行优化

![Reflection with external feedback](image-17.png)

> 执行代码出现`SyntaxError`，LLM根据报错信息定位并修复问题

相比仅仅依靠LLM自我检查，外部反馈可以提供更具体、可验证的错误依据


### 2.2 Why not just direct generation?

**Direct Generation**

直接生成就是LLM根据用户的prompt一次性生成结果，不进行反思和修改

![Direct Generation](image-18.png)

- `Zero-shot`:不提供示例，直接要求LLM完成任务
- `One-shot`:提供一个示例，引导LLM输出
- `Few-shot`:提供多个示例，帮助LLM理解任务要求

![Zero,one and few-shot prompting](image-19.png)

**Reflection has been tested**

![一个benchmark上的结果](image-20.png)

`Reflection`特别适合具有明确检查标准并且能够通过修改提升质量的任务

| 应用场景      | 常见问题               | Reflection 检查方式  |
| ------------- | ---------------------- | -------------------- |
| HTML 代码生成 | 标签缺失、语法错误     | 验证 HTML 代码       |
| 操作步骤生成  | 遗漏步骤、逻辑不完整   | 检查连贯性和完整性   |
| 域名生成      | 存在负面含义、难以发音 | 检查名称含义和可读性 |

**Tips for Writing Reflection Prompts**

1. `Clearly indicate the reflection Action`
   - `Review`
   - `Check`
   - `Verify`
   - `Revise`
2. `Specify Criteria to Check`:提供具体的质量要求，避免使用模糊指令

!!! example "Review the email first draft"

Check that:
1. The tone is professional.
2. No phrases are rude or insensitive.
3. All facts, dates, and promises are accurate.

Then write an improved draft.

!!!

### 2.3 Chart generation workflow

**chart generation agentic workflow**

![chart generation agentic workflow](image-21.png)

**Reflection with a different LLM**

- `LLM1 Code Generation`:根据用户需求生成`Python`可视化代码
  - 输入：`{user prompt}`
- `LLM2 Reflection`:检查生成的图表，提出改进建议并生成修改后的代码
  - 输入：
    - `{V1 code}`
    - `{plot.png}`:初始可视化图表
    - `{conversation history}`:用户需求和历史上下文
  - 步骤
    - `Critique`:从`Readability`、`Clarify`(清晰度)、`Completeness`三个方面评估图表
    - `Improvr`:根据评估结果，编写新的代码实现改进

### 2.4 Evaluating the impact of reflection

**Create a dataset of prompts and answers**

为了衡量`Reflection`是否真正提高了Agent的性能，需要构建包含 **测试问题和标准答案Ground Truth**的数据集

![评估流程](image-23.png)

!!! example

| 测试问题                       | 标准答案        | 无 Reflection   | 有 Reflection   |
| ------------------------------ | --------------- | --------------- | --------------- |
| 2025 年 5 月销售了多少件商品？ | 1201            | 980             | 1201            |
| 最昂贵的商品是什么？           | Airflow sneaker | Airflow sneaker | Airflow sneaker |
| 有多少种商品款式？             | 14              | 14              | 14              |
| **整体准确率**                 | —               | **87%**         | **95%**         |

!!!

核心思想

- 使用`Ground Truth`客观衡量Agent的正确率
- 对比有无`Reflection`得结果，验证其实际效果
- 每次修改`Reflection Prompt`后，都应该重新运行评估

**Evaluating Subjective Tasks**

对于数据可视化等主管任务，很难通过简单的代码判断结果质量

我们的解决方案是使用`LLM-as-a-Judge`

但是直接让LLM选择更好的图表存在两个问题：

- 评价不稳定：LLM的判断不一定准确
- `Position Bias`:LLM可能偏向选择排在前面的选项，例如更频繁地选择A

> 因此简单询问A和B哪一个更好并不是可靠的评估方法

**Rubric-Based Grading**(基于评分标准的评估)

相比于直接让LLM比较两个结果，使用明确的`Rubric`可以获得更一致的评估结果

`Rubric`的基本思想：将主观质量拆解为多个具体、可检查的指标

![Rubric](image-24.png)

| 测试任务      | No Reflection | With Reflection |
| ------------- | ------------: | --------------: |
| User Query 1  |             4 |               6 |
| User Query 2  |             5 |               8 |
| User Query 10 |             5 |               7 |

核心思想：

- 将模糊的主观评价转化为明确的检查标准
- 逐项评分对比笼统更加一致
- 通过评分对比，衡量`Reflection`对输出质量的影响
- 每一次修改`Reflection Prompt`，都需要重新执行评估

| 评估类型                         | 方法                                   | 适用场景             |
| -------------------------------- | -------------------------------------- | -------------------- |
| **Objective Evals（客观评估）**  | 使用代码验证结果，与 Ground Truth 比较 | SQL 查询、计算结果等 |
| **Subjective Evals（主观评估）** | LLM-as-a-Judge + Rubric                | 图表、文章等质量评价 |

### 2.5  Using external feedback


![反思机制和加上外部反馈的性能对比](image-25.png)

![reflection with external feedback](image-26.png)

当运行代码之后出现:

```python
SyntaxError: unterminated string literal
```

LLM可以根据具体报错信息定位并修复代码

核心思想：让Agent根据实际执行结果发现并修正错误，而不只是依靠模型自身判断

| 问题（Challenge）  | 示例                     | 外部反馈来源                        |
| ------------------ | ------------------------ | ----------------------------------- |
| 提及竞争对手       | 回复中提到 RivalCo       | **Pattern Matching（模式匹配）**    |
| 文章事实错误       | 关于泰姬陵建造年份的陈述 | **Web Search（网页搜索）**          |
| 输出不符合长度限制 | 文章超过规定字数         | **Word Count Tool（字数统计工具）** |


## 3. Tool Use

### 3.1 What are tools

**Simple tool execution**

以查询当前时间为例，普通LLM无法直接获取实时信息，可以通过`get_current_time()`工具获取当前时间

```python
# get_current_time()
from datetime import datetime

def get_current_time():
  """Returns the current time as a string"""

  return datetime.now().strftime("%H:%M:%S")
```

**Simple tool execution**

![查询时间调用工具给出答案](image-27.png)

- LLM盘不安是否需要使用工具
- 工具负责执行操作并返回结果
- LLM根据工具结果生成最终回答
- LLM可以自主决定是否调用工具，并非每个问题都需要调用工具

!!! example

询问绿茶咖啡因含量的时候，LLM可以直接根据已有知识回答，不需要调用时间查询工具

![不需要工具调用的场景](image-28.png)

!!!

| 用户需求                                | 工具               | 用途         |
| --------------------------------------- | ------------------ | ------------ |
| 寻找附近的意大利餐厅                    | `web_search()`     | 搜索外部信息 |
| 查询购买白色太阳镜的客户                | `query_database()` | 查询数据库   |
| 计算 500 美元以 5% 年利率存 10 年的金额 | `interest_calc()`  | 执行数学计算 |

```python
# 工具调用示例
# 网页搜索
web_search(
  query="restaurants near Mountain View, CA"
)
# 数据库查询
query_database(
  table="sales",
  product="sunglasses",
  color="white"
)
# 复利计算
interest_calc(
  principle=500,
  interest_rate=5,
  years=10
)
```

**Muliple Tools**

复杂任务往往需要连续调用多个工具才能完成

![多轮工具调用](image-29.png)

### 3.2 Creating a tool

**Your code as a Tool**

工具本质上是LLM可以请求执行的代码

- 开发者使用Python等编程语言实现工具
- LLM根据用户需求，判断是否需要调用工具
- 实际代码由外部程序执行，而不是LLM自身执行

**Prompting an LLM to Use Tools**

可以通过`System Prompt`告诉LLM有哪些工具可用，以及如何调用它们

```plaintext
You have access to a tool called get_current_time.

To use it, return the following exactly:

FUNCTION:
get_current_time()
```

![执行流程](image-30.png)

工具可以接收参数，使其能够处理更加灵活的用户请求

!!! example

查询指定时区的当前时间

```python
from datetime import datetime
from zoneinfo import ZoneInfo

def get_current_time(timezone):
  """Return current time for the given time zone"""
  timezone = ZoneInfo(timezone)
  return datetime.now(timezone).strftime("%H:%M:%S")
```

!!!

LLM不仅可以选择工具，还可以根据用户需求生成工具参数

### 3.3 Tool Synrtax

**Defining Tool Syntax**

在Agent开发中可以通过SDK将`Python`函数注册为LLM可以使用的工具

!!! example

使用`AISuite`注册工具

```python
from datetime import datetime

def get_current_time():
  """Returns the current time as a string"""
  return datetime.now().strftime("%H:%M:%S")
```

使用`AISuite`

```python
import aisuite as ai

client = ai.Client()

response = client.cchat.completions.create(
  model="openai:gpt-4o",
  messages=messages,
  tools=[get_current_time],
  max_turns=5
)
```

!!!

- 通过`tools`参数向LLM提供可用工具
- SDK可以自动提取函数信息，并将其描述给LLM
- LLM根据用户需求决定是否调用工具

相比之前通过`System Prompt`手动约定`FUNCTION:`格式的方法，这种方式更加规范、便捷

**Beind the Scences**

当开发者将`Python`函数注册为工具时，SDK会自动生成对应的JSON Schema(工具描述)

!!! example

```python
def get_current_time():
    """Returns the current time as a string"""
    return datetime.now().strftime("%H:%M:%S")
```

对应的工具描述：

```json
{
  "type": "function",
  "function": {
    "name": "get_current_time",
    "description": "Returns the current time as a string",
    "parameters": {}
  }
}
```

**Functions with Parameters**

```python
from datetime import datetime
from zoneinfo import ZoneInfo

def get_current_time(timezone):
    """Returns current time for the given time zone"""
    timezone = ZoneInfo(timezone)
    return datetime.now(timezone).strftime("%H:%M:%S")
```

SDK将函数转换为包含参数描述的`JSON schema`：

```json
{
  "type": "function",
  "function": {
    "name": "get_current_time",
    "description": "Returns current time for the given time zone",
    "parameters": {
      "timezone": {
        "type": "string",
        "description": "The IANA time zone string, e.g., 'America/New_York' or 'Pacific/Auckland'."
      }
    }
  }
}
```

!!!

### 3.4 Code Execution

可以通过为LLM提供数学工具使其完成精确计算

例如一个简单计算器包含四种工具“加减乘除

```
用户：计算 13.2 + 18.9
       ↓
LLM 选择 add 工具
       ↓
执行 add(13.2, 18.9)
       ↓
工具返回：32.1
       ↓
LLM：结果是 32.1
```

但是如果用户询问：2的平方根是多少？

现在工具没有`sqrt`函数。这时可以选择创建新工具，也可以采用更通用的方法：让LLM编写并执行代码

![通过写代码解决问题的思路](image-31.png)

**Reflection with External Feedback**

LLM生成的代码不一定能够成功执行，因此可以利用代码执行结果进行反思

![基于外部反馈的reflection](image-32.png)

- 将代码执行结果作为`External Feedback`
- 利用错误信息指导LLM修改代码
- 可以重复执行和反思，直到代码成功运行或者达到预设的停止条件

这实际上是`Tool Use+Reflection`两种设计模式的结合

**Secure Code Execution**

在`sandbox`之外运行代码可能存在风险

!!! example

```bash
rm *.py
```

如果Agent在真实项目目录中错误地执行类似命令，可能造成严重的数据损失

!!!

**sandbox**

`sandbox`是一种隔离的代码执行环境，用于限制程序对外系统的影响

- `Docker`:通过容器技术提供隔离的执行环境
- `E2B`:提供用于AI Agent的代码执行沙盒

使用沙盒可以降低错误代码对主机系统造成破坏的风险

### 3.5 MCP

MCP:`Model context protocal`是一种标准化协议，用于连接AI应用与外部工具、数据源与服务

传统方式下，每一个AI应用都需要为不同的外部工具单单独开发集成接口

![传统集成方式](image-33.png)

| 集成方式           | 需要维护的连接数量 |
| ------------------ | ------------------ |
| **传统集成方式**   | \(m \times n\)     |
| **MCP 标准化集成** | \(m+n\)            |

- **核心思想**：MCP通过统一的通信协议，减少AI应用与外部工具之间的重复集成工作

**MCP Client与MCP Server**

MCP主要涉及两个关键组件

- `MCP Client`:负责通过MCP协议与服务器交互，访问外部工具或者资源
- `MCP Server`:负责通过MCP协议向客户端提供工具以及其他能力

![MCP的客户端和服务端](image-34.png)

## 4. Practical tips for building agentic AI

### 4.1 Evaluations

- `Evals`:通过可以量化的指标，衡量Agent的表现，并指导后续优化
- 推荐的开发方式
  - 构建Agent
  - 观察实际输出
  - 发现质量问题
  - 建立针对性的Evals
  - 修改Prompt/工作流
  - 重新评估
- 核心思想：先发现实际问题，再建立评估指标。开始设计一个`simple and dirty`的workflow就可以


**Objective Evals** 

对于可以明确判断对错的任务，可以直接使用代码评估

!!! example "发票信息提取"

`Agent`需要从发票PDF中提取：

- `Biller`
- `Biller Address`
- `Amount Due`
- `Due Date`

发现Agent经常将付款截止日期识别错误

解决方案

1. 选择10~20张测试发票
2. 人工标注正确日期，建立`Ground Truth`
3. 要求LLM统一输出`YYYY/MM/DD`格式
4. 使用代码比较提取结果与标准答案

```python
if extracted_date == actual_date:
  num_correct += 1
```

!!!

!!! example "营销文案长度"

**要求生成的Instagram文案不超过10个单词**

![文案长度](image-35.png)

这种评估不需要逐条人工标注`Ground Truth`，只需要定义明确的检查规则

![营销文案长度检查](image-36.png)

!!!

**Subjective Evals**

部分任务难以通过代码直接判断质量，可以通过使用`LLM-as-a-Judge`

!!! example "研究报告Agent"

![research agent](image-37.png)

**问题**：研究报告可能遗漏重要信息

**解决方法**：

1. 为每个研究主题整理3~5个必须包含的关键知识点
2. 将这些知识点作为Ground Truth
3. 让Judge LLM判断报告覆盖了多少关键点
4. 返回评分和解释

![eval的核心呈现形式](image-38.png)

!!!

**Two axes of evaluation**

|                      | 有 Ground Truth            | 无逐样本 Ground Truth  |
| -------------------- | -------------------------- | ---------------------- |
| **Code-based Evals** | 发票日期提取准确率         | 营销文案字数检查       |
| **LLM-as-a-Judge**   | 检查报告是否覆盖标准知识点 | 按 Rubric 评估图表质量 |

**Tips for end to end evals**

- `Quick and Dirty os OK to start`:初七使用简单粗略的评估方式也可以
- 如果评估结果与人类判断不一致，应该逐步改进指标
- 优先关注Agent表现明显低于人类的地方

### 4.3 Error Analysis and Priority Next Steps(错误分析与优化优先级)

#### 1. Error Analysis的作用

- `Error Analysis`:通过分析Agent的执行过程，找出导致最终输出质量不佳的具体组件

例如研究Agent的报告遗漏重要信息，可能由多个环节造成：

![报告智能体搜索流程](image-39.png)

| 工作流组件              | 潜在错误                       |
| ----------------------- | ------------------------------ |
| Search Query Generation | 搜索关键词不准确               |
| Web Search              | 搜索结果质量差                 |
| Source Selection        | 没有选择正确的资料             |
| Report Generation       | LLM 对资料的分析和推理存在问题 |



不能仅仅根据最终结果判断应该修改哪一个组件

#### 2. Traces 

- `Trace`:记录一次Agent执行过程中的各个步骤及其输入、输出
- `Span`:`Trace`中单个执行步骤对应的记录

![可能在智能体工作流出现的问题](image-40.png)

通过检查`Trace`，可以发现：

- 搜索关键词是否合理
- 搜索结果是否可靠
- 选取的资料是否正确
- 最终回答是否正确使用了资料

#### 3. Counting Up the Errors

对多个失败案例进行分析，ton 各个组件的问题比例

![错误统计](image-41.png)


#### 4. Tips for Error Analysis

1. 养成检查Traces的习惯
2. 分析哪些组件导致了最终输出质量下降
3. 根据错误统计结果决定优化优先级

- 核心思想：不要凭直觉选择优化方向，而应该通过`Error Analysis`找到真正的性能瓶颈

### 4.4 More Error Analysis examples

![发票执行工作流](image-42.png)

我们还是以发票处理agent为例

- 对于错误提取付款截止日期的发票，进一步分析错误来源
- 我们从agentic workflow中选择10~100个在日期上出现错误的发票

![日期存在错误的发票统计](image-43.png)

说明在分析的失败案例中，LLM数据提取环节是更值得关注的优化对象

> 这两个比例可能存在重叠，不能直接相加

![客户邮件回复智能体工作流](image-44.png)
![错误统计](image-45.png)

**不同Agent的错误分布可能完全不同，需要结合实际执行记录决定优化顺序**

### 4.5 Component-Level evaluations

#### 1. 为什么需要组件级评估

`End-to-end Evals`需要执行整个工作流，通常成本较高

如果只需要优化某一个组件，可以直接对该组件建立评估

!!! example "web search"

![web search tools eval only](image-46.png)

评估方法：

1. 构建一组高质量的参考网页(`gold standard web resources`)
2. 执行搜索组件
3. 比较搜索结果与参考网页
4. 使用Precision、Recall、F1-score等指标评估搜索质量
5. 调整搜索参数并重新测试

可以优化的参数包括：

- 搜索引擎
- 返回结果数量
- 搜索日期范围

!!!

#### 2. Benefits of component-level evaluations

- 更精确地定位错误位置
  - 避免整个端到端工作流中其他组件造成的干扰
- 更高效地优化
  - 针对小范围问题进行快速实验

### 4.6 How to Address Problems You Identify

组件往往可以分成两类：

- `None-LLM Components`
- `LLM-Components`

#### 1. Improving Non-LLM Components

适用于：

- `Web Search`
- `RAG Retrieval`
