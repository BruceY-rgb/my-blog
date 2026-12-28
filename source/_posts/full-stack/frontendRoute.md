---
title: 前端路由：页面是怎么切换的
date: 2026-09-12 10:00
categories:
    - 全栈开发
    - 前端基础
tags:
    - 全栈
    - 前端
cover: https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRmz_1azD7YGPwhw4jSG-BtDPr91VrAb6QEtS9XeivmOihN5sYH22_KMwc&s=10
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

