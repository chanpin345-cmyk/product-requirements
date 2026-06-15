---
name: test-engineer
description: 测试工程 — 编写单元测试、集成测试和 E2E 测试，覆盖正常路径、边界条件和异常场景。支持 Vitest、Playwright、React Testing Library 等测试框架。
---

# Test Engineer 技能 — 测试工程

## 目标

编写全面、可维护的测试，确保代码质量。覆盖**正常路径、边界条件、错误处理**三个维度，兼顾测试覆盖率和可读性。

## 适用范围

- 为新增功能编写测试
- 为现有代码补测试
- Bug 修复后加回归测试
- 审查和优化已有测试

## 测试金字塔

```
        ╱╲
       ╱ E2E ╲         ← 少量：关键用户流程
      ╱────────╲
     ╱ 集成测试  ╲      ← 中等：模块间交互、API 调用
    ╱──────────────╲
   ╱   单元测试      ╲   ← 大量：函数、组件、Hook、工具方法
  ╱────────────────────╲
```

## 本项目技术栈

- **框架**: Vitest (Next.js 已内置)
- **组件测试**: @testing-library/react + @testing-library/jest-dom
- **Hook 测试**: @testing-library/react-hooks
- **E2E**: Playwright
- **Mock**: vi.mock + vitest-fetch-mock / msw
- **覆盖率**: Vitest 内置 v8/istanbul

## 测试类型详解

### 1. 单元测试

测试独立函数、工具方法、纯逻辑，不依赖外部环境。

```tsx
// 纯函数测试
import { formatCurrency, truncateAddress, getAssetStatusLabel } from '@/lib/utils';

describe('formatCurrency', () => {
  it('将数字格式化为带千分位的人民币金额', () => {
    expect(formatCurrency(1234567.89)).toBe('¥1,234,567.89');
  });

  it('处理零值', () => {
    expect(formatCurrency(0)).toBe('¥0.00');
  });

  it('处理负数', () => {
    expect(formatCurrency(-500)).toBe('-¥500.00');
  });
});
```

### 2. 组件测试

测试 React 组件渲染、交互、状态变化。

```tsx
import { render, screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AssetCard } from './AssetCard';

describe('AssetCard', () => {
  const mockAsset = {
    name: '绿色能源基金',
    status: 'listed',
    nav: '1.25',
    annualReturn: '6.8%',
  };

  it('渲染资产名称和状态', () => {
    render(<AssetCard asset={mockAsset} />);
    expect(screen.getByText('绿色能源基金')).toBeInTheDocument();
    expect(screen.getByText('已上线')).toBeInTheDocument();
  });

  it('点击进入详情页', async () => {
    const onSelect = vi.fn();
    render(<AssetCard asset={mockAsset} onSelect={onSelect} />);
    await userEvent.click(screen.getByRole('button'));
    expect(onSelect).toHaveBeenCalledWith(mockAsset);
  });

  it('NAV为0时显示占位符', () => {
    const zeroNav = { ...mockAsset, nav: '0' };
    render(<AssetCard asset={zeroNav} />);
    expect(screen.getByText('--')).toBeInTheDocument();
  });
});
```

### 3. Hook 测试

```tsx
import { renderHook, act } from '@testing-library/react';
import { useAssetList } from './useAssetList';

describe('useAssetList', () => {
  it('初始状态为空数组', () => {
    const { result } = renderHook(() => useAssetList());
    expect(result.current.assets).toEqual([]);
    expect(result.current.isLoading).toBe(true);
  });

  it('筛选后返回对应结果', async () => {
    const { result } = renderHook(() => useAssetList());

    await act(async () => {
      await result.current.filterByStatus('listed');
    });

    expect(result.current.assets.every(a => a.status === 'listed')).toBe(true);
  });
});
```

### 4. 集成测试

测试模块间协作，如表单提交+API 调用+状态更新。

```tsx
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AssetSubmissionForm } from './AssetSubmissionForm';

// mock API
vi.mock('@/lib/api', () => ({
  submitAsset: vi.fn().mockResolvedValue({ id: '1', status: 'under_review' }),
}));

describe('AssetSubmissionForm', () => {
  it('填写完整表单后可提交', async () => {
    render(<AssetSubmissionForm />);

    await userEvent.type(screen.getByLabelText('资产名称'), '测试基金');
    await userEvent.type(screen.getByLabelText('发行金额'), '1000000');
    await userEvent.click(screen.getByRole('button', { name: '提交' }));

    await waitFor(() => {
      expect(screen.getByText('提交成功')).toBeInTheDocument();
    });
  });

  it('必填项为空时提示错误', async () => {
    render(<AssetSubmissionForm />);
    await userEvent.click(screen.getByRole('button', { name: '提交' }));

    expect(screen.getByText('请填写资产名称')).toBeInTheDocument();
  });
});
```

### 5. E2E 测试 (Playwright)

```ts
// tests/e2e/subscription-flow.spec.ts
import { test, expect } from '@playwright/test';

test('投资者完成完整认购流程', async ({ page }) => {
  await page.goto('/investor/products/green-energy-fund');
  await page.click('text=立即认购');
  await page.click('text=同意协议');
  await page.fill('#signature-canvas', '张三');
  await page.click('text=确认认购');

  await expect(page.locator('text=认购成功')).toBeVisible();
  await expect(page.locator('text=待确认')).toBeVisible();
});
```

## 测试覆盖原则

| 维度 | 覆盖要求 | 示例 |
|------|----------|------|
| **正常路径** | ✅ 必须覆盖 | 表单填写正确→提交成功 |
| **边界条件** | ✅ 必须覆盖 | 空数组、最大值、0、负值、空字符串 |
| **错误处理** | ✅ 必须覆盖 | API 报错、网络超时、必填项为空 |
| **空态/加载态** | ✅ 必须覆盖 | 列表为空时显示提示、加载时显示 loading |
| **权限差异** | ⚠️ 选择性覆盖 | 不同角色看到不同内容 |
| **UI 细节** | ⚠️ 选择性覆盖 | 颜色、字体、间距不推荐用测试断言 |

## 测试写作规范

1. **describe/it 命名** — 描述行为而非实现：
   - ❌ `it('setState works correctly')` 
   - ✅ `it('清空筛选后恢复完整列表')`

2. **AAA 模式** — Arrange / Act / Assert 三段式

3. **不要测试实现细节** — 测试用户可见的行为，不测试内部状态变量

4. **隔离** — 每个 test 之间独立，不清除副作用

5. **mock 外部依赖** — API、数据库、第三方服务用 mock

6. **避免过度 mock** — 一个模块里 mock 太多会降低测试价值

## 运行命令

```bash
# 单元测试
pnpm test              # 一次运行
pnpm test:watch        # 监听模式

# 覆盖率
pnpm test -- --coverage

# E2E
pnpm test:e2e          # Playwright
```

## 检查清单

- [ ] 正常路径通过
- [ ] 边界条件覆盖（空/极值/特殊字符）
- [ ] 错误处理覆盖（API 失败/网络超时/验证失败）
- [ ] 加载态展示正确
- [ ] 空态展示正确
- [ ] Mock 数据与真实数据类型一致
- [ ] 测试不依赖执行顺序
- [ ] 测试命名能表达业务意图