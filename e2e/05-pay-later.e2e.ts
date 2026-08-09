/**
 * "Pay later" registration: the captain registers a team choosing "pay later",
 * lands on the in-app success screen (NOT the Mercado Pago checkout), and can
 * reach the payment link from there without ever leaving the app.
 */

import { By, WebDriver } from 'selenium-webdriver';
import { createDriver } from './driver';
import { reasonRegistration, warnSkip } from './env';
import { deleteTeam } from './db';
import {
  click,
  describeIf,
  fillTeamForm,
  findVisible,
  loginCaptain,
  makeTeamFixture,
  openRegistrationForm,
} from './helpers';

const skip = reasonRegistration();
if (skip) warnSkip('pay-later', skip);

describeIf(!!skip, 'Team registration → pay later (no checkout redirect)', () => {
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

  it('registers with "Pagar depois" and stays on the in-app success screen (no Mercado Pago redirect)', async () => {
    await openRegistrationForm(driver);
    await fillTeamForm(driver, fixture);

    // Secondary submit button: register now, pay later from the inbox.
    await click(driver, By.css('button[name="payLater"]'));

    // The app shows its own success screen instead of redirecting to checkout.
    await findVisible(driver, By.xpath("//h1[contains(normalize-space(.), 'Inscrição enviada')]"));

    // A "Pagar agora" button on the success screen links to the payment.
    await findVisible(driver, By.xpath("//button[contains(normalize-space(.), 'Pagar agora')]"));

    // A link to the registered teams list is available too.
    await findVisible(driver, By.css('a[href*="/pt/torneio-valorant/times"]'));

    // Short settle, then verify we never left the app for Mercado Pago.
    await driver.sleep(2000);
    const currentUrl = await driver.getCurrentUrl();
    expect(currentUrl).not.toMatch(/sandbox\.mercadopago/);
    expect(new URL(currentUrl).pathname).toMatch(/torneio-valorant\/inscrever/);
  });
});
