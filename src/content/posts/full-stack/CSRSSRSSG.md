---
title: 前端渲染模式：CSR、SSR和SSG
date: '2026-09-14 10:00'
categories:
  - 全栈开发
  - 前端基础
tags:
  - 全栈
  - 前端
cover: >-
  https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRmz_1azD7YGPwhw4jSG-BtDPr91VrAb6QEtS9XeivmOihN5sYH22_KMwc&s=10
published: true
legacyPath: 2026/08/29/full-stack/CSRSSRSSG
sourcePath: full-stack/CSRSSRSSG.md
---

前端开发常用的工具里我们跑`npm run build`，构建工具会把`React/Vue`代码编译成浏览器能运行的`HTML/CSS/JS`，但是同样是编译，编译出来的产物是不一样的

一个关键的问题在于：**编译出来的HTML文件里面，到底有没有页面内容？**

这个区别直接决定了 **用户打开页面要等多久**，以及搜索引擎能不能抓到我们的内容。下面通过实际的编译产物来看看三种渲染模式有什么不同。

## 1. CSR:客户端渲染

`CSR`(`Client-Side Rendering`，客户端渲染)是最基础的模式，前面几篇用的`Vite+React`默认就是这种方式

执行`npm run build`之后，构建工具生成一个`dist`目录，里面的核心文件是`index.html`和一个打包好的`JS`文件。

<iframe
  src="/my-blog/embed/csr/"
  title="客户端CSR渲染"
  loading="lazy"
  allow="fullscreen"
  allowfullscreen
  width="100%"
  height="900"
  style="display: block; width: 100%; margin: 2rem 0; border: 1px solid #d7dbe0;"
>
  <a href="/my-blog/embed/csr/" target="_blank" rel="noopener">打开互动代码演示</a>
</iframe>
