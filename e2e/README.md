# VRadar E2E (Selenium/WebDriver)

Selenium/WebDriver end-to-end suites for the team-registration → payment →
auto-approval → participant flows. They are **opt-in and safety-first**: every
suite skips with a clear message until the required environment is configured,
and the suite is designed to **never touch production by default**.

```
npm run test:e2e         # headless (default)
npm run test:e2e:headed  # visible browser, for debugging
```

## What is covered

| Suite | File | Verifies |
|---|---|---|
| Team registration | `01-team-registration.e2e.ts` | Fills every field (captain, 4 starters, reserve, **all player emails**, Discord, logo URL), asserts no "(opcional)" field is left empty, submits and asserts the checkout redirects to a `sandbox.mercadopago` URL **before any payment**. |
| Client-side validation | `02-validation.e2e.ts` | A missing or malformed player email is rejected in the browser (`aria-invalid`, `role=alert`) without leaving the registration page. |
| Admin – unpaid team + filters | `03-admin.e2e.ts` | An unpaid team stays `pending_payment` with **no approve action**; the admin API rejects approving it; `status`/`payment_status`/`registration` filters work both via API query params and via the admin UI filter chips. |
| Payment → participant (auto-approved) | `04-payment-approval.e2e.ts` | Test payment → team is auto-approved (`approved` + `paid`, no admin step) → final participant state: success page shows "Participante confirmado" with the video portal unlocked, the team appears on the public teams page, and (when a DB URL is set) the DB shows `approved` + `paid`. |

Selectors prefer stable anchors (element ids, aria attributes, form structure,
labelled filter groups) over fragile text/layout where possible.

## Safety model

- **No production by default.** `E2E_BASE_URL` must resolve to a loopback/private
  host. Production-looking hosts (`vradar.com.br`, `*.vercel.app`) are rejected
  outright. Tunneled hosts (ngrok/cloudflared) require an explicit
  `E2E_ALLOW_REMOTE=1`.
- **Sandbox only for Mercado Pago.** Every scenario that registers a team (and
  therefore creates an MP preference / redirects to checkout) requires
  `MERCADOPAGO_MODE=sandbox`. The suite never runs a production MP flow.
- **No real cards, no secrets.** Team emails use `example.test` domains; no card
  numbers or credentials are committed.
- **Guarded DB writes.** The payment simulation only runs with an explicit
  `E2E_SIMULATE_PAYMENT=true` **and** an explicit `E2E_DATABASE_URL` (there is
  **no** fallback to `DATABASE_URL`). It only ever touches teams named `E2E ...`
  in the active championship that are still in `pending_payment`/`pending`.

## Prerequisites

- Node 20+, and Chrome installed (Selenium Manager provisions the matching
  driver automatically). Edge/Firefox also supported via `E2E_BROWSER`.
- An **isolated** PostgreSQL/Neon database (never the production DB).
- A running instance of the app pointed at that DB, configured with sandbox
  Mercado Pago credentials.

---

## 1. Prepare the isolated database

Provision a fresh database (e.g. a separate Neon branch/project) and apply the
schema + seed script against it:

```
$env:DATABASE_URL="postgresql://…/e2e"            # PowerShell
$env:DEMO_USER_EMAIL="e2e.captain@example.test"
$env:DEMO_USER_PASSWORD="s3cure-test-password"
node scripts/setup-db.js
```

`scripts/setup-db.js` creates the tables, seeds an **active championship with an
open registration window**, and creates an **email_verified** demo user (used as
the captain). Confirm the registration window is open and `max_teams` is not
exhausted before running the suites.

> The suites themselves only ever create/read teams in the **active**
> championship and never delete or alter other data.

## 2. Run the server (sandbox mode)

Configure the app (`.env.local`) to point at the isolated DB and add:

```
MERCADOPAGO_ACCESS_TOKEN=TEST-…          # sandbox access token (must start with TEST-)
MERCADOPAGO_WEBHOOK_SECRET=…             # signs webhook notifications
ADMIN_PASSWORD=…                          # used by the admin panel + E2E_ADMIN_PASSWORD
APP_URL=http://localhost:3000             # or the tunnel URL, see §4
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

Then start the app:

```
npm run dev          # or: npm run build && npm start
```

## 3. Mercado Pago sandbox accounts

- **Seller:** create/use a sandbox application in the Mercado Pago developer
  panel; the `TEST-…` access token belongs to this test seller.
- **Buyer (only needed for the real sandbox checkout path):** create a test user
  in the MP panel ("Test users") and use its e-mail/password as
  `E2E_MP_TEST_BUYER_EMAIL` / `E2E_MP_TEST_BUYER_PASSWORD`.

## 4. Webhook / tunnel (only for the real sandbox payment path)

The app sets the MP `notification_url` to `<APP_URL>/api/webhook/mercadopago`.
For Mercado Pago to reach your local server, expose it with an HTTPS tunnel:

```
ngrok http 3000
```

Then point the app and the suite at the tunnel:

```
APP_URL=https://<tunnel>.ngrok.app
NEXT_PUBLIC_APP_URL=https://<tunnel>.ngrok.app
E2E_BASE_URL=https://<tunnel>.ngrok.app
E2E_ALLOW_REMOTE=1
```

The webhook validates `x-signature` using `MERCADOPAGO_WEBHOOK_SECRET`, confirms
the payment via the MP API, checks currency/amount/preference and only then flips
the team to `paid` + `approved` (auto-approval — no admin step).

> The **deterministic** payment path (`E2E_SIMULATE_PAYMENT=true`) does **not**
> require a tunnel or webhook at all — see §7.

## 5. Configure the E2E environment

Copy the template and fill it in:

```
Copy-Item e2e/.env.example .env.local   # app convention; add the E2E_* vars to it
```

| Variable | Required | Description |
|---|---|---|
| `E2E_BASE_URL` | registration/payment suites | Isolated app URL (`http://localhost:3000` or tunnel + `E2E_ALLOW_REMOTE=1`). |
| `E2E_CAPTAIN_EMAIL` / `E2E_CAPTAIN_PASSWORD` | most suites | An `email_verified` user on the isolated DB (the demo user from §1). |
| `E2E_ADMIN_PASSWORD` | admin/payment suites | Must match the server's `ADMIN_PASSWORD`. |
| `MERCADOPAGO_MODE` | registration/payment suites | Must be `sandbox`. |
| `E2E_DATABASE_URL` | DB simulation / final-state checks | **Isolated** DB connection string (explicit; no fallback). |
| `E2E_SIMULATE_PAYMENT` | DB simulation path | `true` to flip `pending_payment → approved + paid` on the isolated DB (stand-in for the webhook's auto-approval). |
| `E2E_MP_TEST_BUYER_EMAIL` / `E2E_MP_TEST_BUYER_PASSWORD` | real sandbox path | MP sandbox test buyer account used on the checkout UI. |
| `E2E_BROWSER` | no | `chrome` (default), `firefox` or `edge`. |
| `E2E_ALLOW_REMOTE` | tunnels | `1` to allow a non-private `E2E_BASE_URL` (never production). |

If `E2E_BASE_URL` / credentials are missing, the affected suites **skip** with a
message explaining what is needed.

## 6. Run

```
npm run test:e2e            # headless
npm run test:e2e:headed     # visible browser
# single suite:
npx jest --config e2e/jest.config.ts --runInBand e2e/04-payment-approval.e2e.ts
```

## 7. Payment path — two options

1. **Deterministic (recommended for CI/dev):** set
   `E2E_SIMULATE_PAYMENT=true` + `E2E_DATABASE_URL`. After the registration
   redirects to the sandbox checkout, the suite applies the webhook's effect
   (`pending_payment → paid + approved`, auto-approval) directly on the isolated
   DB — no cards, no tunnel, no MP UI. The rest of the flow (final participant
   state) is exercised end-to-end through the UI.
2. **Real sandbox (true E2E):** set `E2E_MP_TEST_BUYER_EMAIL/PASSWORD` and a
   tunnel (§4). The suite drives the Mercado Pago sandbox Checkout Pro page
   with the test buyer account; the MP webhook confirms the payment. This is
   best-effort automation of an external UI — the MP checkout markup changes
   often, so treat it as an integration check, not a unit test.

## Troubleshooting

- **"Refusing to run against non-local host"** — you need `E2E_ALLOW_REMOTE=1`
  for a tunnel URL.
- **Redirect goes to `www.mercadopago.com.br` instead of sandbox** — the server
  is using a production access token; `MERCADOPAGO_ACCESS_TOKEN` must start with
  `TEST-` and `MERCADOPAGO_MODE=sandbox` must be set.
- **Team stays `pending_payment` after a real sandbox payment** — the webhook
  wasn't delivered: check the tunnel, `APP_URL`/`NEXT_PUBLIC_APP_URL`,
  `MERCADOPAGO_WEBHOOK_SECRET`, and the server logs.
- **Login fails** — the captain user must have `email_verified = TRUE` on the
  isolated DB.
- **Driver/browser errors** — install Chrome or set `E2E_BROWSER=firefox|edge`;
  Selenium Manager downloads the matching driver automatically.
- **No active championship / registration closed** — re-seed via
  `scripts/setup-db.js` (§1).

## Security notes

- No real credit card data, payment tokens or secrets are stored in this folder.
  All test e-mails use `example.test`.
- DB mutations are limited to teams whose names start with `E2E `, still in the
  `pending_payment`/`pending` state of the active championship.
- Never point `E2E_BASE_URL` or `E2E_DATABASE_URL` at production.
