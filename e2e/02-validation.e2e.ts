/**
 * Client-side registration validation: a missing or malformed player email is
 * rejected in the browser without leaving the page (and no team is created).
 */

import { By, WebDriver } from 'selenium-webdriver';
import { createDriver } from './driver';
import { reasonCaptain, warnSkip } from './env';
import {
  describeIf,
  fillTeamForm,
  findVisible,
  loginCaptain,
  makeTeamFixture,
  openRegistrationForm,
  submitRegistration,
} from './helpers';

const skip = reasonCaptain();
if (skip) warnSkip('client-side validation', skip);

describeIf(!!skip, 'Client-side registration validation', () => {
  let driver: WebDriver;

  beforeAll(async () => {
    driver = createDriver();
    await loginCaptain(driver);
  });

  afterAll(async () => {
    if (driver) await driver.quit();
  });

  it('rejects a registration with a missing player email without leaving the page', async () => {
    const fixture = makeTeamFixture();

    await openRegistrationForm(driver);
    // Leave starter index 1 without an email (every other field is filled).
    await fillTeamForm(driver, fixture, { skipPlayerEmails: [1] });

    await submitRegistration(driver);

    // Client-side validation marks the empty email input as invalid.
    const emailInput = await findVisible(driver, By.id('email-1'));
    expect(await emailInput.getAttribute('aria-invalid')).toBe('true');

    // A visible error alert must be shown.
    await findVisible(driver, By.css('[role="alert"]'));

    // Still on the registration page — no redirect to Mercado Pago.
    const currentUrl = await driver.getCurrentUrl();
    expect(currentUrl).toContain('/inscrever');
    expect(currentUrl).not.toContain('sandbox.mercadopago');
  });

  it('rejects a malformed player email client-side', async () => {
    const fixture = makeTeamFixture();

    await openRegistrationForm(driver);
    await fillTeamForm(driver, fixture, { invalidPlayerEmails: { 2: 'not-an-email' } });

    await submitRegistration(driver);

    const emailInput = await findVisible(driver, By.id('email-2'));
    expect(await emailInput.getAttribute('aria-invalid')).toBe('true');
    await findVisible(driver, By.css('[role="alert"]'));
    expect(await driver.getCurrentUrl()).not.toContain('sandbox.mercadopago');
  });
});
