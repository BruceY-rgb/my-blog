import type { Entry } from "./records";
export const demos = new Map([
  ["use-state", "useState 切页"],
  ["mini-route", "迷你路由"],
  ["csr", "客户端渲染"],
]);

export const examples: Record<string, Entry> = {
  prefix: {
    id: "prefix",
    title: "前缀和与区间查询",
    language: "python",
    updated: 0,
    code: `def prefix_sums(nums):
    sums = [0]
    for value in nums:
        sums.append(sums[-1] + value)
    return sums


nums = [-2, 0, 3, -5, 2, -1]
prefix = prefix_sums(nums)

# 查询闭区间 [left, right]
for left, right in [(0, 2), (2, 5), (0, 5)]:
    total = prefix[right + 1] - prefix[left]
    print(f"[{left}, {right}] → {total}")`,
    notes:
      "prefix[i] 只包含下标 i 之前的数。右端点也要算进去，所以取 prefix[right + 1]。\n\n把区间换成 [2, 2]，结果应该是 3。",
    stdin: "",
    source: "../2026/08/25/leetcode/prefixSumArray/",
    article: "前缀和数组",
  },
  unique: {
    id: "unique",
    title: "数组去重",
    language: "javascript",
    updated: 0,
    code: `const words = readline().trim().split(/\\s+/)
const counts = new Map()

for (const word of words) {
  counts.set(word, (counts.get(word) ?? 0) + 1)
}

for (const [word, count] of counts) {
  console.log(word, count)
}`,
    notes: "Map 按首次插入的顺序迭代。重复的单词只更新次数，位置保持不变。",
    stdin: "blue green blue yellow green blue",
  },
};
