# My Discover Crypto Faucet

A beginner-friendly Node.js + Express + SQLite starter for BTC micro-claims through FaucetPay's scoped-key v2 API.

> **Important:** This is a security-conscious starter, not a guarantee against fraud or a substitute for a security audit. Do not fund it with meaningful money until you have configured the secrets, tested on a low-balance/test environment, checked the current FaucetPay API responses against your account, and reviewed the deployment. The app intentionally refuses payouts if required checks are unavailable.

## What it does

- Claim page with FaucetPay destination input and Cloudflare Turnstile human verification.
- FaucetPay v2 server-side payouts. The `FAUCETPAY_API_KEY` is used only as a send-scoped key and never sent to the browser.
- Separate read and manage keys for currency, recipient, balance and anti-fraud preflight checks.
- BTC amount is configured in satoshis: default `1` means 1 satoshi = `0.00000001 BTC`.
- Default cooldown is 60 minutes, checked by recipient, IP and browser token.
- Per-IP request limiting, SQLite claim and abuse history, admin settings and admin query endpoints.
- FaucetPay currencies are retrieved dynamically; BTC is checked against that live list at setup time by the owner. The app's reward currency remains BTC in this first version.

## Project layout

```text
public/                 Public claim page, styles and browser JavaScript
src/server.js           Express web server
src/database.js         SQLite tables and settings
src/faucetpay.js        Server-only FaucetPay v2 API calls
src/captcha.js          Cloudflare Turnstile server-side validation
src/antifraud.js        Local cooldown and repeat-pattern checks
src/routes/             Claim, currency and admin API routes
data/                   SQLite database (keep persistent in production)
.env.example            List of environment variables (no real secrets)
```

## 1. Install locally

1. Install Node.js 20 or newer from https://nodejs.org/.
2. Download/unzip this project and open its folder in a terminal.
3. Run `npm install`.
4. Copy `.env.example` to a new file named `.env`.
5. Fill in the secret settings described below. Do not share `.env` or commit it.
6. Run `npm start`.
7. Open http://localhost:3000.

For development, use `npm run dev`.

## 2. FaucetPay keys — keep the scopes separate

In FaucetPay, create separate scoped keys from the faucet management page:

- `FAUCETPAY_API_KEY`: **send scope only**. This is the payout key. The app reads it only through `process.env.FAUCETPAY_API_KEY` in `src/faucetpay.js` and uses it only for `POST /api/v2/send`.
- `FAUCETPAY_READ_API_KEY`: **read scope**. Used for `/currencies`, `/check-address`, and `/balance` preflight calls.
- `FAUCETPAY_MANAGE_API_KEY`: **manage scope**. Used only to read `/anti-fraud/rules`. Do not use a send key for MCP.

Use short expiries, IP restrictions and a daily payout cap on the send key where FaucetPay offers them. Revoke a key immediately if you think it was exposed.

The code never prints or hard-codes any of these keys. Never put any of them in `public/`, HTML, JavaScript, GitHub Pages, screenshots, or chat.

### Where to put secrets

- **Lovable:** Project Settings → Secrets / Environment Variables. Add the variables there; deploy the server-side functions/backend separately as supported by your plan.
- **Cursor / local IDE:** Put values in `.env`. `.env` is already listed in `.gitignore`. Never commit it.
- **Claude / ChatGPT / Codex:** Do not paste the secret into the prompt. Keep the placeholder in generated code and set the value yourself in the environment where the app runs.
- **Vercel / Netlify / Render / Fly.io / other hosting:** Add the variables in the provider's Environment Variables / Secrets dashboard, then redeploy. Do not upload `.env`.

Also set `ADMIN_TOKEN` to a long random value (32+ characters). It protects the admin endpoints. Set `TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET_KEY` from Cloudflare Turnstile; only the site key is public.

## 3. Set up Turnstile

1. Create a Turnstile widget in the Cloudflare dashboard: https://dash.cloudflare.com/.
2. Allow your production hostname and, for local testing, localhost if desired.
3. Put the public site key into `public/index.html`, replacing `TURNSTILE_SITE_KEY_PLACEHOLDER`.
4. Put the secret in `TURNSTILE_SECRET_KEY` in `.env` or the host's secret manager.
5. Set `TURNSTILE_HOSTNAMES` to a comma-separated list of allowed hostnames, for example `jeulingatdayagan.github.io,localhost`.

The backend verifies every token using Cloudflare Siteverify. If verification fails or is unavailable, the claim is rejected.

## 4. Configure reward and cooldown

Default settings are:

- Coin: BTC
- Reward: `1` satoshi (smallest BTC unit)
- Cooldown: `60` minutes

Change the defaults in `.env` before the first run using `REWARD_AMOUNT=1`, `REWARD_CURRENCY=BTC`, and `COOLDOWN_MINUTES=60`. After startup, the admin page at `/admin.html` can change reward (1–100000 satoshis) and cooldown (5–10080 minutes). Admin changes are saved in SQLite and take precedence over those initial defaults.

**The reward is an integer in satoshis, not a decimal BTC value.** Do not enter `0.00000001` in the reward field; enter `1`.

## 5. Deploy it

GitHub Pages is static hosting and cannot run this Node.js server or safely hold payout secrets. Deploy the backend to a Node-capable host such as Render, Fly.io, Railway, or a VPS. Use a persistent disk/volume for the `data/` folder because SQLite stores claim and cooldown history there.

1. Push this project to a **private** GitHub repository (never include `.env`).
2. Create a Node web service on your host. Build command: `npm install`. Start command: `npm start`.
3. Set all required environment variables in the host dashboard.
4. Attach persistent storage and mount it so the app's `data/` directory survives redeploys. For a container platform, ensure the process writes to the persistent mount.
5. Set `PUBLIC_ORIGIN` to `https://jeulingatdayagan.github.io` and set `TRUST_PROXY=true` only if your service is behind the hosting provider's trusted reverse proxy. Confirm the host's proxy behavior before enabling it.
6. In `public/app.js`, set `API_BASE` to your deployed backend origin, for example `https://YOUR-SERVICE.onrender.com` (no trailing slash). If the claim page remains on GitHub Pages, upload the updated `public/index.html`, `style.css`, and `app.js` to the path backing your requested page. Configure the backend CORS origin to your exact GitHub Pages origin.
7. Set Turnstile allowed hostname to `jeulingatdayagan.github.io`.
8. Visit `https://YOUR-BACKEND/api/health` and check it returns `ok: true`. Test currency retrieval and admin login before enabling public claims.

For the easiest setup, serve the claim page and backend from the same Node service first. You can later move the static page to GitHub Pages and configure `API_BASE` and CORS.

## 6. Ads

The two clearly labelled ad areas are placeholders, not live ad tags. FaucetPay's public advertising page does not provide a universal copy-paste banner snippet in the API documentation. Obtain the approved banner/embed code or placement instructions from your FaucetPay advertising account/support, then replace only the placeholder content inside the two `.ad` blocks. Keep the ads visually separate from the claim controls. Never auto-click, force impressions, or tell users to click ads to claim. Rewarded ads and sponsored visits are not implemented in this starter because no verified ad callback/signature protocol was supplied; do not award extra crypto based only on a browser-side ad event.

## 7. Admin

Open `/admin.html`, enter your `ADMIN_TOKEN`, and load the dashboard. It can update reward and cooldown and query recent claim and abuse logs. The token is not a FaucetPay API key. Always use HTTPS in production. Keep the admin page private and use a long random token.

Admin JSON endpoints:

- `GET /api/admin/settings`
- `PUT /api/admin/settings`
- `GET /api/admin/claims?limit=50`
- `GET /api/admin/abuse?limit=50`

They require `X-Admin-Token`.

## Security notes and known limits

- **No payout key in browser:** the send key is read only by server-side code using `process.env.FAUCETPAY_API_KEY`.
- **Separate privileges:** read, manage and send credentials are separate. Do not reuse a send key for the FaucetPay MCP client.
- **Idempotency:** every claim gets a unique idempotency key saved before the payout request. The code does not blindly retry a timeout because the first request may already have paid. If you implement a manual retry workflow, reuse the exact saved idempotency key for that claim; never create a new key for the same logical payout.
- **Fingerprint limits:** the browser token is a random persistent local-storage ID, not a reliable hardware/browser fingerprint. Users can clear or change it. IP and recipient cooldown checks provide additional friction, but no browser-only technique can stop determined multi-accounting.
- **VPN/proxy detection:** this starter does not claim to reliably detect VPNs or proxies. Such detection requires a reputable server-side IP intelligence provider. The app does not falsely label every proxy header as fraud.
- **Rate limiting:** Express's built-in limiter is in-memory. It is suitable for a single backend instance; multiple replicas need a shared Redis-backed rate limiter. Use a single instance until that is configured.
- **SQLite:** use a persistent disk and backups. For multiple server instances or heavy traffic, move to PostgreSQL and shared rate limiting.
- **Anti-fraud rules:** a manage-scoped key is required to read FaucetPay's `/anti-fraud/rules`. The app fails closed if that preflight cannot be reached. Confirm your actual FaucetPay response shape and account rules before launch; this starter deliberately does not guess undocumented rule fields or modify your FaucetPay rules automatically.
- **Address verification:** FaucetPay's v2 read endpoint response fields can vary with API changes. Verify the current `/check-address` response on your account and adjust the accepted validity fields in `src/routes/claims.js` only after reviewing official docs.
- **IP trust:** do not trust arbitrary `X-Forwarded-For` headers. Configure `TRUST_PROXY` only behind a proxy you control.
- **Operational safeguards:** set a small daily payout cap on the send-scoped key, monitor balances and logs, back up the database, and keep dependencies updated.

## 8. MCP setup (optional)

I could verify FaucetPay's published MCP instructions, but I cannot read your private live faucet configuration without an authenticated read/manage key and an MCP client connection. Do not send that key to this chat.

For Cursor, add this to `~/.cursor/mcp.json`, replacing the placeholder locally with a **read-scoped or manage-scoped key** (never a send key):

```json
{
  "mcpServers": {
    "faucetpay": {
      "url": "https://mcp.faucetpay.io/mcp",
      "headers": { "Authorization": "Bearer fpk_your_read_or_manage_key" }
    }
  }
}
```

The MCP server is read/manage only and has no payout tools. Use it to inspect faucet details, balances, currencies, rate limits and anti-fraud settings. Keep the send-scoped key only in `FAUCETPAY_API_KEY` on the backend.

## Official references

- FaucetPay API v2: https://faucetpay.io/api-docs
- FaucetPay MCP: https://mcp.faucetpay.io/mcp
- FaucetPay advertising network: https://faucetpay.io/advertise/network
- Cloudflare Turnstile server-side validation: https://developers.cloudflare.com/turnstile/get-started/server-side-validation/
