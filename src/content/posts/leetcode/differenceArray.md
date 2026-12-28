---
title: 实现动态数组
date: '2026-08-10 17:00'
categories:
  - LeetCode刷题
  - 经典数据结构算法
  - 数组算法
tags:
  - LeetCode
  - 动态数组
cover: 'https://www.guru99.com/images/cpp-dynamic-allocation-of-arrays.png'
description: >-
  前缀和技巧主要使用的场景是原始数组不会被修改的情况下，频繁查询某个区间的累加和，核心代码就是下面这段 [前缀和数组示意图] preSum[i] 就代表着
  nums[0...i-1] 所有元素的累加和，如果我们想求区间 nums[i...j] 的累加和，只要计算 preSum[j + 1] -
  preSum[i] 即可，
published: true
legacyPath: 2026/08/10/leetcode/differenceArray
sourcePath: leetcode/differenceArray.md
---

前缀和技巧主要使用的场景是原始数组不会被修改的情况下，频繁查询某个区间的累加和，核心代码就是下面这段

```python
class PrefixSum:
    # 前缀和数组
    def __init__(self, nums: List[int]):
        self.prefix = [0] * (len(nums) + 1)
        # 计算 nums 的累加和
        for i in range(1, len(self.prefix)):
            self.prefix[i] = self.prefix[i - 1] + nums[i - 1]

    # 查询闭区间[i, j]的累加和
    def query(self, i: int, j: int) -> int:
        return self.prefix[j + 1] - self.prefix[i]
```

![前缀和数组示意图](/my-blog/2026/08/10/leetcode/differenceArray/image-14.png)

`preSum[i]`就代表着`nums[0...i-1]`所有元素的累加和，如果我们想求区间`nums[i...j]`的累加和，只要计算`preSum[j + 1] - preSum[i]`即可，而不需要遍历整个区间求和

我们现在要研究一个和前缀和数组非常相似的算法技巧—— **差分数组**，差分数组的主要适合场景是**频繁对原始数组的某个区间的元素进行增减**

比如说，我们现在输入一个数组`nums`，然后又要求给区间`nums[2...6]`全部加1，再给`nums[3...9]`全部减3，再给`nums[0...4]`全部加2...

一系列操作之和我们怎么知道最后`nums`数组的值是什么

常规的思路很简单：在某个区间内对数组元素进行操作，我们就直接用一个`for`循环做操作就可以了。这种思路的时间复杂度是 $O(N)$，由于这个场景下对`nums`的修改非常频繁，所以效率很低下

这里就需要差分数组的技巧，类似前缀和技巧构造的`preSum`数组，我们先对`nums`数组构造一个`diff`差分数组，**`diff[i]` = `nums[i] - nums[i - 1]`**

```python
diff = [0] * len(nums)
# 构造差分数组
diff[0] = nums[0]
for i in range(1, len(nums)):
    diff[i] = nums[i] - nums[i - 1]
```

![差分数组的示意图](/my-blog/2026/08/10/leetcode/differenceArray/image-15.png)

通过这个`diff`数组可以反推出原始数组`nums`。代码逻辑如下：

```python
res = [0] * len(diff)
# 根据差分数组构造结果数组
res[0] = diff[0]
for i in range(1, len(diff)):
    res[i] = res[i - 1] + diff[i]
```
