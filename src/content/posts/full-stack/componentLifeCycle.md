---
title: 组件的生命周期
date: '2026-08-29 10:00'
categories:
  - 全栈开发
  - 前端基础
tags:
  - 全栈
  - 前端
cover: >-
  https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRmz_1azD7YGPwhw4jSG-BtDPr91VrAb6QEtS9XeivmOihN5sYH22_KMwc&s=10
description: >-
  之前我们写的计数器，从头到尾都写在页面上。但是真实的页面不是这样，一个页面由很多组件组成，有的组件始终要在页面上(如导航栏)，有的组件则需要被关闭(有些弹窗需要人为关掉)
  也就是说，组件本身是有存活周期的：它会被创建，也会被销毁。而有些代码对执行时机有要求，比如 组件出现之后启动一个定时器，组件小时之后把定时器关掉 。
published: true
legacyPath: 2026/08/29/full-stack/componentLifeCycle
sourcePath: full-stack/componentLifeCycle.md
---

之前我们写的计数器，从头到尾都写在页面上。但是真实的页面不是这样，一个页面由很多组件组成，有的组件始终要在页面上(如导航栏)，有的组件则需要被关闭(有些弹窗需要人为关掉)

也就是说，组件本身是有存活周期的：它会被创建，也会被销毁。而有些代码对执行时机有要求，比如 **组件出现之后启动一个定时器，组件小时之后把定时器关掉**。如果我们不清楚组件从生到死的过程，，这种代码就写不对，`bug`也很难排查

组件从生到死的过程就是 **声明周期**(`Lifecycle`)。

## 1. 组件的一生：挂载、更新、卸载

`React`组件的一生可以分成三个阶段：

- **挂载**(`Mount`):组件第一次被渲染到页面上，从无到有
- **更新**(`Update`):`state`或者`props`变了，`React`重新渲染这个组件，页面跟着变化
- **卸载**(`Unmount`):组件从页面上被移除，从有到无

**更新**其实是最常见的，比如说我们的计数器每点一次按钮，`setCount`就触发一次重新渲染，这就是一次更新。挂载和卸载的逻辑如下

`App.jsx`

```jsx
import { useState } from 'react';
import Counter from './Counter';

export default function App() {
    // show 控制 Counter 组件是挂载还是卸载
    const [show, setShow] = useState(true);

    return (
        <div style={{ fontFamily: 'sans-serif', padding: 8 }}>
            <button onClick={() => setShow(!show)}>
                {show ? '隐藏计数器' : '显示计数器'}
            </button>
            {show && <Counter />}
        </div>
    );
}
```

核心逻辑就是`{show && <Counter />}`

这是`JSX`中常见的条件渲染写法：`show`为`true`时渲染`<Counter />`，为`false`时什么都不渲染

所以点 **隐藏计数器**，`Counter`组件就被卸载了；再点 **显示计数器**，一个新的`Counter`组件就被挂载出来

> 如果我们点击几次+1之后隐藏计数器，再点击显示的时候计数器会变成0

这是因为，组件卸载时，**它的`state`会被一起销毁**

`count`这个状态是属于`Counter`组件的运行时内存数据，组件从页面上被移除，相关的运行时数据会被清理，`React`就把它的`state`一起丢掉了。之后再挂载出来的是一个全新的`Counter`，`useState(0)`**老老实实从初始值`0`开始**

这个特征就是`React`的规则：**state的寿命和组件一样长，组件卸载了，state的值跟着被清理**

把三个阶段串起来，一个组件的生命周期就是一条时间轴：

```
挂载 ──> 更新 ──> 更新 ──> ... ──> 更新 ──> 卸载
（出现）  （用户交互，state 变化）          （消失）
```

随着用户在页面上交互，`React`会自动推进这条时间轴，我们无法控制什饿时候挂载、更新、卸载组件

但是我们可以往时间轴上 **挂**自己的代码，比如组件挂载时做点什么、卸载之前做点什么、更新时做什么，`useEffect`就是用来解决这个问题的

```jsx
export default function Example() {
    const [time, setTime] = useState(new Date().toLocalTimeString());

    useEffect(() => {
        // 这部分代码在组件挂载时执行一次

        return () => {
            // 这部分代码在组件卸载(销毁)时执行一次
        }
    }, []);

    useEffect(() => {
        // 这部分代码在组件挂载时，以及每次 time 变量发生变化时执行
    }, [time]);

    return <p>{time}</p>
}
```

这个规则看起来很复杂，但是都是固定套路，而且AI会处理的很好，我们只需要了解这些套路，大概看懂代码即可

## 2. useEffect:在合适的时机做正确的事

现在我们实现一个新的组件：一个每秒走字的时钟，显示当前时间

显示时间本身很简单，用`JavaScript`内置对象`new Date().toLocalTimeString()`就能拿到`14:23:05`这样的字符串

关键是每秒走字，`JavaScript`的内置函数`setInterval`可以设置定时器，做到每隔一秒更新一次`state`

```js
export default function Clock() {
    const [time, setTime] = useState(new Date().toLocaleTimeString());

    // 直接在组件函数体里面启动定时器
    setInterval(() => {
        setTime(new Date().toLocaleTimeString());
    }, 1000);

    return <p>{time}</p>;
}
```

> 这个写法是错误的，而且错得很有迷惑性。问题出在：**组件函数体里面的代码，每次渲染都会从头执行一遍**

过程大概是：

- 组件挂载，函数执行，开了一个定时器
- 一秒后定时器调用`setTime`，触发重新渲染，函数又从头执行了一遍，又开了一个新定时器。
- 现在有两个定时器再跑，它们又各自触发渲染...
- 定时器越开越多，页面很快就会卡死

我们真正想要的是：**定时器只在挂载完成后启动一次**，跟后续的重新渲染无关。但是组件函数体没有 **挂载时机**这个概念，它只是一遍一遍地执行。

把代码挂到 **挂载完成**这个时机上，用的就是`useEffect`：

```js
export default function Clock {
    const[time, setTime] = useState(new Date().toLocaleTimeString());

    useEffect(() => {
        // 挂载完成后启动定时器，每秒更新一次时间
        const timer = setInterval(() => {
            setTime(new Date().toLocaletimeString());
        }, 1000);
    }, []);

    return <p>{time}</p>;
}
```

`useEffect`接收两个参数

- 第一个参数是一个函数，`React`会在**组件挂载、页面渲染完成之后**执行它，而不是像刚才的错误写法那样每一次渲染都要执行
- 第二个参数是一个数组，控制这个函数之后还要不要重新执行，空数组`[]`的意思是 **只在挂载后执行一次**

!!! note "useEffect这个API"
`Effect`是 **副作用**(`Side Effect`)的意思：组件的本职工作是根据`state`渲染UI，除此之外的事情，比如启动定时器、监听键盘事件、向服务器请求数据，都属于 **副作用**
</aside>
## 3. 清理函数：善后工作

时钟会一直显示在页面上，看起来一切正常。但是要记得 **组件是会被卸载的**

组件卸载时，`React`会把它从页面上移除、销毁它的`state`，但是 **组件启动的定时器，React并不知道，也不会替我们关掉**

```js
import { useState } from 'react';
import Clock from './Clock';

export default function App() {
    const [show, setShow] = useState(true);

    // 统计所有定时器执行的总次数，这个状态在 App 里，不随 Clock 卸载而消失
    const [tickCount, setTickCount] = useState(0);

    return (
        <div style={{ fontFamily: 'sans-serif', padding: 8 }}>
            <button onClick={() => setShow(!show)}>
                {show ? '隐藏时钟' : '显示时钟'}
            </button>
            {show && <Clock onTick={() => setTickCount((c) => c + 1)} />}
            <p>所有定时器总共执行了 {tickCount} 次</p>
        </div>
    );
}
```

如果这样调用这个函数，当我们点击 **隐藏时钟**时，虽然时钟从页面上消失了，但是那行数字统计依然在持续增长。时钟组件已经卸载了，它启动的定时器 **却还在后台默默运行**

更糟糕的是，我们再次点击 **显示时钟**的时候，新挂载的时钟又启动了一个新的定时器。多切换几次，我们会看到统计数字涨的越来越快，因为后台积攒的定时器越来越多，每个都在独立统计

这就是 **资源泄露**：组件俗死了，它生前占用的资源却没人释放。`demo`里泄露的是定时器，真实项目里还可能是事件监听器、和服务器的网络连接等等，泄露多了页面就会越来越卡，最终导致页面崩溃。

`useEffect`对此有一个专门的设计：`Effect`函数可以返回一个函数，叫做 **清理函数**(`Cleanup`)。`React`会在 **组件卸载之前调用它**：

```js
useEffect(() => {
    // 组件挂载时执行这段代码
    const timer = setInterval(() => {
        setTime(new Date().toLovaleTimerString());
        onClick();
    }, 1000);

    return () => clearInterval(timer);
}, []);
```

**Effect内的代码在挂载时执行，清理函数在卸载前执行。谁申请的资源谁释放，组件走的时候把自己的摊子收拾干净**

## 4. 依赖数组：控制`Effect`什么时候重新执行？

到目前为止，我们的`Effect`都是指在挂载的时候执行一次。但是有的场景下，`Effect`用到的数据是会发生变化的

比如给时钟加上一个设置：走字间隔可以选每一秒一次或者每三秒一次。间隔存在`delay`这个`state`理，作为`props`传给时钟组件。问题来了：**用户切换间隔时，旧的定时器必须停掉，按照新的间隔重新开一个**，光在挂载时启动一次是不够的

这正是`useEffect`第二个参数的用途，它叫做 **依赖数组**，把`Effect`用到的、会变化的值放进去：

```js
export default function Clock({delay}) {
    // ...

    useEffect(() => {
        console.log(`启动间隔${delay}ms的定时器$`);
        const timer = setInterval(() => {
            setTime(new Date().toLocaleTimeString());
        }, delay);

        return () => {
            console.log(`清理间隔${delay}ms的定时器$`);
            clearInterval(timer);
        };
    }, [delay]);

    // ...
}
```

依赖数组写了`[delay]`，`React`的行为就变成：每次渲染后对比`delay`的值，如果有变化，就重新执行`Effect`，如果没变化就什么都不做

重新执行的顺序也很重要：**先调用上一次的清理函数，再执行新的Effect**，保证旧的定时器停掉之后新定时器才启动，不会有重叠

!!! note "delay的完整流转路径"
1. 初始状态：`App`里面有`useState(1000)`，通过`<Clock delay={delay} />`传给时钟组件
2. **Clock挂载**：`Clock`收到`delay = 1000`，执行`Effect`——启动一个`1000ms`的定时器，同时日志里面写一条 *启动间隔1000ms的定时器*。因为依赖数组是`[delay]`。`React`记下当前依赖值是`1000`
3. 用户点 *每3s走字*：触发`setDelay(3000)`，`App`重新渲染，新的`delay=3000`又通过`props`流进`Clock`,`Clock`也跟着重新渲染
4. `React`对比依赖：渲染完成后，`React`发现这次`delay`和上一次记录的不一样。于是按照顺序做了两件事情
   1. 先调用上一次的清理函数：日志写「清理间隔 1000ms 的定时器」，clearInterval 关掉旧定时器
   2. 再执行 **新的Effect本体**：日志写「启动间隔 3000ms 的定时器」，开一个新定时器
5. 用户点无关按钮：`count`变了，`App`和`Clock`照样重新渲染，但是`React`一对比，`delay`还是3000，没有发生变化，所以`Effect`完全不动(**重新渲染不等于重跑Effect**)
</aside>
再点几下那个 **无关按钮**，它会触发重新渲染(`count`变了)，但是日志里面一条新纪录都没有，因为`delay`没变，`React`就不会动这个`Effect`。重新渲染不等于重跑`Effect`，只有依赖变了才会重跑

现在可以把依赖数组的三种写法放在一起了：

- 不写第二个参数：每次渲染后都执行`Effect`，很少用，容易写出死循环
- 空数组`[]`：只在挂载后执行一次，卸载之前执行清理函数
- `[a,b]`:挂载后执行一次，之后`a`或者`b`变了就会先执行清理函数，然后再重跑`useEffect`内部的代码

说起来稍微有点复杂，但是实际开发的时候规则只有一条：**Effect里面用到了哪些会变化的值(state、props)，就把它们放进依赖数组，一个都没用到，那就是空数组**

<aside class="admonition note">
- 组件有生命周期：挂载出现、更新变化、卸载失效，`state`的寿命和组件绑定，卸载时一起销毁
- 生命周期是`React`自动推进的时间轴，`useEffect`是往时间轴上挂代码的钩子：`Effect`本体在挂载后执行，清理函数在卸载之前执行，依赖数组控制更新时要不要先清理再重跑
- 谁申请资源谁释放：`Effect`里面启动的定时器、加上的事件监听，都要在清理函数里对应地关掉
</aside>
