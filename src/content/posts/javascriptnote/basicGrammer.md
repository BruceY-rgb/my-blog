---
title: JavaScript基础语法
date: '2026-08-30 11:00'
categories:
  - JavaScript基础入门
tags:
  - JavaScript
cover: >-
  https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSxKSDQ00eU7fPVuCLmLucTkI2m4WNiwCR1GQGwJAQNdObeM8g8h-36dFE&s=10
description: >-
  在开始之前，我们先提及一个经常看到的词： ES6 。 JavaScript 的正式名称叫 ECMAScript ，ES6 就是它在 2015 年发布的第 6
  个大版本。这个版本加了很多好用的新语法，比如 let/const、箭头函数、class、模板字符串等等。现在这些语法已经是标准写法了，所有主流浏览器和
  Node.
published: true
legacyPath: 2026/08/30/javascriptnote/basicGrammer
sourcePath: javascriptnote/basicGrammer.md
---

在开始之前，我们先提及一个经常看到的词：**ES6**。`JavaScript`的正式名称叫`ECMAScript`，ES6 就是它在 2015 年发布的第 6 个大版本。这个版本加了很多好用的新语法，比如 let/const、箭头函数、class、模板字符串等等。现在这些语法已经是标准写法了，所有主流浏览器和 Node.js 都支持。后面教程中提到「ES6 引入的」，你知道它就是指这次更新就行。

## 1. 输出

`JavaScript`最常用的输出方式是`console.log()`，它会在控制台打印内容，并**自动换行**

```js lab=console-output
// 打印一个字符串
console.log("Hello, world!");

// 打印数字
console.log(42);

// 打印多个值，用逗号分隔，输出时用空格隔开
console.log("姓名:", "Alice", "年龄", 25);

// 也可以用模板字符串（反引号 + ${}）
let name = "Bob";
let age = 30;
console.log(`${name} 今年 ${age} 岁`);
```

`console.log()`每次调用都会 **自动换行**。如果不想换行，可以用`process.stdout.write()`

> 该方法只能输出字符串，数字要先转成字符串

```js
// process.stdout.write 不会自动换行
// 注意：它只能输出字符串，数字要先转成字符串
process.stdout.write("A");
process.stdout.write("B");
process.stdout.write("C");
// 输出：ABC（都在同一行）
console.log(); // 手动换一行

// 数字要转成字符串才能用 write
process.stdout.write(String(100));
console.log();
```

## 2. 输入处理

在算法题中，经常需要从标准输入读取数据。`JavaScript`用`readline`模块来逐行读取输入，这是最常用的方式：

```js
const readline = require("readline");
const rl = readline.createInterface({
    input: process.stdin
});

let lines = []
rl.on("line", (line) => {
    lines.push(line);
});

rl.on("close", () => {
    // 输入结束后，lines数组里存着每一行的内容
    let name = lines[0]
    let age = lines[1];
    console.log("姓名：" + name);
    console.log("年龄：" + age);
});
```

1. `readline.createInterface()`：创建一个读取器，绑定到标准输入`process.stdin`
2. `rl.on("line", ...)`每读到一行就把它存进`lines`数组
3. `rl.on("close", ...)`输入全部读完之后，在这个回调函数里处理数据

> 这可以看做一个模板，核心思路就是 **先把所有输入收集起来，等输入结束之后再统一处理**

!!! example "读取两个数并求和"
```js
const readline = require("readline");
const rl = readline.createInterface({
    input: process.stdin
});

let lines = []
rl.on("line", (line) => {
    lines.push(line.trim());
});

rl.close("close", ()=>{
    // 第一行有两个参数
    let parts = lines[0].split(" ");
    let a = parseInt(parts[0]);
    let b = parseInt(parts[1]);
    console.log(a + b);
});
```
</aside>

## 3. 变量

`JavaScript`有三种声明变量的方式

- `let`:声明可修改的变量
- `const`:声明常量，赋值后不能修改
- `var`:功能和`let`类似，但是比较古早不推荐使用

```js lab=variables
// let：声明可以修改的变量
let score = 80;
console.log(score); // 输出：80
score = 95; // 可以重新赋值
console.log(score); // 输出：95

// const：声明常量，赋值后不能修改
const PI = 3.14159;
console.log(PI); // 输出：3.14159
// PI = 3.14; // 这行会报错！const 不允许重新赋值

// 声明时可以不赋值（仅 let 可以）
let x;
console.log(x); // 输出：undefined
x = 42;
console.log(x); // 输出：42
```

> 我们日常写代码，统一使用`let`和`const`即可

## 4. 数据类型

`JavaScript`有几种基本数据类型

![JavaScript基本数据类型](/my-blog/2026/08/30/javascriptnote/basicGrammer/image.png)

```js lab=data-types
// number：整数和小数都是 number，不区分
let intNum = 42;
let floatNum = 3.14;
let negative = -10;
console.log(intNum, floatNum, negative);

// string：用双引号、单引号或反引号都行
let s1 = "双引号";
let s2 = '单引号';
let s3 = `反引号，支持 ${1 + 1} 这样嵌入表达式`;
console.log(s1, s2, s3);

// boolean：只有 true 和 false 两个值
let isOK = true;
let isFail = false;
console.log(isOK, isFail);

// null 和 undefined
let a = null;       // 主动设置为空
let b;              // 声明了但没赋值，自动是 undefined
console.log(a, b);
```

!!! warning "注意"

有一个值得注意的点:`JavaScript`的`number`类型不区分整数和浮点数，`42`和`42.0`是完全一样的。折让数字处理变得非常简单，但是`0.1+0.2`的结果不是`0.3`这个经典的问题在所有编程语言中都存在

!!!

用`typeof`运算符可以检查一个值的类型

```js lab=typeof
console.log(typeof 42);          // "number"
console.log(typeof 3.14);        // "number"
console.log(typeof "hello");     // "string"
console.log(typeof true);        // "boolean"
console.log(typeof undefined);   // "undefined"
// 注意这个特例：typeof null 返回 "object"
// 这是 JavaScript 早期的一个 bug，一直保留下来了
console.log(typeof null);        // "object"
```

## 5. 类型转换

不同类型之间经常需要互相转换，`JavaScript`提供了几个常用函数

```js lab=number-and-string
// 字符串转数字
console.log(Number("42"));       // 42
console.log(Number("3.14"));     // 3.14
console.log(Number("abc"));      // NaN（转换失败）

// parseInt 和 parseFloat：从字符串开头解析数字
console.log(parseInt("42abc"));      // 42（解析到非数字字符就停）
console.log(parseInt("3.99"));       // 3（只取整数部分）
console.log(parseFloat("3.14xyz"));  // 3.14

// 数字转字符串
console.log(String(42));         // "42"
console.log(String(3.14));       // "3.14"
// 也可以用 .toString()
console.log((42).toString());    // "42"
```

- `Number`会严格转转换整个字符串，如果字符串里面有非数字字符就返回`NaN`
- `ParseInt()`和`ParseFoat()`更宽松，它们从字符串开头开始解析，遇到非数字字符就停止

还有一个我们会经常碰到的情况：字符串拼接时的隐式转换

```js lab=implicit-conversion
// 字符串 + 数字 = 字符串拼接
console.log("age: " + 25);      // "age: 25"
console.log("3" + 4);           // "34"（字符串拼接，不是加法！）

// 其他运算符会把字符串转成数字
console.log("10" - 3);          // 7
console.log("6" * 2);           // 12
console.log("8" / 4);           // 2

// 所以要小心 + 号的双重含义
// 想做数学加法，确保两边都是数字
console.log(Number("3") + 4);   // 7
```

这里的关键：`+`**遇到字符串就变成拼接，其他算数运算符会自动把字符串转换成数字**。

## 6. 运算符

### 6.1 算数运算符

```js lab=arithmetic
let a = 17, b = 5;

console.log(a + b);   // 22（加法）
console.log(a - b);   // 12（减法）
console.log(a * b);   // 85（乘法）
console.log(a / b);   // 3.4（除法，注意：结果是小数！）
console.log(a % b);   // 2（取余数，17 = 5 * 3 + 2）
console.log(2 ** 10); // 1024（幂运算，2 的 10 次方）

// 想要整数除法，用 Math.floor() 取整
console.log(Math.floor(17 / 5)); // 3

// 自增自减
let c = 10;
c++;
console.log(c); // 11
c--;
console.log(c); // 10

// 复合赋值
c += 5;  // 等价于 c = c + 5
console.log(c); // 15
c *= 2;  // 等价于 c = c * 2
console.log(c); // 30v
```

<aside class="admonition warning">
`JavaScript`的除法`/`默认就是数学中的除法，`17/5`得到`3.4`，不会**自动截断成整数**。想要整数除法的效果，就用`Math.floor()`向下取整
</aside>

### 6.2 比较运算符

```js lab=comparisons
let a = 10, b = 20;

console.log(a > b);    // false
console.log(a < b);    // true
console.log(a >= 10);  // true
console.log(a <= 9);   // false

// === 严格相等（推荐使用）
// 类型和值都必须相同才返回 true
console.log(5 === 5);      // true
console.log(5 === "5");    // false（类型不同）
console.log(null === undefined); // false

// !== 严格不等
console.log(5 !== "5");    // true

// == 宽松相等（不推荐，容易踩坑）
// 会先做类型转换再比较
console.log(5 == "5");     // true（坑！字符串被转成了数字）
console.log(0 == false);   // true（坑！）
console.log("" == false);  // true（坑！）
console.log(null == undefined); // true（坑！）
```

`JavaScript`有两套相等运算符：

- `===`：严格相等
- `==`：宽松相等

<aside class="admonition warning">
在`JavaScript`中有**永远用`===`和`!==`，忘掉`==`和`!=`**。

宽松相等会做各种意想不到的类型转换
</aside>

```js
let a = 10, b = 20;

console.log(a > b);    // false
console.log(a < b);    // true
console.log(a >= 10);  // true
console.log(a <= 9);   // false

// === 严格相等（推荐使用）
// 类型和值都必须相同才返回 true
console.log(5 === 5);      // true
console.log(5 === "5");    // false（类型不同）
console.log(null === undefined); // false

// !== 严格不等
console.log(5 !== "5");    // true

// == 宽松相等（不推荐，容易踩坑）
// 会先做类型转换再比较
console.log(5 == "5");     // true（坑！字符串被转成了数字）
console.log(0 == false);   // true（坑！）
console.log("" == false);  // true（坑！）
console.log(null == undefined); // true（坑！）
```

### 6.3 逻辑运算符

```js lab=logical-operators
let a = 10, b = 20;

// && 逻辑与：两个都为真才是真
console.log(a > 5 && b > 15);    // true
console.log(a > 5 && b > 100);   // false

// || 逻辑或：有一个为真就是真
console.log(a > 100 || b > 15);  // true
console.log(a > 100 || b > 100); // false

// ! 逻辑非：取反
console.log(!(a > 5));  // false
console.log(!true);     // false
console.log(!false);    // true
```

### 6.4 位运算

位运算直接操作数字的二进制位，在处理二进制相关问题时非常搞笑

```js lab=bitwise-operators
let a = 10; // 二进制 1010
let b = 12; // 二进制 1100

// 按位与 &：两个都是 1 才是 1
// 1010 & 1100 = 1000（十进制 8）
console.log(a & b);  // 8

// 按位或 |：有一个是 1 就是 1
// 1010 | 1100 = 1110（十进制 14）
console.log(a | b);  // 14

// 按位异或 ^：不同为 1，相同为 0
// 1010 ^ 1100 = 0110（十进制 6）
console.log(a ^ b);  // 6

// 按位取反 ~：0 变 1，1 变 0
console.log(~a);     // -11

// 左移 <<：相当于乘以 2
console.log(a << 1); // 20

// 右移 >>：相当于除以 2
console.log(a >> 1); // 5

// 经典用法：判断奇偶
let n = 7;
if (n & 1) {
    console.log(n + " 是奇数");
}
```

## 7. 控制流

### 7.1 if/else if/else

```js lab=conditionals
let score = 85;

if(score >= 90) {
    console.log("优秀");
} else if (score >= 60) {
    console.log("及格");
} else {
    console.log("不及格");
}

// 三元运算符：简单的 if-else 可以用一行搞定
let result = score >= 60 ? "通过" : "未通过";
console.log(result); // 输出：通过
```

### 7.2 for循环

```js
// 经典 for 循环
// 输出：0 1 2 3 4
for (let i = 0; i < 5; i++) {
    process.stdout.write(i + " ");
}
console.log();

// for...of 遍历数组元素（拿到的是值）
let fruits = ["苹果", "香蕉", "橘子"];
for (let fruit of fruits) {
    console.log(fruit);
}

// 遍历字符串的每个字符
let s = "Hello";
for (let ch of s) {
    process.stdout.write(ch + " ");
}
console.log();
// 输出：H e l l o
```

### 7.3 while循环

```js lab=while-loops
// while：先判断条件，再执行循环体
let sum = 0;
let i = 1;
while (i <= 100) {
    sum += i;
    i++;
}
console.log("1 到 100 的和：" + sum); // 5050

// do...while：先执行一次，再判断条件
let count = 0;
do {
    count++;
} while (count < 3);
console.log("count = " + count); // 3
```

while 循环在条件满足时重复执行，适合不确定循环次数的场景。do...while 保证循环体至少执行一次，用得比较少

### 7.4 break和continue

### 7.5 switch

## 8. 异常处理

`JavaScript`用`throw`抛出错误，用`try-catch-finally`接住

```js lab=catch-and-finally
function parseAge(input) {
    const n = Number(input);
    if (Number.isNaN(n)) {
        // 抛出TypeError,语义比普通Error更清楚
        throw new TypeError(`无法解析为数字: ${input}`);
    }
    if (n < 0 || n > 150) {
        // RangeError 表示值超出合法范围
        throw new RangeError(`年龄越界: ${n}`);
    }
    return n;
}
try {
    console.log(parseAge("abc"));
} catch(e) {
    // 用instanceof判断具体异常类型
    if (e instanceof TypeError) {
        console.log("类型错误：", e.message);
    } else if (e instanceof RangeError) {
        console.log("范围错误：", e.message);
    } else {
        console.log("其他错误：", e.message);
    }
} finally {
    // 不管有没有异常都会走这里
    console.log("清理资源");
}

console.log("程序继续运行");
```

`throw`后面可以跟任何值(数字、字符串都可以)，但是推荐抛出**`Error`或者其子类**，这样`stack`和`message`属性都在，调试时能看到堆栈

常见的内置错误类型有

- `TypeError`：对`null/undefined`取属性、调用不是函数的值，都会抛出这个错误类型
- `RangeError`:值越界
- `SyntaxError`:语法错误
- `ReferenceError`:引用了未定义的变量

业务代码里如果要抛出自定义错误，继承`Error`类即可

`catch`后面的`(e)`不关心错误时可以省略，直接写`catch{}`即可，这是较新的语法。现代`Node`和浏览器都支持。

`finally`在`try`和`catch`之后都会执行，常用来关闭连接、释放锁、恢复状态

写服务端代码的时候，建议在边界层(`HTTP`请求入口、时间监听、定时任务)加一层`try-catch`，这样某一个小错误不会把整个`Node`进程崩溃掉
