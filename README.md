# StitchFlow

A tailoring workspace for measurements and orders, demonstrated with disposable fictional shop data.

[Open a fictional guest shop](https://stitchflow-guest-demo.onrender.com/) · [How it works](https://sphoorthi340-bit.github.io/Tech-Portfolio-Website/projects/stitch/) · [All eight demos](https://sphoorthi340-bit.github.io/Tech-Portfolio-Website/#projects)

Free hosting may sleep. Open deliberately and allow time to wake. [Inspect the captured guest shop](docs/preview/stitchflow-1440.png) immediately; then explore a sample customer and their measurement snapshot. No real payments or messages.

StitchFlow is a small-business tailoring workspace for customer records, garment measurements, order progress, payment ledgers and practical shop operations. It is designed for local shops that need a reliable digital measurement book without losing the speed of a paper diary.

## Run locally

```bash
npm install
npm run dev
```

Open `http://localhost:3000`, create the first shop account, and use the workspace. SQLite data is stored in `data/stitchflow.sqlite` and is ignored by Git. For a production-like run, configure a strong secret:

```bash
NODE_ENV=production SESSION_SECRET="use-a-random-secret-at-least-32-characters" npm start
```

Production requires the secret and sets Secure, HttpOnly, SameSite=Lax cookies. If deployed behind a trusted one-hop reverse proxy, set `TRUST_PROXY=1` so Express can recognize HTTPS correctly. The local fallback is intentionally for development only. Express's default in-memory session store is not suitable for multi-instance production; replace it with a persistent shared store before scaling out. Authentication attempts are rate-limited per process; use a shared limiter for multi-instance deployments.

## Complete workflow

Create a customer, record a garment-specific measurement profile, then create an order from that profile. The order stores a JSON snapshot containing the measurements and unit at creation time. Editing or recording a newer profile does not modify the old order.

Open an order to record cash, UPI, bank transfer, card or other payments. Amounts are stored as integer paise, the backend calculates the remaining balance, and overpayments are rejected. The same order detail view prepares fitting-ready and pickup messages, records notification history, opens WhatsApp click-to-chat and clearly distinguishes link opening from delivery confirmation.

The order detail page provides a printable internal job sheet and customer receipt. Customers, orders and payments can be exported as authenticated, shop-scoped CSV files with UTF-8, escaping and spreadsheet formula-injection protection.

## Quality commands

```bash
npm run check
npm test
```

The test suite covers core domain rules and isolated integration flows for registration, payment precision and concurrency, date validation, garment/profile matching, date filters, notification readiness and duplicates, formula-safe CSV, origin checks and cross-shop isolation. See [`plan.md`](plan.md) for the data model, API contracts, security posture and a college-demo script. See [`TODO.md`](TODO.md) for completed scope and known limitations.

WhatsApp remains click-to-chat only: StitchFlow does not claim that a customer received a message without a real provider integration. Payment history is auditable and not silently deleted.

### Continued verification (2026-12-17)

The existing tailor-first review branch is preserved in PR #1. All seven tests and JavaScript syntax checks were rerun successfully on Node 24.22.3. Compatible lockfile updates remove the three reported dependency advisories; `npm audit` reports zero findings for this lockfile. CI runs the existing isolated tests on Node 22. No production session store or deployment was configured. The session-store and reverse-proxy limits documented above still apply.

## Guest showcase mode

![Real guest shop overview](docs/preview/stitchflow-1440.png)

Start a fictional shop, inspect its pending fitting and overdue order, and record a simulated partial payment. The normal Express/SQLite workflows remain available outside explicit demo mode.

```sh
npm ci
DEMO_MODE=1 STITCHFLOW_DB=./data/guest-only.sqlite npm start
```

Use a separate disposable database. This mode disables password registration/sign-in and external messages, creates one shop per session, expires each shop after one hour, and caps the service at 30 active guest shops and 100 combined customer/order/payment/measurement rows per shop. Request bodies are capped at 16 KB. Session cookies remain HttpOnly and SameSite=Lax, with Secure enabled behind the configured production proxy. Do not enter personal or business data. Payments are ledger entries only; no money moves.

```mermaid
flowchart LR
  Browser[Guest browser cookie] --> Express[Express ownership checks]
  Express --> Shop[Isolated fictional shop]
  Shop --> SQLite[Disposable SQLite]
  Order[Order creation] --> Snapshot[Immutable measurement snapshot]
  Payment[Simulated payment / integer paise] --> Transaction[Immediate transaction and idempotency key]
  Transaction --> SQLite
```

Retrying a payment with the same idempotency key returns its original result. Reusing the key with another body is rejected. The original immediate transaction still checks the current balance before writing; concurrent overpayment is rejected. Snapshot values stay attached to the order when a customer or later measurement changes.

Eight local Node tests pass, including guest separation, known cross-shop denial, disabled external notifications/registration, replay-safe payments, overpayment, reset and expiry. Existing workflow tests also cover snapshots, amount precision and exports. Browser captures use actual running Express workflows at 1440 and 390 px emulation. Production proxy cookies, restart behavior and public visitor isolation were verified on the free Render host for cookie flags, guest separation, payments and reset; natural host sleep/wake was observed. A public browser walkthrough verified customer creation, measurements, a new order, simulated partial payment and snapshot preservation after editing the customer. Receipt preview is available inside the app; 390 and 1440 px browser checks verify visible totals, Escape close and focus return. Browser-native printing was not visually observed in the cloud browser.

### Free deployment and rollback

`render.yaml` defines an isolated Free Node 22 service. `SESSION_SECRET` is generated in provider settings; never commit its value. Set `TRUST_PROXY=1` behind Render TLS. The SQLite path is disposable. Free services sleep after 15 idle minutes and lose local files on sleep/restart/redeploy; start a fresh sample shop after waking. There is no durable-business-use promise. Monthly workspace allowance is shared (750 free instance hours; bandwidth and build limits also apply). Account inventory on 2026-12-20 showed Hobby, no card, zero service usage and no pending charges. Do not add a payment method, paid disk or paid instance. Never send keepalive traffic.

Roll back to the preceding reviewed commit in the host deployment history. This demo is separate from any real shop deployment. Source: `server/demo.js`, existing ownership/payment routes in `server/index.js`, and `test/demo.test.js`.

Old record links after guest expiry or host restart return to the guest entry screen. Missing records show a recoverable message with an overview link. No persistent customer storage is promised.

Regression check with a running demo host: `DEMO_TEST_URL=http://127.0.0.1:3210 npm run test:browser`. Install Playwright Chromium first, or set `CHROMIUM_PATH` to a compatible local Chromium. The check covers expired sessions and recoverable missing-record navigation.
