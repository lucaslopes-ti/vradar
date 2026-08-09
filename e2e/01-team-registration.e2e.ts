/**
 * Happy-path team registration: every field (captain, 4 starters, reserve,
 * all emails, optional Discord/logo) is filled and the checkout redirects to
 * the Mercado Pago SANDBOX before any payment is performed.
 */

import { WebDriver } from 'selenium-webdriver';
import { createDriver } from './driver';
import { reasonRegistration, warnSkip } from './env';
import { deleteTeam } from './db';
import {
  TIMEOUT,
  assertNoOptionalFieldLeft,
  describeIf,
  fillTeamForm,
  loginCaptain,
  makeTeamFixture,
  openRegistrationForm,
  submitRegistration,
  waitForUrlContains,
} from './helpers';

const skip = reasonRegistration();
if (skip) warnSkip('team-registration', skip);

describeIf(!!skip, 'Team registration → sandbox checkout', () => {
  let driver: WebDriver;
  const fixture = makeTeamFixture();

  beforeAll(async () => {
    driver = createDriver();
    await loginCaptain(driver);
  });

  afterAll(async () => {
    if (fixture) await deleteTeam(fixture.teamName).catch(() => {});
    if (driver) await driver.quit();
  });

  it('fills every registration field (captain, 4 starters, reserve, emails, optional fields) and lands on the sandbox checkout', async () => {
    await openRegistrationForm(driver);
    await fillTeamForm(driver, fixture);

    // Every "(opcional)" input (Discord, logo URL) must be filled by now.
    await assertNoOptionalFieldLeft(driver);

    await submitRegistration(driver);

    // Redirect to Mercado Pago sandbox checkout — BEFORE any payment happens.
    await waitForUrlContains(driver, 'sandbox.mercadopago', TIMEOUT.mercadopago);
    const currentUrl = await driver.getCurrentUrl();
    expect(currentUrl).toMatch(/sandbox\.mercadopago/);

    // No payment has been performed yet: we must be on the MP checkout page,
    // not on the app's own success page.
    expect(new URL(currentUrl).pathname).not.toMatch(/sucesso/i);
  });
});
