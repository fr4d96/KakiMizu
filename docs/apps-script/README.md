# KakiBudget Apps Script (Google Sheet sync)

`Code.gs` is the script behind your KakiBudget Google Sheet. KakiHome 2.2.0 adds payment **QR codes** to it.
The old site `budget.kakihub.my` keeps working with it unchanged: every older action answers exactly as before.

Until you update, KakiHome keeps QR codes on the device (as in 2.1.0) and the Pay sheet says
"update the Apps Script in your Google Sheet to keep QR codes there too".

## Update the script (5 minutes, same link and key)

1. Open your KakiBudget Google Sheet on a computer.
2. **Extensions → Apps Script**.
3. In `Code.gs`, select everything (⌘A) and delete it. Paste the whole of `docs/apps-script/Code.gs` from this repo. Press **⌘S**.
4. **Deploy → Manage deployments**. Pick your existing web app deployment, press the **pencil (Edit)**.
5. **Version: New version** (description: "QR codes"), then **Deploy**.
   - Use *Manage deployments → Edit*, **not** *New deployment*: a new deployment gets a new link, and every phone would need reconnecting.
   - Google should not ask for new permissions (the script still only uses this spreadsheet). If it does, review and allow.
6. Open KakiHome → KakiBudget. On the next sync it uploads this phone's QR codes into a new **QR codes** tab; other phones get them on their next sync.

## Check it worked

- The Sheet has a **QR codes** tab with your codes, one row each, the picture spread over `image`, `image2`...
- In KakiHome, the Pay sheet says "Saved on this device and in your Google Sheet".

## The QR codes tab

`id | label | note | updated | image | image2 | ...`. You can rename a code (label, note) or delete its row in the Sheet;
the phones pick that up on their next sync. Don't edit the `image` cells: the picture is one long text split over them.
To undo the update, paste the previous `Code.gs` back and deploy a new version the same way. The tab stays, unused.
