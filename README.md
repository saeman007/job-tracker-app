# Job Tracker

A fast, simple personal job application tracker built with **Vue 3** (`<script setup>`), **Vite**, **Pinia**, and **Tailwind CSS**, backed by **Google Sheets** via a bound **Google Apps Script** Web App.

## Features

- Dashboard metrics: total applications plus counts for **Applied**, **Interview**, **Offer**, and **Rejected** (click any card to quick-filter). Secondary counts show Wishlist, Ghosted, and due follow-ups.
- Responsive views: sortable table on desktop (`lg+`) and card list on mobile/tablet.
- Add, edit, and delete applications with validation (company, role, and status required; `job_link` must be a valid `http://` or `https://` URL; `contact_email` validated if provided).
- Inline quick status dropdown directly on each row/card.
- Search by company or role, filter by status and source, sort by `applied_date` (newest first by default).
- Follow-up date highlights (`Due today` in amber, `Overdue` in rose).
- Optimistic UI updates with automatic rollback and toast notifications on failure.
- Loading skeletons, empty states (no jobs vs. no filter matches), and error banner with **Retry**.
- Dark / light mode toggle persisted in `localStorage` (respects OS preference on first load).
- Export the currently filtered view to CSV (UTF-8 BOM + spreadsheet formula-injection guard).

## Project Structure

```text
apps-script/
  Code.gs              Google Apps Script backend (bound to Google Sheet)
src/
  api/jobsApi.js       Fetch wrapper (list, create, update, remove)
  stores/jobsStore.js  Pinia store (state, getters, actions, optimistic updates, toasts)
  utils/jobs.js        Shared constants, date/URL/email helpers, CSV exporter
  components/
    ConfirmDialog.vue
    FilterBar.vue
    JobCard.vue
    JobFormModal.vue
    JobTable.vue
    StatsBar.vue
    StatusBadge.vue
    ToastHost.vue
  App.vue
  main.js
  style.css
.env.example
README.md
```

## Google Sheet & Apps Script Setup

1. **Create the Google Sheet**
   - Create a new Google Sheet (e.g., `Job Tracker DB`).
   - Rename the first tab to exactly **`Jobs`**.
   - Paste these exact headers into **Row 1** (`A1:O1`):

     ```text
     id | company | role | location | job_link | source | status | applied_date | salary | contact_person | contact_email | follow_up_date | notes | created_at | updated_at
     ```

   - Allowed `status` values: `Wishlist`, `Applied`, `Interview`, `Offer`, `Rejected`, `Ghosted`.
   - Allowed `source` values: `LinkedIn`, `Naukri`, `Company Site`, `Referral`, `Other`.

2. **Add the Apps Script backend**
   - In the Sheet, open **Extensions → Apps Script**.
   - Replace the contents of `Code.gs` with [`apps-script/Code.gs`](./apps-script/Code.gs).
   - Click **Save** (`Ctrl+S` / `Cmd+S`).

3. **Set the `API_TOKEN` Script Property**
   - Go to **Project Settings** (gear icon on the left).
   - Scroll to **Script Properties → Add script property**.
   - Property: `API_TOKEN`
   - Value: a long random secret string (e.g., output of `openssl rand -hex 24`).
   - Click **Save script properties**.

4. **Deploy as a Web App**
   - Click **Deploy → New deployment**.
   - Click the gear icon next to **Select type** and choose **Web app**.
   - Description: `Job Tracker API v1`.
   - **Execute as:** `Me`.
   - **Who has access:** `Anyone`.
   - Click **Deploy**, authorize permissions when prompted (**Advanced → Go to ... (unsafe) → Allow** for your own personal script).
   - Copy the **Web app URL** (it ends with `/exec`).

5. **How to redeploy after editing `Code.gs`**
   - Apps Script serves the **deployed snapshot**, not your latest saved draft.
   - After any code edit: **Deploy → Manage deployments → Edit (pencil icon) → Version: New version → Deploy**.
   - Keep using the same `/exec` URL.

## CORS & Redirect Note

Browsers send a CORS preflight (`OPTIONS`) request when `POST` uses `Content-Type: application/json`. Google Apps Script does not answer `OPTIONS` requests, so the frontend sends `POST` bodies as a JSON string with header `Content-Type: text/plain;charset=utf-8` (a CORS-safelisted simple request) and uses `redirect: 'follow'` because Apps Script responds with a `302` redirect to `script.googleusercontent.com`.

## Local Setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create `.env` from `.env.example`:

   ```bash
   cp .env.example .env
   ```

   Set both variables in `.env`:

   ```env
   VITE_API_URL=https://script.google.com/macros/s/YOUR_DEPLOYMENT_ID/exec
   VITE_API_TOKEN=your-matching-api-token
   ```

   > **Security note:** `.env` is listed in `.gitignore`. Because this is a pure static SPA with no custom proxy server, `VITE_API_TOKEN` is compiled into the browser bundle—treat it as a lightweight personal access gate, not multi-user authentication.

3. Start the dev server:

   ```bash
   npm run dev
   ```

4. Build for production:

   ```bash
   npm run build
   npm run preview
   ```

## Deploying the Frontend

### Vercel

1. Push this repo to GitHub/GitLab (confirm `.env` is not committed).
2. Import the repository in [Vercel](https://vercel.com/).
3. Framework preset: **Vite** (`npm run build`, output directory `dist`).
4. Add Environment Variables:
   - `VITE_API_URL`
   - `VITE_API_TOKEN`
5. Click **Deploy**.

### Netlify

1. Push this repo to GitHub/GitLab (confirm `.env` is not committed).
2. In [Netlify](https://www.netlify.com/), choose **Add new site → Import an existing project**.
3. Build command: `npm run build`
4. Publish directory: `dist`
5. Under **Site configuration → Environment variables**, add:
   - `VITE_API_URL`
   - `VITE_API_TOKEN`
6. Click **Deploy site**.

## Troubleshooting

- **CORS error in browser console**
  - Confirm `POST` requests send `Content-Type: text/plain;charset=utf-8` (already configured in `src/api/jobsApi.js`). Do not switch to `application/json`.
  - Confirm the Web App is deployed with **Who has access: Anyone** (not *Only myself*, which redirects to a Google login page without CORS headers).

- **Redirect / HTML / non-JSON response error**
  - Verify `VITE_API_URL` ends with `/exec` (not `/dev`, which requires your Google session).
  - Ensure `redirect: 'follow'` is preserved and no browser extension is blocking `script.googleusercontent.com`.
  - Open `VITE_API_URL?action=list&token=YOUR_TOKEN` directly in a browser tab—you should see `{"success":true,"data":[...]}`.

- **401 / `Unauthorized` error**
  - Check that `VITE_API_TOKEN` in `.env` (or Vercel/Netlify env settings) matches the `API_TOKEN` **Script Property** character-for-character with no extra whitespace.
  - Remember to restart `npm run dev` (or redeploy on Vercel/Netlify) after changing `.env` / environment variables.

- **Stale deployment (backend changes don't take effect)**
  - Saving `Code.gs` does **not** update the live Web App URL. Go to **Deploy → Manage deployments → Edit → Version: New version → Deploy**.

- **Slow responses or timeout**
  - Cold-starting Apps Script can take 2–6 seconds. The API client uses a 20-second timeout; retry if a cold start exceeds it.

- **Header mismatch error**
  - Row 1 of the `Jobs` tab must match the exact 15 column names and order listed above.

## Design Choices & Assumptions

- Added `src/utils/jobs.js` to share status/source lists, date/URL/email validation, and CSV export logic across components without circular imports.
- New applications default to status `Applied`, source `LinkedIn`, and today's local date for `applied_date`.
- `contact_email` is lightly validated if provided; `notes`, `salary`, `location`, `contact_person`, `applied_date`, and `follow_up_date` are optional.
- Follow-up badges (`Due today` / `Overdue`) appear for any row whose `follow_up_date` is today or earlier. Clear the follow-up date once completed.
- The Add/Edit modal stays open if a save fails (while the store rolls back the optimistic change and shows an error toast) so typed notes aren't lost.
- Rows created optimistically (`temp-*`) temporarily disable Edit/Delete/Status changes until Google Sheets returns the real UUID.
- Dates are stored as plain text (`@` number format) in Google Sheets to prevent timezone day-shift bugs.

## Manual Test Checklist

- **Add**
  - Submit empty form → inline errors appear for `Company` and `Role`.
  - Enter invalid `job_link` (e.g., `example.com` without `https://`) → validation error shown.
  - Submit valid job → row appears immediately, persists in Google Sheet `Jobs` tab with generated UUID, `created_at`, and `updated_at`, and success toast appears.
- **Edit**
  - Click Edit on an existing row → modal opens prefilled.
  - Update role, salary, notes, and `follow_up_date` → changes reflect immediately and persist after page reload.
- **Quick status change**
  - Change status via the inline dropdown in the table (desktop) and card (mobile) → badge color and header counts update immediately and persist after reload.
- **Delete**
  - Click Delete → confirmation dialog opens with focus on Cancel.
  - Press `Escape` or click Cancel → row stays.
  - Confirm Delete → row disappears immediately, is deleted from the Google Sheet, and success toast shows.
- **Search, filter, sort & CSV**
  - Search by partial company name and by role (case-insensitive).
  - Filter by status (via dropdown and by clicking stat cards) and by source.
  - Toggle sort between `Applied: Newest first` and `Applied: Oldest first`.
  - Verify `Clear filters` resets search, status, and source.
  - Click **Export CSV** → downloaded CSV contains only the currently filtered rows.
- **Follow-up highlights & theme**
  - Set a job's `follow_up_date` to today → `Due today` badge appears.
  - Set a job's `follow_up_date` to yesterday → `Overdue` badge appears.
  - Toggle dark/light mode and reload → chosen theme persists.
- **Error & rollback cases**
  - Set a wrong `VITE_API_TOKEN`, restart dev server → error banner appears with `Unauthorized` and **Retry** button.
  - Disable network (DevTools Offline) while editing/deleting/changing status → UI updates optimistically, then reverts on failure with an error toast.
  - Restore valid token and network → clicking **Retry** loads data cleanly.
