# Saksham — Complete Teardown & Removal Guide

Follow these steps to permanently delete every trace of **Saksham** (`sks_`):

## 1. Delete Hosting & Environment Variables (Vercel)
1. Open your [Vercel Dashboard](https://vercel.com/dashboard) and select the **saksham** project.
2. Go to **Settings -> Environment Variables** and delete all `SKS_*` variables (`SKS_ALLOWED_ORIGIN`, `SKS_SIGNING_SECRET`, `SKS_SHEETS_WEBHOOK_URL`, `SKS_SHEETS_SECRET`).
3. Scroll to **Settings -> General -> Delete Project**, type `saksham`, and confirm permanent deletion.

## 2. Delete Response Storage (Google Sheets & Apps Script)
1. Open Google Drive and delete the spreadsheet containing the `sks_responses` tab (empty Trash to purge permanently).
2. Open [script.google.com](https://script.google.com), open the `sks_webhook` project, go to **Deploy -> Manage deployments -> Archive**, and delete the script project.

## 3. Delete Analytics Site (Umami)
1. Log into your Umami dashboard, open **Settings -> Websites -> Saksham**, and click **Delete** to purge collected pageview and click events.

## 4. Delete Source Code (GitHub & Local Machine)
1. On GitHub, open your `saksham` repository -> **Settings -> Danger Zone -> Delete this repository**.
2. On your laptop, delete the `saksham` folder directly in File Explorer/Finder, or run:
   ```bash
   bash saksham/scripts/sks-teardown.sh