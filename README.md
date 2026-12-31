# The Kerala Store · free thekerala.store

Next.js storefront + admin for **thekerala.store** (Malayalam + English), deployed like rep.markets on Railway.

## Local

```bash
pnpm install
cp .env.example .env
# set DATABASE_URL, NEXTAUTH_SECRET, ADMIN_EMAIL, ADMIN_PASSWORD
pnpm exec prisma migrate deploy
pnpm exec prisma db seed
pnpm dev
```

App: http://localhost:3003 · Admin: http://localhost:3003/manage/login

Production admin (use Railway URL while thekerala.store still points at Shopify):
https://free-thekerala-store-production.up.railway.app/manage/login

Set `NEXTAUTH_URL` to that Railway origin until the custom domain DNS is fully on Railway.

## Railway (same pattern as rep.markets)

1. Push this repo to GitHub
2. New Railway project → Deploy from GitHub repo
3. Add **PostgreSQL** plugin (sets `DATABASE_URL`)
4. Set variables:

| Variable | Example |
|---|---|
| `NEXTAUTH_URL` | `https://your-app.up.railway.app` |
| `NEXTAUTH_SECRET` | long random string |
| `ADMIN_EMAIL` | `admin@thekerala.store` |
| `ADMIN_PASSWORD` | strong password |
| `DATABASE_URL` | from Postgres plugin |

5. Deploy. Dockerfile runs `prisma migrate deploy` then `next start`.
6. Optional: custom domain `thekerala.store` → Railway service
7. After first deploy: `pnpm db:seed` via Railway shell, or seed locally against prod DB once

## Notes

- Currency: INR · WhatsApp: +971 58 906 1969
- Homepage banners: Admin → Settings (or random Unsplash defaults)
- Payment: UPI or COD at checkout — set real UPI in `src/lib/brand.ts` (`upiId`)

## Order invoices

COD orders issue an invoice on successful order placement; UPI orders issue only after Cashfree confirms payment. Each order stores one issued PDF, with mobile-sized layout adapted from SoloFlow. Customer download URLs are signed and admin downloads are authenticated. Do not rotate NEXTAUTH_SECRET without considering existing signed invoice links.

To enable automatic delivery, configure a verified Resend sender and `RESEND_API_KEY` + `INVOICE_FROM_EMAIL` in Railway. Email and WhatsApp are independent, so both are sent if configured and the customer has supplied an email and opted into WhatsApp. To enable WhatsApp, configure the store's own WhatsApp Cloud API access token, phone ID, Graph API version, approved utility template name and language from .env.example. The template must have a DOCUMENT header and one positional body variable (order number), e.g. "Thank you for your order {{1}}. Your invoice is attached." WhatsApp is sent only with checkout opt-in. If neither channel is available the PDF can still be downloaded. Provider acceptance is not proof of delivery. Admin can retry definite rejections; verify uncertain outcomes in the provider dashboard first to avoid duplicates.
