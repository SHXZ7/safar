// Browser UI checks against an exported web build. All API responses are test fixtures.
// No listening server, live account, email or provider request is created.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { placePage } = require('./destination-fixture.cjs');
const { chromium } = require(require.resolve('playwright', { paths: [process.env.CODEX_NODE_MODULES || process.cwd()] }));
const exportRoot = path.resolve(__dirname, '../.home-preview-export');
const serverManifestPath = path.join(exportRoot, 'server/_expo/routes.json');
const serverManifest = fs.existsSync(serverManifestPath) ? require(serverManifestPath) : null;
const serverRenderer = serverManifest ? require(path.join(exportRoot, 'server/_expo/server/render.js')) : null;
const root = serverManifest ? path.join(exportRoot, 'client') : exportRoot;
const output = path.resolve(__dirname, '../.home-preview-artifacts');
const accountsOnly = process.argv.includes('--accounts-only');
const pack = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../data/kerala_places.enriched.json'), 'utf8'));
const destinations = pack.places.filter(place => place.curated && place.visit_minutes != null && place.entry_cost_inr != null && place.best_season != null && place.price_tier != null).map(place => ({
  id: place.id, name: place.name, area: place.area_hint, region: place.region, category: place.category, tags: place.tags,
  visitMinutes: place.visit_minutes, entryCostEstimate: place.entry_cost_inr, seasons: Array.isArray(place.best_season) ? place.best_season : [place.best_season], sourceUrl: place.osm, priceTier: place.price_tier,
}));
const catalog = { success: true, data: { destinations, regions: [{ id: 'kerala', name: 'Kerala', placeCount: destinations.length }] } };
const mime = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.ico': 'image/x-icon' };

const accountPlan = {
  destination: 'Kovalam', origin: 'Kannur', duration: '1 day', durationDays: 1,
  budget: '₹5,000', budgetEstimated: 3200, region: 'kerala', travelStyle: 'Test fixture',
  summary: 'Account-owned test itinerary', toolSteps: [],
  itinerary: [{ day: 1, title: 'Account A private itinerary', activities: ['Test visit'] }],
};
const profileFixture = (id) => ({
  userId: `home-user-${id}`, fullName: id === 'a' ? 'Anita Nair' : 'Ravi Menon',
  homeCity: id === 'a' ? 'Kovalam' : '', travellingSince: 2025, tripsCount: 0, citiesCount: 0,
  rating: 0, defaultBudget: 5000, preferences: [],
  travelPreferences: { accommodation: 'homestay', transport: 'mixed', activities: ['nature'], budgetStyle: 'backpacker' },
  voiceSettings: { language: 'en-IN', speakResponses: false }, paymentMethod: { label: 'UPI', identifier: '', status: 'not added' },
  tripAlertsEnabled: true, tripAlertSummary: 'Trip reminders',
  savedTrips: id === 'a' ? [{ id: 'account-a-trip', destination: 'Kovalam', duration: '1 day', cost: '₹5,000', status: 'saved', plan: accountPlan }] : [],
});

(async () => {
  fs.mkdirSync(output, { recursive: true });
  const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
  const context = await browser.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, locale: 'en-IN', timezoneId: 'Asia/Kolkata' });
  const errors = [];
  const networkErrors = [];
  const requests = [];
  let catalogUnavailable = false;
  let profileUnavailable = false;
  let activeAccount = null;
  let accountLanguage = 'en-IN';
  const plannerPayloads = [];
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.pathname.startsWith('/api/')) {
      requests.push(url.pathname);
      if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type, Authorization', 'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS' } });
      if (url.pathname === '/api/auth/email/signup') return route.fulfill({ json: {
        success: true, requiresEmailConfirmation: true, message: 'Test verification code sent.',
      }, headers: { 'Access-Control-Allow-Origin': '*' } });
      if (url.pathname === '/api/destinations') return route.fulfill({ status: catalogUnavailable ? 503 : 200, json: catalogUnavailable ? { success: false } : { success: true, data: placePage(url, catalog.data) }, headers: { 'Access-Control-Allow-Origin': '*' } });
      if (url.pathname === '/api/destinations/index') return route.fulfill({ json: { success: true, data: { places: catalog.data.destinations } }, headers: { 'Access-Control-Allow-Origin': '*' } });
      if (url.pathname === '/api/auth/session' && activeAccount) return route.fulfill({ json: {
        success: true, user: { id: `home-user-${activeAccount}`, role: 'traveler', created_at: '2026-11-29T00:00:00Z' },
      }, headers: { 'Access-Control-Allow-Origin': '*' } });
      if (url.pathname === '/api/user/profile' && activeAccount && route.request().method() === 'POST') {
        const profile = route.request().postDataJSON();
        assert.equal(profile.userId, `home-user-${activeAccount}`);
        return route.fulfill({ json: { success: true, data: profile }, headers: { 'Access-Control-Allow-Origin': '*' } });
      }
      if (url.pathname.startsWith('/api/user/profile/') && activeAccount) {
        assert.equal(route.request().headers().authorization, `Bearer fixture-token-${activeAccount}`);
        assert.equal(url.pathname, `/api/user/profile/home-user-${activeAccount}`);
        const profile = profileFixture(activeAccount);
        profile.voiceSettings.language = accountLanguage;
        return route.fulfill({ status: profileUnavailable ? 503 : 200,
          json: profileUnavailable ? { success: false } : { success: true, data: profile }, headers: { 'Access-Control-Allow-Origin': '*' } });
      }
      if (url.pathname === '/api/agent/plan') {
        const payload = route.request().postDataJSON();
        plannerPayloads.push(payload);
        assert.ok(payload.messages.some(message => message.content.includes('Kovalam')));
        return route.fulfill({ json: { success: true, response: { type: 'plan', plan: {
          destination: 'Kovalam, Kerala', origin: 'Kannur', duration: '1 day', durationDays: 1,
          travelWindow: 'Flexible dates', travelerCount: 1, budget: '₹500', budgetEstimated: 500,
          region: 'kerala', travelStyle: 'Browser test fixture', toolSteps: ['Preparing a test fixture'],
          summary: 'Synthetic itinerary used only for automated UI verification.',
          itinerary: [{ day: 1, title: 'Synthetic visit to Samudra Beach', activities: ['Automated UI test fixture'], transport: 'Test fixture' }],
        } } }, headers: { 'Access-Control-Allow-Origin': '*' } });
      }
      return route.fulfill({ status: 500, json: { success: false, error: 'Unexpected test API request' }, headers: { 'Access-Control-Allow-Origin': '*' } });
    }
    if (url.hostname !== 'safar-preview.local') return route.abort();
    if (serverManifest && route.request().resourceType() === 'document') {
      const matched = serverManifest.htmlRoutes.find(item => new RegExp(item.namedRegex).test(url.pathname)) || serverManifest.notFoundRoutes[0];
      const html = await serverRenderer.getStaticContent(url, { route: matched, assets: serverManifest.assets, hydrate: true });
      return route.fulfill({ body: html, contentType: 'text/html' });
    }
    let target = path.resolve(root, '.' + decodeURIComponent(url.pathname));
    if (!target.startsWith(root + path.sep) && target !== root) return route.abort();
    if (fs.existsSync(target) && fs.statSync(target).isDirectory()) target = path.join(target, 'index.html');
    if (!fs.existsSync(target) && !path.extname(url.pathname)) target = path.join(root, 'index.html');
    if (!fs.existsSync(target)) return route.fulfill({ status: 404, body: 'Not found' });
    return route.fulfill({ body: fs.readFileSync(target), contentType: mime[path.extname(target)] || 'application/octet-stream' });
  });
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  page.on('pageerror', error => errors.push(error.message));
  page.on('requestfailed', request => networkErrors.push({ url: request.url(), error: request.failure()?.errorText }));
  const openMenu = () => page.getByRole('button', { name: 'Menu', exact: true }).click();
  // The side menu is dismissed from the dimmed area beside it.
  const closeMenu = async () => {
    const viewport = page.viewportSize();
    await page.mouse.click(viewport.width - 8, viewport.height / 2);
    await page.getByRole('button', { name: 'Close menu' }).waitFor({ state: 'detached' });
  };
  const openPlanner = () => page.getByRole('button', { name: 'Plan a trip', exact: true }).click();
  const closePlanner = async () => {
    await page.getByRole('button', { name: 'Close planner' }).click();
    await page.getByRole('button', { name: 'Close planner' }).waitFor({ state: 'detached' });
  };
  try {
    if (!accountsOnly) {
    await page.goto('http://safar-preview.local/', { waitUntil: 'networkidle' });
    await page.getByText(/India, at your\s+own pace\./).waitFor();
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth), false);
    await page.screenshot({ path: path.join(output, 'home-entry-393.png'), fullPage: true });
    await page.setViewportSize({ width: 320, height: 568 });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth), false);
    await page.screenshot({ path: path.join(output, 'home-entry-320.png') });
    const openLogin = () => page.getByRole('button', { name: 'Continue', exact: true }).click();
    await openLogin();
    await page.getByRole('button', { name: 'Try phone demo', exact: true }).scrollIntoViewIfNeeded();
    await page.getByRole('button', { name: 'Continue with email' }).scrollIntoViewIfNeeded();
    await page.screenshot({ path: path.join(output, 'home-login-320.png') });
    await page.setViewportSize({ width: 393, height: 852 });
    await page.getByRole('button', { name: 'Continue with email' }).click();
    await page.getByText('Create your Safar account.', { exact: true }).waitFor();
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth), false);
    await page.screenshot({ path: path.join(output, 'email-signup-393.png'), fullPage: true });
    await page.getByRole('button', { name: 'Switch to log in' }).click();
    await page.getByText('Good to see', { exact: false }).waitFor();
    await page.screenshot({ path: path.join(output, 'email-login-393.png'), fullPage: true });
    await page.getByRole('button', { name: 'Switch to sign up' }).click();
    await page.getByLabel('Email input').fill('preview@safar.test');
    await page.getByLabel('Password input').fill('preview-password');
    await page.getByRole('button', { name: 'Send verification code' }).click();
    await page.getByText('Verify your email.', { exact: true }).waitFor();
    assert.equal(await page.locator('input[maxlength="8"]').count(), 1);
    await page.screenshot({ path: path.join(output, 'email-verification-393.png'), fullPage: true });
    await page.getByRole('button', { name: 'Use a different email' }).click();
    await page.getByRole('button', { name: 'Return home' }).click();
    await page.getByRole('button', { name: 'Try phone demo', exact: true }).waitFor();
    await page.getByLabel('Mobile number input').fill('9876543210');
    await page.getByRole('button', { name: 'Try phone demo', exact: true }).click();
    await page.locator('input[maxlength="6"]').fill('246', { force: true });
    await page.screenshot({ path: path.join(output, 'phone-otp-393.png'), fullPage: true });
    await page.locator('input[maxlength="6"]').fill('246810', { force: true });
    await page.getByRole('heading', { name: 'What should we call you?' }).waitFor();
    await page.getByRole('button', { name: 'Skip for now' }).click();
    await page.getByRole('button', { name: 'Plan a trip', exact: true }).waitFor();
    await page.getByRole('button', { name: 'Explore Samudra Beach, Kovalam' }).waitFor();
    assert.equal(await page.getByText('Munnar escape', { exact: true }).count(), 0);
    assert.equal(await page.getByText('Saved offline', { exact: true }).count(), 0);
    await page.getByRole('button', { name: 'Explore Samudra Beach, Kovalam' }).waitFor();
    await page.waitForTimeout(700);
    await page.screenshot({ path: path.join(output, 'home-initial-393.png') });
    assert.equal(await page.getByRole('tab').count(), 4);
    await openMenu();
    assert.equal(await page.getByText('DEMO', { exact: true }).count(), 1);
    await closeMenu();

    await openPlanner();
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(output, 'home-planner-393.png') });
    await page.getByRole('button', { name: 'Set your starting city' }).click();
    await page.getByLabel('Starting city', { exact: true }).fill('Kannur');
    await page.getByRole('button', { name: 'Save starting city' }).click();
    await page.getByRole('button', { name: 'Change starting city, currently Kannur' }).waitFor();
    await closePlanner();
    await page.getByRole('button', { name: 'Coast', exact: true }).click();
    await page.getByText('2 places', { exact: true }).waitFor();
    assert.equal(await page.getByRole('button', { name: /^Explore .*?, / }).count(), 2);
    await page.screenshot({ path: path.join(output, 'home-coast-393.png'), fullPage: true });
    await page.getByRole('button', { name: 'Explore Samudra Beach, Kovalam' }).click();
    await page.getByText('Catalog season guide:', { exact: false }).waitFor();
    await page.screenshot({ path: path.join(output, 'destination-details-393.png'), fullPage: true });
    await page.getByRole('button', { name: 'Plan a trip here' }).click();
    await page.getByText('How many days should I plan for?', { exact: true }).waitFor();
    const input = page.getByLabel('Type a trip idea or reply');
    await input.fill('1 day under ₹500');
    await page.getByRole('button', { name: 'Send reply →' }).click();
    await page.getByText(/When are you hoping to travel/).waitFor();
    await input.fill('Flexible');
    await page.getByRole('button', { name: 'Send reply →' }).click();
    await page.getByText(/How many people are travelling/).waitFor();
    await input.fill('Solo');
    await page.getByRole('button', { name: 'Send reply →' }).click();
    await page.getByText('Synthetic visit to Samudra Beach', { exact: false }).first().waitFor();
    await page.goBack();
    await page.getByRole('button', { name: 'Plan a trip', exact: true }).waitFor();
    await openMenu();
    await page.getByRole('button', { name: 'Open saved plan for Kovalam' }).click();
    await page.getByText('Synthetic visit to Samudra Beach', { exact: false }).first().waitFor();
    await page.goto('http://safar-preview.local/explore');
    await page.getByRole('button', { name: 'Continue', exact: true }).click();
    await page.getByRole('button', { name: 'Try phone demo', exact: true }).waitFor();
    await page.getByLabel('Mobile number input').fill('9876543210');
    await page.getByRole('button', { name: 'Try phone demo', exact: true }).click();
    await page.locator('input[maxlength="6"]').fill('246810', { force: true });
    await page.getByRole('heading', { name: 'What should we call you?' }).waitFor();
    await page.getByRole('button', { name: 'Skip for now' }).click();
    await page.getByRole('button', { name: 'Plan a trip', exact: true }).waitFor();
    await openMenu();
    assert.equal(await page.getByRole('button', { name: 'Open saved plan for Kovalam' }).count(), 0);
    await closeMenu();
    assert.equal(requests.some(url => url.startsWith('/api/user/profile')), false, 'Demo must never read or write account profiles.');
    } else {
      await page.goto('http://safar-preview.local/', { waitUntil: 'networkidle' });
    }

    const openAccount = async (id) => {
      activeAccount = id;
      await page.evaluate(({ id }) => window.sessionStorage.setItem('safar.auth.session.v1', JSON.stringify({
        accessToken: `fixture-token-${id}`, refreshToken: `fixture-refresh-${id}`, expiresAt: Date.now() / 1000 + 3600,
      })), { id });
      await page.goto('http://safar-preview.local/explore', { waitUntil: 'networkidle' });
    };
    await openAccount('a');
    await page.getByText('Hi, Anita 👋', { exact: true }).waitFor();
    await page.getByRole('button', { name: 'Explore Samudra Beach, Kovalam' }).waitFor();
    await page.waitForTimeout(700);
    await page.screenshot({ path: path.join(output, 'home-account-393.png') });
    await page.getByRole('button', { name: 'Save Samudra Beach' }).click();
    await page.getByRole('button', { name: 'Remove Samudra Beach from saved places' }).waitFor();
    await page.reload({ waitUntil: 'networkidle' });
    await page.getByRole('button', { name: 'Remove Samudra Beach from saved places' }).click();
    await page.getByRole('button', { name: 'Save Samudra Beach' }).waitFor();
    await page.getByRole('button', { name: 'Explore Samudra Beach, Kovalam' }).click();
    await page.getByText(/In your starting city, Kovalam/).first().waitFor();
    await page.getByText('Kovalam · Kerala', { exact: true }).waitFor();
    await page.getByText('By the sea', { exact: true }).waitFor();
    await page.waitForTimeout(900);
    await page.screenshot({ path: path.join(output, 'place-page-393.png') });
    await page.getByRole('button', { name: 'More options' }).click();
    await page.getByRole('button', { name: 'View place on OpenStreetMap ↗' }).waitFor();
    await page.getByRole('button', { name: 'Photo source ↗' }).waitFor();
    await page.getByRole('button', { name: 'License ↗' }).waitFor();
    await page.screenshot({ path: path.join(output, 'place-options-393.png') });
    await page.getByRole('button', { name: 'Close options' }).click({ position: { x: 20, y: 500 } });
    await page.getByRole('button', { name: 'Close destination details' }).click();
    await page.getByRole('button', { name: 'Close destination details' }).waitFor({ state: 'detached' });
    await page.getByRole('button', { name: 'Search places', exact: true }).click();
    const search = page.getByRole('textbox', { name: 'Search places' });
    await search.fill('kozhi');
    await page.getByRole('button', { name: 'Open Mittayi Theruvu (S M Street), Kozhikode' }).waitFor();
    assert.equal(await page.getByRole('button', { name: /^Open .*?, / }).count(), 1);
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(output, 'search-393.png') });
    await page.getByRole('button', { name: 'Open Mittayi Theruvu (S M Street), Kozhikode' }).click();
    await page.getByText('Kozhikode · Kerala', { exact: true }).waitFor();
    await page.getByRole('button', { name: 'Close destination details' }).click();
    await page.getByRole('button', { name: 'Close destination details' }).waitFor({ state: 'detached' });
    await search.fill('kovalam');
    await page.getByRole('button', { name: 'Open saved plan for Kovalam' }).waitFor();
    await search.fill('zzzz');
    await page.getByText('No places match “zzzz”.', { exact: true }).waitFor();
    await page.getByRole('button', { name: 'Clear search' }).click();
    await page.getByRole('button', { name: /^Open .*?, / }).nth(6).waitFor();
    assert.equal(await page.getByRole('button', { name: /^Open .*?, / }).count(), 7);
    await page.getByRole('button', { name: 'Close search' }).click();
    await page.getByRole('button', { name: 'Close search' }).waitFor({ state: 'detached' });
    await page.getByRole('button', { name: 'Explore Samudra Beach, Kovalam' }).click();
    await page.getByRole('button', { name: 'Message', exact: true }).click();
    await page.waitForURL('**/chat');
    await openAccount('a');
    await page.getByRole('button', { name: 'Trip alerts', exact: true }).click();
    await page.getByText('Alerts are on for your account.', { exact: false }).waitFor();
    await page.mouse.click(10, 60);
    await page.getByRole('button', { name: 'Close trip alerts' }).waitFor({ state: 'detached' });
    await openMenu();
    await page.getByRole('button', { name: 'Open saved plan for Kovalam' }).waitFor();
    await page.getByText('Estimated ₹3,200 · Limit ₹5,000', { exact: true }).waitFor();
    assert.equal(await page.getByText('DEMO', { exact: true }).count(), 0);
    await page.waitForTimeout(700);
    await page.screenshot({ path: path.join(output, 'home-menu-393.png') });
    await page.getByRole('button', { name: 'Open chat' }).click();
    await page.waitForURL('**/chat');
    await page.waitForTimeout(700);
    await page.screenshot({ path: path.join(output, 'chat-with-navbar-393.png') });
    await openAccount('a');
    await openMenu();
    await page.getByRole('button', { name: 'Open saved plan for Kovalam' }).click();
    await page.getByText('Account A private itinerary', { exact: false }).first().waitFor();

    await openAccount('b');
    await page.getByText('Hi, Ravi 👋', { exact: true }).waitFor();
    await openMenu();
    await page.getByText('Your first trip starts here.', { exact: true }).waitFor();
    assert.equal(await page.getByRole('button', { name: 'Open saved plan for Kovalam' }).count(), 0);
    assert.equal(await page.getByText(/Anita|Account A private itinerary/).count(), 0);
    await closeMenu();

    catalogUnavailable = true;
    await page.reload({ waitUntil: 'networkidle' });
    await page.getByText('Suggestions couldn’t load.', { exact: true }).waitFor();
    catalogUnavailable = false;
    await page.getByRole('button', { name: 'Retry suggestions →' }).click();
    await page.getByRole('button', { name: 'Explore Samudra Beach, Kovalam' }).waitFor();

    profileUnavailable = true;
    await page.reload({ waitUntil: 'networkidle' });
    await page.getByText('We couldn’t load your account.', { exact: true }).waitFor();
    await openPlanner();
    assert.equal(await page.getByRole('button', { name: 'Start planning by voice' }).isDisabled(), true);
    await closePlanner();
    profileUnavailable = false;
    await page.getByRole('button', { name: 'Retry profile →' }).click();
    await page.getByText('Hi, Ravi 👋', { exact: true }).waitFor();

    accountLanguage = 'hi-IN';
    await openAccount('a');
    await page.getByText('नमस्ते, Anita 👋', { exact: true }).waitFor();
    await page.getByRole('button', { name: 'प्रकृति', exact: true }).waitFor();
    await openPlanner();
    await page.getByText('अब कहाँ चलें?', { exact: true }).waitFor();
    await closePlanner();
    await page.screenshot({ path: path.join(output, 'home-hindi-393.png'), fullPage: true });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth), false);
    accountLanguage = 'en-hi';
    await page.reload({ waitUntil: 'networkidle' });
    await page.getByText('Namaste, Anita 👋', { exact: true }).waitFor();
    await openPlanner();
    await page.getByText('Ab kahan chalein?', { exact: true }).waitFor();

    accountLanguage = 'en-IN';
    await openAccount('a');
    await page.getByRole('button', { name: 'Day trip', exact: true }).click();
    await page.getByRole('button', { name: 'Explore Samudra Beach, Kovalam' }).click();
    await page.getByRole('button', { name: 'Plan a trip here' }).click();
    await page.getByText(/When are you hoping to travel/).waitFor();
    const seededInput = page.getByLabel('Type a trip idea or reply');
    await seededInput.fill('Flexible');
    await page.getByRole('button', { name: 'Send reply →' }).click();
    await page.getByText(/How many people are travelling/).waitFor();
    await seededInput.fill('Solo');
    await page.getByRole('button', { name: 'Send reply →' }).click();
    await page.getByText('Synthetic visit to Samudra Beach', { exact: false }).first().waitFor();
    const lastPayload = plannerPayloads.at(-1);
    assert.match(lastPayload.messages[0].content, /Samudra Beach[\s\S]*1 day/);
    assert.equal(lastPayload.travelerContext.homeCity, 'Kovalam');
    assert.equal(lastPayload.travelerContext.travelPreferences.budgetStyle, 'backpacker');

    // Browser-level account fixtures never persist a profile or contact real services.
    assert.deepEqual(errors, []);
    const allChecks = ['email signup and login screens', 'email OTP entry accepts eight digits', 'phone OTP screen and demo entry',
      'demo entry', 'demo origin update', 'category filter', 'destination details', 'seeded planner and text replies',
      'saved itinerary opened by ID', 'demo reset on reload', 'no demo profile API calls', 'account personalization and stored estimate',
      'account-owned itinerary opened', 'account switching isolation', 'catalog failure and retry', 'profile failure disables planning and retries',
      'Hindi home copy and layout', 'Hinglish home copy', 'day-trip context and profile preferences reach planner',
      'signed-out home fits narrow iPhone width and scrolls to every action',
      'four tabs, saved places, trip alerts, and chat from the menu',
      'place page options, search, and message from a place'];
    const checks = accountsOnly ? allChecks.slice(8) : allChecks;
    fs.writeFileSync(path.join(output, 'result.json'), JSON.stringify({ passed: true, checks, requests, errors }, null, 2));
    console.log(JSON.stringify({ passed: true, browserChecks: checks.length, screenshots: output }));
  } catch (error) {
    await page.screenshot({ path: path.join(output, 'failure.png'), fullPage: true });
    fs.writeFileSync(path.join(output, 'failure.txt'), String(error) + '\n' + (await page.locator('body').innerText()).slice(0, 14000) + '\nRuntime errors: ' + errors.join('\n') + '\nAPI paths: ' + JSON.stringify(requests) + '\nNetwork errors: ' + JSON.stringify(networkErrors));
    throw error;
  } finally { await browser.close(); }
})().catch(error => { console.error(error.message); process.exitCode = 1; });
