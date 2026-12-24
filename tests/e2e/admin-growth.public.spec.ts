import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';
test.use({ bypassCSP: true });

/** Yönetim "Ülke, IP ve kaynaklar" büyüme bölümü ve "Ziyaretçiler" boş durumu; API tümüyle taklit edilir. */
const admin = { id: 'fixture-admin', email: 'admin@example.invalid', name: 'Fixture', surname: 'Admin', role: 'admin', status: 'ACTIVE', email_verified: true };
const growth = {
  days: 30, generatedAt: '2026-11-23T08:00:00Z',
  visitors: {
    rawUniqueIps: 4128, estimatedRealIps: 1190, excludedIps: 2938, linkedIps: 70, rawUnknownCountryIps: 2087, realUnknownCountryIps: 90,
    rawRequests: 56727, botRequests: 49102,
    signals: [{ code: 'API_ONLY', ips: 2210 }, { code: 'UNKNOWN_SINGLE_PATH', ips: 1650 }, { code: 'BOT_UA', ips: 410 }],
  },
  signups: {
    total: 76, verified: 64, quality: 18, flagged: 58,
    reasons: [{ code: 'DISPOSABLE_EMAIL', users: 31 }, { code: 'BULK_EMAIL_DOMAIN', users: 14 }, { code: 'EMAIL_UNVERIFIED', users: 12 }, { code: 'SAME_SUBNET_3PLUS', users: 9 }],
    topFlaggedDomains: [{ domain: 'euploading.com', users: 9 }, { domain: 'mailto.plus', users: 7 }],
  },
  conversion: { rawPct: 1.6, realPct: 5.4, qualityPct: 1.5 },
  funnel: [
    { key: 'realVisitors', count: 1190, baseKey: null, ratePct: null, band: null, benchmark: null },
    { key: 'signups', count: 76, baseKey: 'realVisitors', ratePct: 6.4, band: 'good', benchmark: '2-5' },
    { key: 'quality', count: 18, baseKey: 'signups', ratePct: 23.7, band: null, benchmark: null },
    { key: 'activated', count: 13, baseKey: 'quality', ratePct: 72.2, band: 'insufficient', benchmark: '30+' },
    { key: 'limitOrDomain', count: 3, baseKey: 'activated', ratePct: 23.1, band: null, benchmark: null },
    { key: 'paid', count: 1, baseKey: 'quality', ratePct: 5.6, band: 'insufficient', benchmark: '2-5' },
  ],
  channels: [
    { channel: 'unknown', signups: 40, quality: 5, activated: 3, paid: 0 }, { channel: 'direct', signups: 20, quality: 8, activated: 6, paid: 1 },
    { channel: 'x', signups: 9, quality: 3, activated: 2, paid: 0 }, { channel: 'mcp_directory', signups: 7, quality: 2, activated: 2, paid: 0 },
  ],
  definitions: { minBase: 30 },
};
const audience = {
  days: 30,
  summary: { totalUsers: 76, verifiedUsers: 64, recentUsers: 76, activeServices: 13, uniqueCountries: 12, unknownCountryUsers: 0, uniqueCities: 20, uniqueIpsWindow: 4128, requestsWindow: 56727 },
  byCountry: [], byLanguage: [], byCity: [], bySource: [], recentRegistrations: [], recentRequests: [], projectTraffic: [],
  visitorDemand: { summary: { totalVisitorIps: 4128, unregisteredVisitorIps: 4058, registeredVisitorIps: 70, unregisteredRequests: 78115, conversionRatePct: 1.6 }, byCountryDemand: [], topPages: [], unregisteredVisitors: [] },
};
const behavior = (enabled: boolean, measurement: Record<string, unknown>) => ({
  enabled, measurement,
  report: { days: 30, generatedAt: '2026-11-23T08:00:00Z', totals: { pageViews: 0, sessions: 0, newSessions: 0, returningSessions: 0 }, funnel: { landing: 0, register: 0, signedUp: 0 }, firstDeploys: 0, topPages: [], topSources: [], topElements: [], clickedBeforeSignup: [], heatPaths: [], heat: [] },
});
const measurement = { policyVersion: 'measurement-2026-12-08', policyUpdatedOn: '2026-12-08', accountConsentCurrent: 3, accountConsentNeedsRenewal: 41, accountsWithAnyChoice: 44, lastEventAt: null, events: 0, sessions: 0 };

async function unlock(page: Page) {
  // Altı kutu: ilk kutuya yazmak yeter, 6. hanede kendiliğinden gönderilir.
  await page.getByLabel('Doğrulama kodu 1', { exact: true }).focus();
  await page.keyboard.type('123456');
}

async function setup(context: BrowserContext, baseURL: string, visitor: ReturnType<typeof behavior>) {
  await context.addCookies([{ name: 'deployvera_user', value: encodeURIComponent(JSON.stringify(admin)), url: baseURL }]);
  await context.addInitScript(() => { localStorage.setItem('deployvera:panel-tour:v3', 'done'); localStorage.setItem('deployvera_measurement_consent', 'rejected'); });
  await context.route((u) => u.pathname.startsWith('/api/'), async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith('/refresh-token')) return route.fulfill({ json: { user: admin, token: 'fixture-token', expiresInSeconds: 3600 } });
    if (path.endsWith('/me')) return route.fulfill({ json: { user: admin } });
    if (path.endsWith('/admin/session')) return route.fulfill({ json: { mfaEnabled: true, mfaSetupRequired: false, internalMode: false, unlocked: false } });
    if (path.endsWith('/admin/unlock')) return route.fulfill({ json: { status: 'Unlocked', token: 'growth-unlock-token', expiresInSeconds: 1800 } });
    if (path.endsWith('/admin/analytics/growth')) return route.fulfill({ json: { status: 'ok', report: growth } });
    if (path.endsWith('/admin/analytics/audience')) return route.fulfill({ json: { status: 'ok', report: audience } });
    if (path.endsWith('/admin/visitor-behavior')) return route.fulfill({ json: { status: 'ok', ...visitor } });
    return route.fulfill({ json: { services: [], deployments: [], items: [], sessions: [] } });
  });
}

test('growth funnel shows raw vs real visitors, quality flags, bands and channels with the estimate caveat', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ locale: 'tr-TR', baseURL, viewport: { width: 1280, height: 1500 } });
  await setup(context, baseURL!, behavior(true, measurement));
  const page = await context.newPage();
  await page.goto('/tiramisu/audience');
  await unlock(page);
  await expect(page.getByTestId('real-ips')).toHaveText('1.190');
  await expect(page.getByText('Ham tekil IP: 4.128').first()).toBeVisible();
  await expect(page.getByTestId('real-conversion')).toContainText('%5.4');
  await expect(page.getByTestId('real-conversion')).toContainText('ham %1.6');
  await expect(page.getByText('IP başına; aynı kişi birden çok IP kullanabilir, tahmindir').first()).toBeVisible();
  await expect(page.locator('[data-funnel-step]')).toHaveCount(6);
  await expect(page.locator('[data-funnel-step="signups"]')).toContainText('iyi');
  await expect(page.locator('[data-funnel-step="paid"]')).toContainText('yetersiz veri');
  await expect(page.getByText('Geçici e-posta alan adı')).toBeVisible();
  await expect(page.getByText('MCP / Claude dizini')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  const dir = process.env.GROWTH_SHOT_DIR;
  if (dir) { mkdirSync(dir, { recursive: true }); await page.screenshot({ path: `${dir}/growth-audience.png`, fullPage: true }); }
  // Ekran sekmelere ayrıldı: özet varsayılan, diğer bölümler sekmeyle açılır ve ?tab= ile paylaşılır.
  await expect(page.getByRole('tab', { name: 'Özet' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('heading', { name: 'Edinim kaynakları' })).toHaveCount(0);
  await page.getByRole('tab', { name: 'Kaynaklar ve kayıtlar' }).click();
  await expect(page).toHaveURL(/[?&]tab=sources/);
  await expect(page.getByRole('heading', { name: 'Edinim kaynakları' })).toBeVisible();
  await expect(page.locator('[data-funnel-step]')).toHaveCount(0);
  await expect(page.getByRole('tab', { name: 'Kaynaklar ve kayıtlar' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('tab', { name: 'Özet' })).toHaveAttribute('aria-selected', 'false');
  await page.mouse.move(0, 0);
  await page.waitForTimeout(800);
  if (dir) await page.screenshot({ path: `${dir}/growth-audience-sources.png`, fullPage: true });
  await context.close();
});

test('visitors page explains the empty state, shows consent count and last event; flag-off shows measurement-off warning', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ locale: 'tr-TR', baseURL, viewport: { width: 1280, height: 900 } });
  await setup(context, baseURL!, behavior(true, measurement));
  const page = await context.newPage();
  await page.goto('/tiramisu/visitors');
  await unlock(page);
  const notice = page.locator('[data-measurement-notice="empty"]');
  await expect(notice).toContainText('2026-12-08 tarihinde güncellendi');
  await expect(notice).toContainText('onay veren hesaplı kullanıcı: 3');
  await expect(page.locator('[data-last-event]')).toContainText('henüz yok');
  const dir = process.env.GROWTH_SHOT_DIR;
  if (dir) await page.screenshot({ path: `${dir}/visitors-empty.png`, fullPage: true });
  await context.close();

  const off = await browser.newContext({ locale: 'tr-TR', baseURL });
  await setup(off, baseURL!, behavior(false, measurement));
  const offPage = await off.newPage();
  await offPage.goto('/tiramisu/visitors');
  await unlock(offPage);
  await expect(offPage.locator('[data-measurement-notice="off"]')).toContainText('Ölçüm kapalı');
  await off.close();
});
