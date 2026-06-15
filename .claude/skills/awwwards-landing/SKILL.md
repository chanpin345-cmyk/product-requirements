---
name: awwwards-landing
description: 对标 Awwwards 获奖标准的落地页设计与实现。结合 Locomotive Scroll 平滑滚动、GSAP 时间线动画、Framer Motion 动效、视差和滚动驱动叙事，打造令人印象深刻的品牌/产品落地页。
---

# Awwwards Landing Page 技能

## 目标

创建达到 Awwwards 获奖水准的落地页。这类页面不是"普通网页"，而是沉浸式的品牌体验——用动画叙事、滚动驱动布局、视差深度和精致交互来传达品牌/产品故事。

## 适用场景

- 产品/品牌官方落地页
- 发布会/活动专题页
- 项目介绍和作品展示
- 启动页或"关于我们"页面
- 活动 campaign 页

## 技术栈配置

```bash
# Next.js 项目
npm install gsap locomotive-scroll framer-motion @studio-freight/lenis

# 或用 CDN（纯 HTML 项目）
```

### Locomotive Scroll vs Lenis

| 特性 | Locomotive Scroll | Lenis |
|------|------------------|-------|
| 平滑滚动 | ✅ | ✅ |
| 滚动触发动画 | ✅ | ❌（需配合 GSAP ScrollTrigger） |
| 视差 | ✅ 内置 | ❌ |
| 轻量 | ❌ 较重量 | ✅ 轻量 |
| CSS 友好 | ✅ | ✅ |
| React | 需要手动集成 | ✅ 有 `@motion-canvas/lenis` |

**推荐**: 大型落地页用 Locomotive Scroll + GSAP；React 项目用 Lenis + Framer Motion。

## 落地页结构模板

### 1. Hero Section（首屏）

第一印象。必须在前 3 秒抓住注意力：
- 大号字重字体（display font 或 variable font）
- 背景视频或动效
- 鼠标跟随/视差效果
- 渐进式字母或文字动画（split text animation）
- CTA 按钮有 hover 动效
- 加载动画 → 内容渐入

### 2. Feature / Story Section

用滚动驱动的叙事来展示产品：
- 横/竖滚动视差
- 固定定位元素 + 滚动切换内容（pin + scrub）
- 图片/卡片交错出现
- 文字在滚动中变化（数字、短语）
- 3D 效果（three.js 或 CSS 3D transforms）

### 3. Showcase / Gallery

视觉展示区域：
- 全屏图片切换
- 马赛克/瀑布流布局
- hover 时元素放大或信息浮现
- 滚动触发淡入/放大/旋转

### 4. Stats / Data

数据可视化呈现：
- 滚动触发数字递增
- 环形进度条
- 时间线
- 对比滑块

### 5. CTA / Footer

- 底部 CTA 大且有力
- 多级页脚导航
- 动画回到顶部

## GSAP 核心模式

```javascript
// 注册插件
gsap.registerPlugin(ScrollTrigger, TextPlugin);

// 1. 字母拆分动画（Split Text）
gsap.from('.hero-title .char', {
  y: 100, opacity: 0, stagger: 0.05,
  duration: 0.8, ease: 'power4.out'
});

// 2. 滚动驱动动画（ScrollTrigger）
gsap.to('.parallax-image', {
  yPercent: -30,
  ease: 'none',
  scrollTrigger: {
    trigger: '.parallax-section',
    start: 'top bottom',
    end: 'bottom top',
    scrub: true
  }
});

// 3. Pin + Scrub（固定内容，滚动切换）
gsap.timeline({
  scrollTrigger: {
    trigger: '.pin-section',
    pin: true,
    start: 'top top',
    end: '+=200%',
    scrub: 1
  }
})
.to('.step-1', { opacity: 1, x: 0 })
.to('.step-1', { opacity: 0, x: 100 })
.to('.step-2', { opacity: 1, x: 0 })
.to('.step-2', { opacity: 0, x: 100 })
.to('.step-3', { opacity: 1, x: 0 });

// 4. 数字递增
gsap.to('.counter', {
  innerText: 10000,
  duration: 2,
  snap: { innerText: 1 },
  scrollTrigger: {
    trigger: '.stats-section',
    start: 'top 80%'
  }
});
```

## Framer Motion 模式 (React)

```tsx
// 1. 滚动触发入场
<motion.div
  initial={{ opacity: 0, y: 60 }}
  whileInView={{ opacity: 1, y: 0 }}
  transition={{ duration: 0.8, ease: [0.25, 0.46, 0.45, 0.94] }}
  viewport={{ once: true, margin: '-100px' }}
>
  {/* content */}
</motion.div>

// 2. 交错子元素
const container = {
  hidden: {},
  show: { transition: { staggerChildren: 0.1, delayChildren: 0.3 } }
};
const item = {
  hidden: { opacity: 0, y: 20 },
  show: { opacity: 1, y: 0, transition: { duration: 0.5 } }
};

<motion.ul variants={container} initial="hidden" animate="show">
  {items.map(i => (
    <motion.li key={i.id} variants={item}>{i.label}</motion.li>
  ))}
</motion.ul>

// 3. 弹性的 hover 动效
<motion.button
  whileHover={{ scale: 1.05 }}
  whileTap={{ scale: 0.95 }}
  transition={{ type: 'spring', stiffness: 400, damping: 17 }}
>
  Get Started
</motion.button>

// 4. 鼠标跟随视差
const [mousePos, setMousePos] = useState({ x: 0, y: 0 });
useEffect(() => {
  const handleMouse = (e: MouseEvent) => setMousePos({ x: e.clientX, y: e.clientY });
  window.addEventListener('mousemove', handleMouse);
  return () => window.removeEventListener('mousemove', handleMouse);
}, []);

<motion.div
  animate={{ x: (mousePos.x - window.innerWidth / 2) * 0.05,
             y: (mousePos.y - window.innerHeight / 2) * 0.05 }}
  transition={{ type: 'spring', stiffness: 50, damping: 30 }}
/>
```

## Tailwind 增强

```ts
// tailwind.config.ts — 添加更丰富的动画
keyframes: {
  'reveal': {
    '0%': { clipPath: 'inset(0 0 100% 0)' },
    '100%': { clipPath: 'inset(0 0 0 0)' },
  },
  'scroll-indicator': {
    '0%, 100%': { opacity: '0.4' },
    '50%': { opacity: '1', transform: 'translateY(4px)' },
  },
}
```

## 页面性能注意事项

Awwwards 级页面容易堆砌过多动效导致性能差，注意：
- 只在视窗内的元素驱动动画（IntersectionObserver / ScrollTrigger 的 `scrub`）
- 图片使用 next/image 或 loading="lazy"
- 视频使用 poster 占位，autoplay muted playsinline
- 避免同时运行过多 GSAP 时间线
- 使用 `will-change: transform` 仅在需要时
- `prefers-reduced-motion: reduce` 时提供无动画版本
- 关键 CSS 内联到 `<head>`

## 色彩与字体建议

落地页的字体和色彩应比内部工具更大胆：

### 字体组合推荐
- **标题**: Unbounded / Anton / Bebas Neue / Syne / Clash Display
- **副标题**: Satoshi / Sora / Epilogue
- **正文**: Inter (仅正文) / DM Sans / Outfit / Plus Jakarta Sans

### 配色方向
- 深色风: 黑色背景 + 霓虹/金属色文字
- 明亮风: 留白+大胆的色块+大号字体
- 自然风: 大地色调 + 米色/沙色背景 + 深棕文字

## 检查清单

- [ ] 首屏 3 秒内能否抓住注意力？（Hero 区域）
- [ ] 向下滚动是否有"发现"的惊喜感？（叙事节奏）
- [ ] 动画是否顺滑无卡顿？（60fps 测试）
- [ ] 交互反馈（hover/click）是否细腻？
- [ ] 页面是否有一致的视觉语言？（字体/色彩/圆角/间距）
- [ ] 是否适配了 `prefers-reduced-motion`？
- [ ] 移动端体验是否同样好？（触摸滚动）
- [ ] 是否加载了不必要的库？（只用需要的技术）
- [ ] 每个滚动段落的 title 和文案是否有力？
- [ ] CTA 是否清晰可见并且有吸引力？