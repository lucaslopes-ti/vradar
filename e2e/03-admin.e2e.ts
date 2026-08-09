/**
 * Admin scenarios:
 *  - an unpaid team stays in `pending_payment` with no approve action;
 *  - approving an unpaid team via the admin API is rejected;
 *  - status/payment/registration filters (API query params and UI chips) work.
 */

import { By, WebDriver } from 'selenium-webdriver';
import { createDriver } from './driver';
import { reasonAdmin, reasonSandbox, warnSkip } from './env';
import { deleteTeam } from './db';
import {
  TIMEOUT,
  adminGet,
  adminPost,
  appUrl,
  clickFilterChip,
  describeIf,
  fillTeamForm,
  findVisible,
  isPresent,
  loginAdmin,
  loginCaptain,
  makeTeamFixture,
  openRegistrationForm,
  rowForTeam,
  submitRegistration,
  waitForUrlContains,
} from './helpers';

const skip = reasonAdmin() || reasonSandbox();
if (skip) warnSkip('admin (unpaid team + filters)', skip);

interface AdminTeamShape {
  id: number;
  name: string;
  status: string;
}

describeIf(!!skip, 'Admin: unpaid teams cannot be approved; filters/status', () => {
  let driver: WebDriver;
  const fixture = makeTeamFixture();

  beforeAll(async () => {
    driver = createDriver();
    // Register a brand-new team and intentionally leave it UNPAID.
    await loginCaptain(driver);
    await openRegistrationForm(driver);
    await fillTeamForm(driver, fixture);
    await submitRegistration(driver);
    await waitForUrlContains(driver, 'sandbox.mercadopago', TIMEOUT.mercadopago);
    // Come back to the app without paying anything.
    await driver.get(appUrl('/pt/admin/login'));
  });

  afterAll(async () => {
    if (fixture) await deleteTeam(fixture.teamName).catch(() => {});
    if (driver) await driver.quit();
  });

  async function teamId(): Promise<number> {
    const res = await adminGet<{ teams: AdminTeamShape[] }>(driver, '/api/admin/championship/teams');
    const team = res.body.teams.find((t) => t.name === fixture.teamName);
    expect(team).toBeDefined();
    return team!.id;
  }

  it('admin sees the unpaid team in pending_payment without an approve action', async () => {
    await loginAdmin(driver);
    await driver.get(appUrl('/pt/admin/campeonato'));

    const row = await findVisible(driver, rowForTeam(fixture.teamName), TIMEOUT.navigation);
    const rowText = await row.getText();
    expect(rowText).toContain('Aguardando pagamento');

    const approveButtons = await row.findElements(
      By.xpath('.//button[contains(normalize-space(.), "Aprovar")]')
    );
    expect(approveButtons.length).toBe(0);
  });

  it('rejects approving an unpaid team via the admin API', async () => {
    const id = await teamId();
    const res = await adminPost<{ message?: string }>(
      driver,
      `/api/admin/championship/teams/${id}/decision`,
      { action: 'approve' }
    );
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/pagamento/i);
  });

  it('admin status/payment/registration filters reflect the unpaid team', async () => {
    const pending = await adminGet<{ teams: Array<{ name: string }> }>(
      driver,
      '/api/admin/championship/teams?status=pending_payment&payment_status=pending'
    );
    expect(pending.body.teams.some((t) => t.name === fixture.teamName)).toBe(true);

    const approved = await adminGet<{ teams: Array<{ name: string }> }>(
      driver,
      '/api/admin/championship/teams?status=approved'
    );
    expect(approved.body.teams.some((t) => t.name === fixture.teamName)).toBe(false);

    const paid = await adminGet<{ teams: Array<{ name: string }> }>(
      driver,
      '/api/admin/championship/teams?payment_status=paid'
    );
    expect(paid.body.teams.some((t) => t.name === fixture.teamName)).toBe(false);

    const complete = await adminGet<{ teams: Array<{ name: string }> }>(
      driver,
      '/api/admin/championship/teams?registration=complete'
    );
    expect(complete.body.teams.some((t) => t.name === fixture.teamName)).toBe(true);
  });

  it('admin status filter chips filter the table client-side', async () => {
    await driver.get(appUrl('/pt/admin/campeonato'));
    await findVisible(driver, rowForTeam(fixture.teamName), TIMEOUT.navigation);

    await clickFilterChip(driver, 'Status', 'Aguardando pagamento');
    await driver.wait(
      async () => isPresent(driver, rowForTeam(fixture.teamName)),
      5000,
      'pending_payment chip keeps the team visible'
    );

    await clickFilterChip(driver, 'Status', 'Aprovado');
    await driver.wait(
      async () => !(await isPresent(driver, rowForTeam(fixture.teamName))),
      5000,
      'approved chip hides the team'
    );
  });
});
