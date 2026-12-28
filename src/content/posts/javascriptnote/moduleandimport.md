---
title: 模块与导入
date: '2026-09-04 11:00'
categories:
  - JavaScript基础入门
tags:
  - JavaScript
cover: >-
  https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSxKSDQ00eU7fPVuCLmLucTkI2m4WNiwCR1GQGwJAQNdObeM8g8h-36dFE&s=10
description: >-
  JavaScript 有一个特点： 大量常用功能是全局可用的 。 Math , Array , Map , Set , console , JSON
  这些直接就能用，不需要导入 和 Python,Java 相比，大部分不需要手动 import 但是在 Node.js 环境中，有些模块还是需要用
  require 来加载的
published: true
legacyPath: 2026/09/04/javascriptnote/moduleandimport
sourcePath: javascriptnote/moduleandimport.md
---

`JavaScript`有一个特点：**大量常用功能是全局可用的**。`Math`,`Array`,`Map`,`Set`,`console`,`JSON`这些直接就能用，不需要导入

和`Python,Java`相比，大部分不需要手动`import`

但是在`Node.js`环境中，有些模块还是需要用`require`来加载的。

## 1. `Node.js`模块系统

`Node.js`使用`CommonJS`模块桂发，核心由两部分组成

- 用`require()`导入模块
- 用`module.exporets()`导出内容

```js
// 导入内置模块
const os = requires('os');

// 导入自定义文件
const utils = require('.utils');

// 写入第三方包
const { PriorityQueue } = require('@datastructures-js/priority-queue');
```

导入自定义文件时，路径要以`./`或`../`开头，表示相对路径。不加前缀的话，`Node.js`会去`node_modules`目录找第三方包

```js
// 内置模块
const os = require('os');
console.log("平台：", os.platform());
console.log("CPU架构：", os.arch());

// 全局对象不需要require,直接用
console.log("Math.PI=", Math.PI);
console.log("max(3,1,4) =", Math.max(3, 1, 4));

// JSON也是全局的
const obj = { name:"Alice", age: 25 };
const jsonStr = JSON.stringify(obj);
console.log("JSON:", jsonStr);
console.log("解析:", JSON.parse(jsonStr).name);
```

## 3. 导出模块内容

在`CommonJS`中，一个文件要对外提供函数或者变量，需要通过`module.exports`导出：

```js
// math_utils.js
function factorial(n) {
    if (n <= 1) return 1;
    return n * factorial(n - 1);
}

function isPrime(n) {
    if (n < 2) return false;
    for (let i = 2; i * i <= n; i++) {
        if (n % i === 0) return false;
    }
    return true;
}

// 把要导出的函数挂到module.exports上
module.exports = { factorial, isPrime };
```

其他文件就可以`require`进来使用了：

```js
// main.js
const { factorial, isPrime } = require('./math_utils');
console.log(factorial(5));  // 120
console.log(isPrime(7));    // true
```
