---
title: 函数与闭包
date: '2026-09-04 16:00'
categories:
  - JavaScript基础入门
tags:
  - JavaScript
cover: >-
  https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSxKSDQ00eU7fPVuCLmLucTkI2m4WNiwCR1GQGwJAQNdObeM8g8h-36dFE&s=10
description: >-
  - 函数是代码的基本组织单元 - 闭包是函数的一个强大特性 1. 函数 函数就是一段可以重复调用的代码块，给它一个名字，需要的时候调用就可以 1.1
  函数定义和调用 最基本的函数定义方式是用 function 关键字： 这里有两个要注意的地方 - JavaScript
  的函数参数不需要写类型，直接写参数名就行 - 如果
published: true
legacyPath: 2026/09/04/javascriptnote/functionandClosure
sourcePath: javascriptnote/functionandClosure.md
---

- 函数是代码的基本组织单元
- 闭包是函数的一个强大特性

## 1. 函数

函数就是一段可以重复调用的代码块，给它一个名字，需要的时候调用就可以

### 1.1 函数定义和调用

最基本的函数定义方式是用`function`关键字：

```js lab=function-calls
// 定义一个函数：计算两个数的和
// function 是关键字，add 是函数名，(a, b) 是参数列表
function add(a, b) {
    return a + b;
}

// 没有返回值的函数
function greet(name) {
    console.log("你好，" + name + "!");
}

// 调用函数
let result = add(3, 5)
// 输出：8
console.log(result)

// 输出：你好，JavaScript
greet("JavaScript")

// 函数的返回值可以直接参与运算
// 输出：19
console.log(add(10, 9));

// 没有 return 的函数，返回值是 undefined
function doNothing() {
    // 啥也不干
}
// 输出：undefined
console.log(doNothing());
```

这里有两个要注意的地方

- `JavaScript`的函数参数不需要写类型，直接写参数名就行
- 如果函数米有`return`语句(或者`return`后面没跟值)，返回值就是`undefined`

### 1.2 箭头函数

箭头函数是`ES6`引入的一种更简洁的函数写法，用`=>`来定义

```js lab=arrow-functions
// 普通函数写法
function add(a, b) {
    return a + b;
}

// 箭头函数写法：把函数赋值给一个变量
const addArrow = (a, b) => {
    return a + b;
};

// 如果函数体只有一行，return，可以省略花括号和return
const addShort = (a, b) => a + b;

// 三种写法效果完全一样
// 输出：8 8 8 
console.log(add(3, 5));
console.log(addArrow(3, 5));
console.log(addShort(3, 5));

// 只有一个参数时，可以省略括号
```

箭头函数的规则：

- 多个单数或者没有参数，必须加括号`(a,b) => ...`或`() =>`
- 只有一个参数，可以**省略括号**`x => ...`
- 函数体只有一行且就是返回值，可以 **省略花括号和return**：`(a,b) => a + b`
- 函数体有多行：必须加花括号和return：`(a, b) => { ... return ...; }`

### 1.3 默认参数

给参数设置默认值，调用时如果没传这个参数，就自动使用默认值：

```js
// base的默认值是 10
const power = (x, base = 10) => {
    return x * base;
}

// 传了两个参数，base = 100
// 输出：500
console.log(power(5, 100));

// 只传了一个参数，base 使用默认值 10
// 输出：50
console.log(power(5));

// 实用例子：创建数组，默认填充0
const createArray = (size, filValue = 0) => {
    let arr = [];
    for(let i = 0; i < size; i++){
        arr.push(fileValue);
    }

    return arr;
};

// 输出:[0,0,0,0,0]
console.log(createArray(5));
// 输出：[-1, -1, -1]
console.log(createArray(3, -1));
```

### 1.4 剩余参数

有时候我们不知道调用者具体会传入多少个参数，用`...args`可以把所有 **多余的**参数手机成一个数组：

```js lab=rest-parameters
// ...nums把所有参数手机成一个数组
const sum = (...nums) => {
    let total = 0;
    for(let n of nums) {
        total += n;
    }

    return total;
}

// 输出：6
console.log(sum(1, 2, 3));
// 输出：15
console.log(sum(1, 2, 3, 4, 5));
// 输出：0
console.log(sum());

// 可以和普通参数混用，但是剩余参数必须放在后面
const printInfo = (name, ...scores) => {
    console.log(name + "的成绩" + scores.join(","));
};

// 输出：Alice 的成绩：90, 85, 92
printInfo("Alice", 90, 85, 92);
// 输出：Bob 的成绩：78
printInfo("Bob", 78);
```

## 2. 闭包

闭包是`JavaScript`中一个非常核心的概念，它的原理非常简单：**当一个函数访问了它外部作用域的变量时，就形成了闭包**

也就是说：函数不仅能使用自己内部定义的变量，还能记住并使用定义它时所处环境中的变量

```js lab=greeter
const createGreeter = (greeting) => {
    // 返回一个内部函数
    // 这个内部函数记住了外部的greeting变量
    return (name) => {
        console.log(greeting + ", " + name + "! ");
    };
};

// hello函数记住了greeting = "你好"
const hello = createGreeter("你好");
// bye 函数记住了 greeting = "再见"
const bye = createGreeter("再见");

// 输出：你好，小明！
hello("小明");
// 输出：再见，小红！
bye("小红");

// hello和bye各自记住了不同的greeting, 互不干扰
// 输出：你好，小红
hello("小红");
```

> 内部函数把外部变量关在了自己的作用域里，不让它被回收

### 2.1 闭包计数器

闭包最经典的应用就是做计数器，每次调用都能记住上一次的状态：

```js
const makeCounter = () => {
    let count = 0;
    // 返回的函数记住了外部的count 变量
    return () => {
        count++;
        return count;
    };
};

const counter = makeCounter();
// 输出1
console.log(counter());
// 输出2
concole.log(counter());

const counter2 = makeCounter();
// 输出1(counter2有自己的count)
console.log(counter2());
```

`makeCounter`返回的匿名函数记住了外部变量`count`,每次调用都会修改并返回它。不同的闭包实例各自维护自己的`count`，互不干扰

### 2.2 闭包在sort中的应用

闭包在刷算法题时有一个非常常见的用法：给数组排序时自定义排序规则

```js lab=custom-sort
let nums = [3, 1, 4, 1, 5, 9, 2, 6];

// sort的参数是一个函数，这个函数定义排序规则
// 返回负数：a排在前面
// 返回正数：b排在前面
// 返回0：顺序不变

// 从小到大排序
nums.sort((a, b) => a - b);
// 输出:[1, 1, 2, 3, 4, 5, 6, 9]
console.log(nums);

// 从大到小排序
nums.sort((a, b) => b - a);
// 输出：[ 9, 6, 5, 4, 3, 2, 1, 1 ]
console.log(nums);

// 闭包的威力：排序规则可以使用外部变量
let priority = {
    1: 3,
    2: 1,
    3: 2
};

let data = [1, 2, 3, 2, 1, 3];
// 按照priority中定义的优先级排序
data.sort((a, b) => priority[a] - priority[b]);
// 输出：[ 2, 2, 3, 3, 1, 1 ]
console.log(data);
```

`sort`方法接受一个比较函数作为参数，这个函数能访问来自外部的`priority`变量。这就是闭包在实战中的典型应用：**排序函数闭合了外部的数据，用它来决定排序规则**

### 2.3 函数也是对象

在`JavaScript`中有一个很重要的特性：**函数在JavaScript中也是一种对象**，可以像普通值一样被赋值、传递、存储

这个特点我们其实已经在用了：箭头函数赋值给变量、把函数作为参数传给`sort`，从函数中返回另一个函数，这些都是 **函数是一等公民**的体现

```js lab=first-class-functions
// 函数可以赋值给变量
const greet = (name) => "你好，" + name;

// 函数可以放进数组
const operations = [
    (x) => x + 1,
    (x) => x * 2,
    (x) => x ** 2
];

// 遍历数组，依次调用每个函数
let value = 3;
for (let op of operations) {
    console.log(op(value));
}
// 输出：
// 4  (3 + 1)
// 6  (3 * 2)
// 9  (3 ** 2)

// 函数可以作为参数传递（回调函数）
const apply = (fn, x) => fn(x);
// 输出：你好，世界
console.log(apply(greet, "世界"));
// 输出：10
console.log(apply((x) => x * 2, 5));
```

这个概念很重要。`JavaScript`中到处都在把函数 **传来传去**：排序时传比较函数、遍历时传回调函数、闭包中返回函数。
