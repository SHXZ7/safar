// Runs the real exported screens with synthetic accounts, speech, and API replies.
// Never contacts a provider or writes to a real account.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { placePage } = require('./destination-fixture.cjs');
const { chromium } = require(require.resolve('playwright', { paths: [process.env.CODEX_NODE_MODULES || process.cwd()] }));
const exportRoot = path.resolve(__dirname, '../.home-preview-export');
const manifest = require(path.join(exportRoot, 'server/_expo/routes.json'));
const renderer = require(path.join(exportRoot, 'server/_expo/server/render.js'));
const assets = path.join(exportRoot, 'client');
const output = path.resolve(__dirname, '../.home-preview-artifacts');
const mime = { '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.ico': 'image/x-icon' };

(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
  const context = await browser.newContext({ viewport: { width: 393, height: 852 }, isMobile: true, hasTouch: true });
  await context.addInitScript(() => {
    window.speechFixture = { stops: 0, starts: 0, instance: null };
    window.SpeechRecognition = class {
      constructor() { window.speechFixture.instance = this; }
      start() { window.speechFixture.starts++; }
      stop() { window.speechFixture.stops++; setTimeout(() => this.onend?.(), 0); }
    };
  });
  let language = 'en-IN';
  let plannerMode = 'error';
  let releasePlanner;
  const payloads = [];
  const errors = [];
  const profile = () => ({
    userId: 'voice-fixture', fullName: 'Test Traveler', homeCity: 'Kochi', defaultBudget: 5000,
    travellingSince: 2026, tripsCount: 0, citiesCount: 0, rating: 0, preferences: [], savedTrips: [],
    travelPreferences: { accommodation: 'homestay', transport: 'mixed', activities: ['nature'], budgetStyle: 'backpacker' },
    voiceSettings: { language, speakResponses: false }, paymentMethod: { label: 'UPI', identifier: '', status: 'not added' },
    tripAlertsEnabled: true, tripAlertSummary: 'Trip reminders',
  });
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.pathname.startsWith('/api/')) {
      const headers = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type, Authorization', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS' };
      if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
      if (url.pathname === '/api/auth/session') return route.fulfill({ headers, json: { success: true, user: { id: 'voice-fixture', role: 'traveler', created_at: '2026-11-29T00:00:00Z' } } });
      if (url.pathname === '/api/user/profile/voice-fixture') return route.fulfill({ headers, json: { success: true, data: profile() } });
      if (url.pathname === '/api/user/profile') return route.fulfill({ headers, json: { success: true, data: route.request().postDataJSON() } });
      if (url.pathname === '/api/destinations') return route.fulfill({ headers, json: { success: true, data: placePage(url, { destinations: [], regions: [] }) } });
      if (url.pathname === '/api/destinations/index') return route.fulfill({ headers, json: { success: true, data: { places: [] } } });
      if (url.pathname === '/api/agent/plan') {
        payloads.push(route.request().postDataJSON());
        if (plannerMode === 'delayed') await new Promise(resolve => { releasePlanner = resolve; });
        if (plannerMode === 'error') return route.fulfill({ status: 503, headers, json: { success: false } });
        return route.fulfill({ headers, json: { success: true, response: { type: 'plan', plan: {
          destination: 'Munnar', origin: 'Kochi', duration: '5 days', durationDays: 5,
          budget: '₹5,000', budgetEstimated: 4800, region: 'kerala', travelStyle: 'Test fixture',
          summary: 'Synthetic voice preview plan', toolSteps: [],
          itinerary: Array.from({ length: 5 }, (_, index) => ({ day: index + 1, title: `Voice fixture day ${index + 1}`, activities: ['Synthetic activity'] })),
        } } } });
      }
      throw new Error(`Unexpected API request: ${url.pathname}`);
    }
    if (url.hostname !== 'voice-preview.local') return route.abort();
    if (route.request().resourceType() === 'document') {
      const matched = manifest.htmlRoutes.find(item => new RegExp(item.namedRegex).test(url.pathname)) || manifest.notFoundRoutes[0];
      return route.fulfill({ body: await renderer.getStaticContent(url, { route: matched, assets: manifest.assets, hydrate: true }), contentType: 'text/html' });
    }
    const target = path.resolve(assets, '.' + decodeURIComponent(url.pathname));
    if (!target.startsWith(assets + path.sep) || !fs.existsSync(target)) return route.abort();
    return route.fulfill({ body: fs.readFileSync(target), contentType: mime[path.extname(target)] || 'application/octet-stream' });
  });
  const page = await context.newPage();
  page.setDefaultTimeout(12000);
  page.on('pageerror', error => errors.push(error.message));
  const checks = [];
  const screenshot = async name => {
    // The preserved circular reveal takes 460ms; capture its completed state.
    await page.waitForTimeout(600);
    return page.screenshot({ path: path.join(output, `voice-${name}.png`) });
  };
  const reply = () => page.getByLabel('Type a trip idea or reply');
  const send = async text => { await reply().fill(text); await page.getByRole('button', { name: 'Send reply →', exact: true }).click(); };
  const openVoice = async () => {
    await page.goto('http://voice-preview.local/explore', { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: 'Plan a trip', exact: true }).click();
    await page.getByRole('button', { name: 'Start planning by voice', exact: true }).click();
    await page.getByTestId('voice-bottom-controls').waitFor();
    const micLabel = { 'en-IN': 'Tap to speak', 'hi-IN': 'बोलने के लिए टैप करें', 'en-hi': 'Bolne ke liye tap karein' }[language];
    await page.getByRole('button', { name: micLabel, exact: true }).waitFor();
    await page.waitForFunction(() => document.documentElement.scrollWidth <= innerWidth && document.documentElement.scrollHeight <= innerHeight);
  };
  try {
    await page.goto('http://voice-preview.local/', { waitUntil: 'networkidle' });
    await page.evaluate(() => sessionStorage.setItem('safar.auth.session.v1', JSON.stringify({ accessToken: 'voice-token', refreshToken: 'voice-refresh', expiresAt: Date.now() / 1000 + 3600 })));
    await openVoice();
    const dock = await page.getByTestId('voice-bottom-controls').boundingBox();
    assert.ok(dock.y > 852 * 0.6 && dock.y + dock.height <= 853);
    await screenshot('ready-393');
    checks.push('bottom controls stay inside the phone viewport');

    // Browser defaults have no status bar. Exercise real CSS safe-area values
    // so phone-only overlap cannot hide behind zero-inset preview coverage.
    const device = await context.newCDPSession(page);
    for (const { width, top, bottom } of [
      { width: 393, top: 59, bottom: 34 },
      { width: 320, top: 24, bottom: 24 },
    ]) {
      await device.send('Emulation.setSafeAreaInsetsOverride', { insets: { top, bottom, left: 0, right: 0 } });
      await page.setViewportSize({ width, height: 852 });
      await openVoice();
      await page.waitForTimeout(650);
      const header = await page.getByTestId('voice-header').boundingBox();
      const controls = await page.getByTestId('voice-bottom-controls').boundingBox();
      assert.ok(header.y >= top, 'Voice header must start below the system status bar.');
      assert.ok(header.x >= 0 && header.x + header.width <= width, 'Header must fit narrow phones.');
      assert.ok(controls.y + controls.height <= 852 - bottom + 1, 'Controls must clear the home indicator.');
      const brand = await page.getByText('Safar', { exact: true }).last().boundingBox();
      const languageBadge = await page.getByText('English', { exact: true }).last().boundingBox();
      assert.ok(brand.x + brand.width <= languageBadge.x, 'Brand and language must not overlap.');
      await screenshot(`safe-area-${width}`);
    }
    await device.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 0, bottom: 0, left: 0, right: 0 } });
    await page.setViewportSize({ width: 393, height: 852 });
    await openVoice();
    checks.push('status-bar and home-indicator insets keep the header and dock clear on narrow phones');

    await page.getByRole('button', { name: 'Type', exact: true }).click();
    await send('Munnar');
    await page.getByText('How many days should I plan for?', { exact: true }).waitFor();
    await screenshot('question-393');
    await page.getByRole('button', { name: '3 days', exact: true }).click();
    await page.getByText(/When are you hoping to travel/).waitFor();
    await page.getByRole('button', { name: /^Duration: 3 days/ }).click();
    await page.getByRole('button', { name: '5 days', exact: true }).click();
    await page.getByRole('button', { name: /^Duration: 5 days/ }).waitFor();
    checks.push('quick answers and editable summary retain other trip details');

    await reply().fill('December');
    await page.getByRole('button', { name: 'Voice', exact: true }).click();
    await page.getByRole('button', { name: 'Type', exact: true }).click();
    assert.equal(await reply().inputValue(), 'December');
    checks.push('switching between voice and typing preserves the draft');

    await page.getByRole('button', { name: 'Tap to speak', exact: true }).click();
    await page.getByText(/When are you hoping to travel/).waitFor();
    await page.getByRole('button', { name: 'Stop', exact: true }).waitFor();
    await page.evaluate(() => window.speechFixture.instance.onerror({ error: 'not-allowed' }));
    await page.getByText(/Microphone permission is needed/).waitFor();
    await page.getByText(/When are you hoping to travel/).waitFor();
    assert.equal(await reply().isEditable(), true);
    await screenshot('permission-393');
    checks.push('microphone errors leave the current question and typing available');

    await page.getByRole('button', { name: 'Tap to speak', exact: true }).click();
    await page.evaluate(() => window.speechFixture.instance.onresult({ results: [[{ transcript: 'Flexible' }]] }));
    await page.getByRole('button', { name: 'Stop', exact: true }).click();
    await page.getByRole('button', { name: 'Solo', exact: true }).waitFor();
    checks.push('a recorded reply advances one question when manually stopped');

    await page.getByRole('button', { name: 'Solo', exact: true }).click();
    await page.getByText('The planner couldn’t connect. Your answers are still here.', { exact: true }).waitFor();
    const firstMessages = payloads.at(-1).messages;
    plannerMode = 'success';
    await page.getByRole('button', { name: 'Retry', exact: true }).click();
    await page.getByText('Voice fixture day 1', { exact: false }).first().waitFor();
    assert.deepEqual(payloads.at(-1).messages, firstMessages);
    checks.push('planner retry reuses the original answers without duplicate messages');

    await openVoice();
    await page.getByRole('button', { name: 'Type', exact: true }).click();
    await send('Munnar for 5 days in December, solo');
    // A successful plan is already rendered by the previous mode.
    await page.getByText('Voice fixture day 1', { exact: false }).first().waitFor();
    await openVoice();
    await page.getByRole('button', { name: 'Tap to speak', exact: true }).click();
    const stopsBefore = await page.evaluate(() => window.speechFixture.stops);
    await page.getByRole('button', { name: 'Close voice planner', exact: true }).click();
    await page.getByRole('button', { name: 'Plan a trip', exact: true }).waitFor();
    assert.ok(await page.evaluate(() => window.speechFixture.stops) > stopsBefore);
    const requestsBeforeLateSpeech = payloads.length;
    await page.evaluate(() => window.speechFixture.instance.onresult({ results: [[{ transcript: 'Munnar for 5 days in December, solo' }]] }));
    assert.equal(payloads.length, requestsBeforeLateSpeech);
    checks.push('back stops recording and ignores speech after leaving');

    plannerMode = 'delayed';
    await openVoice();
    await page.getByRole('button', { name: 'Type', exact: true }).click();
    await send('Munnar for 5 days in December, solo');
    await page.getByRole('button', { name: 'Cancel', exact: true }).waitFor();
    await page.getByRole('button', { name: 'Close voice planner', exact: true }).click();
    await page.getByRole('button', { name: 'Plan a trip', exact: true }).waitFor();
    plannerMode = 'success';
    releasePlanner();
    await page.waitForLoadState('networkidle');
    assert.equal(await page.getByText('Voice fixture day 1', { exact: false }).count(), 0);
    checks.push('leaving during planning ignores the late response');

    for (const locale of ['hi-IN', 'en-hi']) {
      language = locale;
      await openVoice();
      await page.getByRole('button', { name: locale === 'hi-IN' ? 'लिखें' : 'Likhein', exact: true }).click();
      await reply().fill('Munnar');
      await page.getByRole('button', { name: locale === 'hi-IN' ? 'जवाब भेजें →' : 'Jawaab bhejein →', exact: true }).click();
      await page.getByRole('button', { name: locale === 'hi-IN' ? '3 दिन' : '3 din', exact: true }).waitFor();
      for (const width of [393, 320]) {
        await page.setViewportSize({ width, height: 740 });
        // Let Dimensions and the animated reveal respond before checking bounds.
        await page.waitForTimeout(650);
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
        const back = await page.getByRole('button', { name: 'Close voice planner', exact: true }).boundingBox();
        assert.ok(back.y >= 0 && back.y + back.height <= 741);
        const offsets = await page.getByRole('button', { name: 'Close voice planner', exact: true }).evaluate(element => {
          const result = [];
          while (element && result.length < 11) {
            const rect = element.getBoundingClientRect();
            const style = getComputedStyle(element);
            result.push({ width: rect.width, x: rect.x, y: rect.y, position: style.position, left: style.left, top: style.top });
            element = element.parentElement;
          }
          return result;
        });
        assert.ok(back.x >= 0 && back.x + back.width <= width, JSON.stringify(offsets));
        const answer = await page.getByRole('button', { name: locale === 'hi-IN' ? '3 दिन' : '3 din', exact: true }).boundingBox();
        const controls = await page.getByTestId('voice-bottom-controls').boundingBox();
        assert.ok(answer.y >= 0 && answer.y + answer.height <= controls.y, 'The active question choices must be visible above the controls.');
        await screenshot(`${locale}-${width}`);
      }
    }
    checks.push('Hindi and Hinglish questions and controls fit 320px and 393px screens');
    assert.deepEqual(errors, []);
    fs.writeFileSync(path.join(output, 'voice-result.json'), JSON.stringify({ passed: true, checks, errors }, null, 2));
    console.log(JSON.stringify({ passed: true, checks: checks.length, errors }));
  } catch (error) {
    await screenshot('failure');
    fs.writeFileSync(path.join(output, 'voice-failure.txt'), String(error) + '\n' + await page.locator('body').innerText());
    throw error;
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
