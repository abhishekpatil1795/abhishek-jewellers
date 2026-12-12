# Launch and operations

## Deployment

1. Provision a private PostgreSQL database and a persistent Node 24 web service with WebSocket support. Use a dedicated database or private schema outside any publicly exposed Data API. Use a non-superuser database owner with a verified TLS connection. The schema enables RLS with default deny for non-owner roles. The application connects as the table owner and enforces access on the server. Do not expose this credential to clients.
2. Configure secrets in the host. See [integration setup](integrations.md). Set NODE_ENV=production for runtime, APP_URL to the public HTTPS origin at build and runtime, and PORT to the internal port. Set TRUST_PROXY_HOPS to the actual number of trusted reverse proxies. For one edge proxy use 1. Block direct access to the Node port and have the proxy overwrite incoming forwarded headers, redirect HTTP to HTTPS, forward WebSocket upgrades and enforce upload and traffic limits. The production app rejects HTTP.
3. Build with `npm ci --include=dev` and `npm run build`, then start with `npm start`. Alternatively use the Dockerfile with the APP_URL build argument and secrets injected only at runtime. Use the custom server entry point. Static export or Next-only serverless hosting omits the API and persistent market connection. Docker execution was not tested locally.
4. Start one instance. At startup, the migration runner applies pending SQL files in filename order in transactions tracked by the migrations table. Use a fresh production database. Verify /api/state returns only public fields before sign-in. Check the TLS origin, secure cookies, password reset and provider callbacks. Provision the first owner using the [CLI guide](../README.md). Set store policies, address, hours, approved imagery, real inventory and rates. Keep enquiry mode until commercial validation is complete.
5. Verify robots.txt, sitemap.xml and public routes, then submit the sitemap to Search Console if desired. The optional landing page uses client-rendered business metadata. Add the verified Business Profile URL, directions address and social links. Configure a GA4 measurement ID only after review. Analytics loads on opt-in. Never send personal data or OTPs to analytics.

## Backup and recovery

- Enable automated encrypted daily snapshots and point-in-time recovery with the database provider. Monitor the last successful backup and retention. Backups include product and customer media because uploads are stored in PostgreSQL. Enforce access restrictions and retention on backups as well as the live database.
- For a separate encrypted copy, schedule a managed backup job using PostgreSQL client tools. Inject connection settings through a protected service file or secret store. Run `pg_dump --format=custom --file=store.dump` outside the repository, encrypt it and store it in a separate private account. Verify the dump with `pg_restore --list store.dump`.
- Once a month restore into an empty isolated database using `pg_restore --exit-on-error --no-owner --dbname=RESTORE_DATABASE store.dump`. Confirm counts, media and order totals. Clear sessions and reset tokens in the recovery database. Disable outbound integrations until payment reconciliation and checks are complete. Cut over only after validation. Never restore a test dump over a live database.
- Review audit events and provider failures, alert on authentication spikes, check market retention and media growth, and test recovery after every major schema change. Rotate provider secrets on exposure or staff changes. The public repository must never hold dumps, real media, .env files, reset links or code logs.

## Account and cost checklist

Planning estimates in USD, before local taxes, foreign exchange, delivery fees and usage overages. Check current supplier quotes before committing. No accounts, subscriptions or live services were purchased.

| Service | Budget assumption |
| --- | --- |
| Always-on Node host with TLS | Allow $15–40/month for a small instance. Verify memory and traffic charges with the [hosting provider](https://render.com/pricing). |
| Managed PostgreSQL | Start around $25/month on [Supabase Pro](https://supabase.com/pricing). Extra storage, recovery and backups can increase this. |
| Domain, transactional mail and monitoring | Allow $3–25/month combined at low volume. Verify your SMTP sender domain. |
| SMS | [Twilio Verify](https://www.twilio.com/en-us/verify/pricing) lists $0.05 per successful verification plus country-specific SMS costs. Request India pricing and delivery approval. |
| OAuth | Create a Google Cloud OAuth client. [Apple Developer Program](https://developer.apple.com/programs/) lists $99/year for standard membership. |
| MCX redistribution | Separate written commercial licence and gateway quote required. This could be a significant additional cost. |
| Optional checkout | [Razorpay pricing](https://razorpay.com/pricing/) lists 2% plus GST as the standard domestic platform fee. Confirm the merchant agreement and methods. |
| Optional WhatsApp | Meta Business account, approved template, delivery pricing and opt-in required. |

The illustrative hosting, database, domain, mail, monitoring and Apple subtotal is about **$51–99/month**. Add SMS, MCX rights, WhatsApp usage, payment fees and applicable taxes.

## Launch gates and remaining limitations

- Run the merchant-specific Google, Apple, Twilio, SMTP, Meta, market and Razorpay staging tests. Test service outages, duplicate events and delivery retries. No live vendor connection is certified by the local tests.
- Run a physical Android and iOS Safari pass for keyboard, OTP autofill, uploads, installability, payment handoff and WhatsApp. Check desktop keyboard access, screen-reader labels, slow-network usability and Lighthouse. The current browser tests cover Chromium viewports only.
- Review consent, retention, tax invoices, cancellations, policy text and actual product data with the business. No legal, tax or purity claims are supplied. Account deletion removes profile data and private uploads, but order snapshots retain fulfilment details. Define the permitted retention window before launch.
- Arrange an independent security review, production load tests and a backup restore drill. Validate storage quotas, add video scanning/transcoding if publishing untrusted media, and plan pagination and thumbnail delivery for larger catalogues. The current store loads the catalogue and customer state together. Do not scale the stream worker horizontally without leader election or shared event distribution.
- Optional wholesale permissions, loyalty points, a 360-degree viewer, embedded Instagram feed and automatic courier tracking are not included. Tracking references are entered by staff. Printing and PDF export use the browser print dialog. Appointment requests require staff confirmation.
