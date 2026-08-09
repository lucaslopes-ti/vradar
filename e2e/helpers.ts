/**
 * Browser helpers and page flows used by the E2E suites.
 *
 * Selectors prefer stable anchors (element ids, aria attributes, forms) over
 * brittle layout classes. Where a text lookup is unavoidable (admin filter
 * chips, section headings), it is matched inside a labelled group.
 */

import { By, Locator, WebDriver, WebElement, until } from 'selenium-webdriver';
import { config } from './env';

/**
 * `describe.skipIf` exists at runtime but is not declared by @types/jest yet;
 * this typed helper provides the same conditional-skip behaviour.
 */
export function describeIf(condition: boolean, name: string, fn: () => void): void {
  if (condition) {
    describe.skip(name, fn);
  } else {
    describe(name, fn);
  }
}

export const TIMEOUT = {
  default: 15000,
  navigation: 30000,
  mercadopago: 60000,
  paymentPolling: 180000,
};

export function appUrl(path: string): string {
  return `${config.baseUrl}${path}`;
}

export async function waitForUrl(
  driver: WebDriver,
  predicate: (url: string) => boolean,
  timeout = TIMEOUT.navigation,
  message?: string
): Promise<void> {
  await driver.wait(async () => predicate(await driver.getCurrentUrl()), timeout, message);
}

export async function waitForPathEndsWith(
  driver: WebDriver,
  suffix: string,
  timeout = TIMEOUT.navigation
): Promise<void> {
  await waitForUrl(
    driver,
    (url) => new URL(url).pathname.replace(/\/+$/, '').endsWith(suffix),
    timeout,
    `URL path ends with "${suffix}"`
  );
}

export async function waitForUrlContains(
  driver: WebDriver,
  needle: string,
  timeout = TIMEOUT.navigation
): Promise<void> {
  await waitForUrl(driver, (url) => url.includes(needle), timeout, `URL contains "${needle}"`);
}

export async function find(driver: WebDriver, locator: Locator, timeout = TIMEOUT.default): Promise<WebElement> {
  return driver.wait(until.elementLocated(locator), timeout);
}

export async function findVisible(driver: WebDriver, locator: Locator, timeout = TIMEOUT.default): Promise<WebElement> {
  const el = await find(driver, locator, timeout);
  await driver.wait(until.elementIsVisible(el), timeout);
  return el;
}

export async function fill(driver: WebDriver, locator: Locator, value: string): Promise<void> {
  const el = await findVisible(driver, locator);
  await el.clear();
  await el.sendKeys(value);
}

export async function click(driver: WebDriver, locator: Locator): Promise<void> {
  const el = await findVisible(driver, locator);
  // Chrome refuses to click elements whose center is outside the viewport
  // ("element click intercepted"), and its built-in auto-scroll can stop far
  // short on long forms. Bring the element to the middle of the screen first.
  await driver.executeScript('arguments[0].scrollIntoView({ block: "center", behavior: "instant" });', el);
  await el.click();
}

export async function isPresent(driver: WebDriver, locator: Locator): Promise<boolean> {
  return (await driver.findElements(locator)).length > 0;
}

export async function evalJs<T>(driver: WebDriver, script: string, ...args: unknown[]): Promise<T> {
  return driver.executeScript<T>(script, ...args);
}

// ── Auth flows ───────────────────────────────────────────────────────────────

export async function loginCaptain(driver: WebDriver): Promise<void> {
  await driver.get(appUrl('/pt/login'));
  await fill(driver, By.id('email'), config.captainEmail);
  await fill(driver, By.id('password'), config.captainPassword);
  await click(driver, By.css('button[type="submit"]'));
  await waitForPathEndsWith(driver, '/member');
}

export async function loginAdmin(driver: WebDriver): Promise<void> {
  await driver.get(appUrl('/pt/admin/login'));
  await fill(driver, By.css('input[type="password"]'), config.adminPassword);
  await click(driver, By.css('button[type="submit"]'));
  await waitForPathEndsWith(driver, '/admin');
}

// ── Same-origin API calls (browser context, cookies included) ────────────────

export interface ApiResult<T> {
  status: number;
  body: T;
}

/**
 * Same-origin API call performed from NODE with the driver's cookies attached.
 *
 * Do NOT run these fetches inside the browser context: the beforeAll flows
 * leave the active page on sandbox.mercadopago.com.br, so an in-page
 * `fetch('/api/...')` would resolve against the MP origin — and
 * `executeScript` does not await promises anyway. Attaching the driver's
 * cookies to a Node fetch keeps the request same-origin and deterministic.
 */
async function apiFetch<T>(driver: WebDriver, path: string, init: { method?: string; body?: string } = {}): Promise<ApiResult<T>> {
  const cookies = await driver.manage().getCookies();
  const cookieHeader = cookies.map((c) => `${c.name}=${c.value}`).join('; ');
  const res = await fetch(appUrl(path), {
    method: init.method ?? 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...(cookieHeader ? { Cookie: cookieHeader } : {}),
    },
    body: init.body,
  });
  const body = (await res.json().catch(() => null)) as T | null;
  return { status: res.status, body: body as T };
}

export async function adminGet<T = { status?: string; teams?: unknown[]; message?: string }>(
  driver: WebDriver,
  path: string
): Promise<ApiResult<T>> {
  return apiFetch<T>(driver, path);
}

export async function adminPost<T = { status?: string; message?: string }>(
  driver: WebDriver,
  path: string,
  payload: Record<string, unknown>
): Promise<ApiResult<T>> {
  return apiFetch<T>(driver, path, { method: 'POST', body: JSON.stringify(payload) });
}

// ── Team registration fixture & form ─────────────────────────────────────────

export interface PlayerFixture {
  fullName: string;
  nick: string;
  riotId: string;
  rank: string;
  email: string;
}

export interface TeamFixture {
  teamName: string;
  tag: string;
  contactWhatsapp: string;
  contactEmail: string;
  discord: string;
  logoUrl: string;
  captain: PlayerFixture;
  starters: PlayerFixture[];
  reserve: PlayerFixture | null;
}

/** Builds a unique, valid registration payload (safe fake data, no secrets). */
export function makeTeamFixture(): TeamFixture {
  const runId = Date.now().toString(36).slice(-7).toUpperCase();
  const emailFor = (n: number) => `e2e${runId.toLowerCase()}p${n}@example.test`;
  const player = (n: number, label: string): PlayerFixture => ({
    fullName: `${label} E2E ${runId}`,
    nick: `${label.toLowerCase()}${n}`,
    riotId: `${label}${n}#E2E`,
    rank: n % 2 === 0 ? 'Platinum' : 'Diamond',
    email: emailFor(n),
  });
  return {
    teamName: `E2E Team ${runId}`,
    tag: `T${runId}`.slice(0, 8),
    contactWhatsapp: `+55 11 9${String(Math.floor(10000000 + Math.random() * 89999999))}`,
    contactEmail: `e2e${runId.toLowerCase()}@example.test`,
    discord: `discord_${runId.toLowerCase()}`,
    logoUrl: 'https://example.com/logo-e2e.png',
    captain: player(0, 'Cap'),
    starters: [1, 2, 3, 4].map((i) => player(i, 'St')),
    reserve: player(5, 'Res'),
  };
}

export async function openRegistrationForm(driver: WebDriver): Promise<void> {
  await driver.get(appUrl('/pt/torneio-valorant/inscrever'));
  await findVisible(driver, By.id('team_name'), TIMEOUT.navigation);
}

const RESERVE_CHECKBOX = By.xpath(
  "//section[.//h2[contains(normalize-space(.), 'Reserva')]]//input[@type='checkbox']"
);
const CONSENT_CHECKBOX = By.css('section[aria-labelledby="consent-title"] input[type="checkbox"]');

export async function fillTeamForm(
  driver: WebDriver,
  fixture: TeamFixture,
  opts: { skipPlayerEmails?: number[]; invalidPlayerEmails?: Record<number, string> } = {}
): Promise<void> {
  await fill(driver, By.id('team_name'), fixture.teamName);
  await fill(driver, By.id('team_tag'), fixture.tag);
  await fill(driver, By.id('contact_whatsapp'), fixture.contactWhatsapp);
  await fill(driver, By.id('contact_email'), fixture.contactEmail);
  await fill(driver, By.id('contact_discord'), fixture.discord);
  await fill(driver, By.id('logo_url'), fixture.logoUrl);

  // Enable the reserve slot BEFORE filling players so the indexes line up:
  // captain = 0, starters = 1..4, reserve = 5.
  await click(driver, RESERVE_CHECKBOX);
  await findVisible(driver, By.id('full_name-5'));

  const players = [fixture.captain, ...fixture.starters, ...(fixture.reserve ? [fixture.reserve] : [])];
  for (let i = 0; i < players.length; i++) {
    const p = players[i];
    await fill(driver, By.id(`full_name-${i}`), p.fullName);
    await fill(driver, By.id(`valorant_nick-${i}`), p.nick);
    await fill(driver, By.id(`riot_id-${i}`), p.riotId);
    await selectRank(driver, i, p.rank);
    if (opts.skipPlayerEmails?.includes(i)) continue;
    if (opts.invalidPlayerEmails?.[i]) {
      await fill(driver, By.id(`email-${i}`), opts.invalidPlayerEmails[i]);
    } else {
      await fill(driver, By.id(`email-${i}`), p.email);
    }
  }

  await click(driver, CONSENT_CHECKBOX);
}

async function selectRank(driver: WebDriver, index: number, rank: string): Promise<void> {
  const select = await findVisible(driver, By.id(`rank-${index}`));
  await select.findElement(By.xpath(`.//option[@value='${rank}']`)).click();
}

export async function submitRegistration(driver: WebDriver): Promise<void> {
  await click(driver, By.css('form button[type="submit"]'));
}

/**
 * Validates that no field whose label carries "(opcional)" is left empty —
 * i.e. the optional team fields (Discord, logo URL) were actually filled.
 */
export async function assertNoOptionalFieldLeft(driver: WebDriver): Promise<void> {
  const optional = await evalJs<Array<{ for: string; value: string | null }>>(
    driver,
    `
    const labels = Array.from(document.querySelectorAll('label[for]'));
    return labels
      .filter(l => (l.textContent || '').includes('(opcional)'))
      .map(l => {
        const input = document.getElementById(l.getAttribute('for') || '');
        return { for: l.getAttribute('for'), value: input ? input.value : null };
      });
    `
  );
  expect(optional.length).toBeGreaterThan(0);
  const empty = optional.filter((o) => !o.value || o.value.trim() === '');
  if (empty.length > 0) {
    console.error(`[e2e] Optional fields left empty: ${JSON.stringify(empty)}`);
  }
  expect(empty).toEqual([]);
}

// ── Admin table / filters ─────────────────────────────────────────────────────

export function rowForTeam(teamName: string): By {
  const safe = teamName.replace(/'/g, "''");
  return By.xpath(`//tr[.//span[normalize-space(.)='${safe}']]`);
}

export async function waitForRowText(
  driver: WebDriver,
  teamName: string,
  expected: string,
  timeout = TIMEOUT.paymentPolling
): Promise<void> {
  const row = rowForTeam(teamName);
  await driver.wait(
    async () => {
      const els = await driver.findElements(row);
      if (els.length === 0) return false;
      return (await els[0].getText()).includes(expected);
    },
    timeout,
    `row for "${teamName}" contains "${expected}"`
  );
}

/** Clicks a filter chip inside the labelled filter group (aria-pressed chips). */
export async function clickFilterChip(driver: WebDriver, groupLabel: string, buttonText: string): Promise<void> {
  const group = await findVisible(driver, By.xpath(`//div[.//span[normalize-space(.)='${groupLabel}']]`));
  await group.findElement(By.xpath(`.//button[contains(normalize-space(.), '${buttonText}')]`)).click();
}

// ── Mercado Pago sandbox checkout (opt-in, best-effort) ──────────────────────

/**
 * Attempts to complete a payment in the Mercado Pago SANDBOX Checkout Pro page
 * using the configured MP test buyer account. Only ever runs when
 * MERCADOPAGO_MODE=sandbox AND E2E_MP_TEST_BUYER_EMAIL/PASSWORD are set.
 *
 * The MP UI changes frequently; this is a best-effort helper. The deterministic
 * payment path is E2E_SIMULATE_PAYMENT=true + E2E_DATABASE_URL (see README).
 */
export async function completeSandboxPayment(driver: WebDriver): Promise<void> {
  await waitForUrlContains(driver, 'sandbox.mercadopago', TIMEOUT.mercadopago);
  try {
    // Checkout Pro usually asks the buyer to log in with a test account first.
    const emailInput = By.css('input[type="email"], input[name="email"], #email');
    if (await isPresent(driver, emailInput)) {
      await fill(driver, emailInput, config.mpBuyerEmail);
      await fill(driver, By.css('input[type="password"], input[name="password"]'), config.mpBuyerPassword);
      await click(driver, By.css('button[type="submit"]'));
      await driver.sleep(3000);
    }
    // Advance through the sandbox "test" payment options and confirm.
    for (const label of ['Testes', 'Continuar', 'Pagar']) {
      const buttons = await driver.findElements(
        By.xpath(`//button[contains(normalize-space(.), '${label}')]`)
      );
      if (buttons.length > 0) {
        await buttons[0].click();
        await driver.sleep(1500);
      }
    }
  } catch (err) {
    const currentUrl = await driver.getCurrentUrl();
    throw new Error(
      `Could not complete the sandbox checkout automatically (MP UI changed?). ` +
        `Current URL: ${currentUrl}. Prefer E2E_SIMULATE_PAYMENT=true + E2E_DATABASE_URL ` +
        `for the deterministic path. Raw error: ${(err as Error).message}`
    );
  }
}
