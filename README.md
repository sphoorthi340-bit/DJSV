# StitchFlow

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
