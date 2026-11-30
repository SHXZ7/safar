// Exercise actual Metro Fast Refresh without real accounts or provider calls.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { placePage } = require('./destination-fixture.cjs');
const { chromium } = require(require.resolve('playwright', { paths: [process.env.CODEX_NODE_MODULES || process.cwd()] }));
const project = path.resolve(__dirname, '..');
const output = path.join(project, '.home-preview-artifacts');
const base = process.env.SAFAR_REFRESH_URL || 'http://127.0.0.1:8082';

(async () => {
  fs.mkdirSync(output, { recursive: true });
  const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
  const context = await browser.newContext({ viewport: { width: 393, height: 852 }, isMobile: true, hasTouch: true });
  await context.route('**/api/**', route => route.fulfill({
    json: { success: true, data: placePage(new URL(route.request().url()), { destinations: [], regions: [] }) },
    headers: { 'Access-Control-Allow-Origin': '*' },
  }));
  const page = await context.newPage();
  const errors = [];
  let updates = 0;
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('websocket', socket => {
    if (!socket.url().includes('/hot')) return;
    socket.on('framereceived', frame => {
      try { if (JSON.parse(String(frame.payload)).type === 'update-done') updates++; } catch {}
    });
  });
  const waitForUpdate = previous => new Promise((resolve, reject) => {
    const end = Date.now() + 25000;
    const check = () => {
      if (updates > previous) return resolve();
      if (Date.now() > end) return reject(new Error('Metro did not send a Fast Refresh update.'));
      setTimeout(check, 100);
    };
    check();
  });
  const enterDemo = async () => {
    await page.getByLabel('Mobile number input').fill('9876543210');
    await page.getByRole('button', { name: 'Try phone demo', exact: true }).click();
    await page.locator('input[maxlength="6"]').fill('246810', { force: true });
    await page.getByRole('button', { name: 'Skip for now' }).click();
    await page.getByRole('button', { name: 'Plan a trip', exact: true }).waitFor();
  };
  try {
    await page.goto(base, { waitUntil: 'networkidle', timeout: 120000 });
    await enterDemo();
    for (const relative of ['src/context/auth-context.tsx', 'src/app/_layout.tsx']) {
      const file = path.join(project, relative);
      const original = fs.readFileSync(file, 'utf8');
      const probe = original + '\n// Temporary Fast Refresh regression probe.\n';
      try {
        const before = updates;
        fs.writeFileSync(file, probe);
        await waitForUpdate(before);
        assert.equal(errors.some(error => error.includes('useAuth must be used within an AuthProvider')), false);
      } finally {
        // Preserve any concurrent editor changes instead of overwriting them.
        if (fs.readFileSync(file, 'utf8') === probe) {
          const before = updates;
          fs.writeFileSync(file, original);
          await waitForUpdate(before);
        }
      }
    }
    await page.reload({ waitUntil: 'networkidle' });
    await enterDemo();
    assert.equal(errors.some(error => error.includes('useAuth must be used within an AuthProvider')), false);
    await page.screenshot({ path: path.join(output, 'auth-refresh-after.png') });
    const result = { passed: true, fastRefreshUpdates: updates, checks: ['development startup', 'demo sign-in', 'auth provider refresh', 'root layout refresh', 'full reload and sign-in'], errors };
    fs.writeFileSync(path.join(output, 'auth-refresh-result.json'), JSON.stringify(result, null, 2));
    console.log(JSON.stringify(result));
  } catch (error) {
    await page.screenshot({ path: path.join(output, 'auth-refresh-failure.png') });
    throw error;
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
