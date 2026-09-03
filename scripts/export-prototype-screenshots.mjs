/* 仓单代币化原型 · 20 张代表性页面批量截图
 * 用法: node scripts/export-prototype-screenshots.mjs
 * 输出: ~/Desktop/RWA仓单代币化原型截图/
 */
import { chromium } from '/Users/andy/.npm/_npx/9833c18b2d85bc59/node_modules/playwright/index.mjs';
import { mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const BASE = 'http://localhost:5001';
const OUT = join(homedir(), 'Desktop', 'RWA仓单代币化原型截图');

// 20 张代表性页面：[路径, 文件名, 前置动作（可选：登录/开弹窗等）]
const PAGES = [
  ['/auth', '01-账户入口-五门户导航', null],
  ['/auth/issuer/login', '02-发行方登录页(含联合登录入口)', null],
  ['/auth/huiyin/authorize', '03-汇银无锡仓联合登录授权页', null],
  ['/auth/scf/login', '04-SCF登录页', null],
  ['/issuer/warehouse', '05-发行方-仓单代币化工作台', null],
  ['/issuer/warehouse', '06-工作台-发起铸币申请弹窗', 'mint-dialog'],
  ['/issuer/warehouse', '07-工作台-在钱包中查看弹窗', 'wallet-dialog'],
  ['/issuer/warehouse/pledge-pool', '08-发行方-汇银质押池总览', null],
  ['/issuer/warehouse/pledge-pool', '09-发起质押-选择品类与数量', 'pledge-step2'],
  ['/issuer/warehouse/pledge-pool', '10-发起解质押-自动算本息', 'redeem-step2'],
  ['/issuer/warehouse/burn', '11-发行方-代币销毁页', null],
  ['/intermediary/workbench?role=contract-tech', '12-中介-铸币任务中心', null],
  ['/scf/dashboard', '13-SCF-业务总览', null],
  ['/scf/pledge-pool', '14-SCF-质押池配置', null],
  ['/scf/pledges', '15-SCF-质押信息(审批放款)', null],
  ['/scf/redemptions', '16-SCF-解质押信息', null],
  ['/scf/receipts', '17-SCF-逾期待处置', null],
  ['/scf/burns', '18-SCF-销毁信息', null],
  ['/prd/warehouse-tokenization-prd', '19-PRD需求文档(流程图)', null],
  ['/issuer/notifications', '20-发行方-消息中心', null],
];

// 需要先登录发行方（无锡仓商户）才能看到内部页面的路径
const ISSUER_PATHS = ['/issuer', '/intermediary', '/scf'];

async function loginIssuer(page) {
  await page.goto(BASE + '/auth/huiyin/authorize', { waitUntil: 'networkidle' });
  const btn = page.getByRole('button', { name: /确认授权并登录发行方门户/ });
  if (await btn.count()) {
    await btn.click();
    await page.waitForURL('**/issuer/**', { timeout: 10000 }).catch(() => {});
  }
  await page.evaluate(() => {
    localStorage.setItem('starrysea_warehouse_issuer_profile', JSON.stringify({
      companyName: '无锡德汇贸易有限公司',
      companyCode: '91320200MA1WXXXX00',
      certificate: { fileName: '营业执照.jpg', fileSize: 102400, uploadedAt: new Date().toISOString() },
      completedAt: new Date().toISOString(),
    }));
  });
}

async function openDialog(page, action) {
  const dialog = page.locator('[data-slot="dialog-content"]');
  try {
    if (action === 'mint-dialog') {
      await page.getByRole('button', { name: /发起铸币申请/ }).first().click({ timeout: 5000 });
      await dialog.waitFor({ state: 'visible', timeout: 5000 });
    } else if (action === 'wallet-dialog') {
      await page.getByRole('button', { name: /在钱包中查看/ }).first().click({ timeout: 5000 });
      await dialog.waitFor({ state: 'visible', timeout: 5000 });
    } else if (action === 'pledge-step2') {
      await page.getByRole('button', { name: /^发起质押/ }).first().click({ timeout: 5000 });
      await dialog.waitFor({ state: 'visible', timeout: 5000 });
      await page.getByRole('button', { name: /下一步：选择品类/ }).click({ timeout: 5000 });
      await page.waitForTimeout(600);
    } else if (action === 'redeem-step2') {
      await page.getByRole('button', { name: /^发起解质押/ }).first().click({ timeout: 5000 });
      await dialog.waitFor({ state: 'visible', timeout: 5000 });
      await page.getByRole('button', { name: /下一步：选择品类/ }).click({ timeout: 5000 });
      await page.waitForTimeout(600);
    }
  } catch {
    // 弹窗打开失败则退化为整页截图
  }
  await page.waitForTimeout(800);
}

const browser = await chromium.launch({ executablePath: '/Users/andy/Library/Caches/ms-playwright/chromium-1223/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing' });
const context = await browser.newContext({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 2 });
const page = await context.newPage();

mkdirSync(OUT, { recursive: true });

let needLogin = true;
for (const [path, name, action] of PAGES) {
  try {
    if (needLogin && ISSUER_PATHS.some((p) => path.startsWith(p))) {
      await loginIssuer(page);
      needLogin = false;
    }
    await page.goto(BASE + path, { waitUntil: 'networkidle' });
    await page.waitForTimeout(1200);
    if (action) await openDialog(page, action);
    await page.screenshot({ path: join(OUT, `${name}.png`), fullPage: !action });
    console.log(`✓ ${name}`);
  } catch (err) {
    console.error(`✗ ${name}: ${err.message.split('\n')[0]}`);
  }
}

await browser.close();
console.log(`\n完成: ${OUT}`);
