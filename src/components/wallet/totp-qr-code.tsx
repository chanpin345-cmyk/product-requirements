'use client';

import { useMemo } from 'react';

/**
 * 身份验证器密钥伪 QR 点阵（V9.39 共享组件，演示示意）——模式照 wallet-transfer-panel 的 WalletQrCode
 * 与 two-factor-auth-settings：以 secret 字符码为 seed 生成点阵 + 三个定位角，
 * 不可被真实扫码器识别——用户按「手动输入密钥」录入验证器即可。
 */
export function TotpQrCode({ value, size = 112 }: { value: string; size?: number }) {
  const pattern = useMemo(() => {
    const n = 25;
    const grid: boolean[][] = [];
    let seed = 0;
    for (let i = 0; i < value.length; i++) {
      seed += value.charCodeAt(i) * (i + 1);
    }
    for (let i = 0; i < n; i++) {
      grid[i] = [];
      for (let j = 0; j < n; j++) {
        const inTopLeft = i < 7 && j < 7;
        const inTopRight = i < 7 && j >= n - 7;
        const inBottomLeft = i >= n - 7 && j < 7;
        if (inTopLeft || inTopRight || inBottomLeft) {
          // 定位角：外框 + 中心 3×3 实心
          const r = inTopLeft ? { i0: 0, j0: 0 } : inTopRight ? { i0: 0, j0: n - 7 } : { i0: n - 7, j0: 0 };
          const di = i - r.i0;
          const dj = j - r.j0;
          const isFrame = di === 0 || di === 6 || dj === 0 || dj === 6;
          const isCore = di >= 2 && di <= 4 && dj >= 2 && dj <= 4;
          grid[i][j] = isFrame || isCore;
          continue;
        }
        grid[i][j] = ((seed + i * 31 + j * 17) % 7) < 3;
        seed = (seed * 31 + i * 7 + j * 13) % 100000;
      }
    }
    return grid;
  }, [value]);

  const cell = 200 / 25;
  return (
    <svg viewBox="0 0 200 200" style={{ width: size, height: size }}>
      <rect width="200" height="200" fill="white" />
      {pattern.map((row, i) =>
        row.map((on, j) => (on ? <rect key={`${i}-${j}`} x={j * cell} y={i * cell} width={cell - 0.5} height={cell - 0.5} fill="#0f172a" rx="0.5" /> : null)),
      )}
    </svg>
  );
}
