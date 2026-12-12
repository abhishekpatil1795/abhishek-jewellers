# Integration contracts

Use server-side environment variables from [.env.example](../.env.example). Never put secrets in a NEXT_PUBLIC variable, the browser, build arguments or GitHub. APP_URL is the exact canonical origin with scheme, no path or trailing slash. Use separate provider apps for staging. Deploy this as one persistent service until shared streaming and event distribution are provisioned.

## Sign-in and messages

- **Google** requires a web OAuth client. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET. Register APP_URL followed by `/api/oauth/google/callback`. The authorization code flow validates state, signed ID token, issuer, audience, nonce and verified email against [Google OpenID Connect](https://developers.google.com/identity/openid-connect/openid-connect).
- **Apple** requires a Services ID linked to a Sign in with Apple App ID, verified domain and HTTPS return URL ending in `/api/oauth/apple/callback`. Set the Services ID as APPLE_CLIENT_ID and a current signed client-secret JWT as APPLE_CLIENT_SECRET. Generate it with your team ID, key ID and private key using [Apple’s token documentation](https://developer.apple.com/documentation/signinwithapplerestapi/generate-and-validate-tokens). Rotate before expiration. The callback accepts form POST. An existing email is never silently linked to another login method.
- **Twilio Verify** requires an account SID, auth token, SMS-enabled Verify Service SID, six-digit codes, India delivery approval and appropriate destination controls. Test a real handset in staging. The app creates [verifications](https://www.twilio.com/docs/verify/api/verification) and submits [verification checks](https://www.twilio.com/docs/verify/api/verification-check). Resend cooldown is 30 seconds, local challenge life five minutes, five attempts per challenge and additional identity, IP and phone limits. Returning users verify their bound number. A different user agent invalidates the session. Session lifetimes are 15 minutes pre-verification, 12 hours after verification or 30 days for remembered non-admin accounts.
- **Email** requires SMTP_URL with URL-encoded credentials and MAIL_FROM at an authenticated sending domain. Use encrypted transport. Test password reset, 20-minute expiry and single-use links. Password resets invalidate other sessions. Email registrations verify phone ownership, not inbox ownership. Add mailbox confirmation before enabling sensitive email campaigns.
- **WhatsApp** click-to-chat uses the public store number and a user-initiated message. Automated sends require Meta Cloud API credentials, an approved one-body-variable template, matching language, Graph version and explicit customer opt-in. Newsletter membership and optional email or WhatsApp delivery are separate controls. The notification inbox is stored in PostgreSQL. External sends are best effort. Add a durable delivery queue and delivery receipts before running campaigns at scale.

## Market adapter

No MCX market vendor or licensed credentials were supplied. Obtain a contract that covers website redistribution, derived pricing, chart storage, retention and notifications. Check the required attribution, refresh interval and contract selection with that vendor. Do not connect a broker account or scrape prices.

The server in [pricing.ts](../server/pricing.ts) is a normalized feed client. It expects a licensed gateway that already selects the active MCX silver futures contract. If the vendor's protocol differs, implement the vendor-specific subscription, instrument mapping, rollover schedule and decoding in the gateway or in `streaming`. Do not enable the switch until the agreement and staging checks are complete.

Set MCX_LICENSED=yes, MCX_WS to a wss URL and MCX_KEY to the server-side bearer token. The socket expects one JSON object per message. Polling is disabled unless both MCX_POLL and MCX_POLL_SECONDS are set. Use an approved HTTPS endpoint returning the same object and an interval of at least five seconds within the licensed limit.

| Field | Type and meaning |
| --- | --- |
| stamp | ISO timestamp with UTC offset, from the exchange |
| price, open, high, low, previous | Positive numeric INR/kg for one contract and trading session |
| status | open or closed |
| contract, expiry | Active symbol and YYYY-MM-DD date |
| delayed | Explicit boolean, true for delayed data |

A disconnected feed or an observation older than 60 seconds becomes stale. Delayed ticks remain labelled. Missing data produces an unavailable display. The adapter rejects invalid ranges, expired contracts, backwards expiry changes and out-of-order timestamps. It follows the gateway on rollover. Send regular verified observations if permitted. Verify that closes, delays, reconnects and rollovers behave correctly against the licensed feed. Charts aggregate observations stored since activation. Historical backfill is not bundled. Plan retention and database partitioning based on the agreement.

Live automatic retail rate = MCX INR/kg divided by 1,000 plus the owner's INR/g premium. Fine-silver basis multiplies by purity in parts per thousand exactly once. The calculation rounds components to paise, then adds tax after charges and discounts. When the market is unavailable, automated quotations pause and the last store rate remains visible. A manual store rate works independently. Customers can set one-shot below-threshold alerts. Restocking from product management also generates alerts.

## Payments

1. Complete merchant onboarding, review fulfilment and tax settings, enter address and serviceable PINs, publish the five store policies and approve them in Business. Leave shopping disabled until testing is complete.
2. Use test credentials for RAZORPAY_KEY_ID, RAZORPAY_SECRET and a distinct RAZORPAY_WEBHOOK. Configure a webhook at APP_URL plus `/api/webhook` for `payment.captured` and `refund.processed`. Configure automatic capture. Only enable PAYMENTS_ENABLED=yes for the chosen environment. COD is independent and requires a separate owner selection.
3. In staging enable shopping and test every payment method supported by the merchant. The server creates a provider order in paise, validates the [checkout signature](https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/integration-steps/), checks payment capture and amount, and verifies the [raw webhook signature](https://razorpay.com/docs/webhooks/validate-test/). A unique payment and invoice protect against duplicate delivery.
4. Check cancellations, simultaneous orders, late webhooks and refund reconciliation in staging. An abandoned pending checkout reserves stock until an administrator verifies it with the gateway and cancels it. Do not cancel a pending payment before confirming it cannot settle. If a refund request times out, reconcile with Razorpay before any manual retry. Only full refunds are implemented. Validate invoice content and numbering with the merchant's accountant before accepting orders.

## HTTP API

Use same-origin requests. JSON writes require the exact Origin header and an httpOnly session cookie. Responses with errors contain an error string. Public pages include /privacy, /terms, /contact, /returns, /shipping, /cancellation and /disclaimer. Product URLs retain the target after sign-in.

| Method and route | Purpose |
| --- | --- |
| GET /api/state | Public contact fields before verification, customer-specific store state afterwards |
| POST /api/signup, /login, /forgot, /reset under /api | Email and password, optional remember flag, reset token |
| POST /api/sms and /api/otp | Name, international phone and lang, followed by six-digit code |
| GET /api/market and /api/history/{days} | Verified latest quote and time buckets |
| WS /api/feed | Authenticated same-origin ticker with reconnection and fallback reads |
| POST /api/list | kind of wish, bag or seen, product UUID and optional size, quantity or remove |
| POST /api/address, /api/alert, /api/enquiry, /api/review | Customer data scoped by the session |
| POST /api/upload | Raw image bytes. Store owners may add ?scope=store and MP4 |
| POST /api/quote, /api/checkout | Bag snapshot, then quote and address UUIDs and cod or online method |
| GET /api/admin, POST /api/admin/{action} | Role-restricted management. See [schemas](../server/manage.ts) |

CSV import accepts up to 200 new products per transaction. Use the upload control for each image first. Use UUIDs from the category records in /api/state. Separate multiple images and sizes with vertical bars. Leave optional columns out when unused.

```csv
sku,name,category,unit,style,weightClass,gross,net,purity,quantity,price,makingType,making,other,discount,sizes,images
```

Use pair or single, Traditional or Modern, Light or Heavy, and fixed, percent or gram. Monetary fields use rupees and weights use grams. The import rolls back if any row fails.
