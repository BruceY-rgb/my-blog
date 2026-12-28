---
title: 前端路由：页面是怎么切换的
date: '2026-09-12 10:00:00'
categories:
  - 全栈开发
  - 前端基础
tags:
  - 全栈
  - 前端
cover: https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRmz_1azD7YGPwhw4jSG-BtDPr91VrAb6QEtS9XeivmOihN5sYH22_KMwc&s=10
published: true
legacyPath: 2026/09/12/full-stack/frontendRoute
sourcePath: full-stack/frontendRoute.md
---

> `React`应用时怎么从一个页面切换到另一个页面的

这个操作从直觉上来讲可能会很简单，点击链接并跳转到另一个链接。但是现代前端的做法和我们想的不太一样，中间通过 **路由(Router)**起作用

## 1. 传统网站怎么切换页面

在没有前端框架的年代，每一个页面都会对应一个单独的`html`文件中引用对应的`css`和`js`文件

也就是说，网站有几个页面，服务器上就放几个`html`文件

```
website/
├── index.html          # 题目列表
├── problem-1.html      # 第一题
└── problem-2.html      # 第二题
```

`html`页面之间用`<a>`标签连起来：

```html
<a href="problem-1.html">1. 二分搜索</a>
```

用户点击这个链接，浏览器的做法很粗暴：把当前页面整个丢掉，向服务器请求`problem-1.html`等`html`文件下载完再从头加载`CSS/JS`等资源，渲染页面内容

这个过程中，可能会下载重复的资源，浪费网络带宽，而且页面会白屏一段时间，用户体验比较差

因为浏览器相当于是开了一个新页面，要重新请求并渲染整个`HTML`，哪怕是重复的`CSS/JS`资源文件，也要重复下载

网速快的时候还可以，但是网速稍微慢一些的话，用户点一下要等待几秒钟，非常影响体验

`React`框架的执行方法就很不一样，之前我们提到`npm run build`，产出的`dist`目录里面**只有一个`HTML`文件**

既然只有一个`HTML`文件，那所谓的 **多个页面**当然不是好几个文件，而是同一个页面里，用`JavaScript`把内容换掉

这就是 **单页应用**(`SPA`,`Single Page Application`)：整个网站只加载一次`HTML`，之后的页面切换全部由`JavaScript`在浏览器里面完成，不再向服务器要新的`HTML`文件。

这有很多优点：

- 切换页面不会白闪
- 导航栏这些公共部分不用重新渲染
- 用起来接近手机App的顺滑感

## 2. 先用useState做一个

既然 **切换页面**的本质是把列表组件换成详情组件，那么用我们已经学过的`useState`就可以实现

<iframe
  src="/my-blog/embed/use-state/"
  title="浏览器 History API 迷你路由互动演示"
  loading="lazy"
  allow="fullscreen"
  allowfullscreen
  width="100%"
  height="900"
  style="display: block; width: 100%; margin: 2rem 0; border: 1px solid #d7dbe0;"
>
  <a href="/my-blog/embed/mini-route/" target="_blank" rel="noopener">打开互动代码演示</a>
</iframe>


核心逻辑就是`App.jsx`的这几行：

```js
export default function App() {
    // 记录当前该显示哪个页面：null是列表页，数字是对应题目的详情页
    const [currentId, setCurrentId] = useState(null);

    if (currentId == null) {
        return <ProblemList onSelect={setCurrentId} />
    }

    return <ProblemDetail id={currentId} onBack={() => setCurrentId(null)} />;
}
```

一个状态变量`currentId`记住 **现在该显示哪一道题目**，列表页点击时调用`setCurrentId(problem.Id)`把它改掉，`React`检测到状态变化就重新渲染，`ProblemList`就被换成了`ProblemDetail`

代码很简单，逻辑也说得通，但是这个版本有严重的问题

## 3. 地址栏始终不变

我们在上面的`demo`里面点来点去，但是我们会注意到 **浏览器的URL始终没有发生变化**

这会带来一些问题：

- **我们没法把每个页面分享给别人**。我们看到一道有趣的题目想发送给朋友，复制地址栏发过去，对方打开看到的是列表页，而不是题目本身
- **刷新一下就回到原点**。无论我们打开了哪一道题目的详情页，如果刷新一下页面，又回到题目列表页了
- **浏览器的后退键失灵**。用户从列表点进详情，下意识按回退想回到列表，结果直接退出了整个网站。因为地址栏的地址没有发生变化，浏览器压根不知道我们切换过页面

这几个问题的根源其实都一样：页面的切换状态仅仅保存在`JavaScript`内存里面，并没有 **持久化**到浏览器

`currentId`这个状态到底存在什么地方？它存在浏览器分配给这个页面的内存里，是`JS`代码运行时的数据。只要页面一致开着，这块内存就一直在，我们在列表和详情之间怎么切它都记得住。

而刷新页面，等于把这块运行时内存清空重来：

- 浏览器重新请求`HTML`
- 重新执行一遍`JS`
- 所有组件从头初始化一遍
- `useState(null)`又老老实实返回`null`

这就像电脑重启之后，内存里的东西就全没了是一个道理

`URL`就不一样了，它写在地址栏上，刷新之后还在，发给别人别人也能打开，而且浏览器会把我们访问过的每一个`URL`都存在浏览历史中，浏览器的后退、前进按钮才可以生效

所以我们的根本问题就是：**页面的位置不能只记在`JS`的内存里，得写进URL才算数**。真正的路由因此必须做到两件事情

- **切换页面时要改变URL**
- **不能让浏览器重新加载页面**

## 4. 一个能用的迷你路由

把上面的思路拼凑起来，就是一个可以实现的完整路由，这个版本的`demo`预览区带了地址栏，我们可以一边点一边观察URL的变化

<iframe
  src="/my-blog/embed/mini-route/"
  title="用 useState 切换页面的互动代码演示"
  loading="lazy"
  allow="fullscreen"
  allowfullscreen
  width="100%"
  height="900"
  style="display: block; width: 100%; margin: 2rem 0; border: 1px solid #d7dbe0;"
>
  <a href="/my-blog/embed/use-state/" target="_blank" rel="noopener">打开互动代码演示</a>
</iframe>


我们先来看一下`navigate`函数，它主要负责主动跳转：

```js
export function link({ to, children, style }) {
  const handleClick = (event) => {
    // 拦住 a 标签默认的跳转行为，否则整个页面会重新加载
    event.preventDefault();
    navigate(to);
  };

  return (
    <a href={to} onClick={handleClick} style={style}>
      {children}
    </a>
  );
}
```

为什么不直接用原生的`<a>`标签？因为`<a>`的默认行为恰恰是我们要避免的整页跳转，用户一点，浏览器就去服务器要新页面了，我们前面要做的事情就白费了

所以`Link`用`event.preventDefault()`把这个默认行为拦下来，改成调`navigate`，走 **我们自己那套只改地址栏，不刷新页面**的逻辑

最后是`App`组件，它负责把路径翻译成页面：

```js
export default function App() {
  const [path, setPath] = useState(window.location.pathname);

  useEffect(() => {
    // 用户点浏览器的前进/后退按钮时，把地址栏的最新路径同步过来
    const handlePopState = () => setPath(window.location.pathname);
    window.addEventListner('popstate', handlePopState);
    return () => window.removeEventListner('popstate', handlePopState);
  }, []);

  // 路径长什么样，就渲染哪个页面
  const match = path.match(/^\/problem\/(\d+)$/);
  if(match) {
    return <ProblemDetail id={Number(match[1])} />;
  }
  return <ProblemList />;
}
```

上半部分的`useEffect`负责盯着地址栏：挂载后注册`popstate`监听，事件一来就把最新的路径塞进`path`这个状态，触发重新渲染。这正是组件的生命周期里面讲的标准用法，清理函数负责在组件卸载前把监听器摘掉

下半部分才是真正的路由逻辑，其实只有几行：拿当前路径去匹配`/problem/数字`，匹配不上就渲染列表页

`/problem/1`里面的`1`这种嵌在路径中间的可变部分，叫做**路径参数**。它让你不必给每道题写一条规则，一个模式就能覆盖所有题目

至此，前面的三个问题都有了着落：

- `URL`能反映当前位置，链接就能分享给别人
- 刷新页面时`React`直接从地址栏读出`\problem\1`，还能回到原来那道题
- 后退键有`popstate`接住，能够在应用内部一步一步退回去

## 5. 真实项目用`react-router`

自己手写路由是为了看清原理，实际开发没有人这么干。`React`生态里面的标准方案是`React Router`这个库。它解决的问题和我们刚才写的完全一样，只是考虑的更加周全，比如路径怎么嵌套、跳转时这怎么顺便把数据加载好、页面退回去的时候滚动条停在哪里

用它写出来的路由长这样：

```ts
import { BrowserRouter, Routes, Route } from 'react-router';

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<ProblemList />} />
        <Route path="/problem/:id" element={<ProblemDetail />} />
      </Routes>
    </BrowserRouter>
  );
}
```

对照我们手写的版本，每个部分的来历都很清楚

- `BrowserRouter`对应我们那段`useEffect`，负责监听`popstate`并把当前路径分发下去，名字里面的`Browser`指的是它用浏览器的`History API`实现
- `Route`和`Routes`对应我们那几行正则匹配， `path="/problem/:id"`里面的`:id`就是路径参数的声明写法，比手写正则表达式直观的多
  - 组件内部想拿到这个`id`，用`useParams()`就行
- `Link`组件和我们手写的那个几乎一模一样，都是拦截`<a>`标签的默认跳转，改用`pushState`

上面这种写法在官方文档里面叫做 **声明式模式**，是最接近我们手写思路的一种。`React Router`还提供了功能更全的框架模式，把路由和构建工具打通，顺带能处理服务端渲染，官方现在更推荐用那种模式直接构建项目。目前我们暂时使用声明式模式即可

## 6. 部署上线，刷新就404？

单页应用有个很常见的坑：本地开发一切正常，部署到服务器上以后，从首页点进详情页也没有问题，但是用户在`/problem/1`这个页面按下刷新，服务器返回了404

原因其实不难理解。前面说过，前端路由的所有跳转都发生在浏览器内部，服务器根本不知道`/problem/1`的存在

一旦我们触发刷新，浏览器就会老老实实向服务器请求`/problem/1`这个地址，服务器去目录里面找名叫`problem/1`的文件，但是目录里面只有一个`index.html`，所以只能返回`404`

解决犯法就是让所有服务器对所有找不到的路径都返回`index.html`，剩下的交给前端路由去处理。以`Nginx`为例，配置就一行：

```
location / {
  try_files $uri $uri/ /index.html;
}
```

意思是先找有没有对应的文件，再找有没有对应的目录，如果都没有就返回`index.html`

这样，当用户浏览器访问`/problem/1`时，`Nginx`如果没有找到这个路径下对应的`html`文件，就会`fallback`到首页的`index.html`文件

首页的这个`index.html`文件可以正确处理`URL`路径的切换，成功渲染出`/problem/1`页面的内容。

所以当我再遇到 **点进去之后一刷新就404**，我们应该首先检查服务器**是不是没有配置这条`fallback`规则**

!!! note 小结
前端路由要解决的是单页应用的一个矛盾：只有一个`html`文件，却要表现的像有很多个页面

它的实现你可以拆成三个部分：

- 切换页面时用`history.pushState`更改地址栏，浏览器不会重新加载页面
- 用户点前进后退时，依靠`popstate`事件回调处理`URL`的变化
- `React`拿到当前路径，匹配出渲染哪个组件

`<a>`标签的默认跳转行为必须用`preventDefault`拦截，否则一点就整页刷新，这也是为什么现代前端框架一般都要提供自己的`Link`组件

真实项目直接用`React Router`就可以，它做的事情和我们手写的迷你路由是一回事

到这里，一个能切换页面的前端应用就完整了。我们也可以注意到，我们的题目数据还是写死在前端代码里，真实网站的数据都躺在服务器的数据库里，前端要去请求才能拿到，这部分后面会讲
!!!
