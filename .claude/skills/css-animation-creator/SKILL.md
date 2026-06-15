---
name: css-animation-creator
description: 实现顺滑高级的 CSS 微交互和动画效果，覆盖悬停状态、加载动画、滚动转场、页面入场出场、交互动效等。生成高性能、优雅的动画代码，提升产品体验质感。
---

# CSS Animation Creator 技能

## 目标

创建高性能、视觉优雅的 CSS 动画和微交互。从细腻的 hover 效果到复杂的滚动驱动动画，每次动画都有明确的交互目的和品牌调性。

## 动画设计哲学

### 1. 动画要有目的

每个动画都有明确的功能：
- **反馈** — 按钮按下、表单提交、操作成功/失败
- **引导** — 页面滚动的视差、步骤过渡、焦点转移
- **叙事** — 页面加载时的渐进展示、品牌故事的展开
- **趣味** — hover 放大、微跳动、卡片倾斜
- **减少认知负担** — 柔和过渡比突变更自然

### 2. 性能优先

- 永远优先使用 `transform` 和 `opacity` 做动画（触发布局重排的属性性能差）
- 避免对 `width`、`height`、`top`、`left`、`margin`、`padding` 等做动画
- 使用 `will-change` 提示浏览器优化（但不要滥用）
- 使用 `content-visibility` 优化滚动性能
- 动画帧率保持在 60fps
- GPU 加速：`transform: translateZ(0)` 或 `will-change: transform`

### 3. 节奏与曲线

- **缓动函数** 决定了动画的"性格"
  - `ease-out` — 自然减速（元素离开屏幕、模态关闭）
  - `ease-in-out` — 来回过渡（hover）
  - `cubic-bezier()` — 自定义节奏
  - Spring 效果：`cubic-bezier(0.34, 1.56, 0.64, 1)`
  - 弹性效果：`cubic-bezier(0.68, -0.55, 0.27, 1.55)`
- **持续时间** 决定感觉
  - 微交互：150-300ms
  - 页面过渡：300-500ms
  - 加载动画：800ms-2s（可重复）
  - 滚动触发动画：400-800ms

### 4. 可访问的动画

- 尊重 `prefers-reduced-motion` — 自动降级或禁用动画
- 使用 `@media (prefers-reduced-motion: reduce)` 或 JS 检测
- 不要使用闪烁或快速位移（可能引发眩晕）
- 动画不要太快或太频繁

## 动画类型速查

### 悬停动效 (Hover)
```css
/* 按钮上浮 + 阴影加深 */
.btn-scale {
  transition: transform 0.2s cubic-bezier(0.34, 1.56, 0.64, 1),
              box-shadow 0.2s ease;
}
.btn-scale:hover {
  transform: translateY(-2px) scale(1.02);
  box-shadow: 0 8px 25px rgba(0,0,0,0.15);
}

/* 图片放大 + 遮罩 */
.img-zoom {
  overflow: hidden;
}
.img-zoom img {
  transition: transform 0.4s cubic-bezier(0.25, 0.46, 0.45, 0.94);
}
.img-zoom:hover img {
  transform: scale(1.08);
}
```

### 加载动画 (Loading)

- Skeleton shimmer：用 `@keyframes shimmer` + 渐变背景扫光
- Spinner：`@keyframes spin` + `border` 环形
- Progress bar：`@keyframes progress` + `translateX`
- 骨架屏：适配内容结构的灰色占位块 + 脉冲动画

### 入场动画 (Entrance)

- `fadeIn` — `opacity: 0 → 1`
- `slideUp` — `translateY(20px) → 0` + `fadeIn`
- `scaleIn` — `scale(0.9) → 1` + `fadeIn`
- 交错出现：用 `animation-delay` 让子元素逐个展示
- `@keyframes` + ` animation-fill-mode: forwards`

### 滚动触发 (Scroll-triggered)

使用 `IntersectionObserver` API 或 Tailwind 的 `motion-safe:animate-*`：
```tsx
// React 中实现
const [isVisible, ref] = useInView({ threshold: 0.1, triggerOnce: true });

// CSS class 控制
<div ref={ref} className={`transition-all duration-700 ${
  isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'
}`}>
```

### 微交互 (Micro-interaction)

- 点赞/收藏 ❤️ — `scale` 脉冲 + 颜色变化
- 开关切换 — 滑块滑动 + 背景色过渡
- Toast — 滑入 + 自动滑出
- 数字变化 — 向上滚动计数
- 进度 — 填充动画 + 数字百分比

### 页面过渡 (Page Transition)

- 页面间：使用 Framer Motion `AnimatePresence` 包裹
- 路由切换：`layout` 或 `page` wrapper 做 fade/slide 过渡
- 离开动画要先做退出再进入

## Tailwind 动画扩展

利用 `tailwind.config` 扩展自定义动画：

```ts
// tailwind.config.ts
export default {
  theme: {
    extend: {
      keyframes: {
        'fade-in-up': {
          '0%': { opacity: '0', transform: 'translateY(20px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
      },
      animation: {
        'fade-in-up': 'fade-in-up 0.6s ease-out',
        shimmer: 'shimmer 2s infinite linear',
      },
    },
  },
}
```

## Framer Motion (React 项目)

对于复杂动画场景（gesture、layout animation、spring、drag）：
```tsx
<motion.div
  initial={{ opacity: 0, y: 20 }}
  whileInView={{ opacity: 1, y: 0 }}
  transition={{ duration: 0.5, ease: 'easeOut' }}
  viewport={{ once: true }}
>
  {/* ... */}
</motion.div>
```

## 动画清单（实现检查）

- [ ] 动画是否有目的（反馈/引导/叙事/趣味）？
- [ ] 是否使用了 GPU 加速属性（transform/opacity）？
- [ ] 是否添加了 `will-change` 提示（必要时）？
- [ ] 是否考虑了 `prefers-reduced-motion`？
- [ ] 持续时间是否适当（150-800ms）？
- [ ] 缓动曲线是否自然？
- [ ] 多个动画是否交错（delay）而不是同时爆发？
- [ ] 加载态是否平滑而非突变？
- [ ] 滚动动画是否 `triggerOnce`（避免重复触发）?
- [ ] 代码是否干净、无冗余？