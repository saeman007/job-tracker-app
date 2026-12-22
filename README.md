# Job Tracker

A personal job application tracker built with **Vue 3** (`<script setup>`), **Vite**, **Pinia**, and **Tailwind CSS**, backed by **Google Sheets** via a hardened **Google Apps Script** Web App and protected with **Google Sign-In** (Google Identity Services).

## Security Highlights

- **No shared secret in frontend:** `VITE_API_TOKEN` has been removed completely. Only the public OAuth Web Client ID (`VITE_GOOGLE_CLIENT_ID`) and Web App URL (`VITE_API_URL`) live in the frontend.
- **Google Sign-In + server-side verification:** Every API request sends the Google ID token in the `POST` JSON body (keeping tokens out of URL query strings and browser history logs). `Code.gs` verifies each token against Google's `tokeninfo` endpoint and checks:
  - valid issuer (`https://accounts.google.com` or `accounts.google.com`)
  - `aud === GOOGLE_CLIENT_ID` (constant-time check)
  - unexpired `exp`
  - `email_verified === true` (or `'true'`)
  - `email === ALLOWED_EMAIL` (case-insensitive, constant-time check)
- **Strict input hardening in `Code.gs`:**
  - Field whitelisting (rejects unknown keys and ignores immutable `id` / `created_at` / `updated_at` writes)
  - Per-field type and max-length validation (mirrored in `JobFormModal.vue`)
  - Status/source allowlists, `http(s)` URL validation, email validation, and strict calendar `YYYY-MM-DD` date checks
  - Spreadsheet formula-injection escaping (prefixes leading `=`, `+`, `-`, `@`, `\t`, `\r` with `'`)
- **Rate limiting:** Fixed-window limits via `CacheService` (global pre-auth limit before calling `tokeninfo`, plus per-user read and write limits).
- **Session safety:** Tokens are kept in `sessionStorage` (never `localStorage`), with automatic logout via timer + `visibilitychange` check when the token expires, immediate logout & in-memory state wipe on `UNAUTHORIZED` responses, and `google.accounts.id.disableAutoSelect()` on logout.
- **Safe links & headers:** `safeHttpUrl()` guards all external links against `javascript:`/`data:` schemes. `vercel.json` enforces `X-Robots-Tag: noindex, nofollow, noarchive`, strict CSP (no `'unsafe-inline'` in `script-src` — theme bootstrap lives in `public/theme.js`), `X-Frame-Options: DENY`, `Cross-Origin-Opener-Policy: same-origin-allow-popups`, `Referrer-Policy`, `Permissions-Policy`, and `HSTS`. `public/robots.txt` and `<meta name="robots">` reinforce `noindex`.

## Project Structure

```text
apps-script/
  Code.gs              Hardened Apps Script backend (tokeninfo, validation, rate limits)
public/
  robots.txt           Disallow crawling
  theme.js             Pre-paint theme script (external for strict CSP)
src/
  api/jobsApi.js       POST fetch wrapper sending Google ID token (list, create, update, remove)
  stores/
    authStore.js       Pinia auth store (GIS credential, sessionStorage, auto-logout)
    jobsStore.js       Pinia jobs store (optimistic updates, rollback, toasts, reset on logout)
  utils/jobs.js        Constants, MAX_LENGTHS, URL/email/date helpers, safeHttpUrl, CSV export
  components/
    ConfirmDialog.vue
    FilterBar.vue
    JobCard.vue
    JobFormModal.vue
    JobTable.vue
    LoginView.vue
    StatsBar.vue
    StatusBadge.vue
    ToastHost.vue
  App.vue
  main.js
  style.css
.env.example
vercel.json
README.md
```

## Google Cloud OAuth 2.0 Client Setup

1. Open [Google Cloud Console](https://console.cloud.google.com/) and create or select a project (e.g., `job-tracker`).
2. **Configure the OAuth Consent Screen**
   - Go to **Google Auth Platform → Branding** (or **APIs & Services → OAuth consent screen**).
   - User Type: **External**.
   - Fill in **App name** (`Job Tracker`), **User support email**, and **Developer contact email**.
   - Save. (No sensitive scopes are required—only default OpenID `email` / `profile`.)
   - Under **Audience** / **Test users**, add your own Google email address while the app is in **Testing** mode.
3. **Create the OAuth 2.0 Web Client ID**
   - Go to **APIs & Services → Credentials → Create credentials → OAuth client ID**.
   - Application type: **Web application**.
   - Name: `Job Tracker Web`.
   - **Authorized JavaScript origins** (add every origin that serves your frontend — no trailing slash!):
     - `http://localhost:5173` (local Vite dev server)
     - `https://your-app.vercel.app` (your production Vercel domain)
   - Leave **Authorized redirect URIs** empty (Google Identity Services popup flow does not use redirect URIs).
   - Click **Create** and copy the **Client ID** (`...apps.googleusercontent.com`).

> Note: Google only needs the Client **ID**—you do **not** use or expose the Client Secret anywhere in this app.

## Google Sheet & Apps Script Setup

1. **Create the Google Sheet**
   - Rename the first tab to exactly **`Jobs`**.
   - Row 1 headers (`A1:O1`, exact order):
     ```text
     id | company | role | location | job_link | source | status | applied_date | salary | contact_person | contact_email | follow_up_date | notes | created_at | updated_at
     ```
2. **Update `Code.gs`**
   - Open **Extensions → Apps Script**.
   - Replace `Code.gs` with [`apps-script/Code.gs`](./apps-script/Code.gs) and save.
3. **Set Script Properties** (replaces old `API_TOKEN`)
   - Open **Project Settings → Script Properties**.
   - Remove the old `API_TOKEN` property if it exists.
   - Add:
     - `GOOGLE_CLIENT_ID` → your OAuth 2.0 Web Client ID (`...apps.googleusercontent.com`)
     - `ALLOWED_EMAIL` → your exact Google email address (e.g., `you@gmail.com`)
   - Click **Save script properties**.
4. **Deploy as Web App**
   - Click **Deploy → New deployment → Select type: Web app**.
   - **Execute as:** `Me`.
   - **Who has access:** `Anyone`.
   - Authorize permissions (note: `UrlFetchApp` is now requested so `Code.gs` can call `https://oauth2.googleapis.com/tokeninfo`).
   - Copy the `/exec` URL.

## Redeploying After Changes (Important)

Whenever you update `apps-script/Code.gs` (or upgrade from the old `API_TOKEN` version):

1. Save `Code.gs` in the Apps Script editor.
2. Click **Deploy → Manage deployments**.
3. Click the **Edit** (pencil) icon on your active Web app deployment.
4. Under **Version**, select **New version**.
5. Click **Deploy** (this also triggers re-authorization for `UrlFetchApp` if upgrading from an older version).
6. Keep using the same `/exec` URL.

> Saving alone does **not** update the live deployment.

## Local Setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Update `.env` (copy from `.env.example` if needed) and **remove `VITE_API_TOKEN`**:

   ```env
   VITE_API_URL=https://script.google.com/macros/s/YOUR_DEPLOYMENT_ID/exec
   VITE_GOOGLE_CLIENT_ID=YOUR_CLIENT_ID.apps.googleusercontent.com
   ```

3. Start the dev server:

   ```bash
   npm run dev
   ```

   Open `http://localhost:5173` (must match an **Authorized JavaScript origin** in Google Cloud Console).

4. Build for production:

   ```bash
   npm run build
   npm run preview
   ```

## Deploying to Vercel

1. Push the repo to GitHub/GitLab (verify `.env` is ignored).
2. Import into [Vercel](https://vercel.com/) with framework **Vite** (`npm run build`, output `dist`).
3. Set Environment Variables (and **delete `VITE_API_TOKEN`** if it existed):
   - `VITE_API_URL`
   - `VITE_GOOGLE_CLIENT_ID`
4. Deploy. `vercel.json` automatically applies security headers and `X-Robots-Tag: noindex, nofollow, noarchive`.
5. Make sure your production `https://your-app.vercel.app` origin is listed under **Authorized JavaScript origins** in Google Cloud Console (and wait 1–5 minutes for Google to propagate changes).

## Troubleshooting

- **Google button does not render / blocked by CSP**
  - Verify `VITE_GOOGLE_CLIENT_ID` is set in `.env` / Vercel and restart/redeploy.
  - Check browser console for blocked scripts/extensions (e.g., ad blockers blocking `accounts.google.com/gsi/client`).
  - Verify `vercel.json` keeps `script-src 'self' https://accounts.google.com/gsi/client`, `frame-src 'self' https://accounts.google.com/gsi/`, and `Cross-Origin-Opener-Policy: same-origin-allow-popups`.
- **`origin_mismatch` / sign-in popup error**
  - Add the exact origin (`http://localhost:5173` or `https://your-app.vercel.app`, with **no trailing slash**) to **Authorized JavaScript origins** in Google Cloud Console.
- **`Unauthorized: Account not allowed` / `Invalid token audience`**
  - Verify `ALLOWED_EMAIL` matches the Google account you signed in with (case-insensitive exact match).
  - Verify `GOOGLE_CLIENT_ID` in Apps Script matches `VITE_GOOGLE_CLIENT_ID` character-for-character.
- **Session keeps expiring immediately**
  - Check that your device clock is accurate (Google ID tokens typically last 1 hour).
- **`Too many requests` (rate limited)**
  - Limits are 120/min global, 60/min per user, and 30 writes/min per user via `CacheService`. Wait up to 60 seconds and retry.
  - Note: Apps Script does not expose caller IP addresses, so pre-auth rate limiting is best-effort global throttling.
- **Changes to `Code.gs` don't take effect / `UrlFetchApp` permission error**
  - Redeploy via **Deploy → Manage deployments → Edit → New version → Deploy** and accept the new permission prompt.
