// Real exported UI with synthetic accounts, catalog records and map tiles.
// No providers or real accounts are contacted.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { placePage } = require('./destination-fixture.cjs');
const { chromium } = require(require.resolve('playwright', { paths: [process.env.CODEX_NODE_MODULES || process.cwd()] }));
const root = path.resolve(__dirname, '../.home-preview-export');
const manifest = require(path.join(root, 'server/_expo/routes.json'));
const renderer = require(path.join(root, 'server/_expo/server/render.js'));
const assets = path.join(root, 'client');
const output = path.resolve(__dirname, '../.home-preview-artifacts');
const mime = { '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.ico': 'image/x-icon' };
const plan = {
  destination: 'Athirappilly, Kerala', origin: 'Kochi', duration: '2 days', durationDays: 2,
  travelWindow: 'December 2026', travelerCount: 2, budget: '₹5,000', budgetEstimated: 4200,
  region: 'kerala', travelStyle: 'A slow waterfall escape', toolSteps: [], summary: 'Waterfalls, short walks and time to unwind.',
  itinerary: [
    { day: 1, title: 'Athirappilly and a slow afternoon', activities: ['Visit Athirappilly Falls', 'Time for a local meal'], stay: 'Preferred stay: homestay', transport: 'Cab preference · Fare to confirm' },
    { day: 2, title: 'Charpa before heading home', activities: ['Explore Charpa Waterfall'], transport: 'Return to Kochi · Timing to confirm' },
  ],
};
const catalog = { destinations: [
  { id: 'falls', name: 'Athirappilly Falls', area: 'Athirappilly', latitude: 10.284, longitude: 76.569, sourceUrl: 'https://www.openstreetmap.org/node/1', visitMinutes: 90, entryCostEstimate: 50 },
  { id: 'charpa', name: 'Charpa Waterfall', area: 'Athirappilly', latitude: 10.298, longitude: 76.582, sourceUrl: 'https://www.openstreetmap.org/node/2', visitMinutes: 45, entryCostEstimate: 0 },
].map(place => ({ ...place, region: 'kerala', category: 'waterfall', tags: ['nature'], seasons: ['oct-mar'], priceTier: 'budget' })), regions: [{ id: 'kerala', name: 'Kerala', placeCount: 2 }] };

(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
  const context = await browser.newContext({ viewport: { width: 393, height: 852 }, isMobile: true, hasTouch: true });
  let tilesFail = false;
  let catalogFails = false;
  let catalogDelay = 0;
  const errors = [];
  const checks = [];
  let profile = { userId: 'plans-fixture', fullName: 'Test Traveler', homeCity: 'Kochi', defaultBudget: 5000, travellingSince: 2026, tripsCount: 2, citiesCount: 0, rating: 0, preferences: [],
    travelPreferences: { accommodation: 'homestay', transport: 'mixed', activities: ['nature'], budgetStyle: 'backpacker' },
    voiceSettings: { language: 'en-IN', speakResponses: false }, paymentMethod: { label: 'UPI', identifier: '', status: 'not added' }, tripAlertsEnabled: true, tripAlertSummary: '',
    savedTrips: [
      { id: 'falls-plan', destination: 'Athirappilly', duration: '2 days', cost: '₹5,000', status: 'saved', plan },
      { id: 'legacy', destination: 'Wayanad', duration: '3 days', cost: '₹8,000', status: 'draft', plan: { ...plan, destination: 'Wayanad', duration: '3 days', durationDays: 3, itinerary: [{ day: 1, title: 'Local exploration', activities: ['Local walk'] }] } },
    ],
  };
  await context.route('**/*', async route => {
    const request = route.request(); const url = new URL(request.url());
    if (url.hostname === 'tile.openstreetmap.org') {
      if (tilesFail) return route.abort();
      return route.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"><rect width="256" height="256" fill="#E6ECDF"/><path d="M0 180L256 70M95 0L190 256" stroke="#CDD8BF" stroke-width="8"/><text x="12" y="240" font-size="10" fill="#89967E">Synthetic map tile · UI test</text></svg>' });
    }
    if (url.pathname.startsWith('/api/')) {
      const headers = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type, Authorization', 'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS' };
      if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
      if (url.pathname === '/api/auth/session') return route.fulfill({ headers, json: { success: true, user: { id: 'plans-fixture', role: 'traveler', created_at: '2026-11-29T00:00:00Z' } } });
      if (url.pathname === '/api/destinations') {
        if (catalogDelay) await new Promise(resolve => setTimeout(resolve, catalogDelay));
        return route.fulfill({ headers, status: catalogFails ? 503 : 200, json: catalogFails ? { success: false } : { success: true, data: placePage(url, catalog) } });
      }
      if (url.pathname === '/api/destinations/index') {
        if (catalogDelay) await new Promise(resolve => setTimeout(resolve, catalogDelay));
        return route.fulfill({ headers, status: catalogFails ? 503 : 200, json: catalogFails ? { success: false } : { success: true, data: { places: catalog.destinations } } });
      }
      if (url.pathname === '/api/user/profile/plans-fixture') return route.fulfill({ headers, json: { success: true, data: profile } });
      if (url.pathname === '/api/user/profile' && request.method() === 'POST') {
        profile = request.postDataJSON(); return route.fulfill({ headers, json: { success: true, data: profile } });
      }
      if (url.pathname.includes('/saved-trips/')) {
        const id = decodeURIComponent(url.pathname.split('/').at(-1)); profile.savedTrips = profile.savedTrips.filter(trip => trip.id !== id);
        return route.fulfill({ headers, json: { success: true, data: profile } });
      }
      throw new Error('Unexpected API request: ' + url.pathname);
    }
    if (url.hostname !== 'plans-preview.local') return route.abort();
    if (request.resourceType() === 'document') {
      const matched = manifest.htmlRoutes.find(item => new RegExp(item.namedRegex).test(url.pathname)) || manifest.notFoundRoutes[0];
      return route.fulfill({ contentType: 'text/html', body: await renderer.getStaticContent(url, { route: matched, assets: manifest.assets, hydrate: true }) });
    }
    const file = path.resolve(assets, '.' + decodeURIComponent(url.pathname));
    if (!file.startsWith(assets + path.sep) || !fs.existsSync(file)) return route.abort();
    return route.fulfill({ body: fs.readFileSync(file), contentType: mime[path.extname(file)] || 'application/octet-stream' });
  });
  const page = await context.newPage(); page.setDefaultTimeout(15000);
  page.on('pageerror', error => errors.push(error.message));
  const button = label => page.getByRole('button', { name: label, exact: true });
  const shot = async name => { await page.waitForTimeout(300); await page.screenshot({ path: path.join(output, `plans-${name}.png`) }); };
  const goPlans = async () => { await page.goto('http://plans-preview.local/trips', { waitUntil: 'networkidle' }); await button('Open Athirappilly trip').waitFor(); };
  try {
    await page.goto('http://plans-preview.local/', { waitUntil: 'networkidle' });
    await page.evaluate(() => sessionStorage.setItem('safar.auth.session.v1', JSON.stringify({ accessToken: 'plans-token', refreshToken: 'plans-refresh', expiresAt: Date.now() / 1000 + 3600 })));
    await goPlans();
    await shot('library-393');
    await page.getByLabel('Search saved plans').fill('Kochi');
    assert.equal(await button('Open Athirappilly trip').count(), 1);
    await page.getByLabel('Search saved plans').fill('missing place');
    await page.getByText('No plans match this search', { exact: true }).waitFor();
    await button('Clear search and filters').click();
    await button('A–Z').click(); await button('Drafts').click();
    assert.equal(await button('Open Athirappilly trip').count(), 0);
    await button('All plans').click();
    await button('More options for Athirappilly').click(); await button('Cancel').click();
    checks.push('library search, sort, draft filters and overflow menu');

    await button('Open Athirappilly trip').click();
    await button('Show Athirappilly Falls on map').waitFor();
    await page.getByText('~₹4,200', { exact: true }).waitFor();
    assert.equal(await page.getByText('Suggested allocation of your limit', { exact: false }).count(), 0);
    await shot('detail-393');
    await button('Show itinerary day 2').click();
    await button('Show Charpa Waterfall on map').waitFor();
    await button('View plan on map').click();
    await page.getByText('1 of 1 stops located · Day 2', { exact: true }).waitFor();
    await page.getByLabel('Map stop 1, Charpa Waterfall', { exact: true }).waitFor();
    checks.push('day selection opens the matching map and numbered stop');

    await button('Map all days').click();
    await page.getByText('2 of 3 stops located · All days', { exact: true }).waitFor();
    await page.getByLabel('Map stop 1, Athirappilly Falls', { exact: true }).click();
    await page.getByText('Day 1 · Stop 1: Athirappilly Falls', { exact: true }).waitFor();
    await button('Select stop 2, Time for a local meal').click();
    assert.equal(await button('Open directions for selected stop').isDisabled(), true);
    await button('Select stop 1, Charpa Waterfall').click();
    assert.equal(await button('Open directions for selected stop').isDisabled(), false);
    await button('↗ Fit all stops').click();
    await shot('map-393');
    checks.push('all-days markers, synchronized cards, fit-all and unresolved-stop handling');

    await button('Map day 2').click(); await button('Itinerary').click();
    await button('Show Charpa Waterfall on map').waitFor();
    const dock = await page.getByTestId('plan-action-dock').boundingBox(); assert.ok(dock.y + dock.height <= 853);
    await button('✓ Saved to Profile').click();
    await page.waitForTimeout(200);
    assert.equal(profile.savedTrips[0].plan.itinerary[0].stops[0].placeId, 'falls');
    await button('Toggle budget breakdown').click();
    await page.getByText('Suggested allocation of your limit', { exact: false }).waitFor();
    checks.push('back preserves selected day, budget expands and saved plans retain structured locations');

    await goPlans();
    await button('More options for Wayanad').click();
    await button('Remove saved plan').click();
    await button('Cancel').click();
    assert.equal(profile.savedTrips.length, 2);
    checks.push('removing a plan requires confirmation and cancel keeps the saved plan');

    const device = await context.newCDPSession(page);
    for (const width of [320, 393]) {
      const top = width === 320 ? 24 : 59;
      const bottom = width === 320 ? 24 : 34;
      await device.send('Emulation.setSafeAreaInsetsOverride', { insets: { top, bottom, left: 0, right: 0 } });
      await page.setViewportSize({ width, height: 740 });
      await goPlans(); await button('Open Athirappilly trip').click();
      await button('View plan on map').waitFor();
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
      const planDock = await page.getByTestId('plan-action-dock').boundingBox();
      assert.ok(planDock.y + planDock.height <= 741 - bottom, 'Plan actions must clear the home indicator.');
      await shot(`detail-${width}`);
      await button('View plan on map').click();
      await page.getByTestId('plan-map-container').waitFor();
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
      const controls = await button('Open directions for selected stop').boundingBox();
      const safeAreaDiagnostics = await button('Open directions for selected stop').evaluate(element => {
        const probe = document.createElement('div'); probe.style.paddingBottom = 'env(safe-area-inset-bottom, 0px)'; document.body.appendChild(probe);
        const result = { viewport: { innerHeight, clientHeight: document.documentElement.clientHeight }, cssInsetBottom: getComputedStyle(probe).paddingBottom,
          viewportMeta: document.querySelector('meta[name="viewport"]')?.getAttribute('content'), ancestors: [] };
        let current = element;
        while (current && result.ancestors.length < 7) {
          const style = getComputedStyle(current); const rect = current.getBoundingClientRect();
          result.ancestors.push({ tag: current.tagName, className: typeof current.className === 'string' ? current.className : '', y: rect.y, height: rect.height, paddingBottom: style.paddingBottom });
          current = current.parentElement;
        }
        probe.remove(); return result;
      });
      assert.ok(controls.y + controls.height <= 741 - bottom, `Map actions must clear the home indicator: ${JSON.stringify({ controls, bottom, safeAreaDiagnostics })}`);
      await shot(`map-${width}`);
    }
    await device.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 0, bottom: 0, left: 0, right: 0 } });
    checks.push('320px and 393px detail and map layouts fit the phone viewport');

    await goPlans(); await button('View Wayanad on map').click();
    await page.getByText('No verified locations for this day', { exact: true }).waitFor();
    assert.equal(await button('Open directions for selected stop').isDisabled(), true);
    checks.push('legacy plans without coordinates keep an honest map empty state');

    tilesFail = true; await goPlans(); await button('View Athirappilly on map').click();
    await button('Retry map').waitFor(); tilesFail = false; await button('Retry map').click();
    await page.waitForFunction(() => !document.body.innerText.includes('Loading map…') && !document.body.innerText.includes('Map unavailable.'));
    checks.push('map tile failures can be retried without losing the itinerary');

    catalogDelay = 1500;
    await goPlans(); await button('Open Athirappilly trip').click();
    await button('View plan on map').click();
    await page.getByLabel('Map stop 1, Athirappilly Falls', { exact: true }).waitFor();
    await button('Map day 2').click(); await button('Itinerary').click();
    await button('Show Charpa Waterfall on map').waitFor();
    catalogDelay = 0;
    checks.push('returning from the map preserves the selected day even when catalog loading finishes after navigation');

    catalogFails = true; await goPlans(); await button('Open Wayanad trip').click();
    await page.getByText('Place details unavailable · Tap to retry. Your itinerary is still here.', { exact: true }).waitFor();
    await page.getByText('Local walk', { exact: true }).waitFor();
    checks.push('catalog failures preserve old saved itineraries');

    await goPlans(); await button('More options for Wayanad').click();
    await button('Remove saved plan').click(); await button('Confirm remove plan').click();
    await page.getByRole('button', { name: 'Open Wayanad trip', exact: true }).waitFor({ state: 'detached' });
    assert.equal(profile.savedTrips.length, 1);
    checks.push('confirmed removal updates the saved collection');

    assert.deepEqual(errors, []);
    fs.writeFileSync(path.join(output, 'plans-result.json'), JSON.stringify({ passed: true, checks, errors }, null, 2));
    console.log(JSON.stringify({ passed: true, checks: checks.length, errors }));
  } catch (error) {
    await shot('failure'); fs.writeFileSync(path.join(output, 'plans-failure.txt'), String(error) + '\n' + await page.locator('body').innerText()); throw error;
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
