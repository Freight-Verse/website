import AxeBuilder from '@axe-core/playwright';
import { expect, test as base, type Page } from '@playwright/test';

const test = base.extend<{ errors: string[] }>({
  // Every test fails on a page error or CSP violation.
  errors: [async ({ page }, use) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
    await use(errors);
    expect(errors).toEqual([]);
  }, { auto: true }],
});
const isPhone = () => test.info().project.name === 'phone';

async function axe(page: Page) {
  // Jump entrance animations to their end, so contrast is measured on the settled page.
  await page.evaluate(() => document.getAnimations().forEach((a) => a.effect?.getTiming().iterations !== Infinity && a.finish()));
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice']).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' | ')}`)).toEqual([]);
}

/** Stands in for Cloudflare's script, so form tests don't depend on the network. */
const mockTurnstile = (page: Page) =>
  page.route('https://challenges.cloudflare.com/turnstile/**', (r) =>
    r.fulfill({ contentType: 'text/javascript', body: `let o;window.turnstile={render:(e,x)=>{o=x;setTimeout(()=>x.callback('XXXX.DUMMY.TOKEN.XXXX'),50);return 'w'},reset:()=>setTimeout(()=>o.callback('XXXX.DUMMY.TOKEN.XXXX'),50)}` }));
async function fill(page: Page) {
  await page.getByLabel('Name').fill('Jordan Lee');
  await page.getByLabel('Work Email').fill('jordan@company.com');
  await page.getByLabel('Message').fill('Demo for a 12-person brokerage');
}

test('navigation', async ({ page }) => {
  await page.goto('/');
  if (isPhone()) {
    const btn = page.locator('.menubtn');
    await btn.click();
    await expect(btn).toHaveAttribute('aria-expanded', 'true');
    await expect(btn).toHaveAccessibleName('Close menu');
    await axe(page);
    await page.keyboard.press('Escape');
    await expect(page.locator('#mobile-menu')).toBeHidden();
    await expect(btn).toBeFocused();
    await btn.click();
    await page.locator('#mobile-menu').getByRole('link', { name: 'Contact' }).click();
    await expect(page.locator('#mobile-menu')).toBeHidden();
  } else {
    const btn = page.getByRole('button', { name: 'Products' });
    await btn.click();
    await expect(page.locator('#products-menu')).toContainText('More to come');
    await axe(page);
    await page.keyboard.press('Escape');
    await expect(page.locator('#products-menu')).toBeHidden();
    await expect(btn).toBeFocused();
    await btn.click();
    await page.mouse.click(700, 700);
    await expect(page.locator('#products-menu')).toBeHidden();
    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Contact' }).click();
  }
  await expect(page.getByRole('heading', { name: "Let's talk freight technology." })).toBeInViewport();
  await expect(page.locator('.head')).toBeInViewport(); // the header sticks
  await expect(page.locator('.head')).toHaveClass(/scrolled/);
  await expect(page.locator('.head')).toHaveCSS('backdrop-filter', /blur\(16px\)/);
  await page.evaluate(() => scrollTo(0, 0));
  await expect(page.locator('.head')).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
});

test('links to other sites open in a new tab', async ({ page }) => {
  await page.goto('/');
  const links = await page.locator('a').evaluateAll((all) => all.map((a) => ({ href: a.getAttribute('href')!, target: (a as HTMLAnchorElement).target })));
  expect(links.filter((l) => l.href.startsWith('http')).length).toBeGreaterThan(15);
  for (const l of links) expect(l.target, l.href).toBe(l.href.startsWith('http') ? '_blank' : '');
});

test('navbar buttons appear only after the hero buttons scroll away', async ({ page }) => {
  test.skip(isPhone());
  await page.goto('/');
  const cta = page.locator('.nav-cta');
  await expect(cta).toBeHidden();
  await page.locator('#who').scrollIntoViewIfNeeded();
  await expect(cta).toBeVisible();
  await page.evaluate(() => scrollTo(0, 0));
  await expect(cta).toBeHidden();
  await page.goto('/privacy');
  await expect(cta).toBeVisible();
});

test('feature tabs', async ({ page }) => {
  await page.goto('/');
  const tabs = page.getByRole('tab');
  await tabs.first().focus();
  for (const name of ['Tendering and Dispatch', 'Carrier Management', 'Invoicing', /AI Assistant/]) {
    await page.keyboard.press('ArrowRight');
    await expect(page.getByRole('tab', { name })).toBeFocused();
    await expect(page.getByRole('tab', { name })).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByRole('tabpanel')).toHaveCount(1);
    await axe(page);
  }
  await page.keyboard.press('ArrowRight');
  await expect(tabs.first()).toBeFocused();
  await page.keyboard.press('End');
  await expect(page.getByRole('tabpanel')).toContainText('Planned · Not in v0.1.0');
  if (isPhone()) {
    const [a, b, c] = await Promise.all([0, 1, 2].map((i) => tabs.nth(i).boundingBox()));
    expect(a!.y).toBe(b!.y);
    expect(c!.y).toBeGreaterThan(a!.y);
  }
});

test('copy buttons', async ({ page }) => {
  await page.goto('/');
  const btn = page.getByRole('button', { name: 'Copy the install commands' });
  await btn.click();
  await expect(page.locator('.copy.ok')).toHaveText('Copied');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    'bench get-app erpnext --branch version-16\nbench get-app https://github.com/Freight-Verse/vecto --branch main\nbench --site <site> install-app erpnext vecto');
  await expect(btn).toHaveText('Copy', { timeout: 3000 });
  if (isPhone()) expect(await page.locator('.code').last().evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);
});

test('recordings play only in view and can be paused', async ({ page }) => {
  const media: string[] = [];
  page.on('request', (r) => { if (/\.(mp4|webm)$/.test(r.url())) media.push(r.url()); });
  await page.goto('/');
  await page.waitForTimeout(500);
  expect(media).toEqual([]);
  const clip = page.locator('[data-clip]').first();
  const paused = () => clip.locator('video').evaluate((v: HTMLVideoElement) => v.paused);
  await clip.scrollIntoViewIfNeeded();
  await expect.poll(paused).toBe(false);
  await clip.getByRole('button', { name: 'Pause recording' }).click();
  expect(await paused()).toBe(true);
  await clip.getByRole('button', { name: 'Play recording' }).click();
  await expect.poll(paused).toBe(false);
  await page.evaluate(() => scrollTo(0, 0));
  await expect.poll(paused).toBe(true);
});

test('reduced motion shows the poster only', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const media: string[] = [];
  page.on('request', (r) => { if (/\.(mp4|webm)$/.test(r.url())) media.push(r.url()); });
  await page.goto('/');
  const clip = page.locator('[data-clip]').first();
  await clip.scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);
  await expect(clip.locator('img')).toBeVisible();
  await expect(clip.locator('video')).toBeHidden();
  expect(media).toEqual([]);
});

test('full-screen viewer', async ({ page }) => {
  await page.goto('/');
  const hero = page.getByRole('button', { name: 'View the Vecto screenshot full screen' });
  if (!isPhone()) return expect(hero).toBeHidden();
  const dialog = page.getByRole('dialog');
  await hero.tap();
  await expect(dialog).toHaveAccessibleName('Vecto Loads list with Search Everything');
  await expect(dialog.getByRole('button', { name: 'Close full screen view' })).toBeFocused();
  const scroller = dialog.getByRole('group');
  expect(await scroller.evaluate((el) => { el.scrollLeft = 200; return el.scrollLeft; })).toBe(200);
  for (let i = 0; i < 5; i++) {
    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => !!document.activeElement?.closest('dialog'))).toBe(true);
  }
  await axe(page);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(hero).toBeFocused();

  await page.getByRole('button', { name: 'View the Load Management recording full screen' }).tap();
  await expect.poll(() => dialog.locator('video').evaluate((v: HTMLVideoElement) => v.paused)).toBe(false);
  await dialog.getByRole('button', { name: 'Pause recording' }).tap();
  expect(await dialog.locator('video').evaluate((v: HTMLVideoElement) => v.paused)).toBe(true);
  await dialog.getByRole('button', { name: 'Close full screen view' }).tap();
  await expect(dialog).toBeHidden();
});

test('form: field errors', async ({ page }) => {
  await mockTurnstile(page);
  await page.goto('/');
  await page.getByLabel('Work Email').fill('jordan@');
  await page.getByRole('button', { name: 'Send Message' }).click();
  for (const t of ['Enter your name', 'Enter a full work email', 'Enter a message']) await expect(page.getByText(t)).toBeVisible();
  await expect(page.getByLabel('Name')).toBeFocused();
  await expect(page.getByLabel('Work Email')).toHaveAccessibleDescription('Enter a full work email');
  await axe(page);
  await page.getByLabel('Work Email').fill('jordan@company.com');
  await expect(page.getByText('Enter a full work email')).toBeHidden();
});

test('form: sending, not sent, then sent', async ({ page }) => {
  await mockTurnstile(page);
  let calls = 0;
  let release = () => {};
  await page.route('/api/contact', async (r) => {
    calls++;
    await new Promise<void>((res) => (release = res));
    await r.fulfill(calls === 1 ? { status: 500, json: { ok: false } } : { json: { ok: true } });
  });
  await page.goto('/');
  await fill(page);
  await page.getByRole('button', { name: 'Send Message' }).click();
  await expect(page.getByRole('button', { name: 'Sending…' })).toHaveAttribute('aria-disabled', 'true');
  await expect(page.getByLabel('Message')).toBeDisabled();
  await axe(page);
  await expect.poll(() => calls).toBe(1);
  release();
  await expect(page.getByRole('alert')).toContainText("Your message wasn't sent.");
  await expect(page.getByLabel('Message')).toHaveValue('Demo for a 12-person brokerage');
  await axe(page);
  await page.getByRole('button', { name: 'Try Again' }).click();
  await expect.poll(() => calls).toBe(2);
  release();
  await expect(page.getByText("Thanks, we've got it.")).toBeVisible();
  await axe(page);
  await page.getByRole('button', { name: 'Send Another' }).click();
  await expect(page.getByLabel('Message')).toHaveValue('');
  await expect(page.getByRole('button', { name: 'Send Message' })).toBeVisible();
});

test('form: Turnstile blocked shows the error', async ({ page }) => {
  await page.route('https://challenges.cloudflare.com/**', (r) => r.abort());
  await page.goto('/');
  await fill(page);
  await page.getByRole('button', { name: 'Send Message' }).click();
  await expect(page.getByRole('alert')).toContainText("Your message wasn't sent.");
});

test('form: through the real Worker and local D1', async ({ page }) => {
  await mockTurnstile(page); // the Worker still checks the dummy token with Cloudflare's test secret
  await page.goto('/');
  await fill(page);
  const [res] = await Promise.all([page.waitForResponse('**/api/contact'), page.getByRole('button', { name: 'Send Message' }).click()]);
  expect(res.status()).toBe(200);
  await expect(page.getByText("Thanks, we've got it.")).toBeVisible();
});

for (const [path, status, heading] of [['/', 200, 'Building the future of freight technology.'], ['/privacy', 200, 'Privacy Policy'], ['/no-such-page', 404, 'Page not found.']] as const) {
  test(`page ${path}: content, metadata, axe`, async ({ page }) => {
    const res = await page.goto(path);
    expect(res!.status()).toBe(status);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(heading);
    expect(await page.title()).toContain('FreightVerse');
    for (const s of ['meta[name=description]', 'link[rel=canonical]', 'meta[property="og:image"]', 'meta[name="twitter:card"]']) await expect(page.locator(s)).toHaveCount(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await axe(page);
  });
}

test('privacy text keeps its side margins', async ({ page }) => {
  await page.goto('/privacy');
  const left = await page.getByRole('heading', { level: 1 }).evaluate((h) => h.getBoundingClientRect().left);
  expect(left).toBeGreaterThanOrEqual(20);
});

test('touch targets are at least 44px', async ({ page }) => {
  test.skip(!isPhone());
  await page.goto('/');
  await page.locator('.menubtn').click();
  // Links inside a sentence are exempt (WCAG 2.5.8).
  const small = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('a,button,input,select,textarea')].filter((el) => el.checkVisibility() && !el.closest('.hp,.cap,.small,.alert') && !el.matches('.skip')).flatMap((el) => {
      const r = el.getBoundingClientRect();
      const a = getComputedStyle(el, '::after');
      const grow = a.position === 'absolute' && a.content !== 'none' ? [parseFloat(a.width), parseFloat(a.height)] : [0, 0];
      const w = Math.max(r.width, grow[0]), h = Math.max(r.height, grow[1]);
      return h < 43.9 || w < 43.9 ? [`${el.textContent?.trim().slice(0, 30) || el.getAttribute('aria-label')} ${w}x${h}`] : [];
    }));
  expect(small).toEqual([]);
});
