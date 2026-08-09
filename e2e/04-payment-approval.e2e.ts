/**
 * Full happy path: test payment → team is auto-approved (approved + paid, no
 * admin step) → final participant state (success page + public teams page + DB).
 *
 * Payment can be provided two ways (see README):
 *  1. Deterministic: E2E_SIMULATE_PAYMENT=true + E2E_DATABASE_URL — the suite
 *     applies the webhook's effect to the isolated DB (no cards involved).
 *  2. Real sandbox: E2E_MP_TEST_BUYER_EMAIL/PASSWORD — drives the Mercado Pago
 *     sandbox Checkout Pro UI; the MP webhook must be reachable via tunnel.
 */

import { By, WebDriver } from 'selenium-webdriver';
import { createDriver } from './driver';
import { config, reasonPaymentPath, reasonSandbox, warnSkip } from './env';
import { getTeamDbState, markTeamPaid, deleteTeam } from './db';
import {
  TIMEOUT,
  adminGet,
  appUrl,
  completeSandboxPayment,
  describeIf,
  fillTeamForm,
  findVisible,
  loginCaptain,
  makeTeamFixture,
  openRegistrationForm,
  submitRegistration,
  waitForUrlContains,
} from './helpers';

const skip = reasonPaymentPath() || reasonSandbox();
if (skip) warnSkip('payment → participant (auto-approved)', skip);

describeIf(!!skip, 'Full flow: test payment → participant (auto-approved)', () => {
  let driver: WebDriver;
  const fixture = makeTeamFixture();
  const viaMpUi = Boolean(config.mpBuyerEmail && config.mpBuyerPassword);
  let teamId = 0;

  beforeAll(async () => {
    driver = createDriver();
    await loginCaptain(driver);
    await openRegistrationForm(driver);
    await fillTeamForm(driver, fixture);
    await submitRegistration(driver);
    await waitForUrlContains(driver, 'sandbox.mercadopago', TIMEOUT.mercadopago);

    if (viaMpUi) {
      // Real sandbox payment: the Mercado Pago webhook (via tunnel) flips the team.
      await completeSandboxPayment(driver);
    } else {
      // Deterministic stand-in for the webhook effect on the isolated DB.
      const id = await markTeamPaid(fixture.teamName);
      expect(id).not.toBeNull();
    }
  });

  afterAll(async () => {
    if (fixture) await deleteTeam(fixture.teamName).catch(() => {});
    if (driver) await driver.quit();
  });

  it('team is auto-approved (approved + paid) after the payment', async () => {
    // Back on the app origin so the same-origin API call below is valid (the
    // browser may still be on the sandbox checkout after the payment step).
    await driver.get(appUrl('/pt/torneio-valorant/times'));

    // The captain's own-team endpoint exposes the status; the webhook (or its
    // deterministic stand-in) must flip the team straight to approved + paid.
    await driver.wait(
      async () => {
        const res = await adminGet<{ status?: string; team?: { id: number; status: string; payment_status: string } }>(
          driver,
          '/api/championship/team'
        );
        const team = res.body.team;
        if (team && team.status === 'approved' && team.payment_status === 'paid') {
          teamId = team.id;
          return true;
        }
        return false;
      },
      TIMEOUT.paymentPolling,
      'team reached approved + paid after payment (check the MP webhook/tunnel and MERCADOPAGO_MODE=sandbox)'
    );
    expect(teamId).toBeGreaterThan(0);
  });

  it('captain sees the final participant state (success page + public teams page)', async () => {
    // Back to the captain session for the participant-state checks.
    await loginCaptain(driver);

    await driver.get(appUrl(`/pt/torneio-valorant/sucesso?team_id=${teamId}`));
    const h1 = await findVisible(driver, By.css('main h1'), TIMEOUT.navigation);
    expect(await h1.getText()).toContain('Participante confirmado');

    // The video portal is unlocked for confirmed participants.
    await findVisible(driver, By.css('a[href*="/campeonato/videos"]'));

    // The approved team is listed on the public teams page.
    await driver.get(appUrl('/pt/torneio-valorant/times'));
    await driver.wait(
      async () => (await driver.getPageSource()).includes(fixture.teamName),
      15000,
      'approved team appears on the public teams page'
    );
  });

  it('final state is approved + paid in the isolated DB', async () => {
    if (!config.databaseUrl) return; // DB assertions require an explicit E2E_DATABASE_URL
    const state = await getTeamDbState(fixture.teamName);
    expect(state).not.toBeNull();
    expect(state!.status).toBe('approved');
    expect(state!.payment_status).toBe('paid');
  });
});
