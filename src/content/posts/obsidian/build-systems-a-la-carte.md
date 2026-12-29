---
title: Build Systems à la Carte
date: 2026-12-29
legacyPath: notes/build-systems-a-la-carte
topic: 本体研究
published: true
tags:
  - build-systems
  - incremental
  - correctness
  - early-cutoff
cover: media/d2ab5be908b6ee86a73abe3c.png
---

> **原文**：Andrey Mokhov, Neil Mitchell, Simon Peyton Jones. *Build Systems à la Carte*. ICFP 2018（Distinguished Paper），PACMPL 2, Article 79. DOI [10.1145/3236774](https://doi.org/10.1145/3236774)

> **图**：原文插图
> **读法**：以下章节编号与原文一一对应，可对着 PDF 逐节读。

## 1 引言

构建系统（Make 之类）每个开发者都在用，却很少被当作研究对象。大公司（微软、Facebook、谷歌）各自造了一套，但彼此的设计空间没有被系统比较过。

这篇论文的贡献是给出一套**抽象但可执行**（用 Haskell 写）的框架，把构建系统看成设计空间里的点：

- 找出关键性质：静态 vs 动态依赖、本地 vs 云端、确定性 vs 非确定性、是否支持提前截断、是否自追踪、持久化信息是什么；
- 用几个简单抽象精确刻画「一个构建系统是什么」，从而**第一次说清「构建系统正确」是什么意思**；
- 指出两个通常被硬编码进系统的决策——**按什么顺序建**、**要不要重建**——其实正交，于是得到一张新的分类表；
- 用这套抽象复现 Make、Shake、Bazel、CloudBuild、Buck、Nix、Excel，并能**重组**出新系统（例如 Cloud Shake）。

## 2 背景：四个系统

### 2.1 Make：静态依赖 + 文件修改时间

Make 用 makefile 描述任务和依赖，依赖图**在构建前就完全已知**。它靠两件事做到「最小性」：用文件修改时间判断谁变了，按拓扑序执行。

> **最小性（Minimality，Def 2.1）**：一个构建系统是最小的，当且仅当它每次构建中每个任务**至多执行一次**，且**只**在它传递依赖的输入自上次构建以来发生变化时才执行。

![Fig. 1 任务依赖图与两种构建场景](media/d2ab5be908b6ee86a73abe3c.png)

*Fig. 1（p.3）：改 `util.h` 触发全量重建（b）；改 `main.c` 只需部分重建（c）。*

### 2.2 Excel：动态依赖，代价是不最小

Excel 的公式可以依赖「运行时才知道的单元格」，例如 `B1: INDIRECT("A" & C1)`——依赖谁由 `C1` 的值决定，**构建前算不出依赖图**。

Excel 的做法叫**重启式（restarting）**：把单元格排成一条 calc chain，算到某个单元格发现它依赖一个还没算的单元格，就中止当前计算、把依赖挪到前面、重启。上一轮的 calc chain 作为下一轮的起点，所以常见情况下不会反复中止。

代价是最小性：一个公式可能被重启多次。Excel 用「保守近似」兜底——只要公式静态提到脏单元格、或用了 `INDIRECT` 这类看不见依赖的函数、或公式本身变了，就重算。

### 2.3 Shake：动态依赖，且不牺牲最小性

Shake 用**挂起式（suspending）**：需要某个依赖时，挂起当前任务、先把依赖建好、再回来继续。它用上一轮的依赖图决定谁要重建，并支持**提前截断（early cutoff）**。

![Fig. 2 动态依赖示例](media/b6ca012895aee88883614fb1.png)

*Fig. 2（p.4）：`release.tar` 依赖 `release.txt` 里列出的文件，列表在构建时才读到——Make 的静态图表达不了。*

![Fig. 3 early cutoff 示例](media/5204dac7642441a28f2be2e9.png)

*Fig. 3（p.5）：给 `main.c` 加注释后，`main.o` 重编但产物不变，于是 `main.exe` 及其下游**停止重建**。*

### 2.4 Bazel：云端构建

Bazel 把构建结果按内容哈希存进**云端缓存**，团队里有人建过就能直接下载；中间件可以只保留哈希、不物化（浅构建）。

![Fig. 4 云构建示例](media/1c7fb53295c70ff071392453.png)

*Fig. 4（p.6）：改 `util.c` 后按哈希查云缓存；`main.o` 有人建过就直接下载。*

### 2.5 小结

**Table 1（p.6，原样复刻）**

| Build system | Persistent build information | Scheduler | Dependencies | Minimal | Cutoff | Cloud |
| --- | --- | --- | --- | --- | --- | --- |
| Make | File modification times | Topological | Static | Yes | No | No |
| Excel | Dirty cells, calc chain | Restarting | Dynamic | No | No | No |
| Shake | Previous dependency graph | Suspending | Dynamic | Yes | Yes | No |
| Bazel | Cloud cache, command history | Restarting | Dynamic (∗) | No | Yes | Yes |

> (∗) At present, user-defined build rules cannot have dynamic dependencies.

## 3 抽象地看构建系统

### 3.1 词汇

- **store**：key 到 value 的映射。软件构建里是文件系统（key = 文件名，value = 内容）；Excel 里是工作表（key = 单元格名）。
- **输入 / 输出 / 中间值**：用户提供的是输入，最终产物是输出，其余是中间值。
- **持久化构建信息**：构建系统自己维护、跨两次构建保留的「记忆」。
- **任务描述（task description）**：怎么用一个 key 的依赖值算出它的新值。Excel 里是公式，Make 里是规则。

### 3.2 Task 抽象

```haskell
newtype Task c k v = Task { run :: forall f. c f => (k -> f v) -> f v }
type    Tasks c k v = k -> Maybe (Task c k v)
```

一个 `Task` 描述单个任务：给它一个 `fetch` 回调（用来拿依赖的值），它算出自己的值。`Tasks` 把 key 映射到 `Task`；**输入 key 映射到 `Nothing`**。

为什么 `Task` 要对 `f` 多态？因为同一份任务描述要被不同构建系统用不同的 `f` 解释（见 §3.4）。

### 3.3 Build 抽象

```haskell
type Build c i k v = Tasks c k v -> k -> Store i k v -> Store i k v
```

给定任务描述、目标 key、store，返回一个「目标 key 及其依赖都已更新」的新 store。

最简单的构建系统是 `busy`：没有记忆，遇到依赖就递归建。它**正确**（结果与清空重编一致），但**不最小**——同一个 key 被多个下游依赖时会重复算。

### 3.4 为什么 Task 要对 f 多态

一份任务描述 `T`，我们想用**很多种**构建系统去建它，每种用不同的 `f`：

- `Task Applicative`：依赖可静态求（公式里写死）；
- `Task Monad`：依赖动态（`INDIRECT` / `IF` 根据值选分支）；
- `Task Functor`：只能线性依赖（Docker 式）；
- `Task (MonadState i)`：任务能读写持久化构建信息。

所以任务描述不能把 `f` 写死。

### 3.5 Monadic Task

动态依赖对应 `Tasks Monad k v`。例如 `B1: IF(C1=1, B2, A2)`——依赖谁由 `C1` 的值决定。`busy` 这种「每次都重建」的系统天然支持动态依赖；但对最小系统，动态依赖很难（§5 展开）。

### 3.6 正确性

这是论文最核心的一段：**第一次形式化「构建系统正确」**。

直觉是：构建结束时，目标 key 及其依赖都「最新」。什么叫最新？——**用任务描述和最终 store 重算一遍，应该得到和 store 里一模一样的值**。

需要辅助函数 `compute`：在给定 store 上重算任务，但不更新任何依赖。

```haskell
compute :: Task Monad k v -> Store i k v -> v
compute task store = runIdentity $ run task (\k -> Identity (getValue k store))
```

> 读法：`run task` 要一个 `k -> f v` 的回调，而 `getValue k store` 是纯值 `v`；用 `Identity` 包一层凑成 `k -> Identity v`，算完 `runIdentity` 拆开。纯粹是类型对齐。

**正确性（Def 3.1）**：`result = build tasks key store`，可达 key 分成输入集 $I$ 与非输入集 $O$，要求

$$
\forall k \in I:\ \mathrm{getValue}\ k\ \mathrm{result} = \mathrm{getValue}\ k\ \mathrm{store}
\qquad\text{（输入没被破坏）}
$$

$$
\forall k \in O:\ \mathrm{getValue}\ k\ \mathrm{result} = \mathrm{compute}\ (\mathrm{task}\ k)\ \mathrm{result}
\qquad\text{（每个非输入 key 与重算一致）}
$$

> 注意：这个定义假设任务无环。有环时 `busy` 会死循环。

### 3.7 计算依赖

**静态依赖**（Applicative 任务）可以「假装跑一遍」拿到，不做任何真实计算：

```haskell
dependencies :: Task Applicative k v -> [k]
dependencies task = getConst $ run task (\k -> Const [k])
```

> 读法：把 `fetch` 换成「记录 key、返回 `Const [k]`」。`Const` 的 `Applicative` 实例会把所有 `[k]` 用 `<>` 拼起来，于是 `fetch("A1") + fetch("A2")` 不真的做加法，而是收集出 `["A1","A2"]`。

**动态依赖**（Monadic 任务）没法静态求，只能真跑，边算边记：

```haskell
track :: Monad m => Task Monad k v -> (k -> m v) -> m (v, [(k, v)])
track task fetch = runWriterT $ run task trackingFetch
  where trackingFetch k = do v <- lift (fetch k); tell [(k, v)]; return v
```

> 读法：`WriterT` 是「顺手记日志」的 monad。`tell [(k, v)]` 把每次 fetch 的 `(key, value)` 写进日志，最后和结果值一起返回。

## 4 à la Carte：两个正交决策

最小性要求「只重建过期的 key，且至多一次」。要做到「至多一次」又保证正确，只能**按依赖顺序建**。

论文把构建系统拆成两块：**调度器**（决定顺序）和**重建器**（决定要不要建）。两者正交。

### 4.1 调度器

| 调度器 | 机制 | 代价 |
| --- | --- | --- |
| 拓扑（Topological） | 预计算拓扑序，按序建 | 只能处理静态依赖 |
| 重启（Restarting） | 按任意序建，遇到未就绪依赖就中止、挪到前面、重启 | 任务可能白跑（不最小） |
| 挂起（Suspending） | 需要依赖时挂起当前任务、先建依赖 | 需要廉价线程 / CPS |

### 4.2 重建器

| 重建器 | 判据 | 提前截断 |
| --- | --- | --- |
| 脏位（Dirty bit） | 每个 key 一位脏标记 | 难（依赖已被递归标脏） |
| 验证式轨迹（Verifying trace） | 记录上次依赖的**哈希** | 支持 |
| 构造式轨迹（Constructive trace） | 额外记录**结果值**，可云端共享 | 支持 |
| 深构造式轨迹（Deep constructive trace） | 只看终端输入哈希 | 只在 n 层内支持 |

### 4.3 轨迹的数据结构

```haskell
data Trace k v r = Trace { key :: k, depends :: [(k, Hash v)], result :: r }
```

`r` 是 `Hash v`（验证式）或 `v`（构造式）。真实系统会用更省的结构，例如 `Map k (Trace k v (Hash v))`。

### 4.4 四象限

**Table 2（p.16，原样复刻）**

| Rebuilding strategy | Topological §4.1.1 | Restarting §4.1.2 | Suspending §4.1.3 |
| --- | --- | --- | --- |
| Dirty bit §4.2.1 | Make | Excel | — |
| Verifying traces §4.2.2 | Ninja | — | Shake |
| Constructive traces §4.2.3 | CloudBuild | Bazel | — |
| Deep constructive traces §4.2.4 | Buck | — | Nix |

> 12 个格子，8 个已有系统。最有趣的空位是 **Suspending + Constructive traces = Cloud Shake**：同时拿到最小性、提前截断、动态依赖和云端能力。

## 5 具体实现

两个组件的类型签名：

```haskell
type Scheduler c i ir k v = Rebuilder c ir k v -> Build c i k v
type Rebuilder c   ir k v = k -> v -> Task c k v -> Task (MonadState ir) k v
```

调度器拿一个重建器，构造出完整的构建系统；重建器拿「key、当前值、任务」，用持久化信息 `ir` 决定要不要重建。

### 5.1 Make = 拓扑 + 修改时间

```haskell
modTimeRebuilder :: Ord k => Rebuilder Applicative (MakeInfo k) k v
modTimeRebuilder key value task = Task $ \fetch -> do
    (now, modTimes) <- get
    let dirty = case Map.lookup key modTimes of
            Nothing -> True
            time -> any (\d -> Map.lookup d modTimes > time) (dependencies task)
    if not dirty then return value else do
        put (now + 1, Map.insert key now modTimes)
        run task fetch
```

> 读法：key 没建过（`Nothing`）→ 脏；否则任一依赖的修改时间比它新 → 脏。脏就重建并更新修改时间，否则返回旧值。

### 5.2 Excel = 重启 + 脏位

```haskell
dirtyBitRebuilder :: Rebuilder Monad (k -> Bool) k v
dirtyBitRebuilder key value task = Task $ \fetch -> do
    isDirty <- get
    if isDirty key then run task fetch else return value
```

> 读法：脏位是外部系统**传递闭包**后给的（改一个单元格，它所有可能受影响的下游都标脏）。脏就重算，否则返回旧值。

### 5.3 Shake = 挂起 + 验证式轨迹

```haskell
vtRebuilder :: (Eq k, Hashable v) => Rebuilder Monad (VT k v) k v
vtRebuilder key value task = Task $ \fetch -> do
    upToDate <- verifyVT key (hash value) (fmap hash . fetch) =<< get
    if upToDate then return value else do
        (newValue, deps) <- track task fetch
        modify $ recordVT key (hash newValue) [ (k, hash v) | (k, v) <- deps ]
        return newValue
```

> 读法：`verifyVT` 拿「当前值哈希 + 依赖最新哈希」比对已有轨迹，`True` 就跳过；否则真跑（`track` 同时拿到值和依赖），把新轨迹记下来。**提前截断就在这里**——依赖重编了但产物哈希没变，`verifyVT` 返回 `True`，下游不重建。

### 5.4 云构建

```haskell
ctRebuilder :: (Eq k, Hashable v) => Rebuilder Monad (CT k v) k v
ctRebuilder key value task = Task $ \fetch -> do
    cachedValues <- constructCT key (fmap hash . fetch) =<< get
    case cachedValues of
        _ | value `elem` cachedValues -> return value
        cachedValue:_ -> return cachedValue
        [] -> do (newValue, deps) <- track task fetch
                modify $ recordCT key newValue [ (k, hash v) | (k, v) <- deps ]
                return newValue
```

> 读法：`constructCT` 返回候选值列表。当前值在列表里 → 跳过；列表非空 → 任选一个（直接拷，不用建）；空 → 真跑并记录。这就是「云端有人建过就能下载」。

## 6 工程细节

- **6.1 部分 store 与异常**：把 `v` 实例化成 `Maybe v` 或 `Either e v` 就能建模失败；但构建系统本身没法对错误做特殊处理（如提前中止）。
- **6.2 并行**：只影响调度器，不影响正确性。拓扑调度器在依赖全完成时启动任务；重启调度器多线程读队列；挂起调度器并行启动静态依赖。
- **6.3 不纯计算**：未跟踪依赖（如 gcc 版本）、非确定性（并行 GHC）、volatile（`RANDBETWEEN`）。正确性定义要放宽成 `getValue k result ∈ computeND task result`。
- **6.4 云实现**：通信、卸载、驱逐、浅构建。浅构建的正确性只要求输入和目标一致，放宽中间 key。
- **6.5 自追踪**：任务本身变了也要重算（Excel 改公式、Ninja 改规则）。实现方式是让规则也依赖「规则的值」。
- **6.6 迭代计算**：LaTeX 式定点、`A1 = A1 + 1`。论文不处理环，建议编码成有界迭代。
- **6.7 多态**：Shake 允许 key/value 多态（如多输出文件）。

![Fig. 11 Frankenbuild 示例](media/8a485d61de837b94a7993e56.png)

*Fig. 11（p.25）：深构造式轨迹 + 非确定性任务，导致 `report.txt` 与 `main.prof` 不一致——三种正确性定义都判它错。*

## 7 相关工作

Dune（箭头而非 monad）、Ninja（拓扑 + 验证式轨迹）、Nix（粗粒度依赖 + 哈希）、Pluto（允许环）、Redo、Tup（文件系统监视）、Fabricate（OS 级追踪，唯一建模不了的）。还有自调整计算（self-adjusting computation）和 memoization 两条线。

## 8 结论

构建系统的性质是两个实现选择的后果：**按什么顺序建**、**怎么判断要不要重建**。拆开后可以重组，找到设计空间的新点——最典型的是 Cloud Shake（挂起 + 构造式轨迹）。

## Checkpoint

- [ ] 为什么 `busy` 正确但不最小？举一个它重复计算的依赖形状。
- [ ] 提前截断为什么必须靠**内容哈希**，而不能靠时间戳？用 Fig. 3 解释。
- [ ] 「深构造式轨迹不能提前截断」和「它能省掉中间层验证」这两件事，为什么可以同时成立？
- [ ] 把 Table 2 的 12 个格子补全：哪些已有系统、哪些是空位、空位里哪个最值得做。
