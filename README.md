# Howwen — Photographs, Vol. 01

一个读起来像独立摄影杂志的作品集。纯静态网页，不需要构建工具。

## 结构

```
index.html          封面 + 目录 + About
new-york/index.html No. 01 New York（旅行，节奏快、画幅宽）
77/index.html       No. 02 77（人像，浅蓝纸色配钴蓝、圆角图位、慢节奏、罗马数字页码）
assets/site.css     整套设计系统（字体、纸张色、图位、网格）
assets/site.js      标题自适应宽度、滚动渐显、页码、封面切换、灯箱
images/new-york/    New York 的照片
images/77/          77 的照片
```

## 本地预览

```bash
python3 -m http.server 4173
```

然后打开 http://localhost:4173

## 放照片

照片在 `images/new-york/` 和 `images/77/`，按出场顺序命名：`01.jpg` 是导出的原图（长边 3840），
`01-1500.jpg` 这类带宽度的是给手机用的小图（全景是 3000 宽）。页面用 srcset 自动挑选尺寸。
每个图位是这样的：

```html
<div class="frame" style="--w:3;--h:2"></div>
```

放进照片后变成：

```html
<div class="frame" style="--w:3;--h:2"><img src="../images/new-york/01.jpg" alt="…" loading="lazy"></div>
```

`--w` / `--h` 要和照片本身的长宽比一致（比如 3:2、2:3、4:5），照片永远完整显示、不裁切。

## 排版参数

每张图在网格里的位置写在 figure 上：

- `--c: 1/9` 电脑上占第 1 到第 8 列（共 12 列）
- `--dy: 16vw` 电脑上往下错开的距离
- `--mc` / `--mdy` 手机上的同样设置（共 6 列）
