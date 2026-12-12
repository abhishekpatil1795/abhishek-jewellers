# Abhishek Jewellers

A mobile-first silver jewellery storefront and owner console for Anil Patil. The default experience is a verified, enquiry-only catalogue. The public repository contains generated campaign artwork and labelled development fixtures. Never add real inventory, customer data, credentials, logs, database files or private media to Git.

## Local start

Use Node.js 24 and npm. Run the following from the repository root.

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). Use this exact origin for cookies and request checks. A local embedded PostgreSQL database starts under `.local/db`. Docker is optional. Only one process may open this development database at a time. Restart the server after backend edits.

1. Choose **Create account**, enter a test email and a password of at least 10 characters, then enter a test name and an unused phone number in international format.
2. In the standalone localhost preview, select **Generate test OTP**. Enter the six-digit code displayed on the verification screen. It expires after five minutes. No SMS is sent in preview mode. Only password reset links go to the ignored `.local/outbox.log` file. Use fictitious local details only, especially in a synced folder. Keep the development server on loopback. A configured external database or a non-local origin requires Twilio Verify. See [provider setup](docs/integrations.md) for live SMS.
3. Finish verification. The four development products have sample prices, weights and purity values. There are no fabricated testimonials or live market prices. Check the account icon for saved items, preferences, orders and enquiries.
4. Use a fresh database for production. Supplying a development DATABASE_URL to an empty database also seeds samples. Never run the development command against production.

## Owner setup

Register and verify your own account. Confirm the exact email and the phone you control before granting access. Stop the local server before using the embedded database CLI. With managed PostgreSQL use the same private environment as the app.

```sh
npm run admin -- EMAIL INTERNATIONAL_PHONE owner
```

Replace both uppercase arguments. The phone starts with +91 for India and has no spaces. Accepted roles are `owner` and `staff`. Use `remove` instead of a role to revoke access. The command requires an existing matching verified profile and invalidates its sessions. Restart local development and sign in again with password or provider plus SMS. Visit [/admin](http://localhost:3000/admin). Ordinary accounts receive no role. Staff can handle requests, reviews and orders. Customer directory, settings, product changes, promotions, refunds and audit history require owner access.

- **Business** holds the owner-approved address, hours, store and owner photos, contact channels, policies, newsletter offer, analytics ID and opt-in public landing page. Add only claims you can verify. Upload a store image, copy the returned private path, and paste it into the image field. Separate gallery paths by commas without spaces.
- **Pricing** sets a manual rupee-per-gram rate, optional MCX premium per gram, purity basis, tax percentage and breakdown visibility. Select the fine-silver option only for fine-silver rates. To pause automatic changes, turn off automation and save the desired manual rate. A fresh login is required for sensitive changes after 15 minutes.
- **Products** accepts multiple JPEG, PNG or WebP files, optional MP4 video, sizes, pair or single basis and translated fields. Use fixed price zero for calculated pricing. A positive fixed price is the final customer total and supersedes calculated charges. Mark featured and signature products deliberately. Replace samples with new entries. Archive products to preserve historical references.
- **Categories** supports creation, edits and removal of unreferenced categories. **Banners** adds campaign slides after the default hero. **Orders** handles shipping references, cancellations and full refunds. Review the provider dashboard before cancelling a pending payment.
- The owner and staff interface is in English. Customer pages include English, Hindi and Marathi. Some provider, validation, policy and owner-entered text falls back to English. Have the business review all translations and enter localized product copy.

## Repository guide

| Path | Contents |
| --- | --- |
| app | Next.js App Router, authentication, store, customer and admin interfaces |
| server/index.ts | Persistent Express and Next.js server, request controls and WebSocket upgrade |
| server/auth.ts | Login, reset, provider callbacks, rate limits and OTP |
| server/db.ts and migrations | Transaction wrapper, first-run seed and PostgreSQL schema |
| server/api.ts and server/manage.ts | Authenticated customer and admin actions, scoped media |
| server/pricing.ts and server/orders.ts | Market adapter, pricing, alerts, quotes and checkout |
| tests | Isolated database tests and Playwright customer journey |
| public and samples | Public brand assets and gated sample products |

See [provider setup and APIs](docs/integrations.md), [deployment, backups and cost estimates](docs/operations.md), [image prompts](docs/images.md) and [additional campaign prompts](docs/campaign.md).

## Verification

```sh
npm run check
npm test
npm run build
npx playwright install chromium
npm run browser
```

The first three commands require no credentials or running service. Tests use an isolated in-memory PostgreSQL instance. Run the browser command only with a separate, unconfigured `npm run dev` process at localhost port 3000. It creates a disposable local customer, uses the local outbox, tests the protected API and browser flows, saves ignored screenshots and deletes that account. Set CHROMIUM to a local Chromium executable if needed. Allow the SMS cooldown and rate limits to expire before repeated runs.

The production build is not a deployment. The app requires a persistent Node service and PostgreSQL. Live OAuth, SMS, email, market data, payments, promotional messaging and backups require staging verification before launch. No merchant, market or messaging account is included. See the launch checklist for remaining work.
