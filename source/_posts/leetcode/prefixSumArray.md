---
title: 前缀和数组
date: 2026-08-25 17:00
categories:
    - LeetCode刷题
    - 经典数据结构算法
    - 数组算法
tags:
    - LeetCode
    - 数组
cover: https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRhsjDlhTKwghl6lAYR1gRXXhaXSE0zleqE7MjTbsFTgSj3QKHy4D3r9w8&s=10
---

> 前缀和技巧适用于快速、频繁地计算一个索引区间内的元素之和

## 1. 一维数组中的前缀和

这是一道例题，[区域和检索-数组不可变](https://leetcode.cn/problems/range-sum-query-immutable/)，计算数组区间内元素的和，这是一道标准的前缀和问题

```
给定一个整数数组  nums，处理以下类型的多个查询:

计算索引 left 和 right （包含 left 和 right）之间的 nums 元素的 和 ，其中 left <= right
实现 NumArray 类：

NumArray(int[] nums) 使用数组 nums 初始化对象
int sumRange(int i, int j) 返回数组 nums 中索引 left 和 right 之间的元素的 总和 ，包含 left 和 right 两点（也就是 nums[left] + nums[left + 1] + ... + nums[right] )
示例 1：

输入：
["NumArray", "sumRange", "sumRange", "sumRange"]
[[[-2, 0, 3, -5, 2, -1]], [0, 2], [2, 5], [0, 5]]
输出：
[null, 1, -1, -3]

解释：
NumArray numArray = new NumArray([-2, 0, 3, -5, 2, -1]);
numArray.sumRange(0, 2); // return 1 ((-2) + 0 + 3)
numArray.sumRange(2, 5); // return -1 (3 + (-5) + 2 + (-1)) 
numArray.sumRange(0, 5); // return -3 ((-2) + 0 + 3 + (-5) + 2 + (-1))
提示：

1 <= nums.length <= 10^4
-10^5 <= nums[i] <= 10^5
0 <= i <= j < nums.length
最多调用 10^4 次 sumRange 方法
```

如果没有`sumRange`函数需要计算并返回一个索引区间之内的元素和，没学过前缀和的情况下写法为：

```java
class NumArray {
	private int[] nums;
	public NumArray(int[] nums) {
		this.nums = nums;
	}

	public int sumRange(int left, int right) {
		// 用 for 循环遍历求和
		int sum = 0;
		for (int i = left; i <= right; i++) {
			sum += nums[i];
		}
		return sum;
	}
}
```

这个解法每次调用`sumRange`函数时，都要进行一次`for`循环遍历，时间复杂度为$O(N)$,而`sumRange`的调用频率可能非常高，所以这个算法的效率很低

正确的解法是使用前缀和技巧进行优化，使得`sumRange`函数的时间复杂度是$O(1)$：

```python
class NumArray:
    # 前缀和数组
    def __init__(self, nums: List[int]):
        # 输入一个数组，构造前缀和
        # preSum[0] = 0, 便于计算累加和
        self.preSum = [0] * (len(nums) + 1)
        # 计算nums的累加和
        for i in range(1, len(self.preSum)):
            self.preSum[i] = self.preSum[i - 1] + nums[i - 1]

    # 查询闭区间
    def sumRange(self, left: int, right: int) -> int:
        return self.preSum[right + 1] - self.preSum[left]
```

这个技巧在生活中也很常用。比如班级中有若干同学，每个同学有一个期末考试成绩(满分100)，现在我们要实现一个API，输入任意一个分数段，返回有多少个同学的成绩在这个分数段内

我们可以先通过技术排序的方式计算每个分数具体有多少个同学，然后利用前缀和技巧来实现分数段查询的API：

```java
int[] scores = new int[]{...};
// 试卷满分100
int[] count = new int[100 + 1];

// 记录每个分数有几个同学
for(int score: scores) {
    count[score]++;
}

// 构造前缀和数组
for(int i = 1; i < count.length; i++) {
    count[i] = count[i] + count[i - 1]
}

// 利用count这个前缀和数组进行分数段查询
// 查询分数在[80.90]之间的同学有多少
int result = count[90] - count[79]
```

## 2. 二维矩阵中的前缀和

[二维区域和检索-矩阵不可变](https://leetcode.cn/problems/range-sum-query-2d-immutable/description/)

我们可以用一个嵌套的`for`循环去遍历这个矩阵，但是这样的话`sumRegion`的复杂度就会更高

一个任意子矩阵的元素和可以转化成它周边几个大矩阵元素和的运算

![子矩阵的计算](image-10.png)

而这4个大矩阵有一个共同的特点，就是左上角都是`(0,0)`原点

那么这道题目一个很好的思路和一维数组中的前缀和是非常相似的，我们可以维护一个二维数组`preSum`,专门记录以原点为顶点的矩阵的元素之和，就可以用一次加减运算算出任意一个子矩阵的元素和

```python
class NumMatrix:

    def __init__(self, matrix: List[List[int]]):
        m = len(matrix)
        n = len(matrix[0])

        if m == 0 or n == 0:
            return
        
        self.preSum = [[0] * (n + 1) for _ in range(m + 1)]
        self.preSum[0][0] = 0
        self.preSum[0][1] = 0
        self.preSum[1][0] = 0

        for i in range(1, m + 1):
            for j in range(1, n + 1):
                self.preSum[i][j] = self.preSum[i-1][j] + self.preSum[i][j-1] - self.preSum[i - 1][j - 1] + matrix[i-1][j-1]

    def sumRegion(self, row1: int, col1: int, row2: int, col2: int) -> int:
        return self.preSum[row2 + 1][col2 + 1] - self.preSum[row2 + 1][col1] - self.preSum[row1][col2 + 1] + self.preSum[row1][col1]
```

这样， `sumRegion`的调用时间复杂度被压缩到了$O(1)$，这是典型的 **空间换时间**

## 3. 前缀和的局限性

**1. 使用前缀和技巧的前提是原数组nums不变**

如果原数组的某个元素改变了，那么`preSum`数组中该元素后面的值就会失效，需要重新花费 $O(n)$的时间复杂度计算`preSum`数组

**2. 前缀和只适用于存在逆运算的场景**

比如求和场景，直知道$x + 6 = 10$的情况下，可以推导出$x = 10 - 6 = 4$，求乘积的场景也是类似的

但是有些场景是没有逆运算的，比如 $max(x, 8) = 8$，那么我们无法推算出x的具体应该是多少

想要同时解决这两个问题，就需要更高级的数据结构，最通用的解决方案是 **线段树**

## 4. 前缀和技巧经典习题

### 4.1 前缀和

#### 1. 矩阵区域和

[1314. 矩阵区域和](https://leetcode.cn/problems/matrix-block-sum/description/)

```python
class Solution:
    def matrixBlockSum(self, mat: List[List[int]], k: int) -> List[List[int]]:
        m = len(mat)
        n = len(mat[0])
        res = [[0] * n for _ in range(m)]
        numMatrix = NumMatrix(mat)
        for i in range(m):
            for j in range(n):
                x1, y1 = max(0, i - k), max(0, j - k)
                x2, y2 = min(m - 1, i + k), min(n - 1, j + k)

                res[i][j] = numMatrix.sumRegion(x1, y1, x2, y2)

        return res

class NumMatrix:
    # 定义：preSum[i][j] 记录 matrix 中子矩阵 [0, 0, i-1, j-1] 的元素和
    def __init__(self, matrix):
        m, n = len(matrix), len(matrix[0])
        # 构造前缀和矩阵
        self.preSum = [[0] * (n + 1) for _ in range(m + 1)]
        for i in range(1, m + 1):
            for j in range(1, n + 1):
                # 计算每个矩阵 [0, 0, i, j] 的元素和
                self.preSum[i][j] = (self.preSum[i - 1][j] + self.preSum[i][j - 1] +
                                     matrix[i - 1][j - 1] - self.preSum[i - 1][j - 1])

    # 计算子矩阵 [x1, y1, x2, y2] 的元素和
    def sumRegion(self, x1, y1, x2, y2):
        # 目标矩阵之和由四个相邻矩阵运算获得
        return (self.preSum[x2 + 1][y2 + 1] - self.preSum[x1][y2 + 1] - self.preSum[x2 + 1][y1] + self.preSum[x1][y1])
```


#### 2. 寻找数组的中心下标

[724. 寻找数组的中心下标](https://leetcode.cn/problems/find-pivot-index/description/)

```python
class Solution:
    def pivotIndex(self, nums: List[int]) -> int:
        n = len(nums) + 1
        preSum = [0] * n
        
        for i in range(1, n):
            preSum[i] = preSum[i - 1] + nums[i - 1]

        for i in range(n - 1):
            if preSum[i] == preSum[-1] - preSum[i + 1]:
                return i

        return -1
```

### 4.2 前缀积

#### 1. 除自身以外数组的乘积

[238.除了自身以外数组的乘积](https://leetcode.cn/problems/product-of-array-except-self/)

```python
class Solution:
    def productExceptSelf(self, nums: List[int]) -> List[int]:
        n = len(nums) + 1
        preProduct = [1] * n
        postProduct = [1] * n

        for i in range(1, n):
            preProduct[i] = preProduct[i - 1] * nums[i - 1]
            postProduct[n - i - 1] = postProduct[n - i] * nums[n - i - 1]

        res = [None] * (n - 1)
        for i in range(n - 1):
            res[i] = preProduct[i] * postProduct[i + 1]

        return res
```

#### 2. 最后k个数的乘积

[1352.最后K个数的乘积](https://labuladong.online/zh/algo/problem-set/perfix-sum/)

**基本思路**

这道题还是和之前类似的方法使用前缀积的方法。先在最前面放一个哨兵`preProduct[0] = 1`方便计算

数组最后k个元素的积实际上就是$a_{n‑k+1}\times a_{n‑k+2}\times ... \times a_n = \frac{preProduct[n]}{preProduct[n - k]}$

但是由于这是前缀积，所以`0`是一个非常不好处理的问题，一旦我们`add`了一个`0`

- 不管乘什么，包含这个0的区间乘积全部都是0
- **0前面所有的前缀积全部失败**，不能再参与后续`getProduct`的计算

!!! example
- 输入：`[3,2,0,4,5]`

任何`preProduct`，如果选取的窗口包含这个0，结果直接返回0

重置之后我们的`preProduct`数组是`[1, 4, 20]`，长度为3，有效数字只有两个

如果我们此时调用`getProduct(3)`，想要最后3个数字，但是有效只有2个。这时就说明 **k个里面跨过了之前那个0**，答案直接就是0
!!!

```python
class ProductOfNumbers:

    def __init__(self):
        self.preProduct = [1]
        

    def add(self, num: int) -> None:
        if num == 0:
            self.preProduct = [1]
            return

        self.preProduct.append(self.preProduct[-1] * num)
        

    def getProduct(self, k: int) -> int:
        n = len(self.preProduct)
        if k >= n:
            return 0

        return self.preProduct[-1]//self.preProduct[-k-1]
```

### 4.3 前缀和+哈希表

前缀和数组可以帮助我们快速计算子数组的元素之和，但是如果我们想寻找某个符合条件的子数组，这样就需要新的方案了

例如，我们要在`nums`中寻找和为`target`的子数组，就算有前缀和数组的帮助，我们也要写一个for嵌套

```java
for(int i = 1; i < preSum.length; i++) {
    for(int j = 0; j < i; j++) {
        if(preSum[i] - preSum[j] == target) {
            // 找到子数组
        } 
    }
}
```

但是我们可以借助哈希表记录每一个前缀和对应的索引，这样就能快速计算目标和为`target`的子数组了：

```java
// 前缀和到所有的映射
HashMap<Integer, Integer> valToIndex;
// 一般我们让preSum比nums数组多一位，因为第一位要放0
int[] preSum = new int[nums.length + 1];

for(int j = 0; j < preSum.length; j++) {
    valToIndex.put(preSum[j], j);
}

for(int i = 1; i < preSum.length; i++) {
    int need = preSum[i] - preSum[j];
    if(valToIndex.containsKey(need)) {
        // nums[valToIndex.get(need).. i-1] 就是和为 target 的子数组
        // 注意，preSum和nums有一位索引偏移，所以是i - 1
    }
}
```

> 这样时间复杂度就从平方级降到了线性级别

#### 1. 525 连续数组

[525. 连续数组](https://leetcode.cn/problems/contiguous-array/description/)

**基本思路**

首先我们做一个等价，题目让我们找`0`和`1`数量相同的最长子数组**，如果我们把`0`视作`-1`**，就把题目变成了 **寻找和为0**的最长子数组

涉及到和为`×××`的子数组，就是要考察 **前缀和和哈希表**的结合使用了

求和为0的最长子数组，相当于让我们去找`preSum`数组中找`i, j`，使得`preSum[i] - preSum[j] == 0`，其中`i > j`且`i - j`要尽可能大

那么我们用一个哈希表`valtoIndex`存储前缀和到索引的映射，给定任意`preSum[i]`，我们都能通过`valtoIndex`快速判断是否存在`j`，使得`preSum[i] - preSum[j] == 0`

```python
def findMaxLength(self, nums: List[int]) -> int:
    n = len(nums)
    preSum = [0] * (n + 1)
    for i in range(1, n + 1):
        preSum[i] = preSum[i - 1] + (-1 if nums[i] == 0 else 1)

    val_to_index = {}
    res = 0
    for i in range(n + 1):
        # 如果这个前缀和还没有对应的索引，说明这个前缀和第一次出现，记录下来
        if preSum[i] not in val_to_index:
            val_to_index[preSum[i]] = i
        # 入如果这个前缀和已经在字典中，说明这时preSum[i]== preSum[j]
        else:
            res = max(res, i - val_to_index[preSum[i]])

    return res
```

其实在这里我们根本不需要用一个数组来表示前缀和，我们直接用一个变量记住前n项的和，然后不断将这个变量的值放进字典中就可以了

```python
class Solution:
    def findMaxLength(self, nums: List[int]) -> int:
        cur_sum = 0
        n = len(nums)
        val_to_index = {0:-1}
        res = 0
        for i in range(n):
            cur_sum += -1 if nums[i] == 0 else 1
            if cur_sum not in val_to_index:
                val_to_index[cur_sum] = i
            else:
                res = max(res, i - val_to_index[cur_sum])

        return res
```

这里有一个直观上看起来很奇怪的点，为什么`value_to_index[0]`要为`-1`呢？因为有效子数组是从数组最开头`(nums[0])`到`i`，这个区间的左边界在前面，需要一个虚拟占位位置

#### 2. 523 连续子数组和

[连续子数组和](https://leetcode.cn/problems/continuous-subarray-sum/description/)

```python
class Solution:
    def checkSubarraySum(self, nums: List[int], k: int) -> bool:
        cur_sum = 0
        val_to_index = {0: -1}
        n = len(nums)
        for i in range(n):
            cur_sum += nums[i]
            rem = cur_sum % k
            if rem not in val_to_index:
                val_to_index[rem] = i
            else:
                if i - val_to_index[rem] >= 2:
                    return True
        
        return False

```

**基本思路**

这道题和连续数组的思路非常相似，都是考察前缀和技巧和哈希表的结合使用

这道题让我们寻早长度至少为2且和为`k`的倍数的子数组，也就是寻找`i,j`使得`(preSum[i] - preSum[j])%k == 0`其实就是`preSum[i] % k == preSum[j] % k`

所以我们使用一个哈希表，记录`preSum[j] % k`的值以及其对应的索引，就可以快速判断出`preSum[i]`是否符合条件了


```python
from typing import List

class Solution:
    def checkSubarraySum(self, nums: List[int], k: int) -> bool:
        cur_sum = 0
        # key:前缀和余数，value：nums下标，初始余数0对应虚拟下标-1
        remainder_to_index = {0: -1}
        n = len(nums)
        for i in range(n):
            cur_sum += nums[i]
            rem = cur_sum % k
            if rem not in remainder_to_index:
                # 只存第一次出现的余数
                remainder_to_index[rem] = i
            else:
                # 相同余数出现，校验子数组长度至少2
                if i - remainder_to_index[rem] >= 2:
                    return True
        return False

```

#### 3. 和为K的子数组

[和为K的子数组](https://leetcode.cn/problems/subarray-sum-equals-k/description/)

这道题和前两道题目最大的区别是，需要维护`preSum`前缀和数组的同时动态维护`count`映射，而不能等到`preSum`计算完成后再处理`count`，因为`count[need]`应该维护`preSum[0...i]`中值为`need`的个数，而不能像我们之前那样一股脑将全部元素都扔进字典中

```python
from typing import List
class Solution:
    def subarraySum(self, nums: List[int], k: int) -> int:
        n = len(nums)
        preSum = [0] * (n + 1)
        for i in range(1, n+1):
            preSum[i] = preSum[i-1] + nums[i-1]

        val_to_index = {0: 1}
        res = 0
        for i in range(1, n+1):
            need = preSum[i] - k
            if need in val_to_index:
                res += val_to_index[need]
            # 查询完，才把当前preSum[i]加入计数
            val_to_index[preSum[i]] = val_to_index.get(preSum[i],0)+1
        return res
```

同样这道题目依然完全不需要维护前缀数组，直接使用变量也是完全可以的

```python
class Solution:
    def subarraySum(self, nums: List[int], k: int) -> int:
        cur_sum = 0
        count_map = {0:1}
        res = 0
        for num in nums:
            cur_sum += num
            need = cur_sum - k
            if need in count_map:
                res += count_map[need]
            count_map[cur_sum] = count_map.get(cur_sum,0)+1
        return res
```

#### 4. 1124 表现良好的最长时间段

[1124. 表现良好的最长时间段](https://leetcode.cn/problems/longest-well-performing-interval/)

```python
class Solution:
    def longestWPI(self, hours: List[int]) -> int:
        current_sum = 0
        res = 0
        val_to_index = {0: -1}
        for i,num in enumerate(hours):
            current_sum += -1 if hours[i] <= 8 else 1
            if current_sum > 0:
                res = max(res, i + 1)
            else: 
                if current_sum - 1 in val_to_index:
                    res = max(res, i - val_to_index[current_sum - 1])
            if current_sum not in val_to_index:
                val_to_index[current_sum] = i
        
        return res
```

#### 5. 974 和可以被K整除的子数组

[974 和可以被K整除的子数组](https://leetcode.cn/problems/subarray-sums-divisible-by-k/submissions/748816074/)

**基本思路**

这道题目是前缀和数组技巧加上前缀和与哈希表结合后的进一步扩展。本题的哈希表中不是记录前缀和道索引的映射，而是 **记录前缀和的余数到频率的映射**

子数组`nums[i...j]`中的元素之和能被`k`整除，也可以理解为：

```python
    sum(nums[0...i]) % k == sum(nums[0...j]) % k
=> (sum(nums[0...i]) - sum(nums[0...j])) % k == 0
=> sum(nums[i...j]) % k == 0
```

而`sum(nums[0...i])`是我们可以用前缀和数组和数组快速计算的，在配合哈希表对子数组的数量进行技术，即可一次遍历解决这个问题，具体实现看代码

```python
class Solution:
    def subarraysDivByK(self, nums: List[int], k: int) -> int:
        n = len(nums)
        result = 0
        current_sum = 0
        remainder_to_index = {0:1} # 这里是因为一旦直接存在一个子数组的余数为0，那么这一部分是直接满足题意的，但是按照我们的逻辑这样的子数组是无法被统计的
        for i in range(n):
            current_sum += nums[i]
            remainder = current_sum % k
            if remainder < 0:
                remainder += k
            if remainder not in remainder_to_index:
                remainder_to_index[remainder] = 1
            else:
                count = remainder_to_index[remainder]
                result += count
                remainder_to_index[remainder] = count + 1
        
        return result
```

